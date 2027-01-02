// Pure helpers for deciding what a visitor is told when something fails.
// Kept free of React and browser APIs so the logic tests can cover it.

/**
 * True when a failure looks like a code chunk that could not be loaded,
 * rather than a bug inside a tool. This happens after a new deploy when
 * a browser still holds the previous page, or when a tool page is opened
 * offline before its program files were ever downloaded. The fix that
 * actually works then is reloading the page, not retrying the tool, so
 * the fallback copy says so plainly.
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  const name = typeof error === 'object' && error !== null && 'name' in error
    ? String(error.name || '')
    : '';
  const message = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : '';
  if (name === 'ChunkLoadError') return true;
  return /loading chunk [\w-]+ failed/i.test(message)
    || /failed to fetch dynamically imported module/i.test(message)
    || /error loading dynamically imported module/i.test(message)
    || /importing a module script failed/i.test(message);
}

/** Plain-English fallback copy for a tool that failed to load or run. */
export function toolFailureCopy(error) {
  if (isChunkLoadError(error)) {
    return {
      heading: 'This tool did not load',
      body: 'Part of the tool could not be downloaded. This usually means the site was updated while this page was open, or the connection dropped before the tool finished loading. Reload the page and it should open normally. Nothing you entered was uploaded.',
      reloadFirst: true,
    };
  }
  return {
    heading: 'This tool hit a problem',
    body: 'Something went wrong inside the tool, so it stopped instead of showing a wrong result. Try again, and if it keeps happening reload the page. Nothing you entered was uploaded, but you may need to enter it again.',
    reloadFirst: false,
  };
}
