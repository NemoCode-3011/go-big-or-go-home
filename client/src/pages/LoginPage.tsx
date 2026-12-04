import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { useMe } from '@/hooks/useAuth';
import type { User } from '@/types/auth';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMe();

  // Only allow local paths in ?next=, so nobody can send users to another site after login
  const raw = params.get('next');
  const next = raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';

  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });

  const login = useMutation({
    mutationFn: (values: Values) => apiPost<{ data: User }>('/auth/login', values),
    onSuccess: (res) => {
      queryClient.setQueryData(['me'], { data: res.data });
      navigate(next, { replace: true });
    },
  });

  if (me?.data) return <Navigate to={next} replace />;

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your account."
      footer={<>New here? <Link to="/register" className="font-semibold underline underline-offset-4">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit((values) => login.mutate(values))} noValidate className="space-y-5">
        {login.isError && <FormError message={login.error.message} />}
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <p className="text-right text-sm">
          <Link to="/forgot-password" className="underline underline-offset-4">Forgot password?</Link>
        </p>
        <Button type="submit" loading={login.isPending} className="w-full">Sign in</Button>
      </form>
    </AuthCard>
  );
}