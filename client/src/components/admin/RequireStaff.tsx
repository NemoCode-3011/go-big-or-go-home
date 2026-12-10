import { lazy, Suspense } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useMe } from '@/hooks/useAuth';
import { useAdminMe } from '@/hooks/useAdmin';

const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

export default function RequireStaff() {
  const location = useLocation();
  const { data: me, isPending: mePending } = useMe();
  const signedIn = Boolean(me?.data);
  const admin = useAdminMe();

  if (mePending || (signedIn && admin.isPending)) {
    return <div className="grid min-h-svh place-items-center text-muted">Loading…</div>;
  }
  if (!signedIn) return <Navigate to="/admin/login" state={{ from: location }} replace />;
  if (admin.isError) return <Suspense fallback={null}><NotFoundPage /></Suspense>;
  return <Outlet />;
}