create or replace function public.reschedule_booking(p_booking uuid, p_date date, p_slot smallint)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.bookings;
  v_new public.bookings;
begin
  select * into v_old
  from public.bookings
  where id = p_booking
  for update;

  if v_old.id is null or v_old.flat_id is distinct from public.my_flat() then
    raise exception 'ERR_NOT_FOUND';
  end if;
  if v_old.status <> 'active' or v_old.checked_in_at is not null then
    raise exception 'ERR_NOT_ACTIVE_BOOKING';
  end if;

  perform public.cancel_booking(p_booking);
  v_new := public.book_slot(p_date, p_slot);
  return v_new;
end;
$$;

grant execute on function public.reschedule_booking(uuid, date, smallint) to authenticated;
