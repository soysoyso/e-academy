const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim() || '';
const enabled = /^G-[A-Z0-9]+$/.test(measurementId);
let lastPageLocation = '';

if (enabled && typeof window !== 'undefined') {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  // The app navigates with hash routes, so it sends each page view itself.
  window.gtag('config', measurementId, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(script);
}

export function trackPageView(route, title) {
  if (!enabled) return;
  const pageLocation = `${location.origin}${location.pathname}${location.search}${route === 'U01' ? '' : `#${route}`}`;
  // Enhanced Measurement already records the initial page load. Only virtual
  // route changes need a manual page_view, otherwise the home view is doubled.
  if (!lastPageLocation) {
    lastPageLocation = pageLocation;
    return;
  }
  if (pageLocation === lastPageLocation) return;

  // On the first view, GA4 reads the browser's external referrer itself.
  const pageReferrer = lastPageLocation;
  window.gtag('event', 'page_view', {
    page_title: `PANGRAMON | ${title}`,
    page_location: pageLocation,
    ...(pageReferrer ? { page_referrer: pageReferrer } : {}),
  });
  lastPageLocation = pageLocation;
}

export function trackApplication(type) {
  if (!enabled) return;
  // Never include the applicant's name, phone, note, or receipt number in GA4.
  window.gtag('event', 'generate_lead', { lead_type: type });
}
