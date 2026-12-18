import { sb } from './supabase.js';
import { montrer, $, esc, aller } from './ui.js';
import { etat, charger, bloque, effacerSnapshot } from './etat.js';
import { FAMILLES } from './exercices.js';
import { nomSalle } from './salle.js';
import { htmlRappels, brancherRappels } from './rappels.js';
import { CATALOGUE } from './materiel.js';
import { OBJECTIFS } from './objectifs.js';
import { lancerOnboarding } from './onboarding.js';
import * as st from './stats.js';

const TYPES = { renfo: 'Renforcement', cardio: 'Cardio maison', course: 'Course', salle: 'Salle' };
const ZONES = { jambes: 'Jambes', haut: 'Haut du corps', abdos: 'Abdos', dos: 'Dos', cardio: 'Cardio' };
const NIV_ZONE = { facile: 'facile', correct: 'bien', dur: 'dur' };
const RESSENTI = { facile: 'Trop facile', correct: 'Correct', dur: 'Trop dur' };
const NIVEAUX = { debutant: 'Débutant', un_peu_sportif: 'Un peu sportif', regulier: 'Régulier' };
const virgule = v => String(Math.round(v * 10) / 10).replace('.', ',');

const entete = titre => `<header class="entete"><button class="retour solo-mobile" data-aller="accueil" aria-label="Retour">←</button><h2>${titre}</h2><span class="vide"></span></header>`;
const brancher = racine => racine.querySelectorAll('[data-aller]').forEach(b => b.onclick = () => aller(b.dataset.aller));

// ---------- Historique ----------

export function afficherHistorique() {
  montrer('historique');
  const exos = {};
  for (const e of etat.exos) (exos[e.seance_id] ??= []).push(e);
  const nomExo = k => { if (k.startsWith('salle.')) return nomSalle(k) ?? k; const [f, v] = k.split('.'); return FAMILLES[f]?.variantes[v]?.nom ?? k; };

  $('hist').innerHTML = entete('Historique') + (etat.seances.map(s => {
    const liste = exos[s.id] ?? [];
    const detail = s.type === 'course'
      ? `<p>${s.distance_km ? virgule(Number(s.distance_km)) + ' km' : ''} ${s.bpm_moyen ? '· ' + s.bpm_moyen + ' bpm moyen' : ''}</p>`
      : liste.length ? `<ul>${liste.map(e => `<li>${esc(nomExo(e.exercice))} — ${e.passe ? 'passé' : `${e.series ?? ''}× ${e.reps ? e.reps : e.duree_s + ' s'}${e.poids_kg ? ' · ' + e.poids_kg + ' kg' : ''}`}</li>`).join('')}</ul>` : '<p class="aide">Pas de détail.</p>';
    const zonesTxt = s.ressenti_zones ? Object.entries(s.ressenti_zones).map(([g, r]) => `${ZONES[g] ?? g} : ${NIV_ZONE[r] ?? r}`).join(' · ') : '';
    const extra = (zonesTxt ? `<p class="aide">Ressenti par zone : ${esc(zonesTxt)}</p>` : '') + (s.note ? `<p class="note-h">« ${esc(s.note)} »</p>` : '');
    return `<details class="seance-h"><summary>
      <span class="h-date">${new Date(s.fait_le).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      <b>${TYPES[s.type]}</b><span>${Math.round(st.minutes(s))} min</span><span class="pastille ${s.ressenti}">${RESSENTI[s.ressenti] ?? ''}</span></summary>${detail}${extra}</details>`;
  }).join('') || '<p class="vide">Aucune séance enregistrée pour le moment.</p>');
  brancher($('hist'));
}

// ---------- Défis ----------

