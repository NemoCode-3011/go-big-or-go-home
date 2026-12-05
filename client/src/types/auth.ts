export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: 'customer' | 'admin' | 'super_admin';
  emailVerified: boolean;
};