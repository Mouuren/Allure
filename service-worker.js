const CACHE = 'allure-v22';
const FICHIERS = [
  './', 'index.html', 'manifest.json', 'css/style.css', 'css/theme.css',
  'ds/1.0/ds.js', 'ds/1.0/tokens.css', 'ds/1.0/base.css', 'ds/1.0/composants.css', 'ds/1.0/icones.svg',
  'ds/1.0/polices/inter.woff2', 'css/polices/barlow-400.woff2', 'css/polices/barlow-500.woff2', 'css/polices/barlow-600.woff2',
  'css/polices/barlow-condensed-600-normal.woff2', 'css/polices/barlow-condensed-700-normal.woff2', 'css/polices/barlow-condensed-700-italic.woff2',
  'js/app.js', 'js/ui.js', 'js/supabase.js', 'js/objectifs.js', 'js/onboarding.js', 'js/accueil.js', 'js/etat.js', 'js/exercices.js',
  'js/stats.js', 'js/graph.js', 'js/dashboard.js', 'js/pages.js', 'js/menu.js', 'js/demo.js', 'js/images.js', 'js/course.js',
  'js/generateur.js', 'js/salle.js', 'js/rappels.js', 'js/bilan.js', 'js/minuteur.js', 'js/poids.js', 'js/partage.js', 'js/hors-ligne.js', 'js/progression.js', 'js/materiel.js', 'js/demarrer.js', 'js/seance.js',
  'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(FICHIERS);
    // Images des exercices : mises en cache pour pouvoir s'entraîner sans réseau
    try { const l = await (await fetch('img/ex/liste.json', { cache: 'no-cache' })).json(); await Promise.allSettled(l.map(f => c.add('img/ex/' + f))); } catch { /* pas grave : elles se cacheront à la première vue */ }
  }));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k.startsWith('allure-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Réseau d'abord (pour avoir le code à jour), cache si hors ligne. Supabase n'est jamais mis en cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('supabase.co')) return;
  e.respondWith(
    fetch(...(new URL(e.request.url).origin === location.origin ? [e.request.url, { cache: 'no-cache' }] : [e.request]))   // contourne le cache HTTP de GitHub Pages
      .then(rep => { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(e.request, copie)); return rep; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Notifications push : envoyées par la fonction « rappels » de Supabase
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data?.json() ?? {}; } catch { d = { texte: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre ?? 'Allure', {
    body: d.texte ?? '', icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', tag: d.tag, data: { url: d.url ?? './' },
  }));
});

// Toucher la notification ouvre (ou ramène au premier plan) l'appli
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url ?? './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(liste => {
    const ouverte = liste.find(c => c.url.startsWith(self.registration.scope));
    if (!ouverte) return clients.openWindow(url);
    return ouverte.focus().then(c => c.navigate(url)).catch(() => ouverte);
  }));
});
