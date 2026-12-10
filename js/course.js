// Course / marche rapide : plan de sortie, zones cardiaques et progression.

// Paliers course / marche, du plus doux au plus soutenu (minutes de course, minutes de marche)
export const PALIERS = [
  { c: 1, m: 2 }, { c: 2, m: 2 }, { c: 3, m: 2 }, { c: 5, m: 2 }, { c: 8, m: 2 }, { c: 10, m: 1 }, { c: 0, m: 0 },   // 0 = course continue
];
const RAPIDE = [30, 40, 45, 60, 75, 90, 90];    // secondes d'effort rapide, par palier (mode vitesse)
const DEPART = { debutant: 0, un_peu_sportif: 2, regulier: 4 };

export const fcMax = age => 220 - (age ?? 25);
export const bpmZone = (fc, bas, haut) => [Math.round(fc * bas), Math.round(fc * haut)];

export const allureTexte = minParKm => {            // 5.5 → « 5:30 »
  if (!isFinite(minParKm) || minParKm <= 0) return '–';
  let m = Math.floor(minParKm), s = Math.round((minParKm - m) * 60);
  if (s === 60) { m++; s = 0; }
  return `${m}:${String(s).padStart(2, '0')}`;
};
export const allureNombre = txt => {                // « 5:30 » ou « 5,5 » → 5.5
  const t = String(txt).trim().replace(',', '.');
  if (t.includes(':')) { const [m, s] = t.split(':'); return +m + (+s || 0) / 60; }
  return parseFloat(t);
};

export function palierDepart(niveau) { return DEPART[niveau] ?? 0; }

// objectifs.includes('endurance') → la durée / le temps de course continue augmente ; sinon on travaille la vitesse (fractionné)
export function genererCourse({ duree, niveau, objectifs, progression, age, montre, derniere, conseils }) {
  const palier = progression?.course?.variante ?? palierDepart(niveau);
  const endurance = objectifs.includes('endurance');
  const fc = fcMax(age);
  const tEchauf = duree <= 15 ? 180 : 300, tRetour = tEchauf;
  const corps = duree * 60 - tEchauf - tRetour;
  const [zb, zh] = bpmZone(fc, 0.6, 0.75);

  const effortFacile = montre ? `Garde ${zb}–${zh} bpm (60–75 % de ta FC max, ${fc} bpm).` : "Allure où tu peux encore tenir une conversation (effort 4-5 sur 10).";
  const allureRapide = derniere?.duree_reelle_min && derniere?.distance_km
    ? `autour de ${allureTexte(derniere.duree_reelle_min / derniere.distance_km * 0.92)} min/km (un peu plus vite que ta dernière sortie)`
    : 'effort 7 sur 10 : tu ne peux dire que quelques mots';

  const etapes = [];
  const ajoute = (phase, nom, valeur, extra = {}) => etapes.push({ phase, famille: 'course', nom, mode: 'temps', valeur, ...extra });
  ajoute('echauffement', 'Marche rapide', tEchauf, { libelle: 'Échauffement', conseil: 'Marche d’un bon pas, épaules relâchées.' });

  let resume;
  if (endurance) {
    const p = PALIERS[palier];
    if (!p.c) {
      ajoute('travail', 'Course tranquille', corps, { libelle: 'Course continue', conseil: effortFacile });
      resume = `${Math.round(corps / 60)} min de course continue, allure tranquille`;
    } else {
      let reste = corps, n = 0;
      while (reste >= (p.c + p.m) * 60 * 0.6) {
        const c = Math.min(p.c * 60, reste); reste -= c; n++;
        ajoute('travail', 'Course tranquille', c, { libelle: `Course ${n}`, conseil: effortFacile });
        const m = Math.min(p.m * 60, reste);
        if (m >= 30) { reste -= m; ajoute('repos', 'Marche active', m, { libelle: 'Marche' }); }
        if (reste < 45) break;
      }
      resume = `${n} × (${p.c} min de course + ${p.m} min de marche), allure tranquille`;
    }
  } else {
    const r = RAPIDE[palier], recup = 90;
    const n = Math.max(2, Math.floor(corps / (r + recup)));
    for (let k = 1; k <= n; k++) {
      ajoute('travail', 'Rapide', r, { libelle: `Rapide ${k}/${n}`, conseil: `Cours ${allureRapide}.` });
      ajoute('repos', 'Récupération (trot ou marche)', recup, { libelle: 'Récupération' });
    }
    resume = `${n} × ${r < 60 ? r + ' s' : (r / 60).toString().replace('.', ',') + ' min'} rapide + ${recup} s de récupération`;
  }
  ajoute('retour', 'Marche tranquille', tRetour, { libelle: 'Retour au calme', conseil: 'Laisse ton souffle et ton cœur redescendre.' });

  const astuces = [
    effortFacile,
    'Respire par le ventre, sur un rythme régulier (inspire sur 2-3 foulées, expire sur 2-3).',
    'Marcher pendant une sortie n’est pas un échec : c’est le plan.',
  ];
  return {
    type: 'course', duree, etapes, tours: 1, conseils, montre, palier, mode: endurance ? 'endurance' : 'vitesse',
    resume, astuces, fcMax: fc, zone: [zb, zh],
    apercu: [
      { nom: 'Échauffement', detail: `${tEchauf / 60} min de marche rapide` },
      { nom: endurance ? 'Endurance' : 'Fractionné', detail: resume },
      { nom: 'Retour au calme', detail: `${tRetour / 60} min de marche` },
    ],
  };
}

// Après la sortie : nouveau palier selon le BPM et le ressenti
export function progresserCourse({ palier, compteur = 0, ressenti, bpmMoyen, bpmMax, fc }) {
  const max = PALIERS.length - 1;
  const trop = (bpmMax && bpmMax > fc) || (bpmMoyen && bpmMoyen > 0.85 * fc);
  let p = palier, c = compteur, msg;

  if (trop) { p = Math.max(0, palier - 1); c = 0; msg = `Ton BPM était trop haut (limite ${fc} bpm en pointe, 85 % en moyenne) : la prochaine sortie sera plus douce. Ralentis, tu dois pouvoir parler.`; }
  else if (ressenti === 'dur') { p = Math.max(0, palier - 1); c = 0; msg = 'Sortie difficile : on allège la prochaine.'; }
  else if (ressenti === 'facile' && (!bpmMoyen || bpmMoyen < 0.75 * fc)) { p = Math.min(max, palier + 1); c = 0; msg = 'Sortie facile : on monte d’un cran.'; }
  else { c++; if (c >= 2) { p = Math.min(max, palier + 1); c = 0; msg = 'Deux bonnes sorties de suite : on monte d’un cran.'; } else msg = 'Bonne sortie. Encore une comme ça et on progresse.'; }
  return { palier: p, compteur: c, msg };
}
