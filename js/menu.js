import { sb } from './supabase.js';
import { routes, $ } from './ui.js';
import { afficherAccueil } from './accueil.js';
import { afficherTableau } from './dashboard.js';
import { afficherBilan } from './bilan.js';
import { afficherHistorique, afficherDefis, afficherMiniTest, afficherParametres } from './pages.js';
import { ouvrirDemarrer } from './demarrer.js';
import { afficherPoids } from './poids.js';
import { afficherMinuteur } from './minuteur.js';
import { etat, charger, bloque } from './etat.js';
import { lancerOnboarding } from './onboarding.js';

Object.assign(routes, {
  accueil: afficherAccueil, tableau: afficherTableau, entrainement: ouvrirDemarrer,
  semaine: () => { if (!bloque()) lancerOnboarding(etat.uid, etat.profil, async () => { await charger(etat.uid); afficherAccueil(); }); },
  historique: afficherHistorique, bilan: afficherBilan, defis: afficherDefis, minitest: afficherMiniTest, parametres: afficherParametres, poids: afficherPoids, minuteur: afficherMinuteur,
});

document.querySelectorAll('#menu [data-nav]').forEach(b => b.onclick = () => routes[b.dataset.nav]());
