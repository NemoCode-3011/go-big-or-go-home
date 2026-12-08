import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useCollections, useCreateCollection } from '@/hooks/useAdminCollections';
import { ApiError } from '@/lib/api';

export default function CollectionsPage() {
  const { data, isPending, isError } = useCollections();
  const create = useCreateCollection();
  const navigate = useNavigate();
  const [name, setName] = useState('');

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ name: name.trim() }, { onSuccess: (saved) => navigate(`/admin/collections/${saved.id}`) });
  };

  return (
    <>
      <AdminTitle title="Collections" intro="Hand-picked groups of products, used by campaigns and the homepage." />

      <form onSubmit={onCreate} className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5 shadow-card">
        <div className="grid min-w-56 flex-1 gap-1">
          <label className="text-sm font-semibold" htmlFor="col-name">New collection</label>
          <input id="col-name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Black Friday picks" className="h-12 w-full rounded-full border border-line px-5 text-base" />
        </div>
        <button type="submit" disabled={create.isPending} className="flex h-12 items-center gap-2 rounded-full bg-sky px-5 font-semibold disabled:opacity-60">
          <Plus size={18} /> {create.isPending ? 'Creating…' : 'Create'}
        </button>
        {create.isError && (
          <p role="alert" className="w-full text-sm font-semibold text-[#9b1c1c]">
            {create.error instanceof ApiError ? create.error.message : 'Something went wrong. Try again.'}
          </p>
        )}
      </form>

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        {isPending ? (
          <p className="p-5 text-muted">Loading collections…</p>
        ) : isError ? (
          <p className="p-5 text-muted">Couldn't load collections. Refresh to try again.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((c) => (
              <li key={c.id}>
                <Link to={`/admin/collections/${c.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f4f8fc]">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-semibold">
                      {c.name}
                      {c.isSystem && <span className="ml-2 rounded-full bg-[#e3efff] px-2 py-0.5 text-xs text-[#1d4ed8]">Homepage</span>}
                    </p>
                    <p className="truncate font-mono text-xs text-muted">{c.slug}</p>
                  </div>
                  <span className="w-28 text-sm text-muted">{c.productCount} {c.productCount === 1 ? 'product' : 'products'}</span>
                  <span className="w-20"><StatusPill status={c.isActive ? 'live' : 'off'} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}