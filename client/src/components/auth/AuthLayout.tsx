import { Outlet, useLocation } from 'react-router-dom';
import AuthTabs from './AuthTabs';

// Layout route for all auth pages: the background and card stay mounted,
// and only the form inside (<Outlet />) changes between pages.
export default function AuthLayout() {
  const { pathname } = useLocation();
  const tab = pathname === '/login' ? 'login' : pathname === '/register' ? 'register' : null;

  return (
    <section className="relative isolate flex min-h-[calc(100svh-6rem)] items-center justify-center overflow-hidden bg-navy px-4 py-12 sm:py-16">
      {/* Spotlight background: three blurred lights drifting at different speeds */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 size-[28rem] animate-blob rounded-full bg-sky/35 blur-3xl" />
        <div className="absolute -right-40 -bottom-32 size-[30rem] animate-blob rounded-full bg-lavender/35 blur-3xl [animation-delay:-5s] [animation-direction:reverse]" />
        <div className="absolute top-1/4 right-1/4 size-64 animate-blob rounded-full bg-sky/20 blur-3xl [animation-duration:20s]" />
      </div>

      <div className="w-full max-w-md animate-rise-in rounded-3xl bg-ice p-6 text-navy shadow-[0_30px_80px_rgb(0_0_0/0.35)] sm:p-8">
        {tab && <AuthTabs active={tab} />}
        {/* key={pathname}: new page → new element → the fade-in plays again */}
        <div key={pathname} className="animate-fade-in">
          <Outlet />
        </div>
      </div>
    </section>
  );
}