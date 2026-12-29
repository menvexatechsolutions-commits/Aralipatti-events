-- =====================================================================
-- D109 - a name in both scripts
--
-- A judge types "Meenal" at a gate because the English keyboard is the
-- one already open, and the Tamil page then shows a village full of
-- Latin names. Nobody minds much, but it is not what the page is for.
--
-- Translating a name is not a thing that exists: "Meenal" means nothing
-- in Tamil, it only has a Tamil spelling, and there is more than one of
-- those - மீனல், மீனா, மீனாள் - because Latin letters do not carry the
-- differences Tamil writes down. So the app guesses, shows the guess,
-- and keeps only what a person has looked at and accepted.
--
-- Hence two columns rather than one. owner_name is what was typed;
-- owner_name_ta is the Tamil spelling somebody confirmed. The Tamil
-- page prefers the second and falls back to the first, so a house
-- nobody got round to is still a house with a name on it.
-- =====================================================================

alter table houses
  add column if not exists owner_name_ta text;

comment on column houses.owner_name_ta is
  'The owner''s name in Tamil letters, as a person confirmed it. Never written by the app on its own (D109).';

-- The near-match search a judge uses before adding a house has to look
-- at both spellings, or Team B typing "மீனாள்" at a gate will not be
-- told that Team A already added "Meenal" there, and the house goes on
-- the list twice.
--
-- This replaces the function that was there; it is not a second one.
-- Two overloads of the same name is how a call ends up ambiguous.
drop function if exists find_similar_houses(uuid, text);

create or replace function find_similar_houses(
  p_event_id uuid,
  p_phone    text default null,
  p_name     text default null,
  p_house_no text default null
)
returns table (id uuid, house_no text, owner_name text, street text, why text, certainty text)
language sql stable security definer set search_path to 'public', 'extensions' as $$
  select h.id, h.house_no, h.owner_name, h.street,
         case
           when p_phone    is not null and h.owner_phone = p_phone    then 'phone'
           when p_house_no is not null and h.house_no    = p_house_no then 'house_no'
           else 'name'
         end as why,
         case
           when (p_phone is not null and h.owner_phone = p_phone)
             or (p_house_no is not null and h.house_no = p_house_no)
           then 'exact' else 'similar'
         end as certainty
    from houses h
   where h.event_id = p_event_id
     and (
       (p_phone is not null and h.owner_phone = p_phone)
       or (p_house_no is not null and p_house_no <> '' and h.house_no = p_house_no)
       or (p_name is not null and length(p_name) > 2
           and (
             extensions.similarity(lower(h.owner_name), lower(p_name)) > 0.4
             or extensions.similarity(lower(coalesce(h.owner_name_ta, '')), lower(p_name)) > 0.4
           ))
     )
   order by certainty,
            greatest(
              extensions.similarity(lower(h.owner_name), lower(coalesce(p_name, ''))),
              extensions.similarity(lower(coalesce(h.owner_name_ta, '')), lower(coalesce(p_name, '')))
            ) desc
   limit 5;
$$;

revoke execute on function find_similar_houses(uuid, text, text, text) from public, anon;
grant execute on function find_similar_houses(uuid, text, text, text) to authenticated;
