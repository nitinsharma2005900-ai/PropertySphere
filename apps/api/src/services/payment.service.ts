import crypto from 'crypto';
import { env } from '../config/env';

export interface SandboxPaymentOrder {
  gateway: 'DEMO_SANDBOX' | 'RAZORPAY_SANDBOX';
  orderId: string;
  amountPaise: number;
  currency: 'INR';
  sandboxLabel: string;
}

export async function createPaymentOrder(amountInr: number, receiptRef: string): Promise<SandboxPaymentOrder> {
  const amountPaise = Math.round(amountInr * 100);
  if (env.PAYMENT_SANDBOX_MODE === 'razorpay_test' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    // Razorpay Test Mode API with 5s timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: receiptRef,
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { id: string };
        return {
          gateway: 'RAZORPAY_SANDBOX',
          orderId: data.id,
          amountPaise,
          currency: 'INR',
          sandboxLabel: 'Razorpay Test Mode (Non-Production)',
        };
      }
    } catch {
      // Fallback safely to demo sandbox if network/credentials fail
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    gateway: 'DEMO_SANDBOX',
    orderId: `order_demo_${crypto.randomBytes(6).toString('hex')}`,
    amountPaise,
    currency: 'INR',
    sandboxLabel: 'PropertySphere Demo Payment Sandbox (Simulated)',
  };
}

export function verifyPaymentWebhookSignature(rawBody: string, signature: string): boolean {
  if (!signature) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
