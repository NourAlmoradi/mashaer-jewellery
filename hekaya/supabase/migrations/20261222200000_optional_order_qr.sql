-- QR is optional: an order can be placed with 'none' and gain its tokens later through add_order_qr.
-- The place_order that mints them is in 20261222210000_bespoke_offers.sql; apply both together.
alter type public.qr_choice add value if not exists 'none';

-- Internal helpers live in `private`, which the API does not expose.
create schema if not exists private;

-- One token for the whole order, one per unit bought, or none. Labels follow the token order.
create or replace function private.mint_order_qr(
  p_items jsonb,                -- [{product_id,name,qty,variation_label}]
  p_qr_choice public.qr_choice,
  p_locale text,
  out tokens text[],
  out labels text[],
  out product_ids text[]
)
language plpgsql volatile as $$
declare
  v_locale text := case when p_locale = 'en' then 'en' else 'ar' end;
  v_item jsonb;
  v_qty int;
  v_label text;
  v_product_id text;
  v_token text;
  v_n int;
begin
  tokens := '{}';
  labels := '{}';
  product_ids := '{}';

  if p_qr_choice = 'none' then
    return;
  end if;

  if p_qr_choice = 'per_order' then
    p_items := '[{"product_id":"all","name":{"ar":"جميع المنتجات","en":"All Items"},"qty":1}]'::jsonb;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'qty')::int;
    v_product_id := v_item->>'product_id';
    v_label := coalesce(v_item->'name'->>v_locale, v_item->'name'->>'en', '')
            || coalesce(' · ' || (v_item->'variation_label'->>v_locale), '');

    for v_n in 1..v_qty loop
      loop
        v_token := public.mint_qr_token();
        -- /memory/demo is a fixed showcase page, so 'demo' is never handed out.
        exit when v_token <> 'demo'
          and not (v_token = any(tokens))
          and not exists (select 1 from public.orders o where v_token = any(o.qr_tokens))
          and not exists (select 1 from public.memories m where m.token = v_token);
      end loop;

      tokens      := array_append(tokens, v_token);
      labels      := array_append(labels, v_label || case when v_qty > 1 then ' #' || v_n else '' end);
      product_ids := array_append(product_ids, v_product_id);
    end loop;
  end loop;
end $$;

-- Buyer or admin: gives an order placed without QR its tokens. Existing tokens are never replaced.
-- Visitors are refused inside, not by REVOKE: Postgres 17.6.1.111 crashes when anon lacks EXECUTE.
create or replace function public.add_order_qr(
  p_order_id text,
  p_qr_choice public.qr_choice,
  p_locale text default 'ar'
)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in to add a QR code';
  end if;
  if p_qr_choice is null or p_qr_choice = 'none' then
    raise exception 'Choose a QR option';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not (public.is_admin() or v_order.user_id is not distinct from auth.uid()) then
    raise exception 'Order not found';
  end if;
  if cardinality(v_order.qr_tokens) > 0 then
    return;
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'Order is cancelled';
  end if;

  select jsonb_agg(jsonb_build_object(
           'product_id', product_id, 'name', name, 'qty', qty, 'variation_label', variation_label))
    into v_items
  from public.order_items where order_id = p_order_id;
  if v_items is null then
    raise exception 'Order has no items';
  end if;

  update public.orders o
     set qr_choice = p_qr_choice,
         qr_tokens = m.tokens,
         qr_token_labels = m.labels,
         qr_token_product_ids = m.product_ids
    from private.mint_order_qr(v_items, p_qr_choice, p_locale) m
   where o.id = p_order_id;
end $$;

grant execute on function public.add_order_qr to anon, authenticated, service_role;
