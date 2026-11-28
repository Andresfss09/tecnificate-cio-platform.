export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'solo-desarrollo-cambiar-en-produccion',
  corsOrigin: (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim()).filter(Boolean),
  tickMs: Number(process.env.TICK_MS || 5000),
  seedPassword: process.env.SEED_PASSWORD || 'Tecnificate2026*',
  databaseUrl: process.env.DATABASE_URL || '',
  telemetryRetention: Number(process.env.TELEMETRY_RETENTION || 2400),
};
