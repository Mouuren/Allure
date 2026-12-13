import { montrer, $, esc, aller } from './ui.js';
import { etat } from './etat.js';
import { OBJECTIFS, evaluer } from './objectifs.js';
import * as st from './stats.js';
import { EXOS as EXOS_SALLE, kg as kgSalle } from './salle.js';
import { dessiner } from './graph.js';
import { ouvrirDemarrer } from './demarrer.js';
import { allureTexte } from './course.js';
import { courbePoids } from './poids.js';

const PERIODES = [[4, '4 semaines'], [13, '3 mois'], [26, '6 mois']];
const TYPES = { renfo: 'Renfo', cardio: 'Cardio', course: 'Course', salle: 'Salle' };
const RESSENTI = { facile: 'Facile', correct: 'Correct', dur: 'Dur' };
let periode = 4, famille = null, decalMois = 0, exoSalle = null;

const virgule = v => String(Math.round(v * 10) / 10).replace('.', ',');
const dateLongue = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

export function afficherTableau() {
  montrer('tableau');
  const { profil, semaine, seances, progression, semaines, tests } = etat;
  const now = Date.now();
  const fcMax = 220 - (profil.age ?? 25);

  const rec = st.recuperation(seances, now);
  const frm = st.forme(seances, semaines, semaine?.nb_seances ?? 3, now);
  const frc = st.force(progression);
  const end = st.endurance(seances, fcMax, now);

  const lun = st.debutSemaine(now);
  const faites = seances.filter(s => new Date(s.fait_le).getTime() >= lun);
  const nbPrevu = semaine?.nb_seances ?? 0;
  const minFaites = Math.round(faites.reduce((a, s) => a + st.minutes(s), 0));
  const minPrevu = nbPrevu * (semaine?.duree_min ?? 0);
  const serie = st.serieActuelle(seances, now);
  const reste = Math.max(0, nbPrevu - faites.length);
  const message = !seances.length ? 'Lance ta première séance pour remplir ce tableau de bord.'
    : reste === 0 ? 'Semaine bouclée, bravo ! Tu peux souffler.'
    : rec.score < 40 ? `Il te reste ${reste} séance${reste > 1 ? 's' : ''}, mais ton corps demande du repos aujourd'hui.`
    : `Il te reste ${reste} séance${reste > 1 ? 's' : ''} cette semaine.`;

  const ev = semaine ? evaluer(semaine.objectifs, semaine.nb_seances, semaine.duree_min) : null;
  const moy4 = st.semaines(seances, 4, semaines, now).slice(0, 3);
  const moyenne = moy4.length ? virgule(moy4.reduce((a, s) => a + s.n, 0) / moy4.length) : '0';
  const r = st.records(seances, progression);

  const prochain = seances[0]?.type === 'renfo' ? 'cardio' : 'renfo';

  $('tb').innerHTML = `
    <div class="tb-grille">
      <div class="carte-tb c12 bandeau">
        <div><h2>Salut ${esc(profil.prenom)} !</h2><p class="aide">${message}</p></div>
        <div class="chiffres">
          <div><b>🔥 ${serie}</b><span>jour${serie > 1 ? 's' : ''} de série</span></div>
          <div><b>${faites.length}/${nbPrevu}</b><span>séances cette semaine</span></div>
          <div><b>${minFaites}</b><span>min sur ${minPrevu} prévues</span></div>
        </div>
      </div>

      <div class="carte-tb c8">
        <h3>Forme du corps</h3>
        <div class="jauges">
          ${jauge('Récupération', rec)}
          ${jauge('Forme', frm)}
          ${jauge('Force', frc)}
          ${jauge('Endurance', end)}
        </div>
        <details class="methode"><summary>Comment c'est calculé ?</summary><ul>
          <li><b>Récupération</b> : la charge de tes séances des 3 derniers jours (durée × ressenti : « trop dur » compte 1,4, « correct » 1, « facile » 0,8), qui s'estompe avec le temps. Plus c'est lourd et récent, plus la jauge baisse.</li>
          <li><b>Forme</b> : tes séances faites sur 28 jours divisées par celles que tu avais prévues.</li>
          <li><b>Force</b> : ta place dans l'échelle de variantes de chaque exercice (ex. pompes au mur → pieds surélevés) et tes répétitions, en moyenne.</li>
          <li><b>Endurance</b> : ta plus longue course des 8 dernières semaines, majorée de 5 % (15 % si ton BPM moyen reste sous 80 % de ta FC max), rapportée à 10 km. Sans course, on prend tes minutes de cardio sur 28 jours.</li>
        </ul></details>
        <p class="aide petit">Ce sont des estimations simples faites par l'appli à partir de tes séances et de ton ressenti, pas des mesures médicales.</p>
      </div>

      <div class="carte-tb c4 prochaine">
        <h3>Prochaine séance</h3>
        <p class="grand-texte">${TYPES[prochain]} · ${semaine?.duree_min ?? 30} min</p>
        <p class="aide">${reste ? `Il en reste ${reste} à faire cette semaine.` : 'Objectif de la semaine atteint, une séance bonus ?'}</p>
        <button class="btn" id="tb-go">Démarrer un entraînement</button>
      </div>

      <div class="carte-tb c4">
        <div class="tete"><h3>Objectifs de la semaine</h3><button class="lien" data-aller="semaine">Modifier</button></div>
        <ul class="liste-obj">${(semaine?.objectifs ?? []).map(o => `<li>${ev.icone} ${OBJECTIFS[o].label}</li>`).join('')}</ul>
        ${ev && ev.statut !== 'ok' ? `<p class="aide petit">${esc(ev.texte)}</p>` : ''}
        <div class="barre-prog"><i style="width:${minPrevu ? Math.min(100, minFaites / minPrevu * 100) : 0}%"></i></div>
        <p class="aide petit">${minFaites} / ${minPrevu} min · moyenne des semaines passées : ${moyenne} séances</p>
      </div>

      <div class="carte-tb c4">
        <div class="tete"><h3>Défis</h3><button class="lien" data-aller="defis">Tout voir →</button></div>
        <div id="tb-defis"></div>
      </div>

      <div class="carte-tb c4">
        <h3>Records</h3>
        <dl class="records">
          <dt>Plus longue série</dt><dd>${r.serie} jour${r.serie > 1 ? 's' : ''}</dd>
          <dt>Plus longue course</dt><dd>${r.course ? virgule(r.course) + ' km' : '–'}</dd>
          <dt>Variante la plus dure</dt><dd>${esc(r.variante ?? '–')}</dd>
          <dt>Séances au total</dt><dd>${r.total}</dd>
          <dt>Temps d'entraînement</dt><dd>${Math.floor(r.minutes / 60)} h ${String(r.minutes % 60).padStart(2, '0')}</dd>
        </dl>
      </div>

      <div class="carte-tb c12">
        <div class="tete">
          <h3>Progression</h3>
          <div class="chips petits" id="tb-periodes">${PERIODES.map(([n, l]) => `<button class="chip${n === periode ? ' actif' : ''}" data-p="${n}">${l}</button>`).join('')}</div>
        </div>
        <div class="graphes">
          <div><h4>Séances par semaine</h4><div id="g-reg"></div></div>
          <div><h4>Temps d'entraînement (min par semaine)</h4><div id="g-tps"></div></div>
          <div>
            <div class="tete"><h4>Niveau d'un exercice</h4><select id="g-fam"></select></div>
            <div id="g-exo"></div>
          </div>
          <div>
            <div class="tete"><h4>Charges en salle (kg)</h4><select id="g-salle"></select></div>
            <div id="g-charge"></div>
          </div>
          <div><h4>Distance des courses (km)</h4><div id="g-course"></div></div>
          <div><h4>Allure moyenne des courses (min/km)</h4><div id="g-allure"></div></div>
          <div><h4>BPM moyen des courses</h4><div id="g-bpm"></div></div>
          <div>
            <div class="tete"><h4>Poids (kg)</h4><button class="lien" data-aller="poids">Ajouter une pesée</button></div>
            <div id="g-poids"></div>
          </div>
        </div>
      </div>

      <div class="carte-tb c4"><div id="tb-cal"></div></div>

      <div class="carte-tb c4">
        <div class="tete"><h3>Mini-test</h3><button class="lien" id="tb-refaire">Refaire</button></div>
        <div id="tb-test"></div>
      </div>

      <div class="carte-tb c4">
        <div class="tete"><h3>Dernières séances</h3><button class="lien" data-aller="historique">Tout voir →</button></div>
        <ul class="recent">${seances.slice(0, 5).map(s => `
          <li><span>${dateLongue(s.fait_le)}</span><b>${TYPES[s.type]}</b><span>${Math.round(st.minutes(s))} min</span><span class="pastille ${s.ressenti}">${RESSENTI[s.ressenti] ?? ''}</span></li>`).join('')
          || '<li class="vide">Aucune séance pour le moment.</li>'}</ul>
      </div>
    </div>`;

  $('tb-go').onclick = () => ouvrirDemarrer();
  $('tb-refaire').onclick = () => aller('minitest');
  document.querySelectorAll('#tb [data-aller]').forEach(b => b.onclick = () => aller(b.dataset.aller));
  document.querySelectorAll('#tb-periodes [data-p]').forEach(b => b.onclick = () => {
    periode = +b.dataset.p;
    document.querySelectorAll('#tb-periodes .chip').forEach(c => c.classList.toggle('actif', c === b));
    courbes();
  });

  dessinerDefis($('tb-defis'));
  courbes();
  calendrier($('tb-cal'));
  miniTest();
}

