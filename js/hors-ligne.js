import { sb } from './supabase.js';
import { etat, charger, sauverSnapshot } from './etat.js';
import { toast } from './ui.js';

// Mode hors ligne : l'appli s'ouvre avec les dernières données connues, on peut faire une séance
// complète, et ce qui a été fait est envoyé à Supabase dès que le réseau revient.
const CLE_FILE = 'allure-file';
const estReseau = e => /failed to fetch|network|load failed|fetch|timeout/i.test(e?.message ?? String(e));

const lireFile = () => { try { return JSON.parse(localStorage.getItem(CLE_FILE)) ?? []; } catch { return []; } };
const ecrireFile = f => { try { localStorage.setItem(CLE_FILE, JSON.stringify(f)); } catch { /* stockage plein ou bloqué */ } majBandeau(); };
export const enAttente = () => lireFile().filter(i => i.uid === etat.uid).length;

// ---------- Envoi d'une séance et de ses dépendances ----------
async function envoyerSeance(item) {
  const p = item.p;
  if (!item.sid) {
    let { data, error } = await sb.from('seances').insert({ ...p.seance, ...p.extra }).select('id').single();
    if (error && p.extra && /column|schema/i.test(error.message)) ({ data, error } = await sb.from('seances').insert(p.seance).select('id').single());   // colonnes facultatives pas encore créées
    if (error) return { error };
    item.sid = data.id;                       // retenu : un nouvel essai ne recrée pas la séance
    if (item.dansFile) ecrireFile(lireFile().map(i => i.id === item.id ? { ...i, sid: item.sid } : i));
  }
  const res = await Promise.all([
    p.exos?.length ? sb.from('seance_exercices').insert(p.exos.map(e => ({ ...e, seance_id: item.sid }))) : {},
    p.progs?.length ? sb.from('progression_exercices').upsert(p.progs) : {},
    p.charges?.length ? sb.from('charges_salle').upsert(p.charges) : {},       // mémoire des charges : secondaire
  ]);
  const err = (res[0]?.error ?? res[1]?.error);
  return err ? { error: err } : {};
}

// Enregistre une séance : tout de suite si le réseau est là, sinon dans la file d'attente.
// paquet = { seance, extra?, exos?, progs?, charges? }, sans seance_id (ajouté à l'envoi).
export async function ecrireSeance(paquet) {
  paquet.seance = { ...paquet.seance, fait_le: new Date().toISOString() };    // la date reste celle de la séance, pas celle de l'envoi
  const item = { id: Date.now() + Math.random(), uid: etat.uid, type: 'seance', p: paquet, sid: null };
  if (navigator.onLine) {
    const r = await envoyerSeance(item);
    if (!r.error) return {};
    if (!estReseau(r.error)) return r;
  }
  ecrireFile([...lireFile(), { ...item, dansFile: undefined }]);
  appliquerLocalement(paquet);
  return { hors_ligne: true };
}

// Les pesées passent par la même file (une par jour, donc sans risque de doublon)
export async function ecrirePesee(ligne) {
  if (navigator.onLine) {
    const { data, error } = await sb.from('poids').upsert(ligne, { onConflict: 'user_id,mesure_le' }).select().single();
    if (!error) return { data };
    if (!estReseau(error)) return { error };
  }
  ecrireFile([...lireFile(), { id: Date.now() + Math.random(), uid: etat.uid, type: 'poids', ligne }]);
  return { hors_ligne: true, data: { id: -Date.now(), ...ligne } };
}

function appliquerLocalement(p) {
  const id = -Date.now();                              // identifiant négatif : pas encore dans la base
  etat.seances.unshift({ id, ...p.seance, ...p.extra });
  for (const e of p.exos ?? []) etat.exos.push({ seance_id: id, ...e });
  for (const r of p.progs ?? []) etat.progression[r.famille] = r;
  for (const c of p.charges ?? []) {
    const i = etat.charges.findIndex(x => x.exercice === c.exercice);
    if (i >= 0) etat.charges[i] = { ...etat.charges[i], ...c }; else etat.charges.push(c);
  }
  sauverSnapshot();
}

// ---------- Synchronisation ----------
let enCours = false;
export async function synchroniser() {
  if (enCours || !navigator.onLine || !etat.uid || etat.demo) return;
  const aEnvoyer = lireFile().filter(i => i.uid === etat.uid);
  if (!aEnvoyer.length) { majBandeau(); return; }
  enCours = true; majBandeau();
  let envoyes = 0;
  try {
    for (const item of aEnvoyer) {
      let r;
      if (item.type === 'seance') { item.dansFile = true; r = await envoyerSeance(item); }
      else r = await sb.from('poids').upsert(item.ligne, { onConflict: 'user_id,mesure_le' });
      if (r.error) { if (estReseau(r.error)) break; console.warn('Envoi refusé, élément ignoré', r.error.message); }
      ecrireFile(lireFile().filter(i => i.id !== item.id));
      envoyes++;
    }
  } finally { enCours = false; }
  if (envoyes) { await charger(etat.uid); toast(envoyes > 1 ? `${envoyes} éléments synchronisés` : 'Synchronisé'); }
  majBandeau();
}

// ---------- Bandeau d'état ----------
export function majBandeau() {
  let b = document.getElementById('bandeau-hl');
  const n = enAttente(), hors = !navigator.onLine;
  if (!hors && !n) { b?.remove(); document.body.classList.remove('hl'); return; }
  if (!b) { b = Object.assign(document.createElement('div'), { id: 'bandeau-hl', role: 'status' }); document.body.prepend(b); }
  document.body.classList.add('hl');
  const att = n ? `${n} en attente d'envoi` : '';
  b.textContent = hors ? `Hors ligne${att ? ', ' + att : ' : tu peux t\'entraîner, tout sera envoyé au retour du réseau'}` : enCours ? 'Synchronisation en cours…' : att;
}

window.addEventListener('online', () => { majBandeau(); synchroniser(); });
window.addEventListener('offline', majBandeau);
majBandeau();
