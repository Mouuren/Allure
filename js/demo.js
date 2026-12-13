// Données fictives pour voir le tableau de bord sans compte (ouvrir l'appli avec ?demo=1)
import { etat } from './etat.js';
import { debutSemaine, cleJour } from './stats.js';

const J = 86400000;

export function chargerDemo() {
  let graine = 7;
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

  const maintenant = Date.now();
  const lun0 = debutSemaine(maintenant);
  const seances = [], exos = [], semaines = [];
  let id = 1;

  for (let w = 10; w >= 0; w--) {
    const lun = lun0 - w * 7 * J;
    const prevu = w > 5 ? 2 : 3;
    semaines.push({ debut: cleJour(lun), objectifs: ['muscler', 'endurance'], nb_seances: prevu, duree_min: 30 });
    const jours = [0, 2, 4, 5].slice(0, prevu + (alea() > .6 ? 1 : 0) - (alea() > .75 ? 1 : 0));
    for (const j of jours) {
      const t = lun + j * J + (18 + alea() * 2) * 3600000;
      if (t > maintenant - 3 * 3600000 && w === 0 && j > ((new Date(maintenant).getDay() + 6) % 7)) continue;
      if (t > maintenant) continue;
      const progres = (10 - w) / 10;
      const type = j === 4 && w < 7 ? 'course' : j === 2 && w < 6 ? 'salle' : j % 4 === 2 ? 'cardio' : 'renfo';
      const s = {
        id: id++, type, fait_le: new Date(t).toISOString(),
        ressenti: alea() > .75 ? 'dur' : alea() > .45 ? 'correct' : 'facile',
        duree_prevue_min: 30, duree_reelle_min: Math.round(26 + alea() * 12),
      };
      if (type === 'course') Object.assign(s, {
        distance_km: Math.round((1.8 + progres * 2.2 + alea() * .3) * 10) / 10,
        bpm_moyen: Math.round(158 - progres * 10), bpm_max: Math.round(178 - progres * 6),
        duree_reelle_min: Math.round(22 + progres * 14),
      });
      seances.push(s);
      if (type === 'salle') {
        const a = 5 - w;                         // 0 = première séance de salle
        const ch = (base, pas) => base + Math.max(0, Math.floor(a * .8)) * pas;
        exos.push(
          { seance_id: s.id, exercice: 'salle.presse', series: 3, reps: 12, duree_s: null, poids_kg: ch(40, 5), passe: false },
          { seance_id: s.id, exercice: 'salle.developpe_machine', series: 3, reps: 12, duree_s: null, poids_kg: ch(20, 2.5), passe: false },
          { seance_id: s.id, exercice: 'salle.tirage_vertical', series: 3, reps: 12, duree_s: null, poids_kg: ch(25, 2.5), passe: false },
          { seance_id: s.id, exercice: 'salle.curl_machine', series: 3, reps: 12, duree_s: null, poids_kg: ch(10, 2.5), passe: false },
        );
      } else if (type !== 'course') {
        const v = progres < .35 ? 0 : progres < .75 ? 1 : 2;
        exos.push(
          { seance_id: s.id, exercice: `pompes.${Math.min(3, v + 1)}`, series: 3, reps: Math.round(6 + (progres * 8) % 8 + alea() * 2), duree_s: null, poids_kg: null, passe: false },
          { seance_id: s.id, exercice: `squats.${Math.min(2, v)}`, series: 3, reps: Math.round(10 + progres * 6 + alea() * 2), duree_s: null, poids_kg: null, passe: false },
          { seance_id: s.id, exercice: `gainage.${Math.min(2, v)}`, series: 3, reps: null, duree_s: Math.round(20 + progres * 25), poids_kg: null, passe: alea() > .9 },
        );
      }
    }
  }
  seances.sort((a, b) => new Date(b.fait_le) - new Date(a.fait_le));

  Object.assign(etat, {
    demo: true, uid: 'demo',
    profil: { id: 'demo', prenom: 'Marina', age: 20, niveau: 'un_peu_sportif', conseils_actifs: true },
    semaine: { debut: cleJour(lun0), objectifs: ['muscler', 'endurance'], nb_seances: 3, duree_min: 30 },
    materiel: [{ id: 1, type: 'tapis' }, { id: 2, type: 'halteres', poids_kg: 2 }],
    progression: {
      pompes: { famille: 'pompes', variante: 2, reps_cible: 10 }, squats: { famille: 'squats', variante: 1, reps_cible: 14 },
      gainage: { famille: 'gainage', variante: 1, reps_cible: 40 }, fentes: { famille: 'fentes', variante: 1, reps_cible: 8 },
      rowing: { famille: 'rowing', variante: 0, reps_cible: 12 },
    },
    seances, exos, semaines,
    charges: [],
    poids: Array.from({ length: 16 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (15 - i) * 7); return { id: 700 + i, mesure_le: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, kg: Math.round((64.4 - i * 0.12 + Math.sin(i * 1.7) * 0.35) * 10) / 10 }; }),
    tests: [
      { fait_le: new Date(maintenant - 70 * J).toISOString(), squats: 18, pompes: 4, gainage_s: 25 },
      { fait_le: new Date(maintenant - 35 * J).toISOString(), squats: 24, pompes: 8, gainage_s: 38 },
      { fait_le: new Date(maintenant - 5 * J).toISOString(), squats: 31, pompes: 12, gainage_s: 52 },
    ],
    defis: [
      { id: 1, parent_id: null, type: 'pompes', cible: 25, mode: null, statut: 'en_cours' },
      { id: 2, parent_id: 1, type: 'pompes', cible: 15, mode: null, statut: 'en_cours' },
      { id: 3, parent_id: 1, type: 'pompes', cible: 20, mode: null, statut: 'en_cours' },
      { id: 4, parent_id: null, type: 'course_distance', cible: 5, mode: 'terminer', statut: 'en_cours' },
    ],
  });
}
