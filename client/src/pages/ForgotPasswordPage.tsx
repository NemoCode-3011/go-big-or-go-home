import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import Button from '@/components/ui/Button';
import SuccessMessage from '@/components/ui/SuccessMessage';
import TextField from '@/components/ui/TextField';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') });
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const request = useMutation({ mutationFn: (values: Values) => apiPost('/auth/forgot-password', values) });
  const back = <Link to="/login" className="font-semibold text-navy underline underline-offset-4">Back to sign in</Link>;

  if (request.isSuccess) {
    return (
      <AuthCard title="Check your inbox" footer={back}>
        <SuccessMessage title="Link sent">
          If an account exists for <strong className="text-navy">{getValues('email')}</strong>, a reset link is on its way. It expires in 1 hour.
        </SuccessMessage>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot password" subtitle="We’ll email you a link to reset it." footer={back}>
      <form
        onSubmit={handleSubmit((values) => request.mutate(values))}
        noValidate
        className={`space-y-5 ${request.isError ? 'animate-shake' : ''}`}
      >
        {request.isError && <FormError message={request.error.message} />}
        <TextField label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <Button type="submit" arrow loading={request.isPending} className="w-full">Send reset link</Button>
      </form>
    </AuthCard>
  );
}