import { Link, useSearchParams } from 'react-router-dom';
import { AdminTitle } from '@/components/admin/AdminLayout';
import Stars from '@/components/review/Stars';
import { useModerateReview, useStaffReviews, type ReviewStatus } from '@/hooks/useAdminReviews';

const TABS: { status: ReviewStatus; label: string }[] = [
  { status: 'pending', label: 'Waiting' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Rejected' },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function ReviewsPage() {
  const [params, setParams] = useSearchParams();
  const status = (TABS.find((t) => t.status === params.get('status'))?.status ?? 'pending') as ReviewStatus;
  const { data, isPending, isError } = useStaffReviews(status);
  const moderate = useModerateReview();

  return (
    <>
      <AdminTitle
        title="Reviews"
        intro="Reviews from verified buyers. Nothing appears on the store until it's approved here. Oldest first."
      />

      <div role="tablist" aria-label="Review status" className="mb-6 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.status}
            role="tab"
            aria-selected={status === t.status}
            onClick={() => setParams(t.status === 'pending' ? {} : { status: t.status })}
            className={`h-10 rounded-full px-4 text-sm font-semibold ${status === t.status ? 'bg-navy text-ice' : 'bg-white shadow-card hover:bg-ice'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isPending && <p className="text-muted">Loading…</p>}
      {isError && <p className="text-error">Couldn't load reviews. Refresh to try again.</p>}
      {data?.length === 0 && (
        <p className="rounded-card bg-white p-6 text-muted shadow-card">
          {status === 'pending' ? 'Nothing waiting. All caught up.' : 'None yet.'}
        </p>
      )}

      <ul className="space-y-4">
        {data?.map((r) => (
          <li key={r.id} className="rounded-card bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to={`/p/${r.productSlug}`} target="_blank" className="font-semibold underline">
                {r.productName}
              </Link>
              <span className="text-xs text-muted">{when(r.createdAt)}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Stars rating={r.rating} />
              {r.title && <p className="font-semibold">{r.title}</p>}
            </div>
            <p className="mt-2 whitespace-pre-line">{r.body}</p>
            <p className="mt-2 text-xs text-muted">
              {r.author} · {r.email}
            </p>

            {status !== 'approved' && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={moderate.isPending}
                  onClick={() => moderate.mutate({ id: r.id, decision: 'approve' })}
                  className="h-10 rounded-full bg-navy px-4 text-sm font-semibold text-ice disabled:opacity-60"
                >
                  Approve
                </button>
                {status === 'pending' && (
                  <button
                    type="button"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: r.id, decision: 'reject' })}
                    className="h-10 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-60"
                  >
                    Reject
                  </button>
                )}
              </div>
            )}
            {status === 'approved' && (
              <button
                type="button"
                disabled={moderate.isPending}
                onClick={() => moderate.mutate({ id: r.id, decision: 'reject' })}
                className="mt-4 h-10 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-60"
              >
                Take down
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
