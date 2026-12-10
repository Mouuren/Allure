import { sb } from './supabase.js';
import { routes, $ } from './ui.js';
import { afficherAccueil } from './accueil.js';
import { afficherTableau } from './dashboard.js';
import { afficherHistorique, afficherDefis, afficherMiniTest, afficherParametres } from './pages.js';
import { ouvrirDemarrer } from './demarrer.js';
import { etat, charger, bloque } from './etat.js';
import { lancerOnboarding } from './onboarding.js';

Object.assign(routes, {
  accueil: afficherAccueil, tableau: afficherTableau, entrainement: ouvrirDemarrer,
  semaine: () => { if (!bloque()) lancerOnboarding(etat.uid, etat.profil, async () => { await charger(etat.uid); afficherAccueil(); }); },
  historique: afficherHistorique, defis: afficherDefis, minitest: afficherMiniTest, parametres: afficherParametres,
});

document.querySelectorAll('#menu [data-nav]').forEach(b => b.onclick = () => routes[b.dataset.nav]());
