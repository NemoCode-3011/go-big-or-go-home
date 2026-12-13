import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { StatusPill } from "@/components/admin/StatusPill";
import { useCan } from "@/hooks/useAdmin";
import { useProblem, useProblemActions } from "@/hooks/useAdminProblems";
import { ApiError } from "@/lib/api";
import { PROBLEM_LABELS } from "@/lib/adminLabels";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Try again.";

export default function ProblemDetailPage() {
  const id = Number(useParams().id);
  const { data, isPending, isError } = useProblem(id);
  const { reply, resolve } = useProblemActions(id);
  const can = useCan();
  const [message, setMessage] = useState("");

  const back = (
    <Link
      to="/admin/problems"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Problems
    </Link>
  );

  if (!Number.isInteger(id) || isError)
    return (
      <>
        {back}
        <p className="text-muted">Report not found.</p>
      </>
    );
  if (isPending)
    return (
      <>
        {back}
        <p className="text-muted">Loading…</p>
      </>
    );

  const onSend = (e: FormEvent) => {
    e.preventDefault();
    reply.mutate(message.trim(), { onSuccess: () => setMessage("") });
  };

  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[36px] leading-none uppercase sm:text-[48px]">
            {PROBLEM_LABELS[data.reason] ?? data.reason}
          </h1>
          <p className="mt-2 text-muted">
            <Link
              to={`/admin/orders/${data.orderReference}`}
              className="font-mono hover:underline"
            >
              {data.orderReference}
            </Link>
            {" · "}
            {data.customerName} · {data.email}
          </p>
        </div>
        <StatusPill status={data.status} />
      </header>

      <section className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
        {/* The customer on the left, staff on the right */}
        <ol className="space-y-3">
          {data.messages.map((m) => (
            <li
              key={m.id}
              className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.author === "staff" ? "ml-auto bg-[#e3efff]" : "bg-[#f4f8fc]"}`}
            >
              <p className="text-xs font-semibold text-muted">
                {m.author === "staff"
                  ? (m.staffName ?? "Staff")
                  : data.customerName}{" "}
                · {when(m.createdAt)}
              </p>
              <p className="mt-1 whitespace-pre-line">{m.body}</p>

              {/* Photos the customer attached: tap to open full size */}
              {m.images?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.images.map((src, i) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer">
                      <img
                        src={src}
                        alt={`Customer photo ${i + 1}`}
                        loading="lazy"
                        className="size-24 rounded-lg object-cover hover:opacity-90"
                      />
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>

        {can("orders.write") && (
          <form
            onSubmit={onSend}
            className="mt-5 grid gap-3 border-t border-line pt-5"
          >
            <label className="text-sm font-semibold" htmlFor="staff-reply">
              Reply{" "}
              <span className="font-normal text-muted">
                (the customer gets it by email too)
              </span>
            </label>
            <textarea
              id="staff-reply"
              required
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded-xl border border-line px-3.5 py-3 text-base"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={reply.isPending}
                className="h-11 rounded-full bg-sky px-5 font-semibold disabled:opacity-60"
              >
                {reply.isPending ? "Sending…" : "Send reply"}
              </button>
              {data.status === "open" && (
                <button
                  type="button"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate()}
                  className="h-11 rounded-full border border-line px-5 font-semibold hover:border-navy disabled:opacity-60"
                >
                  {resolve.isPending ? "Saving…" : "Mark resolved"}
                </button>
              )}
            </div>
            {(reply.isError || resolve.isError) && (
              <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">
                {errorText(reply.error ?? resolve.error)}
              </p>
            )}
          </form>
        )}
      </section>

      <p className="mt-3 text-sm text-muted">
        If the customer replies after it's resolved, it reopens here
        automatically.
      </p>
    </>
  );
}
