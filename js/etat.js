import { sb, lundi } from './supabase.js';

// Données de l'utilisateur chargées en mémoire
export const etat = {
  uid: null, profil: null, semaine: null, materiel: [], progression: {},
  seances: [], exos: [], semaines: [], tests: [], defis: [], charges: [], poids: [], demo: false,
};

// En mode démo, rien n'est écrit dans la base
// hors = true : l'action a besoin du réseau et est refusée hors ligne
export function bloque(hors = true) {
  if (etat.demo) alert("Mode démo : rien n'est enregistré.");
  else if (hors && !navigator.onLine) { alert('Pas de connexion : cette action demande internet.'); return true; }
  return etat.demo;
}

// Dernières données connues, pour ouvrir l'appli sans réseau
const CLE_SNAP = 'allure-snap';
const CHAMPS = ['uid', 'profil', 'semaine', 'materiel', 'progression', 'seances', 'exos', 'semaines', 'tests', 'defis', 'charges', 'poids'];
export function sauverSnapshot() {
  if (etat.demo || !etat.uid) return;
  try { localStorage.setItem(CLE_SNAP, JSON.stringify(Object.fromEntries(CHAMPS.map(c => [c, etat[c]])))); } catch { /* stockage plein ou bloqué */ }
}
export function restaurerSnapshot() {
  try { const j = JSON.parse(localStorage.getItem(CLE_SNAP)); if (!j?.uid || !j.profil) return false; Object.assign(etat, j); etat.horsLigne = true; return true; } catch { return false; }
}
export function effacerSnapshot() { try { localStorage.removeItem(CLE_SNAP); } catch { /* rien */ } }

export async function charger(uid) {
  etat.uid = uid;
  const depuis = new Date(Date.now() - 200 * 86400000).toISOString();
  const [p, s, m, pr, se, sem, te, de, ch, po] = await Promise.all([
    sb.from('profils').select('*').eq('id', uid).maybeSingle(),
    sb.from('semaines').select('*').eq('user_id', uid).eq('debut', lundi()).maybeSingle(),
    sb.from('materiel').select('*').eq('user_id', uid).order('id'),
    sb.from('progression_exercices').select('*').eq('user_id', uid),
    sb.from('seances').select('*')
      .eq('user_id', uid).gte('fait_le', depuis).order('fait_le', { ascending: false }),
    sb.from('semaines').select('debut, objectifs, nb_seances, duree_min').eq('user_id', uid),
    sb.from('mini_tests').select('*').eq('user_id', uid).order('fait_le'),
    sb.from('defis').select('*').eq('user_id', uid).order('id'),
    sb.from('charges_salle').select('*').eq('user_id', uid),
    sb.from('poids').select('*').eq('user_id', uid).order('mesure_le'),
  ]);
  if (p.error || s.error) throw new Error((p.error ?? s.error).message);   // réseau coupé : on ne confond pas avec « pas de profil »
  etat.horsLigne = false;
  etat.profil = p.data;
  etat.semaine = s.data;
  etat.materiel = m.data ?? [];
  etat.progression = Object.fromEntries((pr.data ?? []).map(r => [r.famille, r]));
  etat.seances = se.data ?? [];
  etat.semaines = sem.data ?? [];
  etat.tests = te.data ?? [];
  etat.defis = de.data ?? [];
  etat.charges = ch.data ?? [];
  etat.poids = po.data ?? [];

  const ids = etat.seances.map(x => x.id);
  etat.exos = ids.length
    ? (await sb.from('seance_exercices').select('seance_id, exercice, series, reps, duree_s, poids_kg, passe').in('seance_id', ids)).data ?? []
    : [];
  sauverSnapshot();
}
