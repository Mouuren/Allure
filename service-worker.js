const CACHE = 'allure-v12';
const FICHIERS = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/app.js', 'js/ui.js', 'js/supabase.js', 'js/objectifs.js', 'js/onboarding.js', 'js/accueil.js', 'js/etat.js', 'js/exercices.js',
  'js/stats.js', 'js/graph.js', 'js/dashboard.js', 'js/pages.js', 'js/menu.js', 'js/demo.js', 'js/images.js', 'js/course.js',
  'js/generateur.js', 'js/salle.js', 'js/progression.js', 'js/materiel.js', 'js/demarrer.js', 'js/seance.js',
  'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Réseau d'abord (pour avoir le code à jour), cache si hors ligne. Supabase n'est jamais mis en cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('supabase.co')) return;
  e.respondWith(
    fetch(...(new URL(e.request.url).origin === location.origin ? [e.request.url, { cache: 'no-cache' }] : [e.request]))   // contourne le cache HTTP de GitHub Pages
      .then(rep => { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(e.request, copie)); return rep; })
      .catch(() => caches.match(e.request))
  );
});

// Notifications push (branchées à l'étape 7)
self.addEventListener('push', e => {
  const d = e.data?.json() ?? { titre: 'Allure', texte: '' };
  e.waitUntil(self.registration.showNotification(d.titre, { body: d.texte, icon: 'icons/icon-192.png' }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow('./'));
});
