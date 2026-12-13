// @ts-nocheck
// Edge Function "rappels" : envoie les notifications push d'Allure.
// Appelée toutes les 15 minutes par pg_cron (en-tête x-cron-secret), ou par le bouton « Envoyer un test » de l'appli (jeton de l'utilisateur).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

// ---------- Planning (fonctions pures) ----------
//BEGIN-PLAN
const PAS = 15;                                         // minutes entre deux passages du cron
const min = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const dans = (m, debut) => m >= debut && m < debut + PAS;

// Date, jour de la semaine (1 = lundi … 7 = dimanche) et minutes depuis minuit, dans le fuseau de l'utilisateur
function local(now, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, jour: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1, minutes: +p.hour * 60 + +p.minute };
}

const decaler = (date, n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Notifications à envoyer maintenant. ctx = { faitAujourdhui, enchaine, semaineFaites, semainePrevues }
function dues(cfg, loc, ctx) {
  const out = [];
  const jours = cfg.jours ?? [];
  const jourSeance = jours.includes(loc.jour);

  if (cfg.seance?.actif && jourSeance && dans(loc.minutes, min(cfg.seance.heure)) && !ctx.faitAujourdhui)
    out.push({ type: 'seance', cle: loc.date, titre: "C'est l'heure de ta séance 💪", texte: 'Ouvre Allure pour lancer ta séance du jour.', url: './' });

  if (cfg.repos?.actif && dans(loc.minutes, min(cfg.repos.heure))) {
    if (ctx.enchaine >= 3)
      out.push({ type: 'repos-alerte', cle: loc.date, titre: 'Pense à te reposer 😴', texte: `Tu as enchaîné ${ctx.enchaine} jours de séance. Un jour de repos aide à progresser.`, url: './' });
    else if (jours.length && !jourSeance)
      out.push({ type: 'repos', cle: loc.date, titre: 'Jour de repos 😌', texte: 'Pas de séance aujourd\'hui : quelques étirements ou une marche tranquille.', url: './' });
  }

  if (cfg.eau?.actif) {
    const pas = Math.max(1, cfg.eau.toutes ?? 2) * 60;
    for (let t = min(cfg.eau.debut); t <= min(cfg.eau.fin); t += pas)
      if (dans(loc.minutes, t)) out.push({ type: 'eau', cle: `${loc.date}-${t}`, titre: 'Un verre d\'eau 💧', texte: 'Pense à boire un peu.', url: './' });
  }

  if (cfg.sommeil?.actif && dans(loc.minutes, min(cfg.sommeil.heure)))
    out.push({ type: 'sommeil', cle: loc.date, titre: 'Il est temps de se coucher 🌙', texte: 'Un bon sommeil, c\'est là que le corps progresse.', url: './' });

  if (cfg.bilan?.actif && loc.jour === 7 && dans(loc.minutes, min(cfg.bilan.heure)))
    out.push({ type: 'bilan', cle: loc.date, titre: 'Ton bilan de la semaine 📊', texte: `${ctx.semaineFaites}/${ctx.semainePrevues} séances cette semaine. Ouvre Allure pour voir où tu en es.`, url: './?page=bilan' });

  return out;
}

// Nombre de jours consécutifs avec séance, en remontant depuis hier
function enchaine(datesSeances, loc) {
  let n = 0, d = decaler(loc.date, -1);
  while (datesSeances.has(d)) { n++; d = decaler(d, -1); }
  return n;
}
//END-PLAN

// ---------- Envoi ----------

async function envoyer(userId, notif) {
  const { data: abos, error } = await admin.from('push_abonnements').select('id, endpoint, p256dh, auth').eq('user_id', userId);
  const res = { envoyees: 0, abonnes: abos?.length ?? 0, erreurs: [] as string[] };
  if (error) res.erreurs.push(`lecture des abonnements : ${error.message}`);
  for (const a of abos ?? []) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(notif), { TTL: 3600 });
      res.envoyees++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await admin.from('push_abonnements').delete().eq('id', a.id);   // abonnement périmé
      res.erreurs.push(`${e.statusCode ?? ''} ${e.body ?? e.message}`.trim());
      console.error('Envoi impossible', a.endpoint.slice(0, 40), e.statusCode, e.body ?? e.message);
    }
  }
  return res;
}

async function contexte(userId, cfg, loc) {
  const tz = cfg.fuseau ?? 'Europe/Paris';
  const depuis = new Date(Date.now() - 10 * 86400000).toISOString();
  const { data } = await admin.from('seances').select('fait_le').eq('user_id', userId).gte('fait_le', depuis);
  const dates = new Set((data ?? []).map((s) => local(new Date(s.fait_le), tz).date));
  const lundi = decaler(loc.date, -(loc.jour - 1));
  const { data: sem } = await admin.from('semaines').select('nb_seances').eq('user_id', userId).eq('debut', lundi).maybeSingle();
  return {
    faitAujourdhui: dates.has(loc.date),
    enchaine: enchaine(dates, loc),
    semaineFaites: [...dates].filter((d) => d >= lundi && d <= loc.date).length,
    semainePrevues: sem?.nb_seances ?? (cfg.jours ?? []).length,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

  const secret = req.headers.get('x-cron-secret');
  const cron = !!secret && secret === Deno.env.get('CRON_SECRET');

  // Appel depuis l'appli : on identifie l'utilisateur et on lui envoie une notification de test
  if (!cron) {
    const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
    const { data } = await admin.auth.getUser(jeton);
    if (!data?.user) return json({ erreur: 'Non autorisé' }, 401);
    return json(await envoyer(data.user.id, { titre: 'Allure ✅', texte: 'Les notifications fonctionnent !', url: './', tag: 'test' }));
  }

  // Passage du cron : on regarde les rappels dus pour chaque utilisateur
  const { data: profils } = await admin.from('profils').select('id, rappels');
  const maintenant = new Date();
  let total = 0;
  for (const p of profils ?? []) {
    const cfg = p.rappels;
    if (!cfg || !Object.keys(cfg).length) continue;
    const loc = local(maintenant, cfg.fuseau ?? 'Europe/Paris');
    const ctx = await contexte(p.id, cfg, loc);
    for (const n of dues(cfg, loc, ctx)) {
      const { error } = await admin.from('rappels_envoyes').insert({ user_id: p.id, type: n.type, cle: n.cle });
      if (error) continue;                                           // déjà envoyé (clé unique) ou erreur
      total += (await envoyer(p.id, { titre: n.titre, texte: n.texte, url: n.url, tag: n.type })).envoyees;
    }
  }
  await admin.from('rappels_envoyes').delete().lt('envoye_le', new Date(Date.now() - 30 * 86400000).toISOString());
  return json({ envoyees: total });
});
