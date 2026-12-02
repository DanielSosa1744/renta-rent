-- Guard against overlapping active bookings when creating/updating manual reservations

create or replace function public.prevent_manual_booking_overlap()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.origen = 'manual' and new.estado <> 'cancelado' then
    if exists (
      select 1
      from public.bookings b
      where b.user_id = new.user_id
        and b.property_id = new.property_id
        and b.id <> new.id
        and b.estado <> 'cancelado'
        and new.fecha_entrada < b.fecha_salida
        and new.fecha_salida > b.fecha_entrada
    ) then
      raise exception 'Las fechas seleccionadas se superponen con otra reserva activa en este alojamiento.'
        using errcode = '23P01';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger trg_bookings_prevent_manual_overlap
before insert or update on public.bookings
for each row
execute function public.prevent_manual_booking_overlap();
