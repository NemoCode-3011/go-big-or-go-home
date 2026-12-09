import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Hash, Mail } from "lucide-react";
import { apiPost } from "@/lib/api";
import type { OrderDetail } from "@/types/order";
import FormError from "@/components/auth/FormError";
import OrderDetailView from "@/components/order/OrderDetailView";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { useState } from "react";

const schema = z.object({
  reference: z.string().trim().min(1, "Enter your order reference"),
  email: z.string().trim().email("Enter the email you used at checkout"),
});
type Values = z.infer<typeof schema>;

export default function OrderLookupPage() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });
  const lookup = useMutation({
    mutationFn: (values: Values) =>
      apiPost<{ data: OrderDetail; meta: { accessToken: string } }>(
        "/orders/lookup",
        values,
      ),
  });
  // Remembered so the order can be reloaded after a cancel, without typing it all again
  const [values, setValues] = useState<Values | null>(null);
  const find = (v: Values) => {
    setValues(v);
    lookup.mutate(v);
  };
  return (
    <div className="container-page max-w-3xl py-10 lg:py-14">
      <h1 className="font-display text-section font-black uppercase italic">
        Track an order
      </h1>

      {lookup.isSuccess ? (
        <div className="mt-8">
          <OrderDetailView
            order={lookup.data.data}
            accessToken={lookup.data.meta.accessToken}
            onChanged={() => values && lookup.mutate(values)}
          />
          <Button
            variant="secondary"
            onClick={() => lookup.reset()}
            className="mt-6"
          >
            Look up another order
          </Button>
        </div>
      ) : (
        <>
          <p className="mt-2 text-muted">
            Enter the reference from your confirmation email and the email you
            used.
          </p>
          <form
            onSubmit={handleSubmit(find)}
            noValidate
            className={`mt-8 max-w-md space-y-5 rounded-card bg-white p-6 shadow-card ${lookup.isError ? "animate-shake" : ""}`}
          >
            {lookup.isError && <FormError message={lookup.error.message} />}
            <TextField
              label="Order reference"
              icon={Hash}
              placeholder="GBGH-7K3Q9X"
              autoCapitalize="characters"
              error={errors.reference?.message}
              {...register("reference")}
            />
            <TextField
              label="Email"
              type="email"
              icon={Mail}
              autoComplete="email"
              error={errors.email?.message}
              {...register("email")}
            />
            <Button
              type="submit"
              arrow
              loading={lookup.isPending}
              className="w-full"
            >
              Find my order
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
