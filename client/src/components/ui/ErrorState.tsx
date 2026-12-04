type ErrorStateProps = {
  message?: string;
  onRetry?: () => void;
};

export default function ErrorState({ message = 'We couldn’t load this. Check your connection and try again.', onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-card border border-line bg-white p-8 text-center">
      <p className="font-semibold">Something went wrong</p>
      <p className="mt-2 text-muted">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-5 inline-flex h-11 items-center rounded-full bg-sky px-6 font-semibold">
          Try again
        </button>
      )}
    </div>
  );
}