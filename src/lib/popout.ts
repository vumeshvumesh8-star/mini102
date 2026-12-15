/**
 * Helpers for opening any ClarionBI feature route in a focused pop-out browser window
 * (`?popout=1`) and computing clean return URLs back to the full workspace.
 */

export function buildFeaturePopoutUrl(pathWithSearch?: string): string {
  const target =
    pathWithSearch && pathWithSearch.trim().length > 0
      ? pathWithSearch
      : `${window.location.pathname}${window.location.search}`;
  const url = new URL(target, window.location.origin);
  url.searchParams.set('popout', '1');
  return url.toString();
}

export function buildWorkspaceReturnPath(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete('popout');
  const nextSearch = params.toString();
  return nextSearch ? `${pathname}?${nextSearch}` : pathname;
}

export function openFeaturePopoutWindow(
  pathWithSearch?: string,
  windowKey = 'clarionbi_popout'
): boolean {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return false;
  }
  const targetUrl = buildFeaturePopoutUrl(pathWithSearch);
  const safeName = windowKey.replace(/[^a-zA-Z0-9_]/g, '_');
  const popup = window.open(
    targetUrl,
    safeName,
    'noopener,noreferrer,width=1366,height=860,resizable=yes,scrollbars=yes'
  );
  return Boolean(popup);
}
