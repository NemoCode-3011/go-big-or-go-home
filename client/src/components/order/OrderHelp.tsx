import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Camera, X } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { formatDateTime } from '@/lib/orders';
import { useOrderHelpActions, useOrderProblems } from '@/hooks/useOrderHelp';
import type { OrderDetail, OrderProblem, ProblemReason } from '@/types/order';
import Button from '@/components/ui/Button';

const card = 'rounded-card bg-white p-5 shadow-card sm:p-6';
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

export const REASONS: { value: ProblemReason; label: string }[] = [
  { value: 'not_arrived', label: "It hasn't arrived" },
  { value: 'missing_item', label: "Something's missing" },
  { value: 'damaged', label: 'It arrived damaged' },
  { value: 'wrong_item', label: 'I got the wrong item' },
  { value: 'payment', label: 'A payment problem' },
  { value: 'refund', label: 'I want a refund' },
  { value: 'other', label: 'Something else' },
];

type Props = { order: OrderDetail; token?: string; onChanged?: () => void };

// Shown under an order: cancel while it hasn't shipped, and a way to talk to us about it
export default function OrderHelp({ order, token, onChanged }: Props) {
  if (['pending', 'failed', 'abandoned'].includes(order.paymentStatus)) return null; // nothing to help with until it's paid
  const canCancel = order.paymentStatus === 'successful' && order.fulfilmentStatus === 'processing';

  return (
    <>
      {canCancel && <CancelOrder order={order} token={token} onChanged={onChanged} />}
      <Help order={order} token={token} />
    </>
  );
}

function CancelOrder({ order, token, onChanged }: Props) {
  const { cancel } = useOrderHelpActions(order.reference, token, onChanged);
  const [confirming, setConfirming] = useState(false);

  return (
    <section className={card}>
      <h2 className="font-semibold">Changed your mind?</h2>
      <p className="mt-1 text-sm text-muted">
        You can cancel until it ships. We'll refund {formatMoney(order.total, order.currency)} to the way you paid, usually within 5 to 10 working days.
      </p>
      {confirming ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
            className="h-11 rounded-full bg-[#9b1c1c] px-5 font-semibold text-white disabled:opacity-60"
          >
            {cancel.isPending ? 'Cancelling…' : 'Yes, cancel my order'}
          </button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>Keep it</Button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="mt-4 text-sm font-semibold text-error underline">
          Cancel this order
        </button>
      )}
      {cancel.isError && <p role="alert" className="mt-3 text-sm font-semibold text-error">{errorText(cancel.error)}</p>}
    </section>
  );
}

