// Remove response caches from older releases on shared devices. Do not touch
// owner-scoped IndexedDB saved learning or the current static precache.
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.delete('supabase-api'),
    caches.delete('images-cache'),
    caches.delete('app-navigations'),
  ]));
});
