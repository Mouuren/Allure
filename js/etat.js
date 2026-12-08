import { sb, lundi } from './supabase.js';

// Données de l'utilisateur chargées en mémoire
export const etat = { uid: null, profil: null, semaine: null, materiel: [], progression: {}, seances: [] };

export async function charger(uid) {
  etat.uid = uid;
  const depuis = new Date(Date.now() - 90 * 86400000).toISOString();
  const [p, s, m, pr, se] = await Promise.all([
    sb.from('profils').select('*').eq('id', uid).maybeSingle(),
    sb.from('semaines').select('*').eq('user_id', uid).eq('debut', lundi()).maybeSingle(),
    sb.from('materiel').select('*').eq('user_id', uid).order('id'),
    sb.from('progression_exercices').select('*').eq('user_id', uid),
    sb.from('seances').select('id, type, fait_le').eq('user_id', uid).gte('fait_le', depuis).order('fait_le', { ascending: false }),
  ]);
  etat.profil = p.data;
  etat.semaine = s.data;
  etat.materiel = m.data ?? [];
  etat.progression = Object.fromEntries((pr.data ?? []).map(r => [r.famille, r]));
  etat.seances = se.data ?? [];
}