function Help({ order, token }: { order: OrderDetail; token?: string }) {
  const problems = useOrderProblems(order.reference, token);
  const open = problems.data?.find((p) => p.status === 'open');
  const resolved = problems.data?.filter((p) => p.status === 'resolved') ?? [];

  return (
    <section className={card}>
      <h2 className="font-semibold">Need help with this order?</h2>
      {problems.isPending ? (
        <p className="mt-2 text-sm text-muted">Loading…</p>
      ) : open ? (
        <Conversation reference={order.reference} token={token} problem={open} />
      ) : (
        <ReportForm reference={order.reference} token={token} />
      )}

      {resolved.length > 0 && (
        <div className="mt-6 space-y-2 border-t border-line pt-4">
          {resolved.map((p) => (
            <details key={p.id} className="text-sm">
              <summary className="cursor-pointer font-semibold">
                {REASONS.find((r) => r.value === p.reason)?.label} · resolved
              </summary>
              <div className="mt-3">
                <Conversation reference={order.reference} token={token} problem={p} />
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

function ReportForm({ reference, token }: { reference: string; token?: string }) {
  const { report } = useOrderHelpActions(reference, token);
  const [reason, setReason] = useState<ProblemReason>('not_arrived');
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    report.mutate(
      { reason, message: message.trim(), photos },
      { onSuccess: () => { setMessage(''); setPhotos([]); } },
    );
  };

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <div className="grid gap-1">
        <label className="text-sm font-semibold" htmlFor="help-reason">What's wrong?</label>
        <select
          id="help-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value as ProblemReason)}
          className="h-12 rounded-xl border border-line bg-white px-3 text-base"
        >
          {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>
      <div className="grid gap-1">
        <label className="text-sm font-semibold" htmlFor="help-message">Tell us more</label>
        <textarea
          id="help-message"
          required
          minLength={5}
          maxLength={2000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="rounded-xl border border-line px-3.5 py-3 text-base"
        />
      </div>
      <PhotoPicker photos={photos} onChange={setPhotos} />
      <Button type="submit" loading={report.isPending}>Send to support</Button>
      <p className="text-xs text-muted">We'll reply here and by email, usually within one working day.</p>
      {report.isError && <p role="alert" className="text-sm font-semibold text-error">{errorText(report.error)}</p>}
    </form>
  );
}

// The back-and-forth: theirs on the right, ours on the left. Opening it counts as reading it.
function Conversation({ reference, token, problem }: { reference: string; token?: string; problem: OrderProblem }) {
  const { reply, markSeen } = useOrderHelpActions(reference, token);
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  // Replies from us that came in after they last looked
  const isNew = (m: OrderProblem['messages'][number]) =>
    m.author === 'staff' && new Date(m.createdAt) > new Date(problem.seenAt);
  const unread = problem.messages.filter(isNew).length;

  useEffect(() => {
    if (unread > 0) markSeen.mutate(problem.id);
  }, [problem.id, unread]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    reply.mutate(
      { problemId: problem.id, message: message.trim(), photos },
      { onSuccess: () => { setMessage(''); setPhotos([]); } },
    );
  };

  return (
    <div className="mt-3">
      <p className="text-sm text-muted">
        {REASONS.find((r) => r.value === problem.reason)?.label} · {problem.status === 'open' ? "we're on it" : 'resolved'}
      </p>

      <ol className="mt-3 space-y-3">
        {problem.messages.map((m) => (
          <li
            key={m.id}
            className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.author === 'customer' ? 'ml-auto bg-surface' : 'bg-[#e3efff]'} ${
              isNew(m) ? 'ring-2 ring-sky' : ''
            }`}
          >
            <p className="text-xs font-semibold text-muted">
              {m.author === 'customer' ? 'You' : `GO BIG support${m.staffName ? ` · ${m.staffName}` : ''}`} · {formatDateTime(m.createdAt)}
              {isNew(m) && <span className="ml-2 rounded-full bg-sky px-1.5 py-0.5 text-[10px] text-navy uppercase">New</span>}
            </p>
            <p className="mt-1 whitespace-pre-line">{m.body}</p>
            {m.images?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.images.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt={`Attached photo ${i + 1}`} loading="lazy" className="size-20 rounded-lg object-cover" />
                  </a>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>

      <form onSubmit={onSubmit} className="mt-4 space-y-2">
        <label className="sr-only" htmlFor={`reply-${problem.id}`}>Your reply</label>
        <textarea
          id={`reply-${problem.id}`}
          required
          rows={2}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={problem.status === 'open' ? 'Add a message' : 'Reply to reopen this'}
          className="w-full rounded-xl border border-line px-3.5 py-2.5 text-base"
        />
        <PhotoPicker photos={photos} onChange={setPhotos} />
        <Button type="submit" loading={reply.isPending}>Send</Button>
      </form>
      {reply.isError && <p role="alert" className="mt-2 text-sm font-semibold text-error">{errorText(reply.error)}</p>}
    </div>
  );
}

// Pick up to 3 photos, with previews and a remove button on each.
// Listing exact types makes iPhones convert their HEIC photos to JPEG on the way out.
export function PhotoPicker({ photos, onChange }: { photos: File[]; onChange: (photos: File[]) => void }) {
  const previews = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => previews.forEach((src) => URL.revokeObjectURL(src)), [previews]); // free the memory

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {previews.map((src, i) => (
          <div key={src} className="relative size-20 overflow-hidden rounded-xl bg-surface">
            <img src={src} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onChange(photos.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-navy/80 text-white"
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {photos.length < 3 && (
          <label className="grid size-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-muted hover:border-navy">
            <Camera size={22} aria-hidden="true" />
            <span className="sr-only">Add photos</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => {
                onChange([...photos, ...(e.target.files ?? [])].slice(0, 3));
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">Optional: up to 3 photos. Really helpful for damaged or wrong items.</p>
    </div>
  );
}