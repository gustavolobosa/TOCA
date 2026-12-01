begin;

alter table public.checkout_test_attempts
  add column admin_assigned boolean not null default false,
  drop constraint checkout_test_attempts_state_check,
  add check (state in ('assigned','creating','ready','failed','cancelled')),
  add check (state <> 'assigned' or (admin_assigned and subscription_id is null and fulfilled_at is null)),
  add check (not admin_assigned or (user_id is not null and plan='mensual' and promo_id is null
    and unit_net is not null and total_amount = round(quantity * unit_net::numeric * 119 / 100)));

alter table public.nfc_links add column awaiting_first_payment boolean not null default false;

create function public.register_profile_with_nfc(actor uuid, target uuid, display_name text, target_email text,
  units integer, monthly_unit_net integer, payment_mode text, site_origin text)
returns void language plpgsql security invoker set search_path='' as $$
declare purchase uuid := gen_random_uuid();
begin
  if units is null or units not between 1 and 100 or monthly_unit_net is null or monthly_unit_net not between 1 and 1000000
    or payment_mode is null or payment_mode not in ('test','production') then raise exception 'Invalid assignment'; end if;
  perform public.register_profile(actor, target, display_name, target_email);
  insert into public.checkout_test_attempts(id,user_id,plan,quantity,unit_net,total_amount,mode,state,buyer_email,origin,admin_assigned)
  values(purchase,target,'mensual',units,monthly_unit_net,round(units * monthly_unit_net::numeric * 119 / 100),
    payment_mode,'assigned',lower(target_email),site_origin,true);
  insert into public.nfc_links(owner_id,name,slug,destination_type,destination_url,is_active,requires_configuration,
    checkout_purchase_id,checkout_unit,is_test,billing_blocked,awaiting_first_payment)
  select target,'NFC ' || n,replace(gen_random_uuid()::text,'-',''),'generic','https://example.com',false,true,
    purchase,n,payment_mode='test',true,true from generate_series(1,units) as n;
