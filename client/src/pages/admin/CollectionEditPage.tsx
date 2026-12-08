import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Search, X } from "lucide-react";
import { StatusPill } from "@/components/admin/StatusPill";
import {
  useCollection,
  useCollectionActions,
} from "@/hooks/useAdminCollections";
import { useAdminProducts } from "@/hooks/useAdminProducts";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { imageSrc } from "@/lib/adminImage";
import { ApiError } from "@/lib/api";
import type { AdminCollectionDetail } from "@/types/admin";

const card = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const input =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base";
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Try again.";

export default function CollectionEditPage() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const collection = useCollection(valid ? id : 0);

  const back = (
    <Link
      to="/admin/collections"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Collections
    </Link>
  );

  if (!valid || collection.isError)
    return (
      <>
        {back}
        <p className="text-muted">Collection not found.</p>
      </>
    );
  if (collection.isPending)
    return (
      <>
        {back}
        <p className="text-muted">Loading…</p>
      </>
    );

  return (
    <>
      {back}
      <Editor key={collection.data.id} collection={collection.data} />
    </>
  );
}

function Editor({ collection }: { collection: AdminCollectionDetail }) {
  const actions = useCollectionActions(collection.id);
  const navigate = useNavigate();
  const [details, setDetails] = useState({
    name: collection.name,
    description: collection.description ?? "",
    isActive: collection.isActive,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy =
    actions.add.isPending ||
    actions.remove.isPending ||
    actions.reorder.isPending;
  const error =
    actions.save.error ??
    actions.add.error ??
    actions.remove.error ??
    actions.reorder.error ??
    actions.destroy.error;

  const move = (from: number, to: number) => {
    const ids = collection.products.map((p) => p.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    actions.reorder.mutate(ids);
  };

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    actions.save.mutate({
      name: details.name.trim(),
      description: details.description.trim(),
      isActive: details.isActive,
    });
  };

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[36px] leading-none uppercase sm:text-[48px]">
            {collection.name}
          </h1>
          <p className="mt-1 font-mono text-sm text-muted">{collection.slug}</p>
          {collection.isActive && (
            <a
              href={`/collections/${collection.slug}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-sm font-semibold underline"
            >
              View page
            </a>
          )}
        </div>
        <StatusPill status={collection.isActive ? "live" : "off"} />
      </header>

      {collection.slug === "new-releases" && (
        <p className="mb-6 rounded-2xl bg-[#fff4d6] p-4 text-sm text-[#7a5200]">
          Running the importer (
          <span className="font-mono">npm run import</span>) rebuilds this
          collection from the newest games, replacing changes made here.
        </p>
      )}

      {error && (
        <p role="alert" className="mb-4 text-sm font-semibold text-[#9b1c1c]">
          {errorText(error)}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* The products, in the order the store shows them */}
        <section className={card}>
          <h2 className="font-semibold">
            Products{" "}
            <span className="font-normal text-muted">
              ({collection.products.length})
            </span>
          </h2>
          {collection.products.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Empty. Add products with the search on the right.
            </p>
          ) : (
            <ol className="mt-3 divide-y divide-line">
              {collection.products.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 text-right font-mono text-xs text-muted">
                    {i + 1}
                  </span>
                  <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f4f8fc]">
                    {p.imageUrl && (
                      <img
                        src={imageSrc(p.imageUrl)}
                        alt=""
                        className="size-full object-contain mix-blend-multiply"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/products/${p.id}`}
                      className="block truncate text-sm font-semibold hover:underline"
                    >
                      {p.name}
                    </Link>
                    {p.status !== "published" && (
                      <p className="text-xs text-[#7a5200]">
                        {p.status}: not shown in the store
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Move ${p.name} up`}
                    disabled={busy || i === 0}
                    onClick={() => move(i, i - 1)}
                    className="grid size-8 place-items-center rounded-full hover:bg-[#f4f8fc] disabled:opacity-30"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${p.name} down`}
                    disabled={busy || i === collection.products.length - 1}
                    onClick={() => move(i, i + 1)}
                    className="grid size-8 place-items-center rounded-full hover:bg-[#f4f8fc] disabled:opacity-30"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    disabled={busy}
                    onClick={() => actions.remove.mutate(p.id)}
                    className="grid size-8 place-items-center rounded-full text-[#9b1c1c] hover:bg-[#ffe8e8] disabled:opacity-30"
                  >
                    <X size={15} />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="grid content-start gap-6">
          <AddProducts
            existing={collection.products.map((p) => p.id)}
            onAdd={(id) => actions.add.mutate(id)}
            busy={busy}
          />

          <form onSubmit={onSave} className={`${card} grid gap-3`}>
            <h2 className="font-semibold">Details</h2>
            <label className="text-sm font-semibold" htmlFor="col-n">
              Name
            </label>
            <input
              id="col-n"
              required
              minLength={2}
              maxLength={80}
              value={details.name}
              onChange={(e) => setDetails({ ...details, name: e.target.value })}
              className={input}
            />
            <label className="text-sm font-semibold" htmlFor="col-d">
              Description{" "}
              <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="col-d"
              rows={3}
              maxLength={300}
              value={details.description}
              onChange={(e) =>
                setDetails({ ...details, description: e.target.value })
              }
              className="rounded-xl border border-line px-3.5 py-2.5 text-base"
            />
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={details.isActive}
                onChange={(e) =>
                  setDetails({ ...details, isActive: e.target.checked })
                }
                className="size-4"
              />
              Switched on
            </label>
            <button
              type="submit"
              disabled={actions.save.isPending}
              className="h-11 rounded-full bg-sky px-5 font-semibold disabled:opacity-60"
            >
              {actions.save.isPending ? "Saving…" : "Save details"}
            </button>
            {actions.save.isSuccess && (
              <p role="status" className="text-sm font-semibold text-[#17663a]">
                Saved.
              </p>
            )}
          </form>

          {!collection.isSystem && (
            <section className={card}>
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">
                    Delete "{collection.name}"? Its products stay; only the
                    grouping goes.
                  </span>
                  <button
                    type="button"
                    disabled={actions.destroy.isPending}
                    onClick={() =>
                      actions.destroy.mutate(undefined, {
                        onSuccess: () =>
                          navigate("/admin/collections", { replace: true }),
                      })
                    }
                    className="h-10 rounded-full bg-[#9b1c1c] px-4 text-sm font-semibold text-white"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-10 rounded-full border border-line px-4 text-sm font-semibold"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="text-sm font-semibold text-[#9b1c1c] hover:underline"
                >
                  Delete collection…
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

// Searches the admin product list and adds with one click
function AddProducts({
  existing,
  onAdd,
  busy,
}: {
  existing: number[];
  onAdd: (id: number) => void;
  busy: boolean;
}) {
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  const results = useAdminProducts({
    q,
    status: "published",
    category: "",
    page: 1,
  });
  const inCollection = new Set(existing);

  return (
    <section className={card}>
      <h2 className="font-semibold">Add products</h2>
      <label className="relative mt-3 block">
        <span className="sr-only">Search published products</span>
        <Search
          size={16}
          className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search published products"
          className={`${input} pl-10`}
        />
      </label>
      {q && (
        <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto">
          {results.data?.data.length === 0 && (
            <li className="py-3 text-sm text-muted">
              No published products match.
            </li>
          )}
          {results.data?.data.map((p) => {
            const added = inCollection.has(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">
                  {p.name}
                </span>
                <button
                  type="button"
                  disabled={added || busy}
                  onClick={() => onAdd(p.id)}
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-line px-3 text-xs font-semibold hover:border-navy disabled:opacity-40"
                >
                  {added ? (
                    "Added"
                  ) : (
                    <>
                      <Plus size={13} /> Add
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
