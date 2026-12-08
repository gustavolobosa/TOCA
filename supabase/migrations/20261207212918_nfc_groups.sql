begin;

create table public.nfc_groups (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id),
  name text not null check (length(trim(name)) between 1 and 100),
  destination_type text not null,
  destination_url text not null,
  option_buttons jsonb not null default '[]',
  revision integer not null default 1,
  unique (owner_id,id),
  check (jsonb_typeof(option_buttons)='array'),
  check (case when destination_type='options' then
    destination_url='/opciones/grupo/' || id::text and jsonb_array_length(option_buttons)>0
    else public.valid_nfc_destination(destination_type,destination_url) end)
);
alter table public.nfc_groups enable row level security;
revoke all on public.nfc_groups from public,anon,authenticated;
grant select on public.nfc_groups to authenticated;
grant select,insert,update,delete on public.nfc_groups to service_role;
create policy groups_read on public.nfc_groups for select to authenticated using (
  (select public.has_panel_access()) and (owner_id=(select auth.uid()) or exists (
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin
  ))
);

alter table public.nfc_links add column group_id uuid,
  add foreign key (owner_id,group_id) references public.nfc_groups(owner_id,id),
  drop constraint nfc_valid_destination,
  add constraint nfc_valid_destination check (
    case when destination_type='options' then
      destination_url=case when group_id is null then '/opciones/' || slug else '/opciones/grupo/' || group_id::text end
      and jsonb_array_length(option_buttons)>0
    else public.valid_nfc_destination(destination_type,destination_url) end
  ) not valid;
create index nfc_links_group_idx on public.nfc_links(group_id) where group_id is not null;

-- Los miembros conservan una copia efectiva para resolver cada toque con sus propios
-- controles de pago y pausa. Solo este guardado puede cambiar el destino del grupo.
create function public.save_nfc_group(actor uuid, target uuid, group_key uuid, expected_revision integer,
  title text, kind text, url text, buttons jsonb, members bigint[], dissolve boolean default false)
returns void language plpgsql security invoker set search_path='' as $$
declare g public.nfc_groups; tag public.nfc_links; effective_url text; selected boolean;
begin
  perform 1 from public.profiles where id in (actor,target) order by id for share;
  if not exists(select 1 from public.profiles where id=actor and is_active and not must_change_password)
     or not exists(select 1 from public.profiles where id=target and is_active) then raise exception 'Account not active'; end if;
  if actor<>target then perform public.assert_admin(actor); end if;
  if expected_revision=0 and not dissolve then
    insert into public.nfc_groups(id,owner_id,name,destination_type,destination_url,option_buttons)
      values(group_key,target,title,kind,url,buttons);
  else
    select * into g from public.nfc_groups where id=group_key and owner_id=target for update;
    if not found or g.revision is distinct from expected_revision then raise exception 'Stale group'; end if;
    if not dissolve then
      update public.nfc_groups set name=title,destination_type=kind,destination_url=url,option_buttons=buttons,
        revision=revision+1 where id=group_key;
    end if;
  end if;
  if members is null then raise exception 'Invalid members'; end if;
  perform 1 from public.nfc_links where owner_id=target and (group_id=group_key or id=any(members)) order by id for update;
  if (select count(*) from public.nfc_links where owner_id=target and id=any(members)
      and (group_id is null or group_id=group_key)) <> cardinality(members) then raise exception 'Invalid members'; end if;

  for tag in select * from public.nfc_links where owner_id=target and (group_id=group_key or id=any(members)) loop
    selected := not dissolve and tag.id=any(members);
    effective_url := case when selected then url when tag.destination_type='options' then '/opciones/' || tag.slug else tag.destination_url end;
    if tag.destination_url<>effective_url or (selected and (tag.destination_type<>kind or tag.option_buttons<>buttons)) then
      insert into public.nfc_destination_history(nfc_link_id,destination_type,destination_url)
        values(tag.id,case when selected then kind else tag.destination_type end,effective_url);
    end if;
    if selected then
      update public.nfc_links set group_id=group_key,destination_type=kind,destination_url=effective_url,
        option_buttons=buttons,requires_configuration=false where id=tag.id and
        (group_id is distinct from group_key or destination_type<>kind or destination_url<>effective_url
           or option_buttons<>buttons or requires_configuration);
    else
      update public.nfc_links set group_id=null,destination_url=effective_url where id=tag.id;
    end if;
  end loop;
  if dissolve then delete from public.nfc_groups where id=group_key; end if;
end; $$;

