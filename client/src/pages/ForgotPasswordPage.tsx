import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import AuthCard from '@/components/auth/AuthCard';
import FormError from '@/components/auth/FormError';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') });
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const request = useMutation({ mutationFn: (values: Values) => apiPost('/auth/forgot-password', values) });

  return (
    <AuthCard
      title="Forgot password"
      subtitle="We’ll email you a link to reset it."
      footer={<Link to="/login" className="font-semibold underline underline-offset-4">Back to sign in</Link>}
    >
      {request.isSuccess ? (
        <p role="status">
          If an account exists for <strong>{getValues('email')}</strong>, a reset link is on its way. It expires in 1 hour.
        </p>
      ) : (
        <form onSubmit={handleSubmit((values) => request.mutate(values))} noValidate className="space-y-5">
          {request.isError && <FormError message={request.error.message} />}
          <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Button type="submit" loading={request.isPending} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthCard>
  );
}