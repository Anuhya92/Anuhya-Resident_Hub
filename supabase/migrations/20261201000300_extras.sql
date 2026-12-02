-- Resident Hub – small additions (run after the rls file).

-- Converts a Stockholm wall-clock time from a form ("2027-03-04T18:30") to an exact instant.
create or replace function public.stockholm_to_utc(p_local text)
returns timestamptz language sql stable as $$
  select (p_local::timestamp) at time zone 'Europe/Stockholm';
$$;
grant execute on function public.stockholm_to_utc(text) to authenticated;
