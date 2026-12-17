-- Klerora - Fitness — schéma de synchronisation (Supabase, projet « klerora-projets »).
-- Déjà appliqué sur le serveur (migration « klerora_fitness_sync ») : ce fichier sert de documentation.
-- Les tables households / household_members et les fonctions create_household, join_household,
-- is_member, touch_item sont partagées avec Klerora - Projets et Klerora - Repas.

create table if not exists public.fitness_items (
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('kv','sessions','programs','plans','recipes','foodlog','dayplans','weights','chat')),
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null,                                   -- horodatage de l'appareil (le plus récent gagne)
  server_updated_at timestamptz not null default clock_timestamp(),  -- curseur de réception
  updated_by uuid default auth.uid(),
  primary key (household_id, kind, id)
);
create index if not exists fitness_items_pull on public.fitness_items (household_id, server_updated_at);
alter table public.fitness_items enable row level security;
create policy fitness_items_read on public.fitness_items for select to authenticated using (public.is_member(household_id));
create trigger fitness_items_touch before insert or update on public.fitness_items for each row execute function public.touch_item();
-- Écriture groupée réservée aux membres : public.push_fitness_items(p_household uuid, p_items jsonb)
alter publication supabase_realtime add table public.fitness_items;

-- Liaison Klerora - Repas : Fitness rejoint le foyer Repas (join_household), lit repas_items
-- (recipes, ingredients, plan, ratings) et écrit uniquement des lignes kind = 'workouts' (id « fit-AAAA-MM-JJ »)
-- via public.push_repas_items, pour que Repas adapte les repas les jours d'entraînement.
