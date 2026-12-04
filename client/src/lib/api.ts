import axios from 'axios';

// One configured instance for the whole app
export const api = axios.create({ baseURL: '/api/v1', timeout: 15000 });

// An Error that also carries the HTTP status, so pages can tell a 404 from a crash.
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Turn axios errors into our ApiError with the server's message
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? 0;
    const message = error.response?.data?.error?.message ?? 'Something went wrong';
    return Promise.reject(new ApiError(status, message));
  },
);

type Params = Record<string, string | number | undefined>;

export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const { data } = await api.get<T>(path, { params });
  return data;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const { data } = await api.post<T>(path, body);
  return data;
}