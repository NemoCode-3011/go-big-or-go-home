import axios from 'axios';

export const api = axios.create({ baseURL: '/api/v1', timeout: 15000 });

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  status: number;
  code: string;
  details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

// Before every write request: make sure i have a CSRF cookie, then copy it into the header
api.interceptors.request.use(async (config) => {
  if (config.method && config.method.toLowerCase() !== 'get') {
    if (!readCookie('csrf')) await axios.get('/api/v1/csrf');
    config.headers.set('X-CSRF-Token', readCookie('csrf') ?? '');
  }
  return config;
});

// Turn every failed response into ApiError
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const res = error.response;
    if (!res) {
      return Promise.reject(new ApiError(0, 'NETWORK_ERROR', 'Can’t reach the server. Check your connection.'));
    }
    const e = res.data?.error;
    return Promise.reject(
      new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? 'Something went wrong', e?.details ?? []),
    );
  },
);

type Params = Record<string, string | number | undefined>;

export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const { data } = await api.get<T>(path, { params });
  return data;
}

export async function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await api.post<T>(path, body);
  return data;
}

export async function apiPut<T>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await api.put<T>(path, body);
  return data;
}

export async function apiPatch<T>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await api.patch<T>(path, body);
  return data;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const { data } = await api.delete<T>(path);
  return data;
}