export function afficherDefis() {
  montrer('defis');
  const { defis } = etat;
  const c = st.ctxDefi(etat);
  const ligne = (d, enfant = false) => {
    const t = st.TYPES_DEFI[d.type], e = st.estimerDefi(d, c);
    const pct = Math.min(100, e.actuel / d.cible * 100);
    return `<div class="defi${enfant ? ' etape' : ''}"><p>${e.actuel >= d.cible ? '✅' : enfant ? '↳' : '🎯'} <b>${enfant ? 'Étape' : t.label}</b> · ${virgule(e.actuel)} / ${virgule(d.cible)} ${t.unite}${d.mode === 'temps' ? ' (en temps)' : ''}</p>
      <div class="barre-prog"><i style="width:${pct}%"></i></div><p class="aide petit">${esc(e.texte)}</p></div>`;
  };
  const racines = defis.filter(d => !d.parent_id);

  $('df').innerHTML = entete('Défis') + `
    <div class="df-grille">
      <div class="carte-tb">${racines.map(d => ligne(d) + defis.filter(x => x.parent_id === d.id).sort((a, b) => a.cible - b.cible).map(x => ligne(x, true)).join('')).join('<hr>')
        || '<p class="vide">Aucun défi. Crée le premier !</p>'}</div>
      <form class="carte-tb" id="df-form">
        <h3>Nouveau défi</h3>
        <label>Défi <select id="df-type">${Object.entries(st.TYPES_DEFI).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <label><span>Objectif <span id="df-unite"></span></span><input type="number" id="df-cible" min="1" step="any" required></label>
        <label id="df-mode-bloc" hidden>But <select id="df-mode"><option value="terminer">Terminer sans objectif de vitesse</option><option value="temps">Faire un temps</option></select></label>
        <p class="aide" id="df-aide"></p>
        <button class="btn" type="submit">Créer le défi</button>
        <p class="msg" id="df-msg"></p>
      </form>
    </div>`;
  brancher($('df'));

  const maj = () => {
    const type = $('df-type').value, t = st.TYPES_DEFI[type];
    $('df-cible').value = st.suggestion(type, c);
    $('df-unite').textContent = `(${t.unite})`;
    $('df-mode-bloc').hidden = !type.startsWith('course');
    $('df-aide').textContent = `Tu en es à ${virgule(st.valeurActuelle(type, c))} ${t.unite}. L'appli propose un premier objectif adapté ; si tu en choisis un plus dur, elle ajoute des étapes intermédiaires.`;
  };
  $('df-type').onchange = maj;
  maj();

  $('df-form').onsubmit = async e => {
    e.preventDefault();
    if (bloque()) return;
    const type = $('df-type').value, cible = Number($('df-cible').value);
    const actuel = st.valeurActuelle(type, c), sugg = st.suggestion(type, c);
    const mode = type.startsWith('course') ? $('df-mode').value : null;
    const { data: parent, error } = await sb.from('defis').insert({ user_id: etat.uid, type, cible, mode }).select('id').single();
    if (error) return $('df-msg').textContent = 'Erreur : ' + error.message;
    if (cible > sugg * 1.2 && cible > actuel) {
      const pas = (cible - actuel) / 3, arrondi = v => type === 'course_distance' ? Math.round(v * 2) / 2 : Math.round(v);
      const etapes = [1, 2].map(k => arrondi(actuel + pas * k)).filter((v, i, t) => v > actuel && v < cible && t.indexOf(v) === i);
      if (etapes.length) await sb.from('defis').insert(etapes.map(v => ({ user_id: etat.uid, parent_id: parent.id, type, cible: v, mode })));
    }
    await charger(etat.uid);
    afficherDefis();
  };
}

// ---------- Mini-test ----------

export function afficherMiniTest() {
  montrer('minitest');
  $('mt').innerHTML = entete('Refaire le mini-test') + `
    <form class="carte-tb form-mt" id="mt-form">
      <p class="aide">Fais chaque test à fond, puis note le résultat. Il sera comparé à ton précédent mini-test.</p>
      <label>Squats en 1 minute <input type="number" id="mt-squats" min="0" required></label>
      <label>Pompes d'affilée (sur les genoux si besoin) <input type="number" id="mt-pompes" min="0" required></label>
      <label>Gainage, secondes tenues <input type="number" id="mt-gainage" min="0" required></label>
      <button class="btn" type="submit">Enregistrer</button><p class="msg" id="mt-msg"></p>
    </form>`;
  brancher($('mt'));
  $('mt-form').onsubmit = async e => {
    e.preventDefault();
    if (bloque()) return;
    const { error } = await sb.from('mini_tests').insert({
      user_id: etat.uid, squats: +$('mt-squats').value, pompes: +$('mt-pompes').value, gainage_s: +$('mt-gainage').value,
    });
    if (error) return $('mt-msg').textContent = 'Erreur : ' + error.message;
    await charger(etat.uid);
    aller('tableau');
  };
}

// ---------- Paramètres ----------

const themeActuel = () => { try { return localStorage.getItem('allure-theme') || 'auto'; } catch { return 'auto'; } };
function appliquerTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { t === 'auto' ? localStorage.removeItem('allure-theme') : localStorage.setItem('allure-theme', t); } catch {}
}

