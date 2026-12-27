import { Button, Heading, Section, Text } from "@react-email/components";
import * as React from "react";
import { BaseLayout } from "./BaseLayout";
import * as theme from "./theme";

interface MembershipExpiryReminderEmailProps {
  clientName?: string;
  daysBefore: 7 | 3 | 1;
  expiryDate: string;
  gymName?: string;
  chatUrl: string;
}

export const MembershipExpiryReminderEmail = ({
  clientName = "Atleta",
  daysBefore,
  expiryDate,
  gymName = "RU Coach",
  chatUrl,
}: MembershipExpiryReminderEmailProps) => {
  const headline =
    daysBefore === 1
      ? "Tu membresía vence mañana"
      : `Tu membresía vence en ${daysBefore} días`;

  return (
    <BaseLayout previewText={`${headline} (${expiryDate})`}>
      <Heading style={theme.h1}>{headline}</Heading>
      <Text style={theme.text}>
        Hola <strong>{clientName}</strong>, te recordamos con anticipación que tu
        plan en <strong>{gymName}</strong> está próximo a vencer.
      </Text>

      <Section style={theme.infoBox}>
        <Text style={theme.infoBoxTitle}>FECHA DE VENCIMIENTO</Text>
        <Text style={{ ...theme.infoBoxContent, fontSize: "18px" }}>
          {expiryDate}
        </Text>
        <Text style={{ ...theme.text, fontSize: "14px", margin: "8px 0 0" }}>
          {daysBefore === 1
            ? "Queda 1 día para renovar y mantener tu acceso activo sin pausas."
            : `Faltan ${daysBefore} días para tu fecha de corte.`}
        </Text>
      </Section>

      <Section style={{ textAlign: "center", margin: "24px 0" }}>
        <Button style={theme.button} href={chatUrl}>
          Coordinar renovación con mi coach
        </Button>
      </Section>

      <Text style={theme.text}>
        Sigue cuidando tu racha semanal y tu progreso. ¡Nos vemos en el próximo
        entrenamiento!
      </Text>
    </BaseLayout>
  );
};

export default MembershipExpiryReminderEmail;