function jauge(nom, j) {
  const cls = j.score >= 70 ? 'bon' : j.score >= 40 ? 'moyen' : 'bas';
  const ic = { bon: '✔', moyen: '●', bas: '▲' }[cls];
  return `<div class="jauge ${cls}">
    <div class="j-haut"><span>${nom}</span><b>${j.score}<small>/100</small></b></div>
    <div class="j-barre" role="meter" aria-valuenow="${j.score}" aria-valuemin="0" aria-valuemax="100" aria-label="${nom}"><i style="width:${j.score}%"></i></div>
    <p class="j-etat"><span aria-hidden="true">${ic}</span> ${esc(j.txt)}</p>
    <p class="aide petit">${esc(j.sous)}</p>
  </div>`;
}

export function dessinerDefis(el) {
  const { defis: liste } = etat;
  const c = st.ctxDefi(etat);
  const racines = liste.filter(d => !d.parent_id && d.statut === 'en_cours').slice(0, 3);
  el.innerHTML = racines.map(d => {
    const t = st.TYPES_DEFI[d.type];
    const e = st.estimerDefi(d, c);
    const pct = Math.min(100, e.actuel / d.cible * 100);
    return `<div class="defi"><p><b>${t.label}</b> · ${virgule(e.actuel)} / ${virgule(d.cible)} ${t.unite}</p>
      <div class="barre-prog"><i style="width:${pct}%"></i></div><p class="aide petit">${esc(e.texte)}</p></div>`;
  }).join('') || '<p class="vide">Aucun défi en cours.</p>';
}

