-- Allure : schéma complet de la base (à exécuter dans Supabase → SQL Editor)
-- Le script peut être relancé sans risque : il ne recrée pas ce qui existe déjà.

-- ===== Profil et réglages =====
create table if not exists profils (
  id uuid primary key references auth.users on delete cascade,
  prenom text not null,
  age int check (age between 10 and 100),
  niveau text check (niveau in ('debutant','un_peu_sportif','regulier')),
  conseils_actifs boolean default true,
  created_at timestamptz default now()
);

alter table profils add column if not exists fuseau text default 'Europe/Paris';
alter table profils add column if not exists rappel_seance_heure time default '18:00';
alter table profils add column if not exists hydratation_active boolean default false;
alter table profils add column if not exists hydratation_intervalle_h int default 2 check (hydratation_intervalle_h between 1 and 6);
alter table profils add column if not exists sommeil_actif boolean default false;
alter table profils add column if not exists sommeil_heure time default '22:30';

-- ===== Semaine : objectifs et disponibilité =====
create table if not exists semaines (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  debut date not null,
  objectifs text[] not null check (cardinality(objectifs) between 1 and 3),
  nb_seances int not null check (nb_seances between 1 and 7),
  duree_min int not null check (duree_min in (15,30,45,60)),
  unique (user_id, debut)
);

-- ===== Matériel possédé =====
create table if not exists materiel (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  type text not null,      -- tapis, halteres, kettlebell, elastiques, barre_traction, corde, banc, step, ballon, rouleau
  poids_kg numeric         -- pour haltères et kettlebell
);

-- ===== Mini-tests =====
create table if not exists mini_tests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  fait_le timestamptz default now(),
  squats int,
  pompes int,
  gainage_s int
);

-- ===== Séances réalisées =====
create table if not exists seances (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('renfo','cardio','course','salle')),
  duree_prevue_min int,
  fait_le timestamptz default now(),
  ressenti text check (ressenti in ('facile','correct','dur')),
  materiel_utilise text[],
  -- course (saisi depuis la montre)
  duree_reelle_min numeric,
  distance_km numeric,
  bpm_moyen int,
  bpm_max int
);
create index if not exists seances_user_date on seances (user_id, fait_le desc);

-- Détail des exercices de chaque séance
create table if not exists seance_exercices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  seance_id bigint not null references seances on delete cascade,
  exercice text not null,   -- clé de la bibliothèque (ex. 'pompes_genoux')
  series int,
  reps int,
  duree_s int,              -- pour les exercices chronométrés (gainage…)
  poids_kg numeric,
  passe boolean default false
);

-- ===== Progression =====
-- Niveau actuel par famille d'exercices (ex. famille 'pompes', variante 2 = sur les genoux)
create table if not exists progression_exercices (
  user_id uuid not null references auth.users on delete cascade,
  famille text not null,
  variante int not null default 1,
  reps_cible int not null default 8,
  maj_le timestamptz default now(),
  primary key (user_id, famille)
);

-- Dernière charge utilisée à la salle, par exercice
create table if not exists charges_salle (
  user_id uuid not null references auth.users on delete cascade,
  exercice text not null,
  poids_kg numeric not null,
  maj_le timestamptz default now(),
  primary key (user_id, exercice)
);

-- ===== Défis =====
create table if not exists defis (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  parent_id bigint references defis on delete cascade,   -- défi final dont celui-ci est une étape intermédiaire
  type text not null,          -- course_distance, pompes, squats, gainage…
  cible numeric not null,      -- ex. 5 (km), 30 (pompes), 120 (s)
  mode text check (mode in ('terminer','temps')),  -- pour la course
  progression numeric default 0,
  statut text default 'en_cours' check (statut in ('en_cours','reussi','abandonne')),
  cree_le timestamptz default now(),
  reussi_le timestamptz
);

-- ===== Notifications push =====
create table if not exists push_abonnements (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  cree_le timestamptz default now()
);

-- ===== Sécurité : chacun ne voit que ses propres données =====
do $$
declare t text;
begin
  foreach t in array array['semaines','materiel','mini_tests','seances','seance_exercices',
                           'progression_exercices','charges_salle','defis','push_abonnements'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own" on %I', t);
    execute format('create policy "own" on %I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

alter table profils enable row level security;
drop policy if exists "own" on profils;
create policy "own" on profils for all using (auth.uid() = id) with check (auth.uid() = id);

-- ===== Droits d'accès pour les utilisateurs connectés =====
-- (la RLS ci-dessus limite ensuite chacun à ses propres lignes)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- ===== Course : champs en plus (facultatifs) =====
alter table seances add column if not exists avec_montre boolean;
alter table seances add column if not exists effort int check (effort between 1 and 10);
alter table seances add column if not exists denivele_m int;
alter table seances add column if not exists allure_min_km numeric;   -- allure moyenne saisie depuis la montre

-- ===== Rappels : réglages et anti-doublons des notifications =====
alter table profils add column if not exists rappels jsonb default '{}'::jsonb;

create table if not exists rappels_envoyes (
  user_id uuid not null references auth.users on delete cascade,
  type text not null,
  cle text not null,
  envoye_le timestamptz default now(),
  primary key (user_id, type, cle)
);
alter table rappels_envoyes enable row level security;   -- aucune règle : seul le serveur (fonction « rappels ») y accède

-- ===== Droits du serveur (fonction « rappels ») =====
-- service_role est la clé réservée au serveur : elle n'est jamais dans le code du site.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- ===== Suivi du poids =====
create table if not exists poids (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  mesure_le date not null default current_date,
  kg numeric(5,1) not null check (kg between 20 and 400),
  unique (user_id, mesure_le)
);
alter table poids enable row level security;
drop policy if exists "own" on poids;
create policy "own" on poids for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on poids to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on poids to service_role;

-- ===== Note et ressenti par zone (fin de séance) =====
alter table seances add column if not exists note text;
alter table seances add column if not exists ressenti_zones jsonb;
