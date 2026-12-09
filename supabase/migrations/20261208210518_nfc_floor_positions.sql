begin;

alter table public.nfc_links
  add column floor_x integer,
  add column floor_y integer,
  add constraint nfc_floor_coordinates check (
    (floor_x is null and floor_y is null) or
    (floor_x is not null and floor_y is not null and floor_x between 0 and 100000 and floor_y between 0 and 100000)
  );

-- Se bloquean solo las etiquetas movidas. Dos usuarios pueden editar mesas distintas.
create function public.save_nfc_positions(actor uuid, target uuid, moves jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare affected integer;
begin
  if actor is null or target is null or jsonb_typeof(moves) is distinct from 'array' then
    raise exception 'Invalid positions';
  end if;
  perform 1 from public.profiles where id=actor and is_active and not must_change_password for share;
  if not found then raise exception 'Account unavailable'; end if;
  if actor<>target then perform public.assert_admin(actor); end if;
  perform n.id from public.nfc_links n
    join jsonb_to_recordset(moves) m(id bigint) on m.id=n.id
    where n.owner_id=target order by n.id for update of n;
  update public.nfc_links n set floor_x=m.x, floor_y=m.y
    from jsonb_to_recordset(moves) m(id bigint, x integer, y integer, old_x integer, old_y integer)
    where n.id=m.id and n.owner_id=target and
      ((n.floor_x is not distinct from m.old_x and n.floor_y is not distinct from m.old_y)
       or (n.floor_x is not distinct from m.x and n.floor_y is not distinct from m.y));
  get diagnostics affected = row_count;
  if affected<>jsonb_array_length(moves) then raise exception 'Layout conflict'; end if;
end; $$;
revoke all on function public.save_nfc_positions(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_nfc_positions(uuid,uuid,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
