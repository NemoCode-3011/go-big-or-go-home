
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Params = Record<string, string | number | undefined>;

export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();

  const res = await fetch(`/api/v1${path}${qs ? `?${qs}` : ''}`);
  const body = await res.json().catch(() => null);

  if (!res.ok) throw new ApiError(res.status, body?.error?.message ?? 'Something went wrong');
  return body as T;
}