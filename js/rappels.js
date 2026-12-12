import { sb, VAPID_PUBLIC_KEY } from './supabase.js';
import { etat, bloque } from './etat.js';
import { $ } from './ui.js';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const JOURS_DEFAUT = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
const LIGNES = [
  ['seance', 'Rappel de séance', 'Les jours de séance, si elle n\'est pas déjà faite'],
  ['repos', 'Repos et récupération', 'Les jours de repos, et une alerte si tu enchaînes trop de séances'],
  ['bilan', 'Bilan du dimanche soir', 'Où tu en es sur tes objectifs'],
  ['eau', 'Hydratation', 'À intervalles réguliers dans la journée'],
  ['sommeil', 'Sommeil', 'Un rappel pour aller te coucher'],
];

const fuseau = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'Europe/Paris'; } };

// Réglages : valeurs par défaut + ce qui est enregistré dans le profil
export function reglages() {
  const d = {
    fuseau: fuseau(), jours: JOURS_DEFAUT[etat.semaine?.nb_seances] ?? [1, 3, 5],
    seance: { actif: true, heure: '18:00' }, repos: { actif: true, heure: '09:00' }, bilan: { actif: true, heure: '19:00' },
    eau: { actif: false, debut: '09:00', fin: '21:00', toutes: 2 }, sommeil: { actif: false, heure: '22:30' },
  };
  const s = etat.profil?.rappels ?? {};
  for (const k of Object.keys(d)) d[k] = typeof d[k] === 'object' && !Array.isArray(d[k]) ? { ...d[k], ...(s[k] ?? {}) } : s[k] ?? d[k];
  return d;
}

const b64 = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// État des notifications sur cet appareil
async function etatPush() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installee = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (ios && !installee) return 'installer';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'indisponible';
  if (Notification.permission === 'denied') return 'refuse';
  if (Notification.permission !== 'granted') return 'inactif';
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ? 'actif' : 'inactif';
}

export const htmlRappels = () => `
  <h3>Rappels</h3>
  <p class="aide" id="rp-etat">…</p>
  <div class="rp-actions">
    <button class="btn" id="rp-activer" hidden>Activer les notifications</button>
    <button class="btn secondaire" id="rp-test" hidden>Envoyer un test</button>
    <button class="btn secondaire" id="rp-desactiver" hidden>Désactiver sur cet appareil</button>
  </div>
  <p class="msg" id="rp-msg"></p>
  <div id="rp-config">
    <p class="aide petit">Mes jours de séance</p>
    <div class="chips petits" id="rp-jours"></div>
    <div id="rp-lignes"></div>
  </div>`;