function courbes() {
  const { seances, semaines, exos } = etat;
  const sem = st.semaines(seances, periode, semaines);
  dessiner($('g-reg'), {
    type: 'barres', entier: true, serie: 'Séances faites', unite: 'séances', refNom: 'Séances prévues',
    points: sem.map(s => ({ x: s.label, y: s.n })),
    ref: sem.map(s => ({ y: s.prevu })),
  });
  dessiner($('g-tps'), {
    type: 'ligne', entier: true, serie: 'Minutes', unite: 'min',
    points: sem.map(s => ({ x: s.label, y: s.min })),
  });

  const fams = st.famillesTravaillees(exos);
  if (!famille || !fams.includes(famille)) famille = fams[0] ?? null;
  const sel = $('g-fam');
  sel.innerHTML = fams.map(f => `<option value="${f}"${f === famille ? ' selected' : ''}>${esc(nomFamille(f))}</option>`).join('');
  sel.hidden = !fams.length;
  sel.onchange = () => { famille = sel.value; courbes(); };
  const limite = Date.now() - periode * 7 * 86400000;
  const pts = famille ? st.niveauxExercice(famille, exos, seances).filter(p => p.t >= limite) : [];
  dessiner($('g-exo'), {
    type: 'ligne', entier: true, serie: 'Niveau (% de l\'échelle)', unite: '%',
    points: pts.map(p => ({ x: st.jourCourt(p.t), y: p.y, tip: `${p.tip} (niveau ${p.y} %)` })),
    vide: 'Fais une séance de renforcement pour voir ta progression.',
  });

  // Charges en salle : un exercice à la fois
  const parId = Object.fromEntries(seances.map(x => [x.id, x]));
  const lignesSalle = exos.filter(e => e.exercice.startsWith('salle.') && !e.passe && e.poids_kg != null && parId[e.seance_id]);
  const idsSalle = [...new Set(lignesSalle.map(e => e.exercice.slice(6)))].filter(i => EXOS_SALLE[i]);
  if (!exoSalle || !idsSalle.includes(exoSalle)) exoSalle = idsSalle[0] ?? null;
  const selS = $('g-salle');
  selS.innerHTML = idsSalle.map(i => `<option value="${i}"${i === exoSalle ? ' selected' : ''}>${esc(EXOS_SALLE[i].nom)}</option>`).join('');
  selS.hidden = !idsSalle.length;
  selS.onchange = () => { exoSalle = selS.value; courbes(); };
  const ptsS = lignesSalle.filter(e => e.exercice === `salle.${exoSalle}`)
    .map(e => ({ t: new Date(parId[e.seance_id].fait_le).getTime(), p: Number(e.poids_kg), e }))
    .filter(p => p.t >= limite).sort((a, b) => a.t - b.t);
  dessiner($('g-charge'), {
    type: 'ligne', serie: 'Charge', unite: 'kg',
    points: ptsS.map(p => ({ x: st.jourCourt(p.t), y: p.p, tip: `${kgSalle(p.p)} kg · ${p.e.series} × ${p.e.reps}` })),
    vide: 'Fais une séance de salle pour suivre tes charges.',
  });

  const courses = seances.filter(s => s.type === 'course' && s.distance_km && new Date(s.fait_le).getTime() >= limite).reverse();
  dessiner($('g-course'), {
    type: 'ligne', serie: 'Distance', unite: 'km',
    points: courses.map(s => ({ x: st.jourCourt(new Date(s.fait_le).getTime()), y: Number(s.distance_km), tip: `${virgule(Number(s.distance_km))} km · ${s.bpm_moyen ?? '?'} bpm moy.` })),
    vide: 'Les courses saisies depuis ta montre apparaîtront ici.',
  });
  const allureDe = s => Number(s.allure_min_km) || (s.duree_reelle_min && s.distance_km ? s.duree_reelle_min / s.distance_km : null);
  dessiner($('g-allure'), {
    type: 'ligne', serie: 'Allure', unite: 'min/km',
    points: courses.filter(allureDe).map(s => { const a = allureDe(s); return { x: st.jourCourt(new Date(s.fait_le).getTime()), y: Math.round(a * 100) / 100, tip: `${allureTexte(a)} min/km sur ${virgule(Number(s.distance_km))} km` }; }),
    vide: 'Ton allure apparaîtra après tes premières courses.',
  });
  courbePoids($('g-poids'), periode);
  dessiner($('g-bpm'), {
    type: 'ligne', entier: true, serie: 'BPM moyen', unite: 'bpm',
    points: courses.filter(s => s.bpm_moyen).map(s => ({ x: st.jourCourt(new Date(s.fait_le).getTime()), y: s.bpm_moyen, tip: `${s.bpm_moyen} bpm moy.${s.bpm_max ? ' · max ' + s.bpm_max : ''}` })),
    vide: 'Saisis le BPM affiché par ta montre à la fin de tes courses.',
  });
}

