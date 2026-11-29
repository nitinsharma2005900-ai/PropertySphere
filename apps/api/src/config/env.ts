import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1).default('postgresql://propertysphere:propertysphere_dev@localhost:5432/propertysphere?schema=public'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  QUEUE_ENABLED: z.enum(['true', 'false']).default('true'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-propertysphere-2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-propertysphere-2026'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  ANALYTICS_SERVICE_URL: z.string().default('http://localhost:8000'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  STORAGE_DRIVER: z.enum(['local', 's3', 'postgres']).default('local'),
  SIGNED_URL_SECRET: z.string().default('dev-signed-url-secret-propertysphere-2026'),
  PAYMENT_SANDBOX_MODE: z.enum(['demo', 'razorpay_test']).default('demo'),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().default('dev-razorpay-webhook-secret'),
  ESIGN_WEBHOOK_SECRET: z.string().default('dev-esign-webhook-secret'),
});

export const env = envSchema.parse(process.env);

// Production/staging must not silently inherit public development credentials.
if (env.NODE_ENV === 'production' || env.NODE_ENV === 'staging') {
  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'SIGNED_URL_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'ESIGN_WEBHOOK_SECRET', 'CORS_ORIGINS', 'ANALYTICS_SERVICE_URL'] as const;
  if (env.QUEUE_ENABLED === 'true' && !process.env.REDIS_URL) throw new Error('Missing secure deployment configuration: REDIS_URL');
  for (const name of required) {
    const value = process.env[name];
    if (!value?.trim() || value.startsWith('dev-')) throw new Error(`Missing secure deployment configuration: ${name}`);
  }
  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'SIGNED_URL_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'ESIGN_WEBHOOK_SECRET'] as const) {
    if (env[name].length < 32) throw new Error(`${name} must contain at least 32 characters outside development`);
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) throw new Error('JWT access and refresh secrets must differ');
}
