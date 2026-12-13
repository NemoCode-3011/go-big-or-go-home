import { Link, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import PasswordCheck from '@/components/auth/PasswordCheck';
import Button from '@/components/ui/Button';
import SuccessMessage from '@/components/ui/SuccessMessage';
import TextField from '@/components/ui/TextField';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const { register, handleSubmit, control, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const password = useWatch({ control, name: 'password' }) ?? '';
  const reset = useMutation({
    mutationFn: (values: Values) => apiPost('/auth/reset-password', { token, password: values.password }),
  });

  const signIn = <Link to="/login" className="font-semibold text-navy underline underline-offset-4">Go to sign in</Link>;

  if (!token) {
    return (
      <AuthCard title="Link incomplete" footer={signIn}>
        <p>This reset link is missing part of its address. Request a new one from the sign-in page.</p>
      </AuthCard>
    );
  }

  if (reset.isSuccess) {
    return (
      <AuthCard title="All set" footer={signIn}>
        <SuccessMessage title="Password changed">
          You’ve been signed out on every device. Sign in with your new password.
        </SuccessMessage>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="New password" subtitle="Choose a password you haven’t used here before." footer={signIn}>
      <form
        onSubmit={handleSubmit((values) => reset.mutate(values))}
        noValidate
        className={`space-y-5 ${reset.isError ? 'animate-shake' : ''}`}
      >
        {reset.isError && <FormError message={reset.error.message} />}
        <div>
          <TextField label="New password" type="password" icon={Lock} autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          {!errors.password && <PasswordCheck password={password} />}
        </div>
        <TextField label="Confirm password" type="password" icon={Lock} autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" arrow loading={reset.isPending} className="w-full">Change password</Button>
      </form>
    </AuthCard>
  );
}