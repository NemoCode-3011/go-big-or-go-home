import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { formatPhone } from "@/lib/nigeria";
import { useAddresses } from "@/hooks/useAddresses";
import type { Address } from "@/types/account";
import AddressForm from "@/components/account/AddressForm";
import type { AddressValues } from "@/components/account/AddressForm";
import Button from "@/components/ui/Button";
import Drawer from "@/components/ui/Drawer";
import ErrorState from "@/components/ui/ErrorState";

const MAX_ADDRESSES = 10;

export default function AddressesPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useAddresses();
  // null = drawer closed, 'new' = adding, an Address = editing that one
  const [editing, setEditing] = useState<Address | "new" | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["addresses"] });

  const save = useMutation({
    mutationFn: (values: AddressValues) =>
      editing && editing !== "new"
        ? apiPut(`/account/addresses/${editing.id}`, values)
        : apiPost("/account/addresses", values),
    onSuccess: () => {
      refresh();
      setEditing(null);
    },
  });
  const makeDefault = useMutation({
    mutationFn: (id: number) => apiPost(`/account/addresses/${id}/default`),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiDelete(`/account/addresses/${id}`),
    onSuccess: refresh,
  });

  function open(target: Address | "new") {
    save.reset(); // clear any error from last time
    setEditing(target);
  }

  if (isPending)
    return <div className="h-40 animate-pulse rounded-card bg-surface" />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  const addresses = data.data;

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-title font-semibold">Saved addresses</h2>
        {addresses.length < MAX_ADDRESSES && (
          <Button
            variant="secondary"
            onClick={() => open("new")}
            className="h-11"
          >
            <Plus size={18} aria-hidden="true" /> Add
          </Button>
        )}
      </div>

      {addresses.length === 0 ? (
        <div className="mt-6 rounded-card bg-white p-8 text-center shadow-card">
          <p className="font-semibold">Save an address for faster checkout</p>
          <Button onClick={() => open("new")} className="mt-5">
            Add address
          </Button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li
              key={a.id}
              className="flex flex-col rounded-card bg-white p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{a.fullName}</p>
                {a.isDefault && (
                  <span className="rounded-full bg-sky/30 px-2.5 py-0.5 text-xs font-semibold">
                    Default
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-muted">
                {a.line1}
                {a.line2 && <>, {a.line2}</>}
                <br />
                {a.city}, {a.state}
                <br />
                {formatPhone(a.phone)}
              </p>
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-sm font-semibold">
                <button
                  type="button"
                  onClick={() => open(a)}
                  className="min-h-11 underline underline-offset-4"
                >
                  Edit
                </button>
                {!a.isDefault && (
                  <button
                    type="button"
                    onClick={() => makeDefault.mutate(a.id)}
                    className="min-h-11 underline underline-offset-4"
                  >
                    Set as default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Delete this address?"))
                      remove.mutate(a.id);
                  }}
                  className="min-h-11 text-error underline underline-offset-4"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add address" : "Edit address"}
      >
        {editing !== null && (
          <AddressForm
            key={editing === "new" ? "new" : editing.id} // fresh form for each address
            initial={editing === "new" ? undefined : editing}
            submitting={save.isPending}
            error={save.isError ? save.error.message : undefined}
            onSubmit={(values) => save.mutate(values)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Drawer>
    </div>
  );
}
