import { Outlet } from 'react-router-dom';
import { useAdminMe } from '@/hooks/useAdmin';
import NotFoundPage from '@/pages/NotFoundPage';

// Lets staff into /admin. Anyone else sees the normal 404 page: the admin doesn't
// announce that it exists.
export default function RequireStaff() {
  const me = useAdminMe();
  if (me.isPending) {
    return <div className="grid min-h-svh place-items-center text-muted">Loading…</div>;
  }
  if (me.isError) return <NotFoundPage />;
  return <Outlet />;
}