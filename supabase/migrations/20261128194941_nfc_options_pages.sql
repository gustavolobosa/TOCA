begin;

alter table public.nfc_links
  add column option_buttons jsonb not null default '[]',
  drop constraint nfc_links_destination_url_check,
  drop constraint nfc_valid_destination,
  drop constraint nfc_links_destination_type_check,
  add constraint nfc_links_destination_type_check check (destination_type in ('instagram','whatsapp','google_review','generic','options')),
  add constraint nfc_valid_destination check (
    case when destination_type = 'options' then destination_url = '/opciones/' || slug and jsonb_array_length(option_buttons) > 0
         else public.valid_nfc_destination(destination_type,destination_url) end
  ) not valid,
  add constraint nfc_option_buttons_array check (jsonb_typeof(option_buttons) = 'array');

alter table public.redirect_events drop constraint redirect_events_destination_type_check,
  add constraint redirect_events_destination_type_check check (destination_type in ('instagram','whatsapp','google_review','generic','options','unknown')) not valid;
alter table public.nfc_destination_history drop constraint nfc_destination_history_destination_type_check,
  add constraint nfc_destination_history_destination_type_check check (destination_type in ('instagram','whatsapp','google_review','generic','options','unknown')) not valid;

create table public.nfc_option_clicks (
  id bigint generated always as identity primary key,
  nfc_link_id bigint not null references public.nfc_links(id) on delete restrict,
  button_id text not null,
  destination_type text not null check (destination_type in ('instagram','whatsapp','google_review','generic')),
  title text not null,
  destination_url text not null,
  created_at timestamptz not null default now()
);
create index nfc_option_clicks_link_time_idx on public.nfc_option_clicks(nfc_link_id,created_at);
alter table public.nfc_option_clicks enable row level security;
revoke all on public.nfc_option_clicks from public, anon, authenticated;
grant select,insert on public.nfc_option_clicks to service_role;
grant usage on sequence public.nfc_option_clicks_id_seq to service_role;

-- La compra reserva la etiqueta. Su primer destino lo configura el propietario.
create function public.mark_new_purchase_unconfigured() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.requires_configuration := true;
  new.is_active := false;
  return new;
end;
$$;
revoke all on function public.mark_new_purchase_unconfigured() from public,anon,authenticated;
create trigger mark_new_purchase_unconfigured before insert on public.nfc_links
for each row when (new.checkout_purchase_id is not null and new.destination_type='generic' and new.destination_url='https://example.com')
execute function public.mark_new_purchase_unconfigured();

drop function public.create_nfc(uuid,uuid,text,text,text,text);
create function public.create_nfc(actor uuid,target uuid,title text,tag_slug text,kind text,url text,buttons jsonb default null)
returns bigint language plpgsql security invoker set search_path='' as $$
declare tag_id bigint;
begin
  perform public.assert_admin(actor);
  perform 1 from public.profiles where id=target and is_active for share;
  if not found then raise exception 'Account not active'; end if;
  insert into public.nfc_links(owner_id,name,slug,destination_type,destination_url,option_buttons)
    values(target,title,tag_slug,kind,url,coalesce(buttons,'[]')) returning id into tag_id;
  insert into public.nfc_destination_history(nfc_link_id,destination_type,destination_url) values(tag_id,kind,url);
  insert into public.admin_events(actor_id,action,target_user_id,nfc_link_id) values(actor,'nfc_created',target,tag_id);
  return tag_id;
end;
$$;

drop function public.update_nfc(uuid,bigint,text,text,text,boolean);
create function public.update_nfc(actor uuid,tag_id bigint,title text,kind text,url text,active boolean,buttons jsonb default null)
returns void language plpgsql security invoker set search_path='' as $$
declare tag public.nfc_links; owner uuid; paid boolean;
begin
  select owner_id into owner from public.nfc_links where id=tag_id;
  perform 1 from public.profiles where id in (actor,owner) order by id for share;
  if not exists(select 1 from public.profiles where id=actor and is_active and not must_change_password)
    or not exists(select 1 from public.profiles where id=owner and is_active) then raise exception 'Account not active'; end if;
  select * into strict tag from public.nfc_links where id=tag_id and owner_id=owner for update;
  if actor<>owner then perform public.assert_admin(actor); end if;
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

-- resolve_nfc verifica propietario, pausa, configuración y pago, y mantiene sus
-- bloqueos hasta terminar la transacción. Aquí nunca registra una segunda visita.
create function public.nfc_options(tag_slug text, clicked_button text default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare resolved jsonb; tag public.nfc_links; button jsonb;
begin
  resolved := public.resolve_nfc(tag_slug,false);
  if (resolved->>'destination_type') is distinct from 'options' then return null; end if;
  select * into strict tag from public.nfc_links where slug=tag_slug;
  if clicked_button is null then return tag.option_buttons; end if;
  select item into button from jsonb_array_elements(tag.option_buttons) item where item->>'id'=clicked_button;
  if button is null then return null; end if;
  insert into public.nfc_option_clicks(nfc_link_id,button_id,destination_type,title,destination_url)
    values(tag.id,clicked_button,button->>'type',button->>'title',button->>'url');
  return button->'url';
end;
$$;
revoke all on function public.create_nfc(uuid,uuid,text,text,text,text,jsonb),
  public.update_nfc(uuid,bigint,text,text,text,boolean,jsonb),public.nfc_options(text,text) from public,anon,authenticated;
grant execute on function public.create_nfc(uuid,uuid,text,text,text,text,jsonb),
  public.update_nfc(uuid,bigint,text,text,text,boolean,jsonb),public.nfc_options(text,text) to service_role;
commit;
