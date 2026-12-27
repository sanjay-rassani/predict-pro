import dotenv from 'dotenv';

dotenv.config();

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV || 'development';
if (nodeEnv === 'production') {
  for (const name of ['JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']) {
    const value = process.env[name] ?? '';
    if (!value || value === 'admin123' || /change-(me|in-production)/.test(value)) {
      throw new Error(`Set a private ${name} before running in production`);
    }
  }
}

const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv,
  // Earlier scope (1X2, signals, news, app users). Off: its public routes also expose drafts.
  legacyFeatures: process.env.LEGACY_FEATURES === 'true',
  trustProxy: process.env.TRUST_PROXY === 'true',
  databaseUrl: required(
    'DATABASE_URL',
    'postgresql://postgres:postgres@localhost:5432/predict_pro',
  ),
  jwtSecret: required('JWT_SECRET', 'dev-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmail: required('ADMIN_EMAIL', 'admin@predictpro.local'),
  adminPassword: required('ADMIN_PASSWORD', 'admin123'),
  apiFootballKey: process.env.API_FOOTBALL_KEY || '',
  apiFootballBaseUrl: process.env.API_FOOTBALL_BASE_URL || 'https://v3.football.api-sports.io',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  corsAllowLocalhostInDev: process.env.CORS_ALLOW_LOCALHOST_IN_DEV !== 'false',
  livePollIntervalMs: Number(process.env.LIVE_POLL_INTERVAL_MS) || 30_000,
  liveDemoMode: process.env.LIVE_DEMO_MODE === 'true' || !process.env.API_FOOTBALL_KEY,
  fcmEnabled: process.env.FCM_ENABLED === 'true',
  fcmServiceAccountPath: process.env.FCM_SERVICE_ACCOUNT_PATH || '',
};

export default config;
