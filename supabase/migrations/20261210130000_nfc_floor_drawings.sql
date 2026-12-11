begin;

create table public.nfc_floor_drawings (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  revision integer not null default 0 check (revision >= 0),
  shapes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(shapes) = 'array' and jsonb_array_length(shapes) <= 200)
);

alter table public.nfc_floor_drawings enable row level security;
revoke all on public.nfc_floor_drawings from public, anon, authenticated;
grant select on public.nfc_floor_drawings to authenticated;
grant select, insert, update on public.nfc_floor_drawings to service_role;
create policy floor_drawings_read on public.nfc_floor_drawings for select to authenticated using (
  (select public.has_panel_access()) and (owner_id = (select auth.uid()) or exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin
  ))
);

create function public.save_nfc_floor_drawing(actor uuid, target uuid, expected_revision integer, next_shapes jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  current_drawing public.nfc_floor_drawings%rowtype;
begin
  if actor is null or target is null or expected_revision is null or expected_revision < 0
    or jsonb_typeof(next_shapes) is distinct from 'array' then
    raise exception 'Invalid floor drawing';
  end if;
  perform 1 from public.profiles where id = actor and is_active and not must_change_password for share;
  if not found then raise exception 'Account unavailable'; end if;
  if actor <> target then perform public.assert_admin(actor); end if;

  insert into public.nfc_floor_drawings (owner_id) values (target) on conflict (owner_id) do nothing;
  select * into strict current_drawing from public.nfc_floor_drawings where owner_id = target for update;
  if current_drawing.shapes = next_shapes then return current_drawing.revision; end if;
  if current_drawing.revision <> expected_revision then
    raise exception 'Drawing conflict';
  end if;
  update public.nfc_floor_drawings
    set shapes = next_shapes, revision = current_drawing.revision + 1
    where owner_id = target;
  return current_drawing.revision + 1;
end;
$$;

revoke all on function public.save_nfc_floor_drawing(uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_nfc_floor_drawing(uuid, uuid, integer, jsonb) to service_role;
notify pgrst, 'reload schema';

commit;
