// Ads and analytics are OFF by default and only turn on when Ahmed sets
// the build-time env flags (see .env.example). With flags off this file
// renders nothing: no ad script, no analytics, no tracking cookies.
// Before turning either on, update the Privacy page to disclose it.
const adsOn = process.env.NEXT_PUBLIC_ENABLE_ADS === 'true';
const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';
const analyticsOn = process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === 'true';
const analyticsSrc = process.env.NEXT_PUBLIC_ANALYTICS_SRC || '';
const analyticsDomain = process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN || '';

export function AnalyticsScript() {
  if (!analyticsOn || !analyticsSrc) return null;
  return (
    // eslint-disable-next-line @next/next/no-sync-scripts
    <script defer src={analyticsSrc} data-domain={analyticsDomain || undefined} />
  );
}

export function AdSlot({ slot }: { slot?: string }) {
  if (!adsOn || !adsenseClient) return null;
  return (
    <aside className="ad-slot" aria-label="Advertisement">
      <span className="muted">Advertisement</span>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={adsenseClient}
        data-ad-slot={slot || ''}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <script
        async
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
        crossOrigin="anonymous"
      />
    </aside>
  );
}