create or replace function public.update_nfc(actor uuid,tag_id bigint,title text,kind text,url text,active boolean,buttons jsonb default null)
returns void language plpgsql security invoker set search_path='' as $$
declare tag public.nfc_links; owner uuid; paid boolean;
begin
  select owner_id into owner from public.nfc_links where id=tag_id;
  perform 1 from public.profiles where id in (actor,owner) order by id for share;
  if not exists(select 1 from public.profiles where id=actor and is_active and not must_change_password)
    or not exists(select 1 from public.profiles where id=owner and is_active) then raise exception 'Account not active'; end if;
  select * into strict tag from public.nfc_links where id=tag_id and owner_id=owner for update;
  if actor<>owner then perform public.assert_admin(actor); end if;
  if tag.group_id is not null then
    if kind is not null then raise exception 'Edit destination in group'; end if;
    if active is null and title is not null then
      update public.nfc_links set name=title where id=tag_id;
      return;
    end if;
  end if;
  paid := not tag.billing_blocked and (tag.billing_expires_at is null or tag.billing_expires_at > now());
  if kind is null then
    if active is null or (active and (tag.requires_configuration or not paid)) then raise exception 'Cannot activate NFC'; end if;
    update public.nfc_links set is_active=active where id=tag_id;
    return;
  end if;
  if tag.destination_type<>kind or tag.destination_url<>url or (kind='options' and buttons is distinct from tag.option_buttons and buttons is not null) then
    insert into public.nfc_destination_history(nfc_link_id,destination_url,destination_type) values(tag_id,url,kind);
  end if;
  update public.nfc_links set name=title,destination_type=kind,destination_url=url,
    option_buttons=case when kind='options' then coalesce(buttons,tag.option_buttons) else tag.option_buttons end,
    is_active=case when tag.requires_configuration then paid else coalesce(active,tag.is_active) end,
    requires_configuration=false where id=tag_id;
end;
$$;

-- Un enlace compartido sin NFC de origen abre el botón sin atribuirlo a una mesa.
create function public.group_nfc_options(group_key uuid, origin_slug text default null, clicked_button text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare g public.nfc_groups; tag public.nfc_links; button jsonb; resolved jsonb;
begin
  select * into g from public.nfc_groups where id=group_key and destination_type='options' for share;
  if not found then return null; end if;
  if origin_slug is not null then
    resolved := public.resolve_nfc(origin_slug,false);
    if (resolved->>'destination_url') is distinct from g.destination_url then return null; end if;
    select * into strict tag from public.nfc_links where slug=origin_slug and group_id=g.id;
  elsif not exists(select 1 from public.nfc_links n join public.profiles p on p.id=n.owner_id
    where n.group_id=g.id and p.is_active and n.is_active and not n.requires_configuration and not n.billing_blocked
      and (n.billing_expires_at is null or n.billing_expires_at>now())) then return null;
  end if;
  if clicked_button is null then return g.option_buttons; end if;
  select item into button from jsonb_array_elements(g.option_buttons) item where item->>'id'=clicked_button;
  if button is null then return null; end if;
  if origin_slug is not null then
    insert into public.nfc_option_clicks(nfc_link_id,button_id,destination_type,title,destination_url)
      values(tag.id,clicked_button,button->>'type',button->>'title',button->>'url');
  end if;
  return button->'url';
end; $$;

-- Un marcador antiguo /opciones/{slug} también lleva a la página compartida.
create or replace function public.nfc_options(tag_slug text, clicked_button text default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare resolved jsonb; tag public.nfc_links; button jsonb;
begin
  resolved := public.resolve_nfc(tag_slug,false);
  if (resolved->>'destination_type') is distinct from 'options' then return null; end if;
  select * into strict tag from public.nfc_links where slug=tag_slug;
  if tag.group_id is not null and clicked_button is null then return jsonb_build_object('group_id',tag.group_id); end if;
  if clicked_button is null then return tag.option_buttons; end if;
  select item into button from jsonb_array_elements(tag.option_buttons) item where item->>'id'=clicked_button;
  if button is null then return null; end if;
  insert into public.nfc_option_clicks(nfc_link_id,button_id,destination_type,title,destination_url)
    values(tag.id,clicked_button,button->>'type',button->>'title',button->>'url');
  return button->'url';
end; $$;

create function public.nfc_button_totals(actor uuid, tag_id bigint, since_day date)
returns table(button_id text,title text,clicks bigint) language sql stable security invoker set search_path='' as $$
  select c.button_id,(array_agg(c.title order by c.id desc))[1],count(*)
  from public.nfc_option_clicks c join public.nfc_links n on n.id=c.nfc_link_id
    join public.profiles p on p.id=actor and p.is_active and not p.must_change_password
  where n.id=tag_id and (n.owner_id=p.id or p.is_admin)
    and c.created_at >= (since_day::timestamp at time zone 'America/Santiago')
  group by c.button_id order by count(*) desc,c.button_id;
$$;
revoke all on function public.save_nfc_group(uuid,uuid,uuid,integer,text,text,text,jsonb,bigint[],boolean),
  public.group_nfc_options(uuid,text,text),public.nfc_button_totals(uuid,bigint,date) from public,anon,authenticated;
grant execute on function public.save_nfc_group(uuid,uuid,uuid,integer,text,text,text,jsonb,bigint[],boolean),
  public.group_nfc_options(uuid,text,text),public.nfc_button_totals(uuid,bigint,date) to service_role;
create or replace view public.nfc_link_summaries with (security_invoker=true) as
select n.id,n.owner_id,n.name,n.slug,n.destination_url,n.is_active,n.created_at,n.updated_at,
 count(e.id)::bigint as total_taps,max(e.created_at) as last_touched_at,
 n.destination_type,n.requires_configuration,n.is_test,n.billing_expires_at,n.billing_blocked,
 (not n.billing_blocked and (n.billing_expires_at is null or n.billing_expires_at > now())) as billing_active, n.awaiting_first_payment,n.group_id
from public.nfc_links n left join public.redirect_events e on e.nfc_link_id=n.id group by n.id;

notify pgrst, 'reload schema';
commit;
