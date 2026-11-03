SET local check_function_bodies = off;

CREATE TABLE "public"."addresses" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"      uuid                     NOT NULL,
  "full_name"    text                     NOT NULL,
  "phone"        text                     NOT NULL,
  "address_line" text                     NOT NULL,
  "city"         text                     NOT NULL,
  "emirate"      text                     NOT NULL,
  "postal_code"  text,
  "is_default"   boolean                  NOT NULL DEFAULT false,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "addresses_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."addresses"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."admin_settings" (
  "id"         integer                  NOT NULL DEFAULT 1,
  "data"       jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "admin_settings_pkey" PRIMARY KEY (id),
  CONSTRAINT "single_row" CHECK ((id = 1))
);

ALTER TABLE "public"."admin_settings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."categories" (
  "id"          text                     NOT NULL,
  "slug"        text                     NOT NULL,
  "name"        jsonb                    NOT NULL,
  "description" jsonb,
  "image"       text,
  "sort_order"  integer                  NOT NULL DEFAULT 0,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "categories_pkey" PRIMARY KEY (id),
  CONSTRAINT "categories_slug_key" UNIQUE (slug)
);

ALTER TABLE "public"."categories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."collections" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"        jsonb                    NOT NULL,
  "description" jsonb                    NOT NULL,
  "tone"        text                     NOT NULL DEFAULT '#c9a96e'::text,
  "image"       text,
  "is_active"   boolean                  NOT NULL DEFAULT true,
  "sort_order"  integer                  NOT NULL DEFAULT 0,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "slug"        text,
  CONSTRAINT "collections_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."collections"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."contact_messages" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"       text                     NOT NULL,
  "email"      text                     NOT NULL,
  "topic"      text                     NOT NULL,
  "message"    text                     NOT NULL,
  "locale"     text                     NOT NULL DEFAULT 'ar'::text,
  "user_id"    uuid,
  "handled"    boolean                  NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "contact_messages_email_len" CHECK (((char_length(email) >= 3) AND (char_length(email) <= 255))),
  CONSTRAINT "contact_messages_locale_valid" CHECK ((locale = ANY (ARRAY['ar'::text, 'en'::text]))),
  CONSTRAINT "contact_messages_message_len" CHECK (((char_length(message) >= 1) AND (char_length(message) <= 2000))),
  CONSTRAINT "contact_messages_name_len" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120))),
  CONSTRAINT "contact_messages_pkey" PRIMARY KEY (id),
  CONSTRAINT "contact_messages_topic_valid" CHECK ((topic = ANY (ARRAY['order'::text, 'qr'::text, 'custom'::text, 'general'::text, 'other'::text])))
);

ALTER TABLE "public"."contact_messages"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."memories" (
  "token"               text                     NOT NULL,
  "order_id"            text,
  "product_id"          uuid,
  "product_label"       text,
  "pin_hash"            text                     NOT NULL,
  "title"               text                     NOT NULL DEFAULT ''::text,
  "message"             text                     NOT NULL DEFAULT ''::text,
  "photos"              text[]                   NOT NULL DEFAULT '{}'::text[],
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "failed_pin_attempts" integer                  NOT NULL DEFAULT 0,
  "pin_locked_until"    timestamp with time zone,
  CONSTRAINT "memories_pkey" PRIMARY KEY (token)
);

ALTER TABLE "public"."memories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."newsletter_subscribers" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "email"           text                     NOT NULL,
  "locale"          text                     NOT NULL DEFAULT 'ar'::text,
  "unsubscribed_at" timestamp with time zone,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "newsletter_email_len" CHECK (((char_length(email) >= 3) AND (char_length(email) <= 255))),
  CONSTRAINT "newsletter_locale_valid" CHECK ((locale = ANY (ARRAY['ar'::text, 'en'::text]))),
  CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."newsletter_subscribers"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."order_items" (
  "id"              uuid          NOT NULL DEFAULT gen_random_uuid(),
  "order_id"        text          NOT NULL,
  "product_id"      uuid,
  "name"            jsonb         NOT NULL,
  "qty"             integer       NOT NULL,
  "price"           numeric(10,2) NOT NULL,
  "variation_label" jsonb,
  CONSTRAINT "order_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "order_items_qty_check" CHECK ((qty > 0))
);

