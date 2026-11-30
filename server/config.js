import 'dotenv/config';

const jwtSecret = process.env.JWT_SECRET || '';

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173',
  jwtSecret,
  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'smartsupport'
  },
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS || 20000),
  seedStaffName: process.env.SEED_STAFF_NAME || '',
  seedStaffEmail: process.env.SEED_STAFF_EMAIL?.trim().toLowerCase() || '',
  seedStaffPassword: process.env.SEED_STAFF_PASSWORD || ''
};

export function validateConfig() {
  if (config.jwtSecret.length < 32 || config.jwtSecret.startsWith('replace-this')) {
    throw new Error('JWT_SECRET doit contenir au moins 32 caractères aléatoires dans le fichier .env.');
  }
}
