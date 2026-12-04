/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope;

const API_CACHE_NAME = 'api-get';

const ALLOWED_API_PATHS = new Set([
  '/api/me',
  '/api/members',
  '/api/membership-plans',
  '/api/branches',
  '/api/settings',
  '/api/attendance/today-stats',
  '/api/member-portal/profile',
  '/api/member-portal/fitness-today',
]);

async function shortTokenHash(token: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(token);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0;
  for (let i = 0; i < token.length; i++) {
    h = ((h << 5) - h + token.charCodeAt(i)) | 0;
  }
  return String(h >>> 0);
}

precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

// SPA offline navigation fallback (never intercept /api/*)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//],
  })
);

// Per-user runtime GET cache ONLY for explicitly safe endpoints
registerRoute(
  ({ request, url }) => {
    if (request.method !== 'GET') return false;
    if (!ALLOWED_API_PATHS.has(url.pathname)) return false;
    return request.headers.has('authorization');
  },
  new NetworkFirst({
    cacheName: API_CACHE_NAME,
    networkTimeoutSeconds: 4,
    plugins: [
      {
        cacheKeyWillBeUsed: async ({ request }) => {
          const auth = request.headers.get('authorization');
          if (!auth) return request;
          const u = new URL(request.url);
          u.searchParams.set('__sw_u', await shortTokenHash(auth));
          const branch = request.headers.get('x-branch-id');
          const locale = request.headers.get('x-locale');
          if (branch) u.searchParams.set('__sw_b', branch);
          if (locale) u.searchParams.set('__sw_l', locale);
          return u.toString();
        },
        cacheWillUpdate: async ({ request, response }) => {
          if (!response || response.status !== 200) return null;
          if (!request.headers.get('authorization')) return null;
          return response;
        },
      },
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 24 * 60 * 60,
      }),
    ],
  })
);

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if (type === 'SKIP_WAITING') {
    void self.skipWaiting();
  } else if (type === 'CLEAR_USER_CACHE') {
    event.waitUntil(caches.delete(API_CACHE_NAME));
  }
});