ALTER TABLE "public"."order_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."order_status_history" (
  "id"       bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "order_id" text   NOT NULL,
  CONSTRAINT "order_status_history_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."order_status_history"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."orders" (
  "id"            text          NOT NULL,
  "user_id"       uuid,
  "customer_name" text          NOT NULL,
  "email"         text          NOT NULL,
  "subtotal"      numeric(10,2) NOT NULL,
  "shipping"      numeric(10,2) NOT NULL,
  "total"         numeric(10,2) NOT NULL,
  CONSTRAINT "orders_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."orders"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."products" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "slug"              text                     NOT NULL,
  "name"              jsonb                    NOT NULL,
  "short_description" jsonb,
  "description"       jsonb,
  "price"             numeric(10,2)            NOT NULL,
  "compare_at_price"  numeric(10,2),
  "category_id"       text,
  "collection_id"     uuid,
  "images"            text[]                   NOT NULL DEFAULT '{}'::text[],
  "is_qr_eligible"    boolean                  NOT NULL DEFAULT true,
  "is_new"            boolean                  NOT NULL DEFAULT false,
  "is_bestseller"     boolean                  NOT NULL DEFAULT false,
  "is_featured"       boolean                  NOT NULL DEFAULT false,
  "is_active"         boolean                  NOT NULL DEFAULT true,
  "variations"        jsonb,
  "age_range"         jsonb,
  "material"          jsonb,
  "available_sizes"   text[],
  "available_ages"    text[],
  "placeholder_tone"  text,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "products_pkey" PRIMARY KEY (id),
  CONSTRAINT "products_price_check" CHECK ((price >= (0)::numeric)),
  CONSTRAINT "products_slug_key" UNIQUE (slug)
);

ALTER TABLE "public"."products"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"         uuid                     NOT NULL,
  "full_name"  text,
  "phone"      text,
  "is_admin"   boolean                  NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wishlist" (
  "user_id"    uuid                     NOT NULL,
  "product_id" uuid                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "wishlist_pkey" PRIMARY KEY (user_id, product_id)
);

ALTER TABLE "public"."wishlist"
  ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."order_status" AS ENUM (
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled'
);

ALTER TABLE "public"."order_status_history"
  ADD COLUMN "from_status" public.order_status;

ALTER TABLE "public"."order_status_history"
  ADD COLUMN "to_status" public.order_status NOT NULL;

ALTER TABLE "public"."order_status_history"
  ADD COLUMN "changed_by" uuid;

ALTER TABLE "public"."order_status_history"
  ADD COLUMN "changed_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."orders"
  ADD COLUMN "status" public.order_status NOT NULL DEFAULT 'pending'::public.order_status;

CREATE TYPE "public"."payment_method" AS ENUM (
  'card',
  'apple_pay',
  'paypal'
);

CREATE TYPE "public"."qr_choice" AS ENUM (
  'per_order',
  'per_piece'
);

ALTER TABLE "public"."orders"
  ADD COLUMN "qr_choice" public.qr_choice NOT NULL;

ALTER TABLE "public"."orders"
  ADD COLUMN "shipping_address" jsonb NOT NULL;

ALTER TABLE "public"."orders"
  ADD COLUMN "payment_method" public.payment_method NOT NULL;

ALTER TABLE "public"."orders"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."orders"
  ADD COLUMN "qr_tokens" text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE "public"."orders"
  ADD COLUMN "qr_token_labels" text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE "public"."orders"
  ADD COLUMN "qr_token_product_ids" text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE "public"."orders"
  ADD COLUMN "emails_sent_at" timestamp WITH time zone;

CREATE OR REPLACE FUNCTION public.admin_allowlist()
  RETURNS text[]
  LANGUAGE sql
  IMMUTABLE
  AS $function$
  select array['nourmorad312@gmail.com', 'chahinabdulaziz@gmail.com'];
$function$;

