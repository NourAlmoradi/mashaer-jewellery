-- A private, 24-hour offer for one bespoke request. The customer buys it like a product.
create table public.bespoke_offers (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid unique references public.contact_messages(id) on delete set null,
  user_id     uuid references auth.users(id) on delete set null,
  token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  name        jsonb not null,
  details     text not null default '' check (char_length(details) <= 1000),
  price       numeric(10,2) not null check (price > 0),
  image       text not null,
  expires_at  timestamptz not null,
  change_note text check (char_length(change_note) between 1 and 600),
  bought_at   timestamptz,
  order_id    text references public.orders(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index bespoke_offers_user_id_idx on public.bespoke_offers (user_id);
create index bespoke_offers_order_id_idx on public.bespoke_offers (order_id);

-- No policies: the functions below are the only way in, so a token cannot be listed.
alter table public.bespoke_offers enable row level security;
grant select on public.bespoke_offers to service_role;

-- A cancelled order frees the offer, but only the admin can put it on sale again.
create or replace function private.offer_state(o public.bespoke_offers)
returns text
language sql stable as $$
  select case
    when o.bought_at is not null and not exists (
      select 1 from public.orders r where r.id = o.order_id and r.status = 'cancelled') then 'bought'
    when o.change_note is not null then 'change_requested'
    when o.bought_at is not null or o.expires_at <= now() then 'expired'
    else 'open'
  end;
$$;

-- Changes with every save, stop and customer note, so an outdated admin form can be refused.
create or replace function private.offer_version(o public.bespoke_offers)
returns text
language sql immutable as $$
  select md5(concat_ws('|', extract(epoch from o.expires_at), o.price, o.details, o.change_note));
$$;

create or replace function private.offer_json(o public.bespoke_offers)
returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'token', o.token,
    'name', o.name,
    'details', o.details,
    'price', o.price,
    'image_version', left(md5(o.image), 8),
    'state', private.offer_state(o),
    'seconds_left', greatest(0, floor(extract(epoch from o.expires_at - now()))),
    'change_note', o.change_note,
    'version', private.offer_version(o),
    'order_id', (select r.id from public.orders r
                 where r.id = o.order_id and (r.user_id = auth.uid() or public.is_admin())));
$$;

-- Read one offer by its link. The first signed-in customer to open it finds it in their account.
create or replace function public.get_bespoke_offer(p_token text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_offer public.bespoke_offers%rowtype;
begin
  select * into v_offer from public.bespoke_offers where token = p_token;
  if not found then
    return null;
  end if;
  if v_offer.user_id is null and auth.uid() is not null and not public.is_admin() then
    update public.bespoke_offers set user_id = auth.uid() where id = v_offer.id and user_id is null;
  end if;
  return private.offer_json(v_offer);
end $$;

-- The caller's offers that are not bought yet; a bought one is in their orders.
create or replace function public.my_bespoke_offers()
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(private.offer_json(o) order by o.created_at desc), '[]'::jsonb)
  from public.bespoke_offers o
  where o.user_id = auth.uid() and private.offer_state(o) <> 'bought';
$$;

-- Admin: offers of the given requests, keyed by request id.
create or replace function public.admin_bespoke_offers(p_request_ids uuid[])
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return (select coalesce(jsonb_object_agg(o.request_id, private.offer_json(o)), '{}'::jsonb)
          from public.bespoke_offers o where o.request_id = any(p_request_ids));
end $$;

-- Admin: the offers one order bought, each with its request, so the order shows what to make.
create or replace function public.admin_order_offers(p_order_id text)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return (select coalesce(jsonb_agg(private.offer_json(o) || jsonb_build_object('request_id', o.request_id)
                                    order by o.created_at), '[]'::jsonb)
          from public.bespoke_offers o where o.order_id = p_order_id);
end $$;

-- Admin: create or renew a request's offer for 24 hours. The link stays the same.
-- A null image keeps the current one. p_version is the offer the admin was looking at, null for none.
create or replace function public.save_bespoke_offer(
  p_request_id uuid,
  p_name jsonb,
  p_price numeric,
  p_details text,
  p_image text default null,
  p_version text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_offer public.bespoke_offers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if not exists (select 1 from public.contact_messages where id = p_request_id and topic = 'custom') then
    raise exception 'Unknown request';
  end if;

  select * into v_offer from public.bespoke_offers where request_id = p_request_id for update;
  if not found then
    insert into public.bespoke_offers (request_id, user_id, name, price, details, image, expires_at)
    -- A request an admin sent for a customer waits for the customer to open the link.
    select p_request_id, (select p.id from public.profiles p where p.id = m.user_id and not p.is_admin),
           p_name, p_price, coalesce(p_details, ''), p_image, now() + interval '24 hours'
    from public.contact_messages m where m.id = p_request_id
    returning * into v_offer;
  else
    -- Without an order id, the order was deleted with its account and holds nothing.
    if private.offer_state(v_offer) = 'bought' and v_offer.order_id is not null then
      raise exception 'Offer is already bought';
    end if;
    if p_version is distinct from private.offer_version(v_offer) then
      raise exception 'Offer has changed';
    end if;
    update public.bespoke_offers
       set name = p_name, price = p_price, details = coalesce(p_details, ''),
           image = coalesce(p_image, image), expires_at = now() + interval '24 hours',
           change_note = null, bought_at = null, order_id = null
     where id = v_offer.id
    returning * into v_offer;
  end if;
  return private.offer_json(v_offer);
end $$;

-- Admin: ends an open offer now. A bought one is left alone; the result tells which.
create or replace function public.stop_bespoke_offer(p_request_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_offer public.bespoke_offers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  update public.bespoke_offers set expires_at = now()
   where request_id = p_request_id and bought_at is null and expires_at > now();
  select * into v_offer from public.bespoke_offers where request_id = p_request_id;
  if not found then
    raise exception 'Unknown offer';
  end if;
  return private.offer_json(v_offer);
end $$;

-- The customer asks for a change: the offer stops selling until the admin saves it again.
create or replace function public.request_offer_change(p_token text, p_note text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.bespoke_offers o
     set change_note = btrim(p_note)
   where o.token = p_token and private.offer_state(o) = 'open';
  return found;
end $$;

-- place_order — ids and tokens are minted here, never sent by the client.
create or replace function public.place_order(
  p_customer_name text,
  p_email text,
  p_items jsonb,                -- [{product_id | offer_token,name,qty,price,variation_label}]
  p_qr_choice qr_choice,
  p_shipping_address jsonb,
  p_payment_method payment_method,
  p_locale text default 'ar'    -- language for the generated token labels
)
returns text
language plpgsql security definer as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_pid uuid;
  v_qty int;
  v_price numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_shipping numeric(10,2);
  v_emirate text;
  v_rate_key text;
  v_rates jsonb;
  v_id text;
  v_tokens text[];
  v_labels text[];
  v_prod_ids text[];
  v_tries int;
  v_offer uuid;
  v_offers uuid[] := '{}';
begin
  if v_user is null then
    raise exception 'Sign in to place an order';
  end if;
  if p_customer_name is null or char_length(btrim(p_customer_name)) = 0
     or char_length(p_customer_name) > 120 then
    raise exception 'Bad customer name';
  end if;
  if p_email is null or char_length(p_email) > 255 then
    raise exception 'Bad email';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order has no items';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many line items';
  end if;

  -- Validate every line against the catalog: the product must exist and be
  -- active, and the unit price must be the base price or one of the
  -- variation price overrides. The client can never invent a price.
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid   := (v_item->>'product_id')::uuid;
    v_qty   := (v_item->>'qty')::int;
    v_price := (v_item->>'price')::numeric;
    if v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'Bad quantity';
    end if;
    if v_item->>'offer_token' is not null then
      -- Marking it bought here makes a second purchase, or a second line, fail.
      update public.bespoke_offers o
         set bought_at = now()
       where o.token = v_item->>'offer_token' and o.price = v_price and v_qty = 1
         and private.offer_state(o) = 'open'
      returning o.id into v_offer;
      if v_offer is null then
        raise exception 'Offer is no longer available';
      end if;
      v_offers := v_offers || v_offer;
      v_offer := null;
    elsif not exists (
      select 1 from public.products p
      where p.id = v_pid and p.is_active
        and (
          p.price = v_price
          or exists (
            select 1
            from jsonb_array_elements(coalesce(p.variations, '[]'::jsonb)) v
            where (v->>'priceOverride')::numeric = v_price
          )
        )
    ) then
      raise exception 'Item price does not match the catalog';
    end if;
    v_subtotal := v_subtotal + v_price * v_qty;
  end loop;

  -- --------------------------------------------------------------
  -- Shipping. An unknown emirate raises; it never falls back to a rate.
  -- --------------------------------------------------------------
  select coalesce(data->'shipping', '{}'::jsonb) into v_rates
  from public.admin_settings where id = 1;
  v_rates := '{"dubai":0,"abuDhabi":15,"sharjah":10,"ajman":20,"ummAlQuwain":25,"rasAlKhaimah":25,"fujairah":25}'::jsonb
             || coalesce(v_rates, '{}'::jsonb);
  v_emirate := lower(coalesce(p_shipping_address->>'emirate', ''));
  v_rate_key :=
    case
      when v_emirate like '%dubai%'          or v_emirate like '%دبي%'          then 'dubai'
      when v_emirate like '%abudhabi%'       or v_emirate like '%abu dhabi%'
        or v_emirate like '%أبوظبي%'          or v_emirate like '%أبو ظبي%'       then 'abuDhabi'
      when v_emirate like '%sharjah%'        or v_emirate like '%الشارقة%'      then 'sharjah'
      when v_emirate like '%ajman%'          or v_emirate like '%عجمان%'        then 'ajman'
      when v_emirate like '%ummalquwain%'    or v_emirate like '%umm al quwain%'
        or v_emirate like '%أم القيوين%'                                        then 'ummAlQuwain'
      when v_emirate like '%rasalkhaimah%'   or v_emirate like '%ras al khaimah%'
        or v_emirate like '%رأس الخيمة%'                                        then 'rasAlKhaimah'
      when v_emirate like '%fujairah%'       or v_emirate like '%الفجيرة%'      then 'fujairah'
      else null
    end;
  if v_rate_key is null then
    raise exception 'Unknown emirate: %', coalesce(p_shipping_address->>'emirate', '(missing)');
  end if;
  v_shipping := greatest(coalesce((v_rates->>v_rate_key)::numeric, 0), 0);

  -- Retry on a collision rather than surfacing a PK violation to the customer.
  v_tries := 0;
  loop
    v_id := 'HK-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8));
    exit when not exists (select 1 from public.orders o where o.id = v_id);
    v_tries := v_tries + 1;
    if v_tries > 10 then
      raise exception 'Could not allocate an order id';
    end if;
  end loop;

  -- From the VALIDATED line items, never client input.
  select m.tokens, m.labels, m.product_ids into v_tokens, v_labels, v_prod_ids
  from private.mint_order_qr(p_items, p_qr_choice, p_locale) m;

  insert into public.orders
    (id, user_id, customer_name, email, subtotal, shipping, total, status,
     qr_choice, qr_tokens, qr_token_labels, qr_token_product_ids,
     shipping_address, payment_method)
  values
    (v_id, v_user, btrim(p_customer_name), p_email, v_subtotal, v_shipping,
     v_subtotal + v_shipping, 'pending', p_qr_choice,
     v_tokens, v_labels, v_prod_ids, p_shipping_address, p_payment_method);

  insert into public.order_items (order_id, product_id, name, qty, price, variation_label)
  select v_id,
         (i->>'product_id')::uuid,
         i->'name',
         (i->>'qty')::int,
         (i->>'price')::numeric,
         nullif(i->'variation_label', 'null'::jsonb)
  from jsonb_array_elements(p_items) i;

  update public.bespoke_offers set order_id = v_id where id = any(v_offers);

  return v_id;
end $$;

-- Visitors keep EXECUTE and are refused inside; see add_order_qr.
grant execute on function
  public.get_bespoke_offer, public.my_bespoke_offers, public.admin_bespoke_offers, public.save_bespoke_offer,
  public.stop_bespoke_offer, public.request_offer_change, public.admin_order_offers
to anon, authenticated, service_role;
