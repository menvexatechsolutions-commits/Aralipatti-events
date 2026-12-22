-- =====================================================================
-- TEST DATA ONLY — throwaway houses for rehearsing rangoli judging.
--
-- The number here is arbitrary. The real village list is whatever gets typed
-- in: no screen, query or test may assume a fixed count.
--
-- Every house number starts with T, so test rows can never be confused
-- with the real street list typed in before the event.
--
-- Delete them all before the real house list goes in:
--     delete from houses where house_no like 'T%';
-- =====================================================================

insert into houses (event_id, house_no, owner_name, street)
select
  'e7000000-0000-4000-8000-000000000001',
  'T' || lpad(n::text, 3, '0'),
  'Test owner ' || n,
  (array['வடக்குத் தெரு', 'மேலத் தெரு', 'தெற்குத் தெரு', 'கிழக்குத் தெரு'])[1 + (n % 4)]
from generate_series(1, 60) as n
on conflict (event_id, house_no) do nothing;
