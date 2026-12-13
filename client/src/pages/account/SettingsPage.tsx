import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { apiPatch, apiPost } from '@/lib/api';
import { PHONE_PATTERN, formatPhone } from '@/lib/nigeria';
import { useMe } from '@/hooks/useAuth';
import { useCart } from '@/store/cart';
import type { User } from '@/types/auth';
import FormError from '@/components/auth/FormError';
import PasswordCheck from '@/components/auth/PasswordCheck';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const card = 'rounded-card bg-white p-6 shadow-card';

export default function SettingsPage() {
  const { data } = useMe();
  const user = data?.data;
  if (!user) return null;

  return (
    <div className="space-y-6">
      <ProfileForm user={user} />
      <PasswordForm />
      <DeleteAccount />
    </div>
  );
}

// ---------- Profile ----------

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name').max(50),
  lastName: z.string().trim().min(1, 'Enter your last name').max(50),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().refine((v) => v === '' || PHONE_PATTERN.test(v), 'Enter a valid Nigerian phone number')),
});
type ProfileValues = z.infer<typeof profileSchema>;

function ProfileForm({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ? formatPhone(user.phone) : '',
    },
  });

  const save = useMutation({
    mutationFn: (values: ProfileValues) => apiPatch<{ data: User }>('/account/profile', values),
    onSuccess: (res) => queryClient.setQueryData(['me'], { data: res.data }),
  });

  return (
    <section className={card}>
      <h2 className="text-title font-semibold">Profile</h2>
      <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="mt-5 space-y-5">
        {save.isError && <FormError message={save.error.message} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="First name" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <TextField label="Last name" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <TextField label="Phone (optional)" type="tel" autoComplete="tel" placeholder="0803 123 4567" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Email" value={user.email} readOnly disabled hint="Your email can’t be changed." />
        <div className="flex items-center gap-4">
          <Button type="submit" loading={save.isPending}>Save changes</Button>
          {save.isSuccess && (
            <span role="status" className="flex items-center gap-1.5 text-sm text-success">
              <Check size={16} aria-hidden="true" /> Saved
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

// ---------- Password ----------

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordForm() {
  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
  });
  const newPassword = useWatch({ control, name: 'newPassword' }) ?? '';

  const change = useMutation({
    mutationFn: (v: PasswordValues) =>
      apiPost('/account/password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => reset({ currentPassword: '', newPassword: '', confirm: '' }),
  });

  return (
    <section className={card}>
      <h2 className="text-title font-semibold">Password</h2>
      <p className="mt-1 text-sm text-muted">Changing it signs you out on your other devices.</p>
      <form
        onSubmit={handleSubmit((v) => change.mutate(v))}
        noValidate
        className={`mt-5 space-y-5 ${change.isError ? 'animate-shake' : ''}`}
      >
        {change.isError && <FormError message={change.error.message} />}
        <TextField label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <div>
          <TextField label="New password" type="password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
          {!errors.newPassword && <PasswordCheck password={newPassword} />}
        </div>
        <TextField label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <div className="flex items-center gap-4">
          <Button type="submit" loading={change.isPending}>Change password</Button>
          {change.isSuccess && (
            <span role="status" className="flex items-center gap-1.5 text-sm text-success">
              <Check size={16} aria-hidden="true" /> Password changed
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

// ---------- Delete account ----------

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const remove = useMutation({
    mutationFn: () => apiPost('/account/delete', { password }),
    onSuccess: () => {
      queryClient.setQueryData(['me'], { data: null });
      useCart.getState().clear();
      navigate('/', { replace: true });
    },
  });

  return (
    <section className={`${card} border border-error/30`}>
      <h2 className="text-title font-semibold text-error">Delete account</h2>
      <p className="mt-1 text-sm text-muted">
        This permanently removes your account, saved addresses and saved bag. It can’t be undone.
      </p>
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)} className="mt-5 border-error text-error hover:bg-error hover:text-white">
          Delete my account
        </Button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            remove.mutate();
          }}
          className={`mt-5 space-y-4 ${remove.isError ? 'animate-shake' : ''}`}
        >
          {remove.isError && <FormError message={remove.error.message} />}
          <TextField
            label="Enter your password to confirm"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={remove.isPending} disabled={!password}>
              Permanently delete
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}