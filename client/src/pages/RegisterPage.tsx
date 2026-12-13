import { Navigate, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, Mail, User as UserIcon } from 'lucide-react';
import { apiPost } from '@/lib/api';
import { useMe } from '@/hooks/useAuth';
import type { User } from '@/types/auth';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import PasswordCheck from '@/components/auth/PasswordCheck';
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
  const { register, handleSubmit, control, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const password = useWatch({ control, name: 'password' }) ?? ''; // re-renders as you type, for the live check

  const signUp = useMutation({
    mutationFn: (values: Values) => apiPost<{ data: User }>('/auth/register', values),
    onSuccess: (res) => {
      queryClient.setQueryData(['me'], { data: res.data });
      navigate('/account', { replace: true });
    },
  });

  if (me?.data) return <Navigate to="/account" replace />;

  return (
    <AuthCard title="Join the game" subtitle="Track orders, check out faster and save your setups.">
      <form
        onSubmit={handleSubmit((values) => signUp.mutate(values))}
        noValidate
        className={`space-y-5 ${signUp.isError ? 'animate-shake' : ''}`}
      >
        {signUp.isError && <FormError message={signUp.error.message} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="First name" icon={UserIcon} autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <TextField label="Last name" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <TextField label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <div>
          <TextField label="Password" type="password" icon={Lock} autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          {!errors.password && <PasswordCheck password={password} />}
        </div>
        <Button type="submit" arrow loading={signUp.isPending} className="w-full">Create account</Button>
      </form>
    </AuthCard>
  );
}