CREATE OR REPLACE FUNCTION public.admin_reset_memory_pin (
  p_token text,
  p_pin   text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  if not public.is_admin() then
    raise exception 'Not authorized';
  end if;
  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'A 4-digit PIN is required';
  end if;
  update public.memories
    set pin_hash = crypt(p_pin, gen_salt('bf')),
        failed_pin_attempts = 0, pin_locked_until = null,
        updated_at = now()
    where token = p_token;
  if not found then
    raise exception 'Unknown memory token';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.delete_collection_cascade (
  p_id uuid
)
  RETURNS text[]
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  v_images text[];
begin
  -- SECURITY DEFINER bypasses RLS, so the admin check must be explicit.
  if not public.is_admin() then
    raise exception 'Not authorized';
  end if;

  -- Collect image URLs before the rows disappear.
  select coalesce(array_agg(img), '{}')
    into v_images
  from public.products p, unnest(coalesce(p.images, '{}')) img
  where p.collection_id = p_id;

  delete from public.products where collection_id = p_id;
  delete from public.collections where id = p_id;

  return coalesce(v_images, '{}');
end $function$;

CREATE OR REPLACE FUNCTION public.get_memory (
  p_token text
)
  RETURNS TABLE (
    token         text,
    order_id      text,
    product_id    uuid,
    product_label text,
    created_at    timestamp with time zone,
    updated_at    timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $function$
  select token, order_id, product_id, product_label,
         created_at, updated_at
  from public.memories where token = p_token;
$function$;

CREATE OR REPLACE FUNCTION public.guard_admin_delete()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  if lower(old.email) = any (public.admin_allowlist()) then
    raise exception 'This admin account cannot be deleted';
  end if;
  return old;
end $function$;

CREATE OR REPLACE FUNCTION public.guard_is_admin()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  -- auth.uid() is null only on trusted paths (SQL editor / service role);
  -- every API request carries a uid and must come from an existing admin.
  if new.is_admin is distinct from old.is_admin
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only an admin can change admin status';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.guard_order_status()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
declare
  v_allowed order_status[];
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  v_allowed := case old.status
    when 'pending'    then array['paid','processing','cancelled']::order_status[]
    when 'paid'       then array['processing','shipped','cancelled']::order_status[]
    when 'processing' then array['shipped','cancelled']::order_status[]
    when 'shipped'    then array['delivered','cancelled']::order_status[]
    else array[]::order_status[]   -- delivered / cancelled are terminal
  end;

  if not (new.status = any(v_allowed)) then
    raise exception 'Invalid status change: % → %', old.status, new.status
      using hint = 'This order can no longer move to that status.';
  end if;

  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  insert into public.profiles (id, full_name, is_admin)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    lower(new.email) = any (public.admin_allowlist())
  );
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $function$
  select coalesce(
    (select is_admin from public.profiles where id = auth.uid()),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.log_order_status()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.mint_qr_token (
  p_len integer DEFAULT 8
)
  RETURNS text
  LANGUAGE plpgsql
  AS $function$
declare
  v_chars constant text := 'abcdefghjkmnpqrstuvwxyz23456789';  -- 31 chars
  v_out text := '';
  v_byte int;
begin
  while char_length(v_out) < p_len loop
    v_byte := get_byte(gen_random_bytes(1), 0);
    -- Discard the biased tail so every character is equally likely.
    if v_byte < 248 then
      v_out := v_out || substr(v_chars, (v_byte % 31) + 1, 1);
    end if;
  end loop;
  return v_out;
end $function$;

CREATE OR REPLACE FUNCTION public.place_order (
  p_customer_name    text,
  p_email            text,
  p_items            jsonb,
  p_qr_choice        public.qr_choice,
  p_shipping_address jsonb,
  p_payment_method   public.payment_method,
  p_locale           text                  DEFAULT 'ar'::text
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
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
  v_tokens text[] := '{}';
  v_labels text[] := '{}';
  v_prod_ids text[] := '{}';
  v_token text;
  v_locale text := case when p_locale = 'en' then 'en' else 'ar' end;
  v_base text;
  v_variation text;
  v_label text;
  v_n int;
  v_tries int;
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
    if not exists (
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
  -- Shipping (see migration 0005 for the unknown-emirate reasoning)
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

  -- From the VALIDATED line items, never client input: one token per order,
  -- or one per unit purchased.
  if p_qr_choice = 'per_order' then
    v_tokens   := array[public.mint_qr_token()];
    v_labels   := array[case when v_locale = 'en' then 'All Items' else 'جميع المنتجات' end];
    v_prod_ids := array['all'];
  else
    for v_item in select * from jsonb_array_elements(p_items) loop
      v_qty  := (v_item->>'qty')::int;
      v_base := coalesce(v_item->'name'->>v_locale, v_item->'name'->>'en', '');
      v_variation := v_item->'variation_label'->>v_locale;

      for v_n in 1..v_qty loop
        -- Reject a duplicate against live orders and existing memories.
        loop
          v_token := public.mint_qr_token();
          exit when not exists (
            select 1 from public.orders o where v_token = any(o.qr_tokens)
          ) and not exists (
            select 1 from public.memories m where m.token = v_token
          ) and not (v_token = any(v_tokens))
          -- "demo" is a reserved token: /memory/demo renders a fixed showcase
          -- page, so a real memory must never be able to claim it (L9).
          and v_token <> 'demo';
        end loop;

        v_label := v_base
                || case when v_variation is not null then ' · ' || v_variation else '' end
                || case when v_qty > 1 then ' #' || v_n else '' end;

        v_tokens   := v_tokens   || v_token;
        v_labels   := v_labels   || v_label;
        v_prod_ids := v_prod_ids || (v_item->>'product_id');
      end loop;
    end loop;
  end if;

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

  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.save_memory (
  p_token         text,
  p_order_id      text,
  p_product_id    uuid,
  p_product_label text,
  p_pin           text,
  p_title         text,
  p_message       text,
  p_photos        text[]
)
  RETURNS TABLE (
    status        text,
    attempts_left integer,
    minutes_left  integer
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  v_exists boolean;
  v_order_id text;
  v_idx int;
  v_prod_text text;
  v_label text;
begin
  select exists(select 1 from public.memories where token = p_token)
    into v_exists;

  if v_exists then
    -- Editing is for the buyer or an admin. A correct PIN is NOT accepted here:
    -- it only unlocks reading.
    if not (
      public.is_admin() or exists (
        select 1 from public.orders o
        join public.memories m on m.order_id = o.id
        where m.token = p_token and o.user_id = auth.uid()
      )
    ) then
      return query select 'forbidden'::text, null::int, null::int;
      return;
    end if;
    update public.memories set
      product_id    = coalesce(p_product_id, product_id),
      product_label = coalesce(p_product_label, product_label),
      title         = coalesce(p_title, ''),
      message       = coalesce(p_message, ''),
      photos        = coalesce(p_photos, '{}'),
      updated_at    = now()
    where token = p_token;
  else
    -- First-time setup: the token must be a real QR token minted on an order.
    select o.id, array_position(o.qr_tokens, p_token)
      into v_order_id, v_idx
    from public.orders o
    where p_token = any(o.qr_tokens)
    limit 1;

    if v_order_id is null and not public.is_admin() then
      raise exception 'Unknown memory token';
    end if;

    -- Claiming a blank token is the buyer's right alone. Without this check any
    -- passer-by who read the QR could create the memory and choose its PIN.
    if not public.is_admin() and not exists (
      select 1 from public.orders o
      where o.id = v_order_id and o.user_id = auth.uid()
    ) then
      return query select 'forbidden'::text, null::int, null::int;
      return;
    end if;

    -- Still required: the PIN the recipient will use to READ the memory.
    if p_pin is null or p_pin !~ '^\d{4}$' then
      raise exception 'A 4-digit PIN is required';
    end if;

    -- Derive product id / label from the order's token arrays when not supplied.
    if v_order_id is not null and v_idx is not null then
      select qr_token_product_ids[v_idx], qr_token_labels[v_idx]
        into v_prod_text, v_label
      from public.orders where id = v_order_id;
    end if;

    insert into public.memories
      (token, order_id, product_id, product_label,
       pin_hash, title, message, photos)
    values (
      p_token,
      -- p_order_id comes from the request body, so only an admin may file a
      -- memory against an order other than the one that minted the token —
      -- v_order_id is the only order the guard above proved this caller owns.
      case when public.is_admin() then coalesce(p_order_id, v_order_id)
           else v_order_id end,
      coalesce(
        p_product_id,
        case when v_prod_text ~ '^[0-9a-fA-F-]{36}$'
             then v_prod_text::uuid else null end
      ),
      coalesce(p_product_label, v_label),
      crypt(p_pin, gen_salt('bf')),
      coalesce(p_title, ''), coalesce(p_message, ''), coalesce(p_photos, '{}')
    );
  end if;

  return query select 'ok'::text, 0, 0;
end $function$;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
begin new.updated_at = now(); return new; end $function$;

CREATE OR REPLACE FUNCTION public.unlock_memory (
  p_token text,
  p_pin   text
)
  RETURNS TABLE (
    status        text,
    attempts_left integer,
    minutes_left  integer,
    token         text,
    order_id      text,
    product_id    uuid,
    product_label text,
    title         text,
    message       text,
    photos        text[],
    created_at    timestamp with time zone,
    updated_at    timestamp with time zone
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  v_locked timestamptz;
  v_attempts int;
  v_ok boolean;
  v_new int;
begin
  -- Keep every `memories` column alias-qualified: the RETURNS TABLE names are
  -- OUT variables here, so a bare `token` raises 42702 (ambiguous reference).
  select m.pin_locked_until, m.failed_pin_attempts
    into v_locked, v_attempts
  from public.memories m where m.token = p_token;

  -- Unknown token: report as a wrong PIN (get_memory already governs existence).
  if not found then
    return query select 'wrong'::text, 0, 0,
      null::text, null::text, null::uuid, null::text,
      null::text, null::text, null::text[],
      null::timestamptz, null::timestamptz;
    return;
  end if;

  -- Still inside the lock window: reject without touching the hash.
  if v_locked is not null and v_locked > now() then
    return query select 'locked'::text, 0,
      greatest(1, ceil(extract(epoch from (v_locked - now())) / 60))::int,
      null::text, null::text, null::uuid, null::text,
      null::text, null::text, null::text[],
      null::timestamptz, null::timestamptz;
    return;
  end if;

  -- Lock window has passed: clear the stale counter for a fresh set of tries.
  if v_locked is not null then
    update public.memories m
      set failed_pin_attempts = 0, pin_locked_until = null
      where m.token = p_token;
    v_attempts := 0;
  end if;

  select m.pin_hash = crypt(p_pin, m.pin_hash) into v_ok
  from public.memories m where m.token = p_token;

  if v_ok then
    update public.memories m
      set failed_pin_attempts = 0, pin_locked_until = null
      where m.token = p_token;
    return query
      select 'ok'::text, 0, 0,
             m.token, m.order_id, m.product_id, m.product_label,
             m.title, m.message, m.photos, m.created_at, m.updated_at
      from public.memories m where m.token = p_token;
  else
    v_new := v_attempts + 1;
    update public.memories m
      set failed_pin_attempts = v_new,
          pin_locked_until = case when v_new >= 5
                                  then now() + interval '15 minutes' end
      where m.token = p_token;
    if v_new >= 5 then
      return query select 'locked'::text, 0, 15,
        null::text, null::text, null::uuid, null::text,
        null::text, null::text, null::text[],
        null::timestamptz, null::timestamptz;
    else
      return query select 'wrong'::text, (5 - v_new), 0,
        null::text, null::text, null::uuid, null::text,
        null::text, null::text, null::text[],
        null::timestamptz, null::timestamptz;
    end if;
  end if;
end $function$;

ALTER TABLE "public"."addresses"
  ADD CONSTRAINT "addresses_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."contact_messages"
  ADD CONSTRAINT "contact_messages_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."order_status_history"
  ADD CONSTRAINT "order_status_history_changed_by_fkey" FOREIGN KEY (changed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."memories"
  ADD CONSTRAINT "memories_order_id_fkey" FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE "public"."order_items"
  ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE "public"."order_status_history"
  ADD CONSTRAINT "order_status_history_order_id_fkey" FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE "public"."orders"
  ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."products"
  ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE "public"."products"
  ADD CONSTRAINT "products_collection_id_fkey" FOREIGN KEY (collection_id) REFERENCES public.collections(id) ON DELETE SET NULL;

ALTER TABLE "public"."memories"
  ADD CONSTRAINT "memories_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE "public"."order_items"
  ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."wishlist"
  ADD CONSTRAINT "wishlist_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."wishlist"
  ADD CONSTRAINT "wishlist_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX addresses_user_id_idx ON public.addresses USING btree (user_id);

CREATE UNIQUE INDEX collections_slug_key ON public.collections USING btree (slug);

CREATE INDEX contact_messages_created_at_idx ON public.contact_messages USING btree (created_at DESC);

CREATE INDEX contact_messages_unhandled_idx ON public.contact_messages USING btree (created_at DESC)
  WHERE (NOT handled);

CREATE INDEX memories_order_id_idx ON public.memories USING btree (order_id);

CREATE UNIQUE INDEX newsletter_subscribers_email_key ON public.newsletter_subscribers USING btree (lower(email));

CREATE INDEX order_items_order_id_idx ON public.order_items USING btree (order_id);

CREATE INDEX order_status_history_order_id_idx ON public.order_status_history USING btree (order_id, changed_at DESC);

CREATE INDEX orders_created_at_idx ON public.orders USING btree (created_at DESC);

CREATE INDEX orders_qr_tokens_gin ON public.orders USING gin (qr_tokens);

CREATE INDEX orders_status_idx ON public.orders USING btree (status);

CREATE INDEX orders_user_id_idx ON public.orders USING btree (user_id);

CREATE INDEX products_collection_id_idx ON public.products USING btree (collection_id);

CREATE INDEX products_created_at_idx ON public.products USING btree (created_at DESC);

CREATE INDEX products_is_active_idx ON public.products USING btree (is_active);

CREATE INDEX wishlist_user_id_idx ON public.wishlist USING btree (user_id);

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER users_guard_admin_delete
  BEFORE DELETE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_admin_delete();

CREATE TRIGGER memories_touch
  BEFORE UPDATE ON public.memories
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER orders_guard_status
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_order_status();

CREATE TRIGGER orders_log_status_insert
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.log_order_status();

CREATE TRIGGER orders_log_status_update
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.log_order_status();

CREATE TRIGGER profiles_guard_is_admin
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_is_admin();

CREATE POLICY "users manage own addresses" ON "public"."addresses"
  FOR ALL
  TO PUBLIC
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "admins write settings" ON "public"."admin_settings"
  FOR ALL
  TO PUBLIC
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "anyone reads settings" ON "public"."admin_settings"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "admins write categories" ON "public"."categories"
  FOR ALL
  TO PUBLIC
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "anyone reads categories" ON "public"."categories"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "admins write collections" ON "public"."collections"
  FOR ALL
  TO PUBLIC
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "anyone reads active collections" ON "public"."collections"
  FOR SELECT
  TO PUBLIC
  USING ((is_active OR public.is_admin()));

CREATE POLICY "admins delete contact messages" ON "public"."contact_messages"
  FOR DELETE
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "admins read contact messages" ON "public"."contact_messages"
  FOR SELECT
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "admins update contact messages" ON "public"."contact_messages"
  FOR UPDATE
  TO PUBLIC
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admins delete memories" ON "public"."memories"
  FOR DELETE
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "owner or admin reads memory" ON "public"."memories"
  FOR SELECT
  TO PUBLIC
  USING ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = memories.order_id) AND (o.user_id = auth.uid()))))));

CREATE POLICY "owner updates memory" ON "public"."memories"
  FOR UPDATE
  TO PUBLIC
  USING ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = memories.order_id) AND (o.user_id = auth.uid()))))));

