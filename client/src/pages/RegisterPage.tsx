import { Link, Navigate, useNavigate } from 'react-router-dom';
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
  firstName: z.string().trim().min(1, 'Enter your first name'),
  lastName: z.string().trim().min(1, 'Enter your last name'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters'),
});
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });

  const signUp = useMutation({
    mutationFn: (values: Values) => apiPost<{ data: User }>('/auth/register', values),
    onSuccess: (res) => {
      queryClient.setQueryData(['me'], { data: res.data });
      navigate('/account', { replace: true });
    },
  });

  if (me?.data) return <Navigate to="/account" replace />;

  return (
    <AuthCard
      title="Join the game"
      subtitle="Create an account to track orders and save your details."
      footer={<>Already have an account? <Link to="/login" className="font-semibold underline underline-offset-4">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit((values) => signUp.mutate(values))} noValidate className="space-y-5">
        {signUp.isError && <FormError message={signUp.error.message} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="First name" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <TextField label="Last name" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" loading={signUp.isPending} className="w-full">Create account</Button>
      </form>
    </AuthCard>
  );
}