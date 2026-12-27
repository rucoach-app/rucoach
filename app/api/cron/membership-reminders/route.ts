import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyUser } from "@/lib/push";
import { sendMembershipExpiryReminderEmail } from "@/lib/email";
import {
  buildClientReminderCopy,
  buildCoachReminderCopy,
  computeDaysUntilMembershipEnd,
  formatMembershipEndEs,
  matchReminderMilestone,
  type ReminderDaysBefore,
} from "@/lib/membership-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ClientRow = {
  id: string;
  coach_id: string | null;
  user_id: string | null;
  full_name: string | null;
  email: string | null;
  membership_end: string | null;
  status: string | null;
};

type GymSettingsRow = {
  admin_id: string;
  gym_name: string | null;
  timezone: string | null;
};

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // Allow Vercel's native cron header when CRON_SECRET is not set yet,
    // while still blocking arbitrary anonymous requests.
    return request.headers.get("x-vercel-cron") === "1";
  }
  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();

  const [{ data: clientsRaw, error: clientsErr }, { data: settingsRaw }] =
    await Promise.all([
      admin
        .from("clients")
        .select("id, coach_id, user_id, full_name, email, membership_end, status")
        .eq("status", "active")
        .not("membership_end", "is", null),
      admin.from("gym_settings").select("admin_id, gym_name, timezone"),
    ]);

  if (clientsErr) {
    console.error("[cron/membership-reminders] query clients failed:", clientsErr);
    return NextResponse.json(
      { error: "Failed to query clients" },
      { status: 500 },
    );
  }

  const settingsByCoach = new Map<string, GymSettingsRow>(
    ((settingsRaw ?? []) as GymSettingsRow[]).map((s) => [s.admin_id, s]),
  );

  const clients = (clientsRaw ?? []) as ClientRow[];

  // Group newly triggered reminders per (coachId, daysBefore) so the coach receives
  // a clean summary push notification rather than N separate pings.
  const coachBuckets = new Map<
    string,
    {
      coachId: string;
      daysBefore: ReminderDaysBefore;
      clients: { id: string; fullName: string; notifId: string }[];
    }
  >();

  let processed = 0;
  let skippedAlreadySent = 0;
  let clientPushesDelivered = 0;
  let emailsSent = 0;
  let chatMessagesSent = 0;

  for (const client of clients) {
    if (!client.membership_end) continue;

    const coachSettings = client.coach_id
      ? settingsByCoach.get(client.coach_id)
      : undefined;
    const tz = coachSettings?.timezone || "America/Mexico_City";
    const gymName = coachSettings?.gym_name || "RU Coach";

    const daysLeft = computeDaysUntilMembershipEnd(
      client.membership_end,
      tz,
      now,
    );
    const milestone = matchReminderMilestone(daysLeft);
    if (!milestone) continue;

    const membershipEndDate = client.membership_end.slice(0, 10);

    // Idempotent insert: UNIQUE (client_id, membership_end, days_before)
    const { data: insertedLog, error: insertErr } = await admin
      .from("membership_expiry_notifications")
      .insert({
        client_id: client.id,
        membership_end: membershipEndDate,
        days_before: milestone,
      })
      .select("id")
      .single();

    if (insertErr) {
      if (insertErr.code === "23505") {
        skippedAlreadySent++;
        continue;
      }
      console.error(
        "[cron/membership-reminders] insert log failed:",
        client.id,
        insertErr.message,
      );
      continue;
    }

    processed++;
    const fullName = client.full_name?.trim() || "Atleta";
    const copy = buildClientReminderCopy({
      daysBefore: milestone,
      clientName: fullName,
      membershipEnd: membershipEndDate,
      gymName,
    });

    // 1) Push notification to client
    let deliveredToClient = 0;
    if (client.user_id) {
      const pushRes = await notifyUser(client.user_id, {
        title: copy.pushTitle,
        body: copy.pushBody,
        url: "/client/dashboard",
        tag: `membership-expiry-${milestone}d`,
      });
      deliveredToClient = pushRes.delivered;
      clientPushesDelivered += deliveredToClient;
    }

    // 2) In-app chat message from coach to client
    let chatSent = false;
    if (client.user_id && client.coach_id && client.user_id !== client.coach_id) {
      const { error: msgErr } = await admin.from("messages").insert({
        from_user_id: client.coach_id,
        to_user_id: client.user_id,
        content: copy.chatMessage,
        is_read: false,
      });
      if (!msgErr) {
        chatSent = true;
        chatMessagesSent++;
      }
    }

    // 3) Email reminder to client (Resend)
    let emailOk = false;
    if (client.email) {
      const emailRes = await sendMembershipExpiryReminderEmail({
        to: client.email,
        clientName: fullName,
        daysBefore: milestone,
        expiryDate: formatMembershipEndEs(membershipEndDate),
        gymName,
      });
      if (emailRes.success) {
        emailOk = true;
        emailsSent++;
      }
    }

    // Persist delivery statuses
    await admin
      .from("membership_expiry_notifications")
      .update({
        client_push_delivered: deliveredToClient,
        email_sent: emailOk,
        chat_message_sent: chatSent,
      })
      .eq("id", insertedLog.id);

    // Queue coach grouped push notification
    if (client.coach_id) {
      const bucketKey = `${client.coach_id}:${milestone}`;
      const existing = coachBuckets.get(bucketKey);
      if (existing) {
        existing.clients.push({
          id: client.id,
          fullName,
          notifId: insertedLog.id,
        });
      } else {
        coachBuckets.set(bucketKey, {
          coachId: client.coach_id,
          daysBefore: milestone,
          clients: [{ id: client.id, fullName, notifId: insertedLog.id }],
        });
      }
    }
  }

  // 4) Send grouped push notifications to each coach
  let coachPushesDelivered = 0;
  for (const bucket of coachBuckets.values()) {
    const coachCopy = buildCoachReminderCopy({
      daysBefore: bucket.daysBefore,
      clients: bucket.clients.map(({ id, fullName }) => ({ id, fullName })),
    });
    const res = await notifyUser(bucket.coachId, {
      title: coachCopy.title,
      body: coachCopy.body,
      url: coachCopy.url,
      tag: `coach-expiry-${bucket.daysBefore}d`,
    });
    coachPushesDelivered += res.delivered;

    if (res.delivered > 0) {
      await admin
        .from("membership_expiry_notifications")
        .update({ coach_push_delivered: res.delivered })
        .in(
          "id",
          bucket.clients.map((c) => c.notifId),
        );
    }
  }

  return NextResponse.json({
    ok: true,
    checkedClients: clients.length,
    processed,
    skippedAlreadySent,
    clientPushesDelivered,
    coachPushesDelivered,
    emailsSent,
    chatMessagesSent,
  });
}