export function afficherParametres() {
  montrer('parametres');
  const p = etat.profil;
  const mat = etat.materiel;
  $('pa').innerHTML = entete('Paramètres') + `
    <div class="pa-grille">
      <form class="carte-tb" id="pa-profil">
        <h3>Profil</h3>
        <label>Prénom <input type="text" id="pa-prenom" value="${esc(p.prenom)}" maxlength="30" required></label>
        <label>Âge <input type="number" id="pa-age" value="${p.age ?? ''}" min="10" max="100" required></label>
        <label>Niveau <select id="pa-niveau">${Object.entries(NIVEAUX).map(([k, v]) => `<option value="${k}"${p.niveau === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="ligne-check"><input type="checkbox" id="pa-conseils" ${p.conseils_actifs !== false ? 'checked' : ''}> Afficher les conseils pour débutants</label>
        <button class="btn" type="submit">Enregistrer</button><p class="msg" id="pa-msg"></p>
      </form>

      <div class="carte-tb">
        <h3>Apparence</h3>
        <div class="chips" id="pa-theme" role="radiogroup" aria-label="Thème">
          ${[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, v]) => `<button type="button" class="chip${themeActuel() === k ? ' actif' : ''}" data-theme="${k}" role="radio" aria-checked="${themeActuel() === k}">${v}</button>`).join('')}
        </div>
        <p class="aide petit">Automatique suit le réglage de ton téléphone ou de ton ordinateur.</p>
      </div>

      <div class="carte-tb">
        <h3>Ma semaine</h3>
        <p class="aide">${etat.semaine ? `${etat.semaine.nb_seances} séances de ${etat.semaine.duree_min} min · ${etat.semaine.objectifs.map(o => OBJECTIFS[o].label).join(', ')}` : ''}</p>
        <button class="btn secondaire" id="pa-semaine">Modifier mes objectifs et ma disponibilité</button>
      </div>

      <div class="carte-tb">
        <h3>Mon matériel</h3>
        <ul class="liste-mat">${mat.map(m => `<li>${CATALOGUE[m.type]?.nom ?? m.type}${m.poids_kg ? ' · ' + m.poids_kg + ' kg' : ''}<button class="lien" data-suppr="${m.id}">Retirer</button></li>`).join('') || '<li class="vide">Aucun matériel.</li>'}</ul>
        <p class="aide petit">Pour ajouter du matériel, touche « + » au moment de lancer une séance.</p>
      </div>

      <div class="carte-tb" id="pa-rappels">${htmlRappels()}</div>

      <div class="carte-tb">
        <h3>Mes données</h3>
        <button class="btn secondaire" id="pa-export">Exporter en JSON</button>
        <button class="btn secondaire" id="pa-deco">Se déconnecter</button>
      </div>

      <div class="carte-tb">
        <h3>À propos</h3>
        <p class="aide petit">Images des exercices : <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">Free Exercise DB</a>, domaine public (Unlicense). Les burpees et les jumping jacks ont été créés pour Allure. Les images marquées indicatives montrent un mouvement proche.</p>
      </div>
    </div>`;
  brancher($('pa'));
  document.querySelectorAll('#pa-theme .chip').forEach(b => b.onclick = () => {
    appliquerTheme(b.dataset.theme);
    document.querySelectorAll('#pa-theme .chip').forEach(c => { c.classList.toggle('actif', c === b); c.setAttribute('aria-checked', c === b); });
  });

  $('pa-profil').onsubmit = async e => {
    e.preventDefault();
    if (bloque()) return;
    const maj = { prenom: $('pa-prenom').value.trim(), age: +$('pa-age').value, niveau: $('pa-niveau').value, conseils_actifs: $('pa-conseils').checked };
    const { error } = await sb.from('profils').update(maj).eq('id', etat.uid);
    if (error) return $('pa-msg').textContent = 'Erreur : ' + error.message;
    Object.assign(etat.profil, maj);
    $('pa-msg').textContent = 'Enregistré ✅';
  };
  brancherRappels();
  $('pa-semaine').onclick = () => aller('semaine');
  $('pa').querySelectorAll('[data-suppr]').forEach(b => b.onclick = async () => {
    if (bloque()) return;
    await sb.from('materiel').delete().eq('id', b.dataset.suppr);
    await charger(etat.uid);
    afficherParametres();
  });
  $('pa-export').onclick = () => {
    const { profil, semaine, materiel, progression, seances, exos, semaines, tests, defis } = etat;
    const blob = new Blob([JSON.stringify({ profil, semaine, materiel, progression, seances, exos, semaines, tests, defis }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'allure-donnees.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  };
  $('pa-deco').onclick = async () => { if (etat.demo) return location.search = ''; effacerSnapshot(); await sb.auth.signOut(); montrer('auth'); };
}
