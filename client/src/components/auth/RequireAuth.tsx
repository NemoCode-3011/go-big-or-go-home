import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useMe } from '@/hooks/useAuth';

// Wraps routes that need a logged-in user. Logged out → login page,
// with ?next= so i come back here afterwards.
export default function RequireAuth() {
  const { data, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <p className="container-page py-20 text-center text-muted">Loading…</p>;

  if (!data?.data) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <Outlet />;
}