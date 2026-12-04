export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'admin' | 'super_admin';
  emailVerified: boolean;
};