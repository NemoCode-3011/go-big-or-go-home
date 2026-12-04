// Props type. `message?` — the ? makes it optional.
type AnnouncementBarProps = {
  message?: string; // later this comes from the admin CMS
};

// `= '...'` gives the prop a default value when the caller leaves it out.
export default function AnnouncementBar({
  message = 'Portfolio demo: no real payments are taken and nothing ships.',
}: AnnouncementBarProps) {
  return (
    <div role="note" className="bg-navy px-4 py-2.5 text-center font-mono text-xs text-ice">
      {message}
    </div>
  );
}