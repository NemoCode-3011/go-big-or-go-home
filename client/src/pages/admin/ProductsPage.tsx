import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { AdminTitle } from "@/components/admin/AdminLayout";
import { StatusPill } from "@/components/admin/StatusPill";
import { useCan } from "@/hooks/useAdmin";
import {
  useAdminProducts,
  useCreateProduct,
  useProductFormMeta,
} from "@/hooks/useAdminProducts";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { imageSrc } from "@/lib/adminImage";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { AdminProductRow, ProductStatus } from "@/types/admin";

const STATUSES: { value: ProductStatus | ""; label: string }[] = [
  { value: "", label: "Any status" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

const select =
  "h-12 rounded-full border border-line bg-white px-4 font-semibold";

const priceRange = (p: AdminProductRow) => {
  if (p.minPriceKobo === null || p.maxPriceKobo === null) return "—";
  const min = formatMoney(p.minPriceKobo, "NGN");
  return p.minPriceKobo === p.maxPriceKobo
    ? min
    : `${min} – ${formatMoney(p.maxPriceKobo, "NGN")}`;
};

export default function ProductsPage() {
  const can = useCan();
  const meta = useProductFormMeta();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const status = (STATUSES.find((s) => s.value === params.get("status"))
    ?.value ?? "") as ProductStatus | "";
  const category = params.get("category") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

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

  const list = useAdminProducts({ q, status, category, page });
  const pages = list.data
    ? Math.max(1, Math.ceil(list.data.meta.total / list.data.meta.pageSize))
    : 1;
  const [creating, setCreating] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminTitle
          title="Products"
          intro="What's in the store, and how it's sold."
        />
        {can("products.write") && !creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex h-12 items-center gap-2 rounded-full bg-sky px-5 font-semibold"
          >
            <Plus size={18} /> New product
          </button>
        )}
      </div>

      {creating && <NewProduct onClose={() => setCreating(false)} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-60 flex-1 sm:max-w-md">
          <span className="sr-only">Search products</span>
          <Search
            size={18}
            className="absolute top-1/2 left-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or SKU"
            className="h-12 w-full rounded-full border border-line bg-white pr-5 pl-11 text-base"
          />
        </label>
        <label className="sr-only" htmlFor="p-status">
          Status
        </label>
        <select
          id="p-status"
          value={status}
          onChange={(e) =>
            update({ status: e.target.value || null, page: null })
          }
          className={select}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="p-category">
          Category
        </label>
        <select
          id="p-category"
          value={category}
          onChange={(e) =>
            update({ category: e.target.value || null, page: null })
          }
          className={select}
        >
          <option value="">All categories</option>
          {meta.data?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      <section
        className={`mt-6 overflow-hidden rounded-2xl bg-white shadow-card transition-opacity ${list.isFetching && !list.isPending ? "opacity-60" : ""}`}
      >
        {list.isPending ? (
          <p className="p-5 text-muted">Loading products…</p>
        ) : list.isError ? (
          <p className="p-5 text-muted">
            Couldn't load products. Refresh to try again.
          </p>
        ) : list.data.data.length === 0 ? (
          <p className="p-5 text-muted">No products match these filters.</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.data.data.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/admin/products/${p.id}`}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 hover:bg-[#f4f8fc]"
                >
                  <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f4f8fc]">
                    {p.imageUrl && (
                      <img
                        src={imageSrc(p.imageUrl)}
                        alt=""
                        loading="lazy"
                        className="size-full object-contain mix-blend-multiply"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="truncate text-sm text-muted">
                      {p.categoryName}
                      {p.brandName && ` · ${p.brandName}`} · {p.variantCount}{" "}
                      {p.variantCount === 1 ? "variant" : "variants"}
                    </p>
                  </div>
                  <span className="w-44 font-mono text-sm">
                    {priceRange(p)}
                  </span>
                  <span
                    className={`w-20 font-mono text-sm ${p.stock === 0 ? "text-[#9b1c1c]" : ""}`}
                  >
                    {p.stock} in stock
                  </span>
                  <span className="w-24 sm:text-right">
                    <StatusPill status={p.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {list.data && pages > 1 && (
        <nav
          aria-label="Pages"
          className="mt-4 flex items-center justify-between text-sm"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() =>
              update({ page: page - 1 > 1 ? String(page - 1) : null })
            }
            className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => update({ page: String(page + 1) })}
            className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}

// Just a name and a category: the product is created as a draft and the edit page opens
function NewProduct({ onClose }: { onClose: () => void }) {
  const meta = useProductFormMeta();
  const create = useCreateProduct();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { name: name.trim(), categoryId: Number(categoryId) },
      { onSuccess: (id) => navigate(`/admin/products/${id}`) },
    );
  };

  return (
    <form
      onSubmit={onSubmit}
      className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5 shadow-card"
    >
      <div className="grid min-w-56 flex-[2] gap-1">
        <label className="text-sm font-semibold" htmlFor="np-name">
          Product name
        </label>
        <input
          id="np-name"
          autoFocus
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-12 w-full rounded-full border border-line px-5 text-base"
        />
      </div>
      <div className="grid min-w-48 flex-1 gap-1">
        <label className="text-sm font-semibold" htmlFor="np-category">
          Category
        </label>
        <select
          id="np-category"
          required
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={`${select} w-full min-w-0`}
        >
          <option value="" disabled>
            Choose…
          </option>
          {meta.data?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={create.isPending}
          className="h-12 rounded-full bg-sky px-5 font-semibold whitespace-nowrap disabled:opacity-60"
        >
          {create.isPending ? "Creating…" : "Create draft"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-12 rounded-full border border-line px-5 font-semibold"
        >
          Cancel
        </button>
      </div>
      {create.isError && (
        <p role="alert" className="w-full text-sm font-semibold text-[#9b1c1c]">
          {create.error instanceof ApiError
            ? create.error.message
            : "Something went wrong. Try again."}
        </p>
      )}
    </form>
  );
}
