// Page affichée → entrée du menu latéral (PC) mise en avant
const MENU = { tableau: 'tableau', accueil: 'accueil', demarrer: 'entrainement', apercu: 'entrainement', historique: 'historique', defis: 'defis', bilan: 'bilan', poids: 'poids', minuteur: 'minuteur', minitest: 'tableau', parametres: 'parametres' };

export function montrer(id) {
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== id);
  // Sur téléphone, l'historique se rattache à « Stats » (pas d'onglet dédié)
  const petit = !matchMedia('(min-width: 900px)').matches;
  const SUR_TELEPHONE = { historique: 'tableau', poids: 'tableau', bilan: 'accueil', minuteur: 'entrainement' };   // pages sans onglet dédié
  const cle = petit && SUR_TELEPHONE[id] ? SUR_TELEPHONE[id] : MENU[id];
  document.body.dataset.menu = cle ?? '';
  document.querySelectorAll('#menu [data-nav]').forEach(b => b.classList.toggle('actif', b.dataset.nav === cle));
  window.scrollTo(0, 0);
}

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const grandEcran = () => matchMedia('(min-width: 900px)').matches;

// Navigation entre pages sans imports circulaires : menu.js enregistre les routes
export const routes = {};
export const aller = (page, ...args) => routes[page]?.(...args);

let minuterieToast;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => { t.hidden = true; }, 3500);
}
