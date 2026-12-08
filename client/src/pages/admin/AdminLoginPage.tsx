import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, type Location } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Logo from '@/components/layout/Logo';
import { useAdminMe } from '@/hooks/useAdmin';
import { ApiError, apiGet, apiPost } from '@/lib/api';

const input = 'h-12 w-full rounded-full border border-line px-5 text-base';

// The staff front door. Same accounts and login API as the store; the role decides what's inside.
export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from;
  const goTo = from ? `${from.pathname}${from.search}` : '/admin';

  const qc = useQueryClient();
  const admin = useAdminMe();
  const [form, setForm] = useState({ email: '', password: '' });
  const [notStaff, setNotStaff] = useState(false);

  const login = useMutation({
    mutationFn: async () => {
      await apiPost('/auth/login', form);
      await qc.invalidateQueries(); // everything should now see the signed-in user
      // Signed in, but are they staff? /admin/me answers that
      return apiGet('/admin/me').then(() => true, () => false);
    },
    onSuccess: (isStaff) => (isStaff ? navigate(goTo, { replace: true }) : setNotStaff(true)),
  });

  // Already signed in as staff: skip the form
  if (admin.isSuccess) return <Navigate to={goTo} replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setNotStaff(false);
    login.mutate();
  };

  return (
    <div className="grid min-h-svh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo onDark /></div>

        <form onSubmit={onSubmit} className="grid gap-3 rounded-3xl bg-white p-6 shadow-card sm:p-8">
          <h1 className="font-display text-4xl leading-none uppercase">Staff sign in</h1>
          <p className="mb-2 text-sm text-muted">For the store team. Shopping? <Link to="/login" className="font-semibold underline">Sign in here</Link>.</p>

          <label className="text-sm font-semibold" htmlFor="admin-email">Email</label>
          <input id="admin-email" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />

          <label className="text-sm font-semibold" htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={input} />

          <button type="submit" disabled={login.isPending} className="mt-2 h-12 rounded-full bg-sky font-semibold disabled:opacity-60">
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>

          {login.isError && (
            <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">
              {login.error instanceof ApiError ? login.error.message : 'Something went wrong. Try again.'}
            </p>
          )}
          {notStaff && (
            <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">
              This account doesn't have admin access. If you were invited, open the link in your invite email.
            </p>
          )}

          <Link to="/forgot-password" className="mt-1 text-center text-sm font-semibold text-muted hover:text-navy">Forgot your password?</Link>
        </form>
      </div>
    </div>
  );
}