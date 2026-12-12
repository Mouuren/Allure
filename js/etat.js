import { sb, lundi } from './supabase.js';

// Données de l'utilisateur chargées en mémoire
export const etat = {
  uid: null, profil: null, semaine: null, materiel: [], progression: {},
  seances: [], exos: [], semaines: [], tests: [], defis: [], charges: [], demo: false,
};

// En mode démo, rien n'est écrit dans la base
export function bloque() {
  if (etat.demo) alert("Mode démo : rien n'est enregistré.");
  return etat.demo;
}

export async function charger(uid) {
  etat.uid = uid;
  const depuis = new Date(Date.now() - 200 * 86400000).toISOString();
  const [p, s, m, pr, se, sem, te, de, ch] = await Promise.all([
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
  ]);
  etat.profil = p.data;
  etat.semaine = s.data;
  etat.materiel = m.data ?? [];
  etat.progression = Object.fromEntries((pr.data ?? []).map(r => [r.famille, r]));
  etat.seances = se.data ?? [];
  etat.semaines = sem.data ?? [];
  etat.tests = te.data ?? [];
  etat.defis = de.data ?? [];
  etat.charges = ch.data ?? [];

  const ids = etat.seances.map(x => x.id);
  etat.exos = ids.length
    ? (await sb.from('seance_exercices').select('seance_id, exercice, series, reps, duree_s, poids_kg, passe').in('seance_id', ids)).data ?? []
    : [];
}