end; $$;
revoke all on function public.register_profile_with_nfc(uuid,uuid,text,text,integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.register_profile_with_nfc(uuid,uuid,text,text,integer,integer,text,text) to service_role;

-- El llamador ya bloqueó la compra y verificó el pago. Se conservan IDs, slugs, destinos e historial.
create function public.activate_assigned_nfc(purchase public.checkout_test_attempts, expiry timestamptz, blocked boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare activated integer;
begin
  update public.nfc_links set awaiting_first_payment=false, billing_expires_at=expiry, billing_blocked=blocked,
    is_active=not requires_configuration
  where checkout_purchase_id=purchase.id and owner_id=purchase.user_id and is_test=(purchase.mode='test') and awaiting_first_payment;
  get diagnostics activated = row_count;
  if activated <> purchase.quantity then raise exception 'Incomplete NFC assignment'; end if;
end; $$;
revoke all on function public.activate_assigned_nfc(public.checkout_test_attempts,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.activate_assigned_nfc(public.checkout_test_attempts,timestamptz,boolean) to service_role;

create or replace function public.reconcile_checkout_payment(
  purchase_id uuid, provider_subscription text, provider_payment text, provider_invoice text,
  paid_amount bigint, paid_currency text, payment_status text, refunded_amount numeric,
  provider_updated timestamptz, cycle_start timestamptz
) returns integer
language plpgsql security invoker set search_path = '' as $$
declare purchase public.checkout_test_attempts; tag_id bigint; unit integer;
  expiry timestamptz; blocked boolean; existing public.checkout_payments;
begin
  select * into purchase from public.checkout_test_attempts where id = purchase_id for update;
  if not found or purchase.user_id is null or purchase.mode <> 'production' then raise exception 'Owned production purchase required'; end if;
  if provider_subscription is null or purchase.subscription_id is distinct from provider_subscription
     or purchase.total_amount is distinct from paid_amount or paid_currency is distinct from 'CLP'
     or provider_payment is null or provider_payment !~ '^[0-9]+$'
     or provider_invoice is null or provider_invoice !~ '^[0-9]+$'
     or payment_status is null or refunded_amount is null or refunded_amount < 0 or refunded_amount > paid_amount
     or provider_updated is null or not isfinite(provider_updated) or provider_updated > now() + interval '5 minutes'
     or cycle_start is null or not isfinite(cycle_start) or cycle_start > now() + interval '1 day' then
    raise exception 'Payment does not match purchase';
  end if;
  select * into existing from public.checkout_payments where payment_id = provider_payment;
  if found then
    if existing.purchase_id <> purchase.id or existing.invoice_id <> provider_invoice then raise exception 'Payment already assigned'; end if;
    if existing.provider_updated_at > provider_updated then return purchase.quantity; end if;
    -- Ante timestamps iguales una devolución/contracargo nunca se revierte por un approved repetido.
    if existing.provider_updated_at = provider_updated and
      (existing.refunded_amount > refunded_amount or (existing.status in ('refunded','charged_back') and payment_status = 'approved')) then
      return purchase.quantity;
    end if;
  end if;
  insert into public.checkout_payments(payment_id,purchase_id,invoice_id,status,refunded_amount,provider_updated_at,period_start,period_end)
  values(provider_payment,purchase.id,provider_invoice,payment_status,refunded_amount,provider_updated,cycle_start,
    ((cycle_start at time zone 'UTC') + make_interval(months => case when purchase.plan='anual' then 12 else 1 end)) at time zone 'UTC')
  on conflict (payment_id) do update set status=excluded.status, refunded_amount=excluded.refunded_amount,
    provider_updated_at=excluded.provider_updated_at, updated_at=now()
  where public.checkout_payments.purchase_id=excluded.purchase_id;
  if not found then raise exception 'Payment already assigned'; end if;

  select max(p.period_end) filter (where p.status='approved' and p.refunded_amount=0),
    coalesce(bool_or(p.status='charged_back'),false)
  into expiry,blocked from public.checkout_payments p where p.purchase_id=purchase.id;

  if purchase.fulfilled_at is null and payment_status='approved' and refunded_amount=0 then
    perform 1 from public.profiles where id=purchase.user_id and is_active for share;
    if not found then raise exception 'Account not active'; end if;
    if purchase.admin_assigned then
      perform public.activate_assigned_nfc(purchase,expiry,blocked);
    else
      for unit in 1..purchase.quantity loop
        insert into public.nfc_links(owner_id,name,slug,destination_type,destination_url,is_active,requires_configuration,
          checkout_purchase_id,checkout_unit,is_test,billing_expires_at,billing_blocked)
        values(purchase.user_id,'NFC ' || unit,replace(gen_random_uuid()::text,'-',''),'generic','https://example.com',
          true,false,purchase.id,unit,false,expiry,blocked)
        returning id into tag_id;
        insert into public.nfc_destination_history(nfc_link_id,destination_type,destination_url)
        values(tag_id,'generic','https://example.com');
      end loop;
    end if;
    update public.checkout_test_attempts set payment_id=provider_payment,fulfilled_at=now() where id=purchase.id;
  end if;
  update public.checkout_test_attempts set paid_until=expiry,billing_blocked=blocked,last_reconciled_at=now() where id=purchase.id;
  -- No se modifica la pausa elegida por el cliente. El acceso requiere además la vigencia del pago.
  update public.nfc_links set billing_expires_at=coalesce(expiry,'epoch'::timestamptz),billing_blocked=blocked
  where checkout_purchase_id=purchase.id;
  return purchase.quantity;
end;
$$;

create or replace function public.fulfill_checkout_test_purchase(
  purchase_id uuid, provider_subscription text, provider_payment text,
  paid_amount bigint, paid_currency text
) returns integer
language plpgsql security invoker set search_path = '' as $$
declare purchase public.checkout_test_attempts; tag_id bigint; unit integer;
begin
  select * into purchase from public.checkout_test_attempts where id = purchase_id for update;
  if not found or purchase.user_id is null then raise exception 'Owned purchase required'; end if;
  if provider_subscription is null or purchase.subscription_id is null
     or purchase.subscription_id is distinct from provider_subscription
     or purchase.total_amount is distinct from paid_amount
     or paid_currency is distinct from 'CLP'
     or provider_payment is null or provider_payment !~ '^[0-9]+$' then
    raise exception 'Payment does not match purchase';
  end if;
  if purchase.mode <> 'test' then raise exception 'Test purchase required'; end if;
  if purchase.fulfilled_at is not null then return purchase.quantity; end if;
  perform 1 from public.profiles where id = purchase.user_id and is_active for share;
  if not found then raise exception 'Account not active'; end if;
  if purchase.admin_assigned then
    perform public.activate_assigned_nfc(purchase,null,false);
  else
    for unit in 1..purchase.quantity loop
      insert into public.nfc_links(owner_id, name, slug, destination_type, destination_url,
        is_active, requires_configuration, checkout_purchase_id, checkout_unit, is_test)
      values(purchase.user_id, 'NFC ' || unit, replace(gen_random_uuid()::text, '-', ''),
        'generic', 'https://example.com', true, false, purchase.id, unit, true)
      returning id into tag_id;
      insert into public.nfc_destination_history(nfc_link_id, destination_type, destination_url)
      values(tag_id, 'generic', 'https://example.com');
    end loop;
  end if;
  update public.checkout_test_attempts set payment_id = provider_payment, fulfilled_at = now()
  where id = purchase.id;
  return purchase.quantity;
end;
$$;

create or replace view public.nfc_link_summaries with (security_invoker=true) as
select n.id,n.owner_id,n.name,n.slug,n.destination_url,n.is_active,n.created_at,n.updated_at,
 count(e.id)::bigint as total_taps,max(e.created_at) as last_touched_at,
 n.destination_type,n.requires_configuration,n.is_test,n.billing_expires_at,n.billing_blocked,
 (not n.billing_blocked and (n.billing_expires_at is null or n.billing_expires_at > now())) as billing_active, n.awaiting_first_payment
from public.nfc_links n left join public.redirect_events e on e.nfc_link_id=n.id group by n.id;

notify pgrst, 'reload schema';
commit;
