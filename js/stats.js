import { FAMILLES } from './exercices.js';

export const J = 86400000;
export const jourLocal = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
export const minutes = s => Number(s.duree_reelle_min ?? s.duree_prevue_min ?? 0);
const borne = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const moy = t => t.reduce((a, b) => a + b, 0) / t.length;

export const debutSemaine = ts => {
  const x = new Date(ts); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return x.getTime();
};
export const cleJour = ts => {
  const x = new Date(ts);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const jourCourt = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

// ---------- Séries de jours (au plus 2 jours de repos d'affilée) ----------

function chaines(seances) {
  const jours = [...new Set(seances.map(s => jourLocal(s.fait_le)))].sort((a, b) => a - b);
  const res = [];
  for (const j of jours) {
    const c = res[res.length - 1];
    if (c && Math.round((j - c.fin) / J) <= 3) c.fin = j; else res.push({ debut: j, fin: j });
  }
  return res;
}

export function serieActuelle(seances, now = Date.now()) {
  const c = chaines(seances).pop();
  const auj = jourLocal(now);
  if (!c || Math.round((auj - c.fin) / J) > 2) return 0;
  return Math.round((auj - c.debut) / J) + 1;
}

export const plusLongueSerie = seances =>
  Math.max(0, ...chaines(seances).map(c => Math.round((c.fin - c.debut) / J) + 1));

// ---------- Semaines ----------

export function semaines(seances, nb, semainesDb, now = Date.now()) {
  const plan = Object.fromEntries(semainesDb.map(s => [s.debut, s]));
  const lun0 = debutSemaine(now);
  const res = [];
  for (let k = nb - 1; k >= 0; k--) {
    const d = new Date(lun0); d.setDate(d.getDate() - 7 * k);
    const debut = d.getTime(), fin = new Date(d).setDate(d.getDate() + 7);
    const dans = seances.filter(s => { const t = new Date(s.fait_le).getTime(); return t >= debut && t < fin; });
    const p = plan[cleJour(debut)];
    res.push({
      debut, label: jourCourt(debut), n: dans.length,
      min: Math.round(dans.reduce((a, s) => a + minutes(s), 0)),
      prevu: p ? p.nb_seances : null,
    });
  }
  return res;
}

// ---------- Jauges (0-100) ----------

export function recuperation(seances, now = Date.now()) {
  let charge = 0;
  for (const s of seances) {
    const h = (now - new Date(s.fait_le).getTime()) / 3600000;
    if (h < 0 || h >= 72) continue;
    const poids = { dur: 1.4, correct: 1, facile: 0.8 }[s.ressenti] ?? 1;
    charge += minutes(s) * poids * (1 - h / 72);
  }
  const score = Math.round(borne(100 - charge * 2.2));
  const txt = score < 40 ? 'Besoin de repos' : score < 70 ? 'Récupération en cours' : 'Bien reposé·e';
  return { score, txt, sous: charge ? 'Selon tes séances des 3 derniers jours' : 'Aucune séance ces 3 derniers jours' };
}

export function forme(seances, semainesDb, defaut, now = Date.now()) {
  const plan = Object.fromEntries(semainesDb.map(s => [s.debut, s.nb_seances]));
  const lun0 = debutSemaine(now);
  const ecoule = Math.min(7, Math.floor((jourLocal(now) - lun0) / J) + 1) / 7;
  let prevu = 0;
  for (let k = 0; k < 4; k++) {
    const d = new Date(lun0); d.setDate(d.getDate() - 7 * k);
    prevu += (plan[cleJour(d.getTime())] ?? defaut) * (k === 0 ? ecoule : 1);
  }
  const fait = seances.filter(s => now - new Date(s.fait_le).getTime() < 28 * J).length;
  const score = seances.length ? Math.round(borne(fait / Math.max(1, prevu) * 100)) : 0;
  const txt = !seances.length ? 'Pas encore de données' : score < 40 ? 'À relancer' : score < 75 ? 'En bonne voie' : 'Très régulier·e';
  return { score, txt, sous: `${fait} séances sur ${Math.round(prevu)} prévues (4 sem.)` };
}

export function force(progression) {
  const v = [];
  for (const [f, p] of Object.entries(progression)) {
    const fam = FAMILLES[f];
    if (!fam || fam.groupe === 'cardio') continue;
    const va = fam.variantes[p.variante];
    if (!va) continue;
    const frac = va.max > va.min ? borne((p.reps_cible - va.min) / (va.max - va.min), 0, 1) : 0;
    v.push((p.variante + frac) / fam.variantes.length);
  }
  const score = v.length ? Math.round(moy(v) * 100) : 0;
  const txt = !v.length ? 'Pas encore de données' : score < 20 ? 'Débutant' : score < 40 ? 'En progrès' : score < 65 ? 'Solide' : 'Avancé';
  return { score, txt, sous: v.length ? `Moyenne sur ${v.length} familles d'exercices` : 'Fais une séance de renforcement' };
}

export function endurance(seances, fcMax, now = Date.now()) {
  const courses = seances.filter(s => s.type === 'course' && s.distance_km && now - new Date(s.fait_le).getTime() < 56 * J);
  if (courses.length) {
    const best = Math.max(...courses.map(s => Number(s.distance_km)));
    const derniere = courses[0];
    const facile = derniere.bpm_moyen && derniere.bpm_moyen < 0.8 * fcMax;
    const est = Math.round(best * (facile ? 1.15 : 1.05) * 10) / 10;
    return {
      score: Math.round(borne(est / 10 * 100)), distance: est,
      txt: `~${String(est).replace('.', ',')} km sans t'arrêter`,
      sous: `Plus longue sortie récente : ${String(best).replace('.', ',')} km`,
    };
  }
  const min = seances.filter(s => ['cardio', 'course'].includes(s.type) && now - new Date(s.fait_le).getTime() < 28 * J)
    .reduce((a, s) => a + minutes(s), 0);
  const score = Math.round(borne(min / 240 * 100));
  return {
    score, distance: null,
    txt: !min ? 'Pas encore de données' : score < 40 ? 'À développer' : score < 70 ? 'Correcte' : 'Bonne',
    sous: min ? `${Math.round(min)} min de cardio en 4 semaines` : 'La distance estimée apparaîtra avec la course',
  };
}

// ---------- Records ----------

export function records(seances, progression) {
  const courses = seances.filter(s => s.type === 'course' && s.distance_km);
  const longue = courses.length ? courses.reduce((a, b) => Number(b.distance_km) > Number(a.distance_km) ? b : a) : null;
  let meilleure = null;
  for (const [f, p] of Object.entries(progression)) {
    const fam = FAMILLES[f];
    if (!fam || fam.groupe === 'cardio' || !fam.variantes[p.variante]) continue;
    const rang = p.variante / Math.max(1, fam.variantes.length - 1);
    if (!meilleure || rang > meilleure.rang || (rang === meilleure.rang && p.variante > meilleure.v))
      meilleure = { rang, v: p.variante, nom: fam.variantes[p.variante].nom };
  }
  return {
    serie: plusLongueSerie(seances),
    course: longue ? Number(longue.distance_km) : null,
    variante: meilleure?.nom ?? null,
    total: seances.length,
    minutes: Math.round(seances.reduce((a, s) => a + minutes(s), 0)),
  };
}

// ---------- Niveau d'un exercice au fil du temps ----------

export function niveauxExercice(famille, exos, seances) {
  const fam = FAMILLES[famille];
  const parId = Object.fromEntries(seances.map(s => [s.id, s]));
  return exos
    .filter(e => !e.passe && e.exercice.startsWith(famille + '.') && parId[e.seance_id])
    .map(e => {
      const vi = Number(e.exercice.split('.')[1]);
      const v = fam.variantes[vi];
      if (!v) return null;
      const val = v.mode === 'reps' ? e.reps : e.duree_s;
      const frac = v.max > v.min ? borne((val - v.min) / (v.max - v.min), 0, 1) : 0;
      return {
        t: new Date(parId[e.seance_id].fait_le).getTime(),
        y: Math.round((vi + frac) / fam.variantes.length * 100),
        tip: `${v.nom} · ${v.mode === 'reps' ? '×' + val : val + ' s'}`,
      };
    })
    .filter(Boolean).sort((a, b) => a.t - b.t);
}

export const famillesTravaillees = (exos) =>
  [...new Set(exos.filter(e => !e.passe).map(e => e.exercice.split('.')[0]))].filter(f => FAMILLES[f] && FAMILLES[f].groupe !== 'cardio');

// ---------- Calendrier ----------

export function calendrier(seances, annee, mois, now = Date.now()) {
  const par = {};
  for (const s of seances) { const k = cleJour(new Date(s.fait_le).getTime()); (par[k] ??= []).push(s); }
  const premier = new Date(annee, mois, 1);
  const decal = (premier.getDay() + 6) % 7;
  const nbJours = new Date(annee, mois + 1, 0).getDate();
  const auj = cleJour(now);
  const cases = Array(decal).fill(null);
  for (let j = 1; j <= nbJours; j++) {
    const k = cleJour(new Date(annee, mois, j).getTime());
    cases.push({ j, n: (par[k] ?? []).length, types: (par[k] ?? []).map(s => s.type), auj: k === auj, futur: k > auj });
  }
  return cases;
}

// ---------- Défis ----------

export const TYPES_DEFI = {
  pompes:             { label: "Pompes d'affilée (mini-test)", unite: 'pompes' },
  squats:             { label: 'Squats en 1 minute (mini-test)', unite: 'squats' },
  gainage:            { label: 'Gainage (mini-test)', unite: 's' },
  tractions:          { label: 'Tractions', unite: 'reps', famille: 'tractions' },
  dips:               { label: 'Dips', unite: 'reps', famille: 'dips' },
  fentes:             { label: 'Fentes par série', unite: 'reps', famille: 'fentes' },
  course_distance:    { label: 'Courir une distance', unite: 'km' },
  course_duree:       { label: "Courir sans t'arrêter", unite: 'min' },
  serie_jours:        { label: 'Série de jours actifs', unite: 'jours' },
  semaines_regulieres: { label: 'Semaines complètes d’affilée', unite: 'sem.' },
  seances_total:      { label: 'Nombre de séances', unite: 'séances' },
  minutes_total:      { label: "Temps d'entraînement cumulé", unite: 'min' },
};

export const ctxDefi = e => ({ tests: e.tests, seances: e.seances, exos: e.exos, semaines: e.semaines });

const cumul = (pts, somme = false) => {
  let m = 0;
  return pts.sort((a, b) => a.t - b.t).map(p => ({ t: p.t, v: (m = somme ? m + p.v : Math.max(m, p.v)) }));
};

function semainesCompletes(c) {
  const plan = Object.fromEntries(c.semaines.map(s => [s.debut, s.nb_seances]));
  const lun0 = debutSemaine(Date.now());
  let n = 0;
  for (let k = 0; k < 26; k++) {
    const d = new Date(lun0); d.setDate(d.getDate() - 7 * k);
    const fin = new Date(d).setDate(d.getDate() + 7);
    const fait = c.seances.filter(s => { const t = new Date(s.fait_le).getTime(); return t >= d.getTime() && t < fin; }).length;
    const ok = fait >= (plan[cleJour(d.getTime())] ?? 3);
    if (ok) n++; else if (k > 0) break;      // la semaine en cours peut encore être complétée
  }
  return n;
}

function serieDefi(type, c) {
  const t = s => new Date(s.fait_le).getTime();
  if (type === 'course_distance')
    return cumul(c.seances.filter(s => s.type === 'course' && s.distance_km).map(s => ({ t: t(s), v: Number(s.distance_km) })));
  if (type === 'course_duree')
    return cumul(c.seances.filter(s => s.type === 'course' && s.duree_reelle_min).map(s => ({ t: t(s), v: Number(s.duree_reelle_min) })));
  if (type === 'seances_total') return cumul(c.seances.map(s => ({ t: t(s), v: 1 })), true);
  if (type === 'minutes_total') return cumul(c.seances.map(s => ({ t: t(s), v: minutes(s) })), true);
  if (type === 'serie_jours') return c.seances.length ? [{ t: Date.now(), v: plusLongueSerie(c.seances) }] : [];
  if (type === 'semaines_regulieres') return c.seances.length ? [{ t: Date.now(), v: semainesCompletes(c) }] : [];
  const fam = TYPES_DEFI[type]?.famille;
  if (fam) {
    const par = Object.fromEntries(c.seances.map(s => [s.id, s]));
    return cumul(c.exos.filter(e => !e.passe && e.exercice.startsWith(fam + '.') && par[e.seance_id])
      .map(e => ({ t: t(par[e.seance_id]), v: e.reps ?? e.duree_s ?? 0 })));
  }
  const col = { pompes: 'pompes', squats: 'squats', gainage: 'gainage_s' }[type];
  return cumul(c.tests.filter(x => x[col] != null).map(x => ({ t: new Date(x.fait_le).getTime(), v: x[col] })));
}

export const valeurActuelle = (type, c) => serieDefi(type, c).pop()?.v ?? 0;

export function suggestion(type, c) {
  const a = valeurActuelle(type, c);
  const r5 = v => Math.round(v / 5) * 5;
  switch (type) {
    case 'pompes': return Math.max(5, Math.round(a * 1.5));
    case 'squats': return Math.max(20, Math.round(a * 1.4));
    case 'gainage': return Math.max(30, r5(a * 1.5));
    case 'tractions': return Math.max(3, Math.round(a * 1.5));
    case 'dips': return Math.max(8, Math.round(a * 1.4));
    case 'fentes': return Math.max(12, Math.round(a * 1.4));
    case 'course_duree': return Math.max(15, r5(a * 1.4));
    case 'serie_jours': return Math.max(7, a + 7);
    case 'semaines_regulieres': return Math.max(4, a + 2);
    case 'seances_total': return Math.ceil((a + 1) / 10) * 10;
    case 'minutes_total': return Math.ceil((a + 60) / 60) * 60;
    default: return Math.min(5, Math.max(2, Math.round(a * 1.5 * 2) / 2));
  }
}

export function estimerDefi(defi, c, now = Date.now()) {
  const serie = serieDefi(defi.type, c);
  const actuel = serie.at(-1)?.v ?? 0;
  const cible = Number(defi.cible);
  if (actuel >= cible) return { actuel, texte: 'Atteint 🎉' };
  if (serie.length < 2) return { actuel, texte: 'Pas assez de données pour estimer' };
  const pente = (serie.at(-1).v - serie[0].v) / ((serie.at(-1).t - serie[0].t) / J);
  if (pente <= 0) return { actuel, texte: 'Progression à l’arrêt : suis les conseils du bilan' };
  const jours = (cible - actuel) / pente;
  if (jours > 365) return { actuel, texte: 'Plus d’un an au rythme actuel' };
  const d = new Date(now + jours * J);
  const part = d.getDate() <= 10 ? 'début ' : d.getDate() <= 20 ? 'mi-' : 'fin ';
  const mois = d.toLocaleDateString('fr-FR', { month: 'long' });
  return { actuel, texte: `Au rythme actuel : atteint vers ${part}${mois}` };
}
