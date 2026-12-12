import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

// Chrome/Edge, Safari and Firefox each word a failed page download differently
function isStaleFileError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message);
}

type RouteErrorProps = { fullPage?: boolean };

// Shown instead of React Router's default screen whenever a page fails.
// fullPage: used where the header and footer are gone too, so it fills the screen itself.
export default function RouteError({ fullPage = false }: RouteErrorProps) {
  const error = useRouteError();

  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const stale = isStaleFileError(error);

  const content = notFound
    ? { big: '404', title: 'This page left the game.', text: 'The link may be broken, or the page has moved.' }
    : stale
      ? { big: 'UPDATE', title: 'A new version of the store just went live.', text: 'Reload the page to get it. Your bag is saved.' }
      : { big: 'OOPS', title: 'Something broke on our side.', text: 'Try again in a moment. If it keeps happening, come back a little later.' };

  // Only developers see the real error, never customers
  if (import.meta.env.DEV && !notFound) console.error(error);

  return (
    <section className={`container-page section-space text-center ${fullPage ? 'grid min-h-svh place-content-center' : ''}`}>
      <p className="font-display text-[clamp(5rem,20vw,12rem)] leading-none font-black italic">{content.big}</p>
      <h1 className="mt-2 text-title font-semibold">{content.title}</h1>
      <p className="mt-3 text-muted">{content.text}</p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {!notFound && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold"
          >
            {stale ? 'Reload page' : 'Try again'}
          </button>
        )}
        {/* A full page load, not a router link, so a broken screen can't carry over */}
        <a
          href="/"
          className={`inline-flex h-12 items-center rounded-full px-6 font-semibold ${notFound ? 'bg-sky' : 'border border-line'}`}
        >
          Back to home
        </a>
      </div>

      {import.meta.env.DEV && !notFound && error instanceof Error && (
        <pre className="mx-auto mt-8 max-w-2xl overflow-auto rounded-xl bg-surface p-4 text-left text-xs">{error.message}</pre>
      )}
    </section>
  );
}