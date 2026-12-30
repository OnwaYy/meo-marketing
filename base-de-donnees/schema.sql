-- MEO Studio Marketing : base Supabase EN PLACE (projet hyckjouwpdyuxgozudsz).
-- Les noms entre guillemets reprennent ceux de l'app pour eviter une couche de traduction.
create table videos (
  id text primary key,
  platform text not null check (platform in ('tiktok','instagram','youtube')),
  title text not null default '', name text, date date not null, url text,
  views numeric, likes numeric, comments numeric, shares numeric, saves numeric, follows numeric,
  duration numeric, watch numeric, skip numeric,
  notes text, analysis text, analysed bigint, thumb text, updated bigint
);
create table posts (                           -- taches ET videos programmees
  id text primary key,
  title text not null, date date not null, time text default '',
  status text not null default 'idee' check (status in ('idee','tournage','pret','fait','programme','annule')),
  platforms text[] default '{}', notes text default '', thumb text, by text,
  "postId" text, vid text, at bigint, up text, pubs jsonb, "set" jsonb, updated bigint
);
create index posts_date on posts (date);
create table followers ( id text primary key, platform text not null, date date not null, count numeric not null, unique (platform, date) );
create table accounts ( id text primary key, url text );
create table settings ( id text primary key, text text, at bigint );
create table games ( id text primary key, name text not null, url text, poster text, wide text, at bigint,
  badges jsonb, facts jsonb, features jsonb, finding jsonb, passes jsonb, rivals jsonb );
create table gamestats ( id text primary key, game text not null references games(id) on delete cascade, at bigint not null,
  playing numeric, visits numeric, fav numeric, up numeric, down numeric, members numeric );
create index gamestats_game on gamestats (game);
create table members ( id text primary key, at bigint not null, count numeric not null, note text );

-- Historique : une ligne a chaque fois que les chiffres d'une video changent (rempli tout seul).
create table video_stats ( video text not null references videos(id) on delete cascade, at timestamptz not null default clock_timestamp(),
  views numeric, likes numeric, comments numeric, shares numeric, saves numeric, watch numeric, skip numeric, primary key (video, at) );

-- L'equipe : seuls les comptes presents ici voient les donnees.
create table equipe ( id uuid primary key references auth.users(id) on delete cascade, nom text not null, cree_le timestamptz not null default now() );

create schema prive;
grant usage on schema prive to authenticated;
create function prive.est_equipe() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.equipe where id = (select auth.uid())) $$;
revoke all on function prive.est_equipe() from public;
grant execute on function prive.est_equipe() to authenticated;

create function prive.historique() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (new.views,new.likes,new.comments,new.shares,new.saves,new.watch,new.skip)
     is distinct from (old.views,old.likes,old.comments,old.shares,old.saves,old.watch,old.skip) then
    insert into public.video_stats (video,views,likes,comments,shares,saves,watch,skip)
    values (new.id,new.views,new.likes,new.comments,new.shares,new.saves,new.watch,new.skip);
  end if;
  return new;
end $$;
revoke all on function prive.historique() from public;
create trigger historique after insert or update on videos for each row execute function prive.historique();

-- Inscription : 4 places. Appelee seulement par la fonction serveur "inscription".
create function rejoindre(uid uuid, prenom text) returns boolean language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(514631520);
  if (select count(*) from public.equipe) >= 4 then return false; end if;
  insert into public.equipe (id, nom) values (uid, prenom);
  return true;
end $$;
revoke all on function rejoindre(uuid, text) from public, anon, authenticated;
grant execute on function rejoindre(uuid, text) to service_role;

do $$ declare t text; begin
  foreach t in array array['videos','posts','followers','accounts','settings','games','gamestats','members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy equipe on public.%I for all to authenticated using ((select prive.est_equipe())) with check ((select prive.est_equipe()))', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
  foreach t in array array['video_stats','equipe'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy lecture on public.%I for select to authenticated using ((select prive.est_equipe()))', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Images : lecture par lien (identifiants impossibles a deviner), ajout et suppression par l'equipe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('images','images',true,33554432,array['image/png','image/jpeg','image/webp']);
create policy images_equipe on storage.objects for all to authenticated
  using (bucket_id = 'images' and (select prive.est_equipe())) with check (bucket_id = 'images' and (select prive.est_equipe()));
