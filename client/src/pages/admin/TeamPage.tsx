import { useState, type FormEvent } from 'react';
import { useMe } from '@/hooks/useAuth';
import { useTeam, useTeamActions } from '@/hooks/useAdmin';
import { ApiError } from '@/lib/api';
import { AdminTitle } from '@/components/admin/AdminLayout';
import type { StaffRole } from '@/types/admin';

const ROLES: { value: StaffRole; label: string; description: string }[] = [
  { value: 'owner', label: 'Owner', description: 'Everything, including the team' },
  { value: 'manager', label: 'Manager', description: 'Orders, products, stock, promotions and campaigns' },
  { value: 'support', label: 'Support', description: 'Orders, returns and customer problems' },
];

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

export default function TeamPage() {
  const { data, isPending } = useTeam();
  const { add, changeRole, cancelInvite } = useTeamActions();
  const { data: me } = useMe();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('manager');
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null);

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    add.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail('') });
  };

  const addMessage =
    add.data?.data.status === 'granted' ? 'Done: they have access now and have been emailed.'
      : add.data?.data.status === 'invited' ? "Invite sent. They'll get access once they accept it."
        : add.data?.data.status === 'unchanged' ? 'They already have that role.'
          : null;

  return (
    <>
      <AdminTitle title="Team" intro="Who can use the admin, and what they can do." />

      {/* Add someone */}
      <section className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-semibold">Add a team member</h2>
        <form onSubmit={onAdd} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
          <label className="sr-only" htmlFor="staff-email">Email address</label>
          <input
            id="staff-email"
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-full border border-line px-5 text-base"
          />
          <label className="sr-only" htmlFor="staff-role">Role</label>
          <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className="h-12 rounded-full border border-line bg-white px-4 font-semibold">
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <button type="submit" disabled={add.isPending} className="h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60">
            {add.isPending ? 'Adding…' : 'Add'}
          </button>
        </form>
        <p className="mt-3 text-sm text-muted">{ROLES.find((r) => r.value === role)?.description}</p>
        {addMessage && <p role="status" className="mt-3 text-sm font-semibold text-[#17663a]">{addMessage}</p>}
        {add.isError && <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">{errorText(add.error)}</p>}
      </section>

      {/* Current staff */}
      <section className="mt-6 rounded-2xl bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-semibold">Team members</h2>
        {(changeRole.isError) && <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">{errorText(changeRole.error)}</p>}
        {isPending ? (
          <p className="mt-4 text-sm text-muted">Loading…</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {data?.staff.map((s) => {
              const isMe = me?.data?.id === s.id;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {s.firstName} {s.lastName} {isMe && <span className="ml-1 rounded-full bg-surface px-2 py-0.5 text-xs">You</span>}
                    </p>
                    <p className="truncate text-sm text-muted">{s.email}</p>
                  </div>
                  <label className="sr-only" htmlFor={`role-${s.id}`}>Role for {s.email}</label>
                  <select
                    id={`role-${s.id}`}
                    value={s.role}
                    disabled={changeRole.isPending}
                    onChange={(e) => changeRole.mutate({ userId: s.id, role: e.target.value as StaffRole })}
                    className="h-10 rounded-full border border-line bg-white px-3 text-sm font-semibold"
                  >
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                  {/* Removing takes two clicks, so it can't happen by accident */}
                  {confirmRemove === s.id ? (
                    <span className="flex items-center gap-2 text-sm">
                      <span className="text-muted">Remove access?</span>
                      <button type="button" onClick={() => changeRole.mutate({ userId: s.id, role: 'customer' }, { onSettled: () => setConfirmRemove(null) })} className="h-9 rounded-full bg-[#9b1c1c] px-3 font-semibold text-white">Remove</button>
                      <button type="button" onClick={() => setConfirmRemove(null)} className="h-9 rounded-full border border-line px-3 font-semibold">Keep</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmRemove(s.id)} className="h-10 rounded-full px-3 text-sm font-semibold text-[#9b1c1c] hover:bg-[#ffe8e8]">
                      Remove
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Invites waiting to be accepted */}
      {data && data.invites.length > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-5 shadow-card sm:p-6">
          <h2 className="font-semibold">Waiting to accept</h2>
          <ul className="mt-3 divide-y divide-line">
            {data.invites.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{inv.email}</p>
                  <p className="text-sm text-muted">
                    {ROLES.find((r) => r.value === inv.role)?.label} · expires {new Date(inv.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <button type="button" onClick={() => cancelInvite.mutate(inv.id)} className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy">
                  Cancel invite
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}