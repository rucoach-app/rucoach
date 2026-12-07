-- Additive 2026 gamification achievements: weekly consistency streaks, progress photos, and early retention milestone.
-- Preserves 100% of existing achievements, user_achievements, XP, levels, and streaks.

INSERT INTO public.achievements (
  name,
  description,
  rarity,
  icon,
  requirement,
  xp_reward,
  category,
  requirement_type,
  requirement_value
) VALUES
  (
    'Agarrando Ritmo',
    'Completa tus primeras 5 sesiones de entrenamiento registradas.',
    'common',
    'flame',
    '5 sesiones completadas',
    200,
    'milestone',
    'sessions',
    5
  ),
  (
    'Ritmo Semanal',
    'Entrena al menos 2 sesiones por semana durante 2 semanas consecutivas.',
    'common',
    'calendar',
    '2 semanas activas seguidas',
    200,
    'consistency',
    'weekly_streak',
    2
  ),
  (
    'Mes Constante',
    'Cumple tu constancia semanal durante 4 semanas seguidas sin fallar.',
    'rare',
    'flame',
    '4 semanas activas seguidas',
    500,
    'consistency',
    'weekly_streak',
    4
  ),
  (
    'Trimestre de Acero',
    'Sostén tu ritmo de entrenamiento durante 12 semanas consecutivas.',
    'epic',
    'shield',
    '12 semanas activas seguidas',
    1500,
    'consistency',
    'weekly_streak',
    12
  ),
  (
    'Atleta Anual',
    'Medio año imparable: 26 semanas seguidas entrenando con disciplina.',
    'legendary',
    'crown',
    '26 semanas activas seguidas',
    3500,
    'consistency',
    'weekly_streak',
    26
  ),
  (
    'Primera Evidencia',
    'Sube tu primera foto de progreso para iniciar tu seguimiento visual.',
    'common',
    'camera',
    '1 foto de progreso',
    150,
    'special',
    'progress_photos',
    1
  ),
  (
    'Check-in Completo',
    'Registra al menos 3 fotos de progreso para documentar tu punto de partida.',
    'common',
    'camera',
    '3 fotos de progreso',
    300,
    'special',
    'progress_photos',
    3
  ),
  (
    'Evolución Documentada',
    'Acumula 10 fotos de progreso y compara tu transformación real.',
    'rare',
    'sparkles',
    '10 fotos de progreso',
    750,
    'special',
    'progress_photos',
    10
  )
ON CONFLICT (name) DO NOTHING;
