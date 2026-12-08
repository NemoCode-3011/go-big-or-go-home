import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useCampaigns, useToggleCampaign } from '@/hooks/useAdminCampaigns';
import { ApiError } from '@/lib/api';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function CampaignsPage() {
  const { data, isPending, isError } = useCampaigns();
  const toggle = useToggleCampaign();

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminTitle title="Campaigns" intro="The homepage banner and the bar at the top of every page." />
        <Link to="/admin/campaigns/new" className="flex h-12 items-center gap-2 rounded-full bg-sky px-5 font-semibold">
          <Plus size={18} /> New campaign
        </Link>
      </div>

      {toggle.isError && (
        <p role="alert" className="mb-4 text-sm font-semibold text-[#9b1c1c]">
          {toggle.error instanceof ApiError ? toggle.error.message : 'Something went wrong. Try again.'}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        {isPending ? (
          <p className="p-5 text-muted">Loading campaigns…</p>
        ) : isError ? (
          <p className="p-5 text-muted">Couldn't load campaigns. Refresh to try again.</p>
        ) : data.length === 0 ? (
          <p className="p-5 text-muted">No campaigns yet. Until there is one, the homepage shows this week's deals automatically.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
                <Link to={`/admin/campaigns/${c.id}`} className="min-w-0 flex-1 basis-56 hover:underline">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-sm text-muted">{c.headline}</p>
                </Link>
                <span className="w-56 text-sm text-muted">{day(c.startsAt)} – {day(c.endsAt)}</span>
                <span className="w-24"><StatusPill status={c.state} /></span>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={c.isActive} disabled={toggle.isPending} onChange={(e) => toggle.mutate({ id: c.id, isActive: e.target.checked })} className="size-4" />
                  On
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}