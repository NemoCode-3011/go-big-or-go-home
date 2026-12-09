// A small number bubble. Hidden at 0; "9+" past 9 so it never gets wide.
export default function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-[#e11d48] px-1.5 text-[11px] leading-5 font-bold text-white">
      {count > 9 ? '9+' : count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}