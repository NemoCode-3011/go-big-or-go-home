import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { apiPost } from "@/lib/api";
import { formatPhone } from "@/lib/nigeria";
import { useMe } from "@/hooks/useAuth";
import { useAddresses } from "@/hooks/useAddresses";
import Button from "@/components/ui/Button";

const card = "rounded-card bg-white p-6 shadow-card";

export default function OverviewPage() {
  const { data } = useMe();
  const { data: addresses } = useAddresses();
  const resend = useMutation({
    mutationFn: () => apiPost("/auth/resend-verification"),
  });
  const user = data?.data;
  if (!user) return null;

  const defaultAddress = addresses?.data.find((a) => a.isDefault);

  return (
    <div className="space-y-6">
      <section className={card}>
        <p className="text-title font-semibold">Hi, {user.firstName}</p>
        <p className="mt-1 text-muted">{user.email}</p>
      </section>

      {!user.emailVerified && (
        <section className={card}>
          <p className="font-semibold">Please verify your email</p>
          <p className="mt-1 text-sm text-muted">
            We sent a link to {user.email}. Verifying lets you write reviews and
            see past guest orders.
          </p>
          {resend.isSuccess ? (
            <p role="status" className="mt-3 text-sm text-success">
              Sent. Check your inbox.
            </p>
          ) : (
            <Button
              variant="secondary"
              loading={resend.isPending}
              onClick={() => resend.mutate()}
              className="mt-4"
            >
              Resend link
            </Button>
          )}
          {resend.isError && (
            <p role="alert" className="mt-2 text-sm text-error">
              {resend.error.message}
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">Default address</h2>
          {defaultAddress ? (
            <p className="mt-2 text-sm text-muted">
              {defaultAddress.fullName}
              <br />
              {defaultAddress.line1}, {defaultAddress.city},{" "}
              {defaultAddress.state}
              <br />
              {formatPhone(defaultAddress.phone)}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">No address saved yet.</p>
          )}
          <Link
            to="/account/addresses"
            className="mt-4 inline-block text-sm font-semibold underline underline-offset-4"
          >
            Manage addresses
          </Link>
        </section>

        <section className={card}>
          <h2 className="font-semibold">Orders</h2>
          <p className="mt-2 text-sm text-muted">
            Track deliveries and see your past orders.
          </p>
          <Link
            to="/account/orders"
            className="mt-4 inline-block text-sm font-semibold underline underline-offset-4"
          >
            View your orders
          </Link>
        </section>
      </div>
    </div>
  );
}
