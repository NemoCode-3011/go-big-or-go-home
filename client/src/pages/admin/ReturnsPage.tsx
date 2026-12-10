import { Link, useSearchParams } from 'react-router-dom';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useReturns } from '@/hooks/useAdminReturns';
import type { ReturnTab } from '@/types/admin';

export const RETURN_LABELS: Record<string, string> = {
  changed_mind: 'Changed their mind',
  damaged: 'Arrived damaged',
  wrong_item: 'Wrong item',
  not_as_described: 'Not as described',
  faulty: 'Faulty',
};

const TABS: { value: ReturnTab; label: string }[] = [
  { value: 'requested', label: 'To decide' },
  { value: 'approved', label: 'On their way back' },
  { value: 'received', label: 'To refund' },
  { value: 'closed', label: 'Closed' },
];

const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

export default function ReturnsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('status'))?.value ?? 'requested';
  const { data, isPending } = useReturns(tab);

  return (
    <>
      <AdminTitle title="Returns" intro="Decide, wait for the parcel, check it, refund." />
      <div role="tablist" aria-label="Return stage" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <button key={t.value} role="tab" aria-selected={tab === t.value} onClick={() => setParams(t.value === 'requested' ? {} : { status: t.value })}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${tab === t.value ? 'bg-navy text-ice' : 'bg-white shadow-card hover:bg-ice'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        {isPending ? (
          <p className="p-5 text-muted">Loading…</p>
        ) : !data?.length ? (
          <p className="p-5 text-muted">Nothing here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((r) => (
              <li key={r.id}>
                <Link to={`/admin/returns/${r.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f4f8fc]">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold">{RETURN_LABELS[r.reason] ?? r.reason}</p>
                    <p className="truncate text-sm text-muted"><span className="font-mono">{r.orderReference}</span> · {r.customerName}</p>
                  </div>
                  <span className="text-sm text-muted">{r.itemCount} {r.itemCount === 1 ? 'item' : 'items'} · {day(r.updatedAt)}</span>
                  <StatusPill status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}