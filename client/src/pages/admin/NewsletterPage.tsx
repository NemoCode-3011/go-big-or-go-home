import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { useSubscriberActions, useSubscribers } from '@/hooks/useAdminNewsletter';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ApiError } from '@/lib/api';
import type { SubscriberFilter } from '@/types/admin';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function NewsletterPage() {
  const [params, setParams] = useSearchParams();
  const filter: SubscriberFilter = params.get('filter') === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const update = (changes: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  const [search, setSearch] = useState(q);
  const debounced = useDebouncedValue(search.trim(), 300);
  useEffect(() => {
    if (debounced !== q) update({ q: debounced || null, page: null });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useSubscribers({ filter, q, page });
  const { unsubscribe, remove } = useSubscriberActions();
  const [confirm, setConfirm] = useState<{ id: number; action: 'unsubscribe' | 'delete' } | null>(null);
  const counts = list.data?.meta.counts;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.meta.total / list.data.meta.pageSize)) : 1;
  const error = unsubscribe.error ?? remove.error;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminTitle title="Newsletter" intro={counts ? `${counts.subscribed} subscribed · ${counts.newThisWeek} new this week` : 'Who gets your emails.'} />
        {/* A plain link: the browser downloads the file, signed in with your normal session */}
        <a href="/api/v1/admin/newsletter/export.csv" className="flex h-12 items-center gap-2 rounded-full bg-sky px-5 font-semibold">
          <Download size={18} /> Export CSV
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Subscription status" className="flex gap-2">
          {(['subscribed', 'unsubscribed'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => update({ filter: f === 'subscribed' ? null : f, page: null })}
              className={`flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold capitalize ${filter === f ? 'bg-navy text-ice' : 'bg-white shadow-card hover:bg-ice'}`}
            >
              {f}
              {counts && <span className="font-mono text-xs opacity-70">{counts[f]}</span>}
            </button>
          ))}
        </div>
        <label className="relative min-w-60 flex-1 sm:max-w-md">
          <span className="sr-only">Search emails</span>
          <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Email" className="h-12 w-full rounded-full border border-line bg-white pr-5 pl-11 text-base" />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-[#9b1c1c]">
          {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
        </p>
      )}

      <section className={`mt-6 overflow-hidden rounded-2xl bg-white shadow-card transition-opacity ${list.isFetching && !list.isPending ? 'opacity-60' : ''}`}>
        {list.isPending ? (
          <p className="p-5 text-muted">Loading…</p>
        ) : list.isError ? (
          <p className="p-5 text-muted">Couldn't load subscribers. Refresh to try again.</p>
        ) : list.data.data.length === 0 ? (
          <p className="p-5 text-muted">{q ? `No one matches "${q}".` : filter === 'subscribed' ? 'No subscribers yet.' : 'No one has unsubscribed.'}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
                <span className="min-w-0 flex-1 basis-56 truncate font-medium">{s.email}</span>
                <span className="w-44 text-sm text-muted">
                  {s.unsubscribedAt ? `Left ${day(s.unsubscribedAt)}` : `Joined ${day(s.subscribedAt)}`}
                </span>
                {confirm?.id === s.id ? (
                  <span className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (confirm.action === 'delete' ? remove : unsubscribe).mutate(s.id, { onSettled: () => setConfirm(null) })}
                      className="h-9 rounded-full bg-[#9b1c1c] px-3 text-sm font-semibold text-white"
                    >
                      {confirm.action === 'delete' ? 'Delete for good' : 'Unsubscribe'}
                    </button>
                    <button type="button" onClick={() => setConfirm(null)} className="h-9 rounded-full border border-line px-3 text-sm font-semibold">Cancel</button>
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    {!s.unsubscribedAt && (
                      <button type="button" onClick={() => setConfirm({ id: s.id, action: 'unsubscribe' })} className="h-9 rounded-full px-3 text-sm font-semibold hover:bg-[#f4f8fc]">Unsubscribe</button>
                    )}
                    <button type="button" onClick={() => setConfirm({ id: s.id, action: 'delete' })} className="h-9 rounded-full px-3 text-sm font-semibold text-[#9b1c1c] hover:bg-[#ffe8e8]">Delete</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {list.data && pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => update({ page: page - 1 > 1 ? String(page - 1) : null })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">Previous</button>
          <span className="text-muted">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">Next</button>
        </nav>
      )}
    </>
  );
}