import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const queryClient = useQueryClient();

  // useQuery, not useEffect: React's StrictMode runs effects twice in development,
  // which would use the token twice. A query with the same key only runs once.
  const verify = useQuery({
    queryKey: ['verify-email', token],
    queryFn: async () => {
      const result = await apiPost('/auth/verify-email', { token });
      await queryClient.invalidateQueries({ queryKey: ['me'] }); // refresh "emailVerified"
      return result;
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  });

  return (
    <AuthCard
      title="Verify email"
      footer={<Link to="/account" className="font-semibold underline underline-offset-4">Go to your account</Link>}
    >
      {!token && <p>This link is incomplete.</p>}
      {verify.isPending && token && <p role="status">Checking your link…</p>}
      {verify.isSuccess && <p role="status" className="text-success">Your email is verified. You’re all set.</p>}
      {verify.isError && <p role="alert" className="text-error">{verify.error.message}</p>}
    </AuthCard>
  );
}