export function brancherRappels() {
  const cfg = reglages();
  const msg = t => { $('rp-msg').textContent = t; };

  $('rp-jours').innerHTML = JOURS.map((j, i) => `<button type="button" class="chip ${cfg.jours.includes(i + 1) ? 'actif' : ''}" data-jour="${i + 1}">${j}</button>`).join('');
  $('rp-lignes').innerHTML = LIGNES.map(([k, titre, aide]) => `
    <div class="rp-ligne">
      <label class="ligne-check"><input type="checkbox" data-actif="${k}" ${cfg[k].actif ? 'checked' : ''}> <span><b>${titre}</b><small>${aide}</small></span></label>
      <div class="rp-heures">${k === 'eau'
        ? `<select data-eau="toutes">${[1, 2, 3, 4].map(n => `<option value="${n}"${cfg.eau.toutes === n ? ' selected' : ''}>toutes les ${n} h</option>`).join('')}</select>
           <input type="time" data-eau="debut" value="${cfg.eau.debut}" aria-label="De"> <span>à</span> <input type="time" data-eau="fin" value="${cfg.eau.fin}" aria-label="À">`
        : `<input type="time" data-heure="${k}" value="${cfg[k].heure}" aria-label="Heure">`}</div>
    </div>`).join('');

  let minuterie;
  const enregistrer = () => {
    clearTimeout(minuterie);
    minuterie = setTimeout(async () => {
      cfg.fuseau = fuseau();
      Object.assign(etat.profil, { rappels: cfg });
      if (etat.demo) return msg('Mode démo : rien n\'est enregistré.');
      const { error } = await sb.from('profils').update({ rappels: cfg }).eq('id', etat.uid);
      msg(error ? 'Erreur : ' + error.message : 'Réglages enregistrés ✅');
    }, 500);
  };

  $('rp-jours').onclick = e => {
    const b = e.target.closest('[data-jour]');
    if (!b) return;
    const j = +b.dataset.jour;
    cfg.jours = cfg.jours.includes(j) ? cfg.jours.filter(x => x !== j) : [...cfg.jours, j].sort();
    b.classList.toggle('actif', cfg.jours.includes(j));
    enregistrer();
  };
  $('rp-lignes').onchange = e => {
    const t = e.target;
    if (t.dataset.actif) cfg[t.dataset.actif].actif = t.checked;
    else if (t.dataset.heure) cfg[t.dataset.heure].heure = t.value || cfg[t.dataset.heure].heure;
    else if (t.dataset.eau) cfg.eau[t.dataset.eau] = t.dataset.eau === 'toutes' ? +t.value : (t.value || cfg.eau[t.dataset.eau]);
    enregistrer();
  };

  const TEXTES = {
    installer: "Sur iPhone, les notifications ne marchent que si Allure est installée : ouvre le site dans Safari, touche Partager puis « Sur l'écran d'accueil », et ouvre l'appli depuis son icône.",
    indisponible: "Ce navigateur ne gère pas les notifications. Sur iPhone, installe Allure sur l'écran d'accueil.",
    refuse: "Les notifications sont bloquées pour Allure. Autorise-les dans les réglages de l'appareil (iPhone : Réglages → Notifications → Allure), puis reviens ici.",
    inactif: 'Les notifications ne sont pas activées sur cet appareil.',
    actif: 'Les notifications sont activées sur cet appareil ✅',
  };
  async function rafraichir() {
    const e = await etatPush();
    $('rp-etat').textContent = TEXTES[e];
    $('rp-activer').hidden = e !== 'inactif';
    $('rp-test').hidden = $('rp-desactiver').hidden = e !== 'actif';
  }

  $('rp-activer').onclick = async () => {
    if (bloque()) return;
    if (!VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY.startsWith('COLLE')) return msg('Clé de notification manquante dans js/supabase.js (VAPID_PUBLIC_KEY).');
    try {
      if (await Notification.requestPermission() !== 'granted') return rafraichir();
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC_KEY) });
      const j = sub.toJSON();
      const { error } = await sb.from('push_abonnements').upsert({ user_id: etat.uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
      if (error) throw error;
      enregistrer();                                   // enregistre aussi les réglages (et le fuseau)
      msg('Notifications activées. Touche « Envoyer un test » pour vérifier.');
    } catch (e) { msg('Erreur : ' + (e.message ?? e)); }
    rafraichir();
  };

  $('rp-desactiver').onclick = async () => {
    if (bloque()) return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { await sb.from('push_abonnements').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    msg('Notifications désactivées sur cet appareil.');
    rafraichir();
  };

  $('rp-test').onclick = async () => {
    if (bloque()) return;
    msg('Envoi…');
    const { data, error } = await sb.functions.invoke('rappels', { body: { test: true } });
    if (error) return msg('Erreur : la fonction « rappels » ne répond pas (' + (error.message ?? error) + ').');
    if (data?.envoyees) return msg('Test envoyé : la notification arrive dans quelques secondes.');
    if (data?.erreurs?.length) return msg(`Envoi refusé : ${data.erreurs[0].slice(0, 160)}`);
    msg(data?.abonnes === 0 ? 'Aucun appareil abonné côté serveur : touche « Désactiver » puis « Activer » à nouveau.' : 'Rien n\'a été envoyé.');
  };

  rafraichir();
}