CREATE POLICY "owner upserts memory" ON "public"."memories"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = memories.order_id) AND (o.user_id = auth.uid()))))));

CREATE POLICY "admins delete subscribers" ON "public"."newsletter_subscribers"
  FOR DELETE
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "admins read subscribers" ON "public"."newsletter_subscribers"
  FOR SELECT
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "read items of own orders" ON "public"."order_items"
  FOR SELECT
  TO PUBLIC
  USING ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = order_items.order_id) AND (o.user_id = auth.uid()))))));

CREATE POLICY "owner or admin reads status history" ON "public"."order_status_history"
  FOR SELECT
  TO PUBLIC
  USING ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = order_status_history.order_id) AND (o.user_id = auth.uid()))))));

CREATE POLICY "admins update orders" ON "public"."orders"
  FOR UPDATE
  TO PUBLIC
  USING (public.is_admin());

CREATE POLICY "users read own orders" ON "public"."orders"
  FOR SELECT
  TO PUBLIC
  USING (((auth.uid() = user_id) OR public.is_admin()));

CREATE POLICY "admins write products" ON "public"."products"
  FOR ALL
  TO PUBLIC
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "anyone reads active products" ON "public"."products"
  FOR SELECT
  TO PUBLIC
  USING ((is_active OR public.is_admin()));

