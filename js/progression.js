import { FAMILLES, faisable } from './exercices.js';

const PAS = { reps: { facile: 2, correct: 1, dur: -2 }, temps: { facile: 5, correct: 3, dur: -5 } };

// Nouvelle variante / valeur cible d'une famille après la séance
export function progresser(famille, variante, valeur, ressenti, tropDur, materiel) {
  const v = FAMILLES[famille].variantes;
  const plusDure = () => v.findIndex((x, k) => k > variante && faisable(x, materiel));
  const plusFacile = () => v.findLastIndex((x, k) => k < variante && faisable(x, materiel));

  // Cardio : on ne change que la variante
  if (FAMILLES[famille].groupe === 'cardio') {
    let i = variante;
    if (tropDur || ressenti === 'dur') i = plusFacile() >= 0 ? plusFacile() : variante;
    else if (ressenti === 'facile') i = plusDure() >= 0 ? plusDure() : variante;
    return { variante: i, reps_cible: 0, plafond: false };
  }

  const cur = v[variante];
  if (tropDur) {
    const i = plusFacile();
    return i >= 0 ? { variante: i, reps_cible: v[i].max, plafond: false } : { variante, reps_cible: cur.min, plafond: false };
  }

  let i = variante, n = valeur + PAS[cur.mode][ressenti];
  if (n > cur.max) {
    const j = plusDure();
    if (j >= 0) { i = j; n = v[j].min; }
    else return { variante, reps_cible: cur.max, plafond: !!cur.mat };   // plus rien au-dessus : charge trop légère
  } else if (n < cur.min) {
    const j = plusFacile();
    if (j >= 0) { i = j; n = Math.max(v[j].min, v[j].max - PAS[v[j].mode].facile); }
    else n = cur.min;
  }
  return { variante: i, reps_cible: n, plafond: false };
}

// Durée de travail des intervalles cardio (20 à 60 s)
export const progresserCardio = (travail, ressenti) =>
  Math.min(60, Math.max(20, travail + { facile: 5, correct: 2, dur: -5 }[ressenti]));
