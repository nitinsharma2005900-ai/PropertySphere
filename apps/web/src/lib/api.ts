export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4000')).replace(/\/+$/, '');
export const ANALYTICS_BASE = (process.env.NEXT_PUBLIC_ANALYTICS_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8000')).replace(/\/+$/, '');

export function formatINR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const authToken =
    token !== undefined
      ? token
      : typeof window !== 'undefined'
        ? localStorage.getItem('ps_access_token')
        : null;

  if (!API_BASE) throw new Error('Property service is not configured. Please try again after deployment configuration is complete.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const abort = () => controller.abort();
  if (rest.signal?.aborted) controller.abort();
  else rest.signal?.addEventListener('abort', abort, { once: true });
  try {
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    ...rest,
    signal: controller.signal,
    headers: {
      ...(rest.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...headers,
    },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const msg = json?.error?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  if (json.success !== true || !Object.prototype.hasOwnProperty.call(json, 'data')) {
    throw new Error('Unexpected response from the property service.');
  }
  return json.data as T;
  } catch (error) {
    if (controller.signal.aborted && !rest.signal?.aborted) throw new Error('Property service timed out. Please retry.');
    throw error;
  } finally {
    clearTimeout(timeout);
    rest.signal?.removeEventListener('abort', abort);
  }
}
