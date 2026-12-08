// Minutes conseillées par semaine pour chaque objectif
export const OBJECTIFS = {
  forme:     { label: 'Se remettre en forme', min: 60 },
  muscler:   { label: 'Se muscler',           min: 90 },
  endurance: { label: 'Endurance',            min: 90 },
  souplesse: { label: 'Souplesse',            min: 45 },
  poids:     { label: 'Perte de poids',       min: 150 },
  stress:    { label: 'Réduire le stress',    min: 60 },
  defi:      { label: 'Préparer un défi',     min: 90 },
};

// Compare le temps dispo au besoin des objectifs.
// Besoin = objectif le plus exigeant + 30 min par objectif en plus.
export function evaluer(objectifs, nbSeances, duree) {
  if (!objectifs.length) return null;
  const dispo = nbSeances * duree;
  const besoin = Math.max(...objectifs.map(o => OBJECTIFS[o].min)) + 30 * (objectifs.length - 1);
  const manque = Math.ceil((besoin - dispo) / 15) * 15;

  if (dispo >= besoin)
    return { statut: 'ok', icone: '✅', texte: `${dispo} min prévues : c'est suffisant pour tes objectifs.` };
  if (dispo >= besoin * 0.7)
    return { statut: 'juste', icone: '⚠️', texte: `${dispo} min prévues : tu progresseras, mais lentement. Ajoute ~${manque} min pour être dans les clous.` };
  return {
    statut: 'insuffisant', icone: '❌',
    texte: `${dispo} min prévues : il manque ~${manque} min, soit environ ${Math.ceil(manque / duree)} séance(s) de ${duree} min en plus.`,
  };
}
