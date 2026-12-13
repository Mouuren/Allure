import { sb } from './supabase.js';
import { montrer, $, aller } from './ui.js';
import { etat, charger, restaurerSnapshot, effacerSnapshot } from './etat.js';
import { synchroniser, majBandeau } from './hors-ligne.js';
import { lancerOnboarding } from './onboarding.js';
import { afficherAccueil } from './accueil.js';
import './menu.js';
import { chargerDemo } from './demo.js';

const DEMO = new URLSearchParams(location.search).has('demo');

async function demarrer() {
  const page = new URLSearchParams(location.search).get('page');
  if (DEMO) { chargerDemo(); $('bandeau-demo').hidden = false; afficherAccueil(); return page === 'bilan' && aller('bilan'); }
  let session = null;
  try { ({ data: { session } } = await sb.auth.getSession()); } catch { /* réseau coupé */ }
  // Hors ligne, la session peut ne pas pouvoir se renouveler : on ouvre avec les dernières données connues
  if (!session && !navigator.onLine && restaurerSnapshot()) { majBandeau(); afficherAccueil(); if (page === 'bilan') aller('bilan'); return; }
  if (!session) return montrer('auth');

  try { await charger(session.user.id); }
  catch {
    if (restaurerSnapshot()) { majBandeau(); afficherAccueil(); if (page === 'bilan') aller('bilan'); return; }
    $('auth-msg').textContent = 'Connexion impossible : vérifie ta connexion internet.'; return montrer('auth');
  }
  if (!etat.profil) return lancerOnboarding(etat.uid, null, demarrer);
  // Nouvelle semaine → on redemande objectifs et disponibilité
  if (!etat.semaine) return lancerOnboarding(etat.uid, etat.profil, demarrer);
  synchroniser();
  afficherAccueil();
  if (page === 'bilan') aller('bilan');
}

// --- Connexion / inscription ---
let inscription = false;

function basculer(versInscription) {
  inscription = versInscription;
  $('auth-titre').textContent = inscription ? 'Crée ton compte pour commencer.' : 'Content de te revoir.';
  $('auth-valider').textContent = inscription ? 'Créer mon compte' : 'Se connecter';
  $('auth-bascule').textContent = inscription ? 'Déjà un compte ? Se connecter' : 'Pas encore de compte ? Créer un compte';
  $('mdp').autocomplete = inscription ? 'new-password' : 'current-password';
  $('mdp').placeholder = inscription ? 'Mot de passe (6 caractères min.)' : 'Mot de passe';
  $('mdp2').hidden = !inscription;
  $('mdp2').required = inscription;
  $('auth-msg').textContent = '';
}

$('auth-bascule').onclick = () => basculer(!inscription);

$('form-auth').onsubmit = async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('mdp').value;
  $('auth-msg').textContent = '';

  if (!inscription) {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) $('auth-msg').textContent = error.message.includes('confirmed') ? "Confirme d'abord ton e-mail (regarde tes mails)."
      : /fetch|network|url/i.test(error.message) ? "Impossible de joindre Supabase : vérifie l'URL et la clé dans js/supabase.js. (" + error.message + ')'
      : error.message.includes('Invalid login') ? 'E-mail ou mot de passe incorrect.'
      : error.message;
    else demarrer();
    return;
  }

  if (password !== $('mdp2').value) { $('auth-msg').textContent = 'Les mots de passe ne correspondent pas.'; return; }
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: { emailRedirectTo: location.origin + location.pathname },  // le lien du mail ramène ici
  });
  if (error) $('auth-msg').textContent = error.message;
  else if (!data.session) { basculer(false); $('auth-msg').textContent = 'Compte créé ! Clique sur le lien reçu par mail, puis connecte-toi.'; }
  else demarrer();
};

$('btn-deco').onclick = async () => {
  if (DEMO) return (location.search = ''); effacerSnapshot(); await sb.auth.signOut(); montrer('auth'); };

// Retour depuis le lien de confirmation du mail : Supabase ouvre la session tout seul
if (!DEMO) sb.auth.onAuthStateChange(evt => { if (evt === 'SIGNED_IN' && !$('auth').hidden) demarrer(); });

// --- PWA ---
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js');

demarrer();