// Nom lisible d'une famille : on prend la variante intermédiaire la plus courante
const NOMS_FAMILLE = {
  pompes: 'Pompes', dips: 'Dips', epaules: 'Épaules', superman: 'Superman', rowing: 'Rowing', tractions: 'Tractions', biceps: 'Biceps',
  squats: 'Squats', fentes: 'Fentes', goblet: 'Goblet squat', pont: 'Pont fessier', swing: 'Swing', gainage: 'Gainage', lateral: 'Gainage latéral', crunch: 'Abdos',
};
const nomFamille = f => NOMS_FAMILLE[f] ?? f;

export function calendrier(el) {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + decalMois);
  const cases = st.calendrier(etat.seances, d.getFullYear(), d.getMonth());
  const titre = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  el.innerHTML = `
    <div class="tete"><h3 style="text-transform:capitalize">${titre}</h3>
      <div class="mois-nav"><button class="lien cal-p" aria-label="Mois précédent">←</button><button class="lien cal-n" aria-label="Mois suivant" ${decalMois >= 0 ? 'disabled' : ''}>→</button></div></div>
    <div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(j => `<span class="cal-j">${j}</span>`).join('')}
    ${cases.map(c => !c ? '<span></span>' : `<span class="cal-c${c.n ? ' fait' : ''}${c.auj ? ' auj' : ''}" title="${c.n ? c.types.map(t => TYPES[t]).join(', ') : ''}">${c.j}${c.n ? '<i></i>' : ''}</span>`).join('')}</div>
    <p class="aide petit">● séance faite · cadre = aujourd'hui</p>`;
  el.querySelector('.cal-p').onclick = () => { decalMois--; calendrier(el); };
  el.querySelector('.cal-n').onclick = () => { decalMois++; calendrier(el); };
}

function miniTest() {
  const t = etat.tests, dernier = t.at(-1), avant = t.at(-2);
  if (!dernier) { $('tb-test').innerHTML = '<p class="vide">Pas encore de mini-test.</p>'; return; }
  const ligne = (nom, col, unite) => {
    const a = dernier[col], b = avant?.[col];
    const delta = b != null && a != null ? a - b : null;
    return `<tr><td>${nom}</td><td><b>${a ?? '–'}</b> ${unite}</td><td class="${delta > 0 ? 'hausse' : delta < 0 ? 'baisse' : ''}">${delta == null ? '' : delta > 0 ? '▲ +' + delta : delta < 0 ? '▼ ' + delta : '='}</td></tr>`;
  };
  $('tb-test').innerHTML = `<table class="mini">${ligne('Squats (1 min)', 'squats', '')}${ligne('Pompes', 'pompes', '')}${ligne('Gainage', 'gainage_s', 's')}</table>
    <p class="aide petit">Fait le ${new Date(dernier.fait_le).toLocaleDateString('fr-FR')}${avant ? ' · comparé au test du ' + new Date(avant.fait_le).toLocaleDateString('fr-FR') : ''}</p>`;
}
