import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  // refine = a rule that looks at several fields together
  .refine((v) => v.password === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const reset = useMutation({
    mutationFn: (values: Values) => apiPost('/auth/reset-password', { token, password: values.password }),
  });

  const signIn = <Link to="/login" className="font-semibold underline underline-offset-4">Sign in</Link>;

  if (!token) {
    return <AuthCard title="Reset password" footer={signIn}><p>This link is incomplete. Request a new one from the sign-in page.</p></AuthCard>;
  }

  return (
    <AuthCard title="Reset password" subtitle="Choose a new password." footer={signIn}>
      {reset.isSuccess ? (
        <p role="status">Your password has been changed. You’ve been signed out everywhere, so sign in with your new password.</p>
      ) : (
        <form onSubmit={handleSubmit((values) => reset.mutate(values))} noValidate className="space-y-5">
          {reset.isError && <FormError message={reset.error.message} />}
          <TextField label="New password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <TextField label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
          <Button type="submit" loading={reset.isPending} className="w-full">Change password</Button>
        </form>
      )}
    </AuthCard>
  );
}