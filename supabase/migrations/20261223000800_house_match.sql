-- =====================================================================
-- D33: two controls on a house — the mobile number and the name
--
-- The number settles identity when it is there. The name is the second
-- control, for the moment somebody mistypes a digit: 9876500011 and
-- 9876500012 are different numbers, so the number alone would happily
-- create "Murugan" twice. Comparing names catches that.
--
-- Spelling is compared with trigrams rather than exact text, because
-- "முருகன்" and "முருகன் " and "Murugan" are three ways the same man gets
-- written down by three tired people on a hot afternoon.
--
-- A warning, never a refusal. Two houses in a village really can belong to
-- men of the same name, and a judge at a gate must be able to say "no,
-- this is a different Murugan" and carry on.
--
-- Note what this does NOT return: the matched house's mobile number. The
-- function is SECURITY DEFINER, so it would hand back a column the grants
-- restrict. It has no need to — whoever is asking already typed the number
-- they are checking — so it reports only which control matched.
--
-- Re-runnable.
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

create or replace function find_similar_houses(
  p_event_id uuid,
  p_phone    text default null,
  p_name     text default null,
  p_house_no text default null
)
returns table (
  id         uuid,
  house_no   text,
  owner_name text,
  street     text,
  why        text,         -- 'phone', 'house_no' or 'name': what the screen tells the judge
  certainty  text          -- 'exact' means stop; 'similar' only warns
)
language sql stable security definer set search_path = public, extensions as $$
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
           and extensions.similarity(lower(h.owner_name), lower(p_name)) > 0.4)
     )
   order by certainty,
            extensions.similarity(lower(h.owner_name), lower(coalesce(p_name, ''))) desc
   limit 5;
$$;

-- Judges need this as much as the admin: they are the ones standing at the
-- gate. The public never does.
grant execute on function find_similar_houses(uuid, text, text, text) to authenticated;
revoke all on function find_similar_houses(uuid, text, text, text) from anon, public;

create index if not exists houses_owner_name_trgm
  on houses using gin (lower(owner_name) extensions.gin_trgm_ops);
