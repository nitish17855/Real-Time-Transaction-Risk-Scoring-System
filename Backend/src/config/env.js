import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env relative to config directory, falling back to process cwd
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const env = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret_key',
  PYTHON_PATH: process.env.PYTHON_PATH || 'python',
  MODEL_PATH: process.env.MODEL_PATH || path.resolve(__dirname, '../../../Ml/risk_model.pkl'),
  KAFKA_BOOTSTRAP_SERVERS: process.env.KAFKA_BOOTSTRAP_SERVERS || 'localhost:9092',
  USE_KAFKA: process.env.USE_KAFKA || 'false',
  KAFKA_USERNAME: process.env.KAFKA_USERNAME,
  KAFKA_PASSWORD: process.env.KAFKA_PASSWORD,
};


if (!env.DATABASE_URL) {
  console.warn('⚠️ WARNING: DATABASE_URL is missing in environment variables');
}

