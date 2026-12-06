import { useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiGet, apiPost } from '@/lib/api';
import { useMe } from '@/hooks/useAuth';
import type { StaffRole } from '@/types/admin';

type Preview = { email: string; role: StaffRole; hasAccount: boolean };

const ROLE_LABEL: Record<StaffRole, string> = { owner: 'Owner', manager: 'Manager', support: 'Support' };
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
const input = 'h-12 w-full rounded-full border border-line px-5 text-base';

// Opened from the invite email. Works whether they're signed in, have an account, or are brand new.
export default function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const location = useLocation();
  const qc = useQueryClient();
  const { data: me, isPending: mePending } = useMe();
  const user = me?.data ?? null;

  const preview = useQuery({
    queryKey: ['invite', token],
    queryFn: async () => (await apiGet<{ data: Preview }>(`/admin/invites/preview?token=${encodeURIComponent(token)}`)).data,
    enabled: Boolean(token),
    retry: false,
  });

  // After any of these, refresh everything: they're signed in and/or staff now
  const refreshAll = () => qc.invalidateQueries();

  const accept = useMutation({ mutationFn: () => apiPost('/admin/invites/accept', { token }), onSuccess: refreshAll });
  const signup = useMutation({
    mutationFn: (body: { firstName: string; lastName: string; password: string }) => apiPost('/admin/invites/signup', { token, ...body }),
    onSuccess: refreshAll,
  });
  const signOut = useMutation({ mutationFn: () => apiPost('/auth/logout', {}), onSuccess: refreshAll });

  const [form, setForm] = useState({ firstName: '', lastName: '', password: '' });
  const onSignup = (e: FormEvent) => {
    e.preventDefault();
    signup.mutate(form);
  };

  let body;
  if (!token) {
    body = <p>This invite link is incomplete. Open it again from the email.</p>;
  } else if (preview.isPending || mePending) {
    body = <p className="text-muted">Checking your invite…</p>;
  } else if (preview.isError) {
    body = (
      <>
        <h1 className="font-display text-4xl uppercase">Invite expired</h1>
        <p className="mt-3 text-muted">This link has expired or has already been used. Ask the store owner to send a new one.</p>
      </>
    );
  } else if (accept.isSuccess || signup.isSuccess) {
    body = (
      <>
        <h1 className="font-display text-5xl uppercase">You're in</h1>
        <p className="mt-3 text-muted">You now have {ROLE_LABEL[preview.data.role]} access to the admin.</p>
        <Link to="/admin" className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">Go to the admin</Link>
      </>
    );
  } else {
    const { email, role, hasAccount } = preview.data;
    const heading = (
      <>
        <h1 className="font-display text-[44px] leading-[.9] uppercase">Join the team</h1>
        <p className="mt-3 text-muted">You've been invited to GO BIG OR GO HOME as <strong className="text-navy">{ROLE_LABEL[role]}</strong>.</p>
      </>
    );

    if (user && user.email.toLowerCase() === email) {
      // Signed in as the right person: one click
      body = (
        <>
          {heading}
          <button type="button" onClick={() => accept.mutate()} disabled={accept.isPending} className="mt-6 h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60">
            {accept.isPending ? 'Accepting…' : 'Accept invite'}
          </button>
          {accept.isError && <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">{errorText(accept.error)}</p>}
        </>
      );
    } else if (user) {
      // Signed in, but as someone else
      body = (
        <>
          {heading}
          <p className="mt-4">This invite is for <strong>{email}</strong>, but you're signed in as {user.email}.</p>
          <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className="mt-6 h-12 rounded-full border border-line px-6 font-semibold">
            Sign out and continue
          </button>
        </>
      );
    } else if (hasAccount) {
      // Has an account: sign in, come back here, then accept
      body = (
        <>
          {heading}
          <p className="mt-4">You already have an account with <strong>{email}</strong>.</p>
          <Link to="/login" state={{ from: location }} className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
            Sign in to accept
          </Link>
        </>
      );
    } else {
      // Brand new: create the account right here
      body = (
        <>
          {heading}
          <form onSubmit={onSignup} className="mt-6 grid gap-3 text-left">
            <label className="text-sm font-semibold" htmlFor="inv-email">Email</label>
            <input id="inv-email" value={email} readOnly className={`${input} bg-surface text-muted`} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <label className="text-sm font-semibold" htmlFor="inv-first">First name</label>
                <input id="inv-first" required autoComplete="given-name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={input} />
              </div>
              <div className="grid gap-1">
                <label className="text-sm font-semibold" htmlFor="inv-last">Last name</label>
                <input id="inv-last" required autoComplete="family-name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={input} />
              </div>
            </div>
            <label className="text-sm font-semibold" htmlFor="inv-pass">Password</label>
            <input id="inv-pass" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={input} />
            <button type="submit" disabled={signup.isPending} className="mt-2 h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60">
              {signup.isPending ? 'Creating your account…' : 'Create account and join'}
            </button>
            {signup.isError && <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">{errorText(signup.error)}</p>}
          </form>
        </>
      );
    }
  }

  return (
    <div className="container-page grid min-h-[60svh] place-items-center py-16 text-center">
      <div className="w-full max-w-md">{body}</div>
    </div>
  );
}