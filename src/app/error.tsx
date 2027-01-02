'use client';
// Last-resort fallback for a page-level failure outside a tool (tool
// failures are contained by ToolErrorBoundary and never reach here).
// Without this file Next.js shows its own plain error screen with no
// way back into the site. The header and footer stay in place because
// this renders inside the root layout.
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { isChunkLoadError } from '@/lib/errorLogic';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);

  const chunkFailure = isChunkLoadError(error);
  return (
    <section className="panel tool-fallback" role="alert">
      <h1 className="tool-fallback-heading" tabIndex={-1} ref={headingRef}>
        {chunkFailure ? 'This page did not load fully' : 'Something went wrong'}
      </h1>
      <p className="muted">
        {chunkFailure
          ? 'Part of the page could not be downloaded. This usually means the site was updated while this page was open, or the connection dropped. Reload the page and it should open normally.'
          : 'The page hit a problem and stopped instead of showing something broken. Try again, or go back to the tools list. Nothing you entered was uploaded.'}
      </p>
      <div className="tool-actions">
        {chunkFailure ? (
          <>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reload the page
            </button>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Try again
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={reset}>
              Try again
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
              Reload the page
            </button>
          </>
        )}
        <Link className="btn btn-ghost" href="/tools/">Browse all tools</Link>
        <Link className="btn btn-ghost" href="/">Home</Link>
      </div>
    </section>
  );
}
