import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { NIGERIAN_STATES, PHONE_PATTERN, formatPhone } from '@/lib/nigeria';
import type { Address } from '@/types/account';
import FormError from '@/components/auth/FormError';
import Button from '@/components/ui/Button';
import SelectField from '@/components/ui/SelectField';
import TextField from '@/components/ui/TextField';

const schema = z.object({
  fullName: z.string().trim().min(1, 'Enter the recipient’s name').max(100),
  // Remove spaces and dashes, then check the pattern
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(PHONE_PATTERN, 'Enter a valid Nigerian phone number')),
  line1: z.string().trim().min(1, 'Enter the street address').max(120),
  line2: z.string().trim().max(120),
  city: z.string().trim().min(1, 'Enter the city or town').max(60),
  state: z.string().min(1, 'Choose a state'),
  isDefault: z.boolean(),
});

export type AddressValues = z.infer<typeof schema>;

type AddressFormProps = {
  initial?: Address;
  submitting: boolean;
  error?: string;
  onSubmit: (values: AddressValues) => void;
  onCancel: () => void;
};

export default function AddressForm({ initial, submitting, error, onSubmit, onCancel }: AddressFormProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<AddressValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: initial?.fullName ?? '',
      phone: initial ? formatPhone(initial.phone) : '',
      line1: initial?.line1 ?? '',
      line2: initial?.line2 ?? '',
      city: initial?.city ?? '',
      state: initial?.state ?? '',
      isDefault: initial?.isDefault ?? false,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={`space-y-5 ${error ? 'animate-shake' : ''}`}>
      {error && <FormError message={error} />}
      <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
      <TextField label="Phone" type="tel" autoComplete="tel" placeholder="0803 123 4567" error={errors.phone?.message} {...register('phone')} />
      <TextField label="Address" autoComplete="address-line1" placeholder="12 Admiralty Way" error={errors.line1?.message} {...register('line1')} />
      <TextField label="Apartment, landmark (optional)" autoComplete="address-line2" error={errors.line2?.message} {...register('line2')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="City or town" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
        <SelectField label="State" autoComplete="address-level1" error={errors.state?.message} {...register('state')}>
          <option value="">Choose a state</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </SelectField>
      </div>
      {!initial?.isDefault && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-navy" {...register('isDefault')} />
          Make this my default address
        </label>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={submitting}>Save address</Button>
      </div>
    </form>
  );
}