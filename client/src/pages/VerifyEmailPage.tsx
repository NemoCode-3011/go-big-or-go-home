import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';
import SuccessMessage from '@/components/ui/SuccessMessage';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const queryClient = useQueryClient();

  const verify = useQuery({
    queryKey: ['verify-email', token],
    queryFn: async () => {
      const result = await apiPost('/auth/verify-email', { token });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      return result;
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  });

  const footer = <Link to="/account" className="font-semibold text-navy underline underline-offset-4">Go to your account</Link>;

  if (verify.isSuccess) {
    return (
      <AuthCard title="Verified" footer={footer}>
        <SuccessMessage title="Email confirmed">You can now write reviews and see past guest orders.</SuccessMessage>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Verify email" footer={footer}>
      {!token && <p>This link is missing part of its address.</p>}
      {token && verify.isPending && (
        <p role="status" className="flex items-center gap-3 text-muted">
          <Loader2 size={20} className="animate-spin" aria-hidden="true" /> Checking your link…
        </p>
      )}
      {verify.isError && <p role="alert" className="text-error">{verify.error.message}</p>}
    </AuthCard>
  );
}