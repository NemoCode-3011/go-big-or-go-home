import { Link, useSearchParams } from 'react-router-dom';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { useProblems } from '@/hooks/useAdminProblems';

// Shared with ProblemDetailPage, so both say the same thing
export const PROBLEM_LABELS: Record<string, string> = {
  not_arrived: "Hasn't arrived",
  missing_item: 'Something missing',
  damaged: 'Arrived damaged',
  wrong_item: 'Wrong item',
  payment: 'Payment problem',
  refund: 'Wants a refund',
  other: 'Something else',
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function ProblemsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') === 'resolved' ? 'resolved' : 'open';
  const { data, isPending, isError } = useProblems(status);

  return (
    <>
      <AdminTitle title="Problems" intro="Customers who need help with an order. Oldest first, so nobody waits longest." />

      <div role="tablist" aria-label="Problem status" className="mb-6 flex gap-2">
        {(['open', 'resolved'] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={status === s}
            onClick={() => setParams(s === 'open' ? {} : { status: s })}
            className={`h-10 rounded-full px-4 text-sm font-semibold capitalize ${status === s ? 'bg-navy text-ice' : 'bg-white shadow-card hover:bg-ice'}`}
          >
            {s}
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        {isPending ? (
          <p className="p-5 text-muted">Loading…</p>
        ) : isError ? (
          <p className="p-5 text-muted">Couldn't load problems. Refresh to try again.</p>
        ) : data.length === 0 ? (
          <p className="p-5 text-muted">{status === 'open' ? 'No open problems. All caught up.' : 'Nothing resolved yet.'}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/problems/${p.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f4f8fc]">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold">{PROBLEM_LABELS[p.reason] ?? p.reason}</p>
                    <p className="truncate text-sm text-muted">
                      <span className="font-mono">{p.orderReference}</span> · {p.customerName}
                    </p>
                  </div>
                  <span className="text-sm text-muted">
                    {p.messageCount} {p.messageCount === 1 ? 'message' : 'messages'} · {when(p.updatedAt)}
                  </span>
                  {p.status === 'open' && p.needsReply && (
                    <span className="rounded-full bg-[#fff4d6] px-2.5 py-1 text-xs font-semibold text-[#7a5200]">Needs a reply</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}