CREATE POLICY "read own profile" ON "public"."profiles"
  FOR SELECT
  TO PUBLIC
  USING (((auth.uid() = id) OR public.is_admin()));

CREATE POLICY "update own profile" ON "public"."profiles"
  FOR UPDATE
  TO PUBLIC
  USING ((auth.uid() = id));

CREATE POLICY "users manage own wishlist" ON "public"."wishlist"
  FOR ALL
  TO PUBLIC
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "admins delete memory photos" ON "storage"."objects"
  FOR DELETE
  TO PUBLIC
  USING (((bucket_id = 'memory-photos'::text) AND public.is_admin()));

CREATE POLICY "admins delete product images" ON "storage"."objects"
  FOR DELETE
  TO PUBLIC
  USING (((bucket_id = 'product-images'::text) AND public.is_admin()));

CREATE POLICY "admins upload product images" ON "storage"."objects"
  FOR INSERT
  TO PUBLIC
  WITH CHECK (((bucket_id = 'product-images'::text) AND public.is_admin()));

CREATE POLICY "public can view product images" ON "storage"."objects"
  FOR SELECT
  TO PUBLIC
  USING ((bucket_id = 'product-images'::text));

COMMENT ON COLUMN "public"."orders"."emails_sent_at" IS 'Set once the confirmation/memory/admin emails have been dispatched. Claimed atomically by /api/email/order so a replayed request cannot re-send.';

