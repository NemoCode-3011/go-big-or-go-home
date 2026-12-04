import { useMutation } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { useLogout, useMe } from '@/hooks/useAuth';
import Button from '@/components/ui/Button';

export default function AccountPage() {
  const { data } = useMe();
  const logout = useLogout();
  const resend = useMutation({ mutationFn: () => apiPost('/auth/resend-verification') });
  const user = data?.data;

  if (!user) return null; // RequireAuth already guarantees a user

  return (
    <div className="container-page max-w-3xl py-10 lg:py-14">
      <h1 className="font-display text-section font-black uppercase italic">Hi, {user.firstName}</h1>
      <p className="mt-2 text-muted">{user.email}</p>

      {!user.emailVerified && (
        <div className="mt-8 rounded-card bg-white p-5 shadow-card">
          <p className="font-semibold">Please verify your email</p>
          <p className="mt-1 text-sm text-muted">
            We sent a link to {user.email}. Verifying lets you write reviews and see past guest orders.
          </p>
          {resend.isSuccess ? (
            <p role="status" className="mt-3 text-sm text-success">Sent. Check your inbox.</p>
          ) : (
            <Button variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()} className="mt-4">
              Resend link
            </Button>
          )}
          {resend.isError && <p role="alert" className="mt-2 text-sm text-error">{resend.error.message}</p>}
        </div>
      )}

      <p className="mt-8 text-muted">Your profile, addresses and orders will appear here.</p>

      <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()} className="mt-8">
        Sign out
      </Button>
    </div>
  );
}