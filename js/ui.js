// Page affichée → entrée du menu latéral (PC) mise en avant
const MENU = { tableau: 'tableau', accueil: 'tableau', demarrer: 'entrainement', apercu: 'entrainement', historique: 'historique', defis: 'defis', minitest: 'tableau', parametres: 'parametres' };

export function montrer(id) {
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== id);
  document.body.dataset.menu = MENU[id] ?? '';
  document.querySelectorAll('#menu [data-nav]').forEach(b => b.classList.toggle('actif', b.dataset.nav === MENU[id]));
  window.scrollTo(0, 0);
}

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const grandEcran = () => matchMedia('(min-width: 900px)').matches;

// Navigation entre pages sans imports circulaires : menu.js enregistre les routes
export const routes = {};
export const aller = (page, ...args) => routes[page]?.(...args);