GRANT EXECUTE ON FUNCTION "public"."admin_allowlist"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_allowlist"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_allowlist"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_allowlist"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."admin_reset_memory_pin"(text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_reset_memory_pin"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_reset_memory_pin"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_reset_memory_pin"(text, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."delete_collection_cascade"(uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."delete_collection_cascade"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_collection_cascade"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_collection_cascade"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_memory"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_memory"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_memory"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_memory"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."guard_admin_delete"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."guard_admin_delete"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_admin_delete"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_admin_delete"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."guard_is_admin"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."guard_is_admin"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_is_admin"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_is_admin"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."guard_order_status"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."guard_order_status"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_order_status"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."guard_order_status"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."log_order_status"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."log_order_status"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."log_order_status"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."log_order_status"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."mint_qr_token"(integer) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."mint_qr_token"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."mint_qr_token"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."mint_qr_token"(integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."place_order"(text, text, jsonb, public.qr_choice, jsonb, public.payment_method, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."place_order"(text, text, jsonb, public.qr_choice, jsonb, public.payment_method, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."place_order"(text, text, jsonb, public.qr_choice, jsonb, public.payment_method, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."place_order"(text, text, jsonb, public.qr_choice, jsonb, public.payment_method, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."save_memory"(text, text, uuid, text, text, text, text, text[]) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."save_memory"(text, text, uuid, text, text, text, text, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_memory"(text, text, uuid, text, text, text, text, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_memory"(text, text, uuid, text, text, text, text, text[]) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."touch_updated_at"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."touch_updated_at"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."touch_updated_at"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."touch_updated_at"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."unlock_memory"(text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."unlock_memory"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."unlock_memory"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."unlock_memory"(text, text) TO "service_role";

REVOKE ALL ON SEQUENCE "public"."order_status_history_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."order_status_history_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."order_status_history_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."order_status_history_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."order_status_history_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."order_status_history_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."order_status_history_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."order_status_history_id_seq" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."addresses" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."addresses" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."addresses" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."addresses" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."admin_settings" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."admin_settings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."admin_settings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."admin_settings" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."categories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collections" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."collections" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collections" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collections" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_messages" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."contact_messages" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_messages" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_messages" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."memories" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."memories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."memories" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."memories" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."newsletter_subscribers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_items" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."order_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_items" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_items" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_status_history" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."order_status_history" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_status_history" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."order_status_history" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."orders" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."orders" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."orders" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."orders" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."products" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."products" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."products" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."products" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishlist" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wishlist" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishlist" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishlist" TO "service_role";

