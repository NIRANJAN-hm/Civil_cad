-- =============================================================
-- Civil CAD Academy: database schema for Supabase
-- Run once in Supabase Dashboard -> SQL Editor -> New query.
--
-- Security model: Row Level Security (RLS) is ON for every table.
-- Browsers (anon/auth keys) can only READ their own rows.
-- Purchases, orders and download counts are written ONLY by
-- server-side Edge Functions using the service_role key.
-- =============================================================

-- ---------- Profiles (one row per user) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  email       text,
  created_at  timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;

alter table public.profiles enable row level security;

create policy "profiles: read own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles: update own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Customers may only edit their name and phone (email is synced from the login account)
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Create a profile automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    new.email
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_user_email()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_user_email();

-- ---------- Products (kits, courses, diploma) ----------
-- Prices here are the source of truth for checkout; never trust prices sent by the browser.
create table if not exists public.products (
  id             text primary key,               -- matches ids in js/toolkit.js
  title          text not null,
  type           text not null check (type in ('kit', 'course', 'diploma')),
  price_inr      integer not null check (price_inr >= 0),
  validity_days  integer not null default 90,    -- access window after purchase
  max_downloads  integer not null default 1,     -- downloads allowed per purchase
  file_path      text,                           -- object key in the private Cloudflare R2 bucket, e.g. 'bbs-excel/BBS-Excel-Sheets.zip'
  active         boolean not null default true
);

alter table public.products enable row level security;

create policy "products: anyone can read active"
  on public.products for select
  using (active);

-- ---------- Orders (one per checkout) ----------
create table if not exists public.orders (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  razorpay_order_id    text unique,
  razorpay_payment_id  text,
  amount_inr           integer not null,
  status               text not null default 'created'
                       check (status in ('created', 'paid', 'failed', 'refunded')),
  created_at           timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "orders: read own"
  on public.orders for select
  using (auth.uid() = user_id);

-- ---------- Purchases (one per product bought) ----------
create table if not exists public.purchases (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  order_id        uuid references public.orders (id) on delete set null,
  product_id      text not null references public.products (id),
  purchased_at    timestamptz not null default now(),
  expires_at      timestamptz not null,
  download_count  integer not null default 0,
  max_downloads   integer not null default 1,
  price_inr       integer not null default 0,
  source          text not null default 'paid' check (source in ('paid', 'grant'))
);

alter table public.purchases add column if not exists price_inr integer not null default 0;
alter table public.purchases add column if not exists source text not null default 'paid' check (source in ('paid', 'grant'));

create index if not exists purchases_user_idx on public.purchases (user_id);

alter table public.purchases enable row level security;

create policy "purchases: read own"
  on public.purchases for select
  using (auth.uid() = user_id);

-- ---------- Download audit log (server only) ----------
create table if not exists public.download_log (
  id           bigint generated always as identity primary key,
  purchase_id  uuid references public.purchases (id) on delete cascade,
  user_id      uuid references auth.users (id) on delete cascade,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now()
);

alter table public.download_log enable row level security;
-- No policies: only the service_role (Edge Functions) can read/write.

-- ---------- Download claim (used by the get-download-link Edge Function) ----------
-- Kit files live in a private Cloudflare R2 bucket (10 GB free, no download fees).
-- One atomic UPDATE, so double-clicks can't produce two links for a single download.
create or replace function public.claim_download(p_purchase_id uuid, p_user_id uuid)
returns text
language sql
security definer set search_path = public
as $$
  update public.purchases pu
     set download_count = pu.download_count + 1
    from public.products pr
   where pu.id = p_purchase_id
     and pu.user_id = p_user_id
     and pu.expires_at > now()
     and pu.download_count < pu.max_downloads
     and pr.id = pu.product_id
     and pr.file_path is not null
  returning pr.file_path;
$$;

revoke execute on function public.claim_download(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_download(uuid, uuid) to service_role;

-- ---------- Seed: Pro Toolkit kits (₹500, 90 days, 1 download) ----------
insert into public.products (id, title, type, price_inr, validity_days, max_downloads) values
  ('excel-sheets-38',          '38+ Civil Engineer Excel Sheets',              'kit', 500, 90, 1),
  ('bbs-excel',                'BBS – Bar Bending Schedule Excel Sheets',      'kit', 500, 90, 1),
  ('fee-guide',                'Architecture & Engineers Fee Guide',           'kit', 500, 90, 1),
  ('architect-proposals',      '05 Architect Fees Proposal Bundle',            'kit', 500, 90, 1),
  ('construction-agreement',   'Construction Agreement (2 Types)',             'kit', 500, 90, 1),
  ('interior-contract',        'Interior Designer Contract Agreement',         'kit', 500, 90, 1),
  ('false-ceiling-contract',   'False Ceiling Contract Agreement',             'kit', 500, 90, 1),
  ('material-labour-agreement','Material Specification & Labour Agreement',    'kit', 500, 90, 1),
  ('turnkey-interior',         'Turnkey Interior Contract Package',            'kit', 500, 90, 1),
  ('civil-checklist',          'Civil Site Checklists (12+)',                  'kit', 500, 90, 1),
  ('mivan-guide',              'MIVAN Shuttering Complete Guide',              'kit', 500, 90, 1),
  ('billing-engineer',         'Billing Engineer Practical Guide',             'kit', 500, 90, 1),
  ('qa-qc',                    'QA & QC Complete Guide',                       'kit', 500, 90, 1),
  ('site-documents',           'Site Documents Guide & Formats',               'kit', 500, 90, 1),
  ('interior-checklist',       'Interior Checklist Complete Guide',            'kit', 500, 90, 1),
  ('dimensions-handbook',      'Interior Design Dimensions Handbook',          'kit', 500, 90, 1),
  ('marble-polish',            'Marble Polish Complete Guide',                 'kit', 500, 90, 1),
  ('carpenter-rates',          'Carpenter Labour Rates',                       'kit', 500, 90, 1),
  ('plumbing-pricing',         'Plumbing Pricing Guidelines',                  'kit', 500, 90, 1),
  ('demolition-quotation',     'Interior Demolition Quotation & Rate List',    'kit', 500, 90, 1),
  ('interior-drawings',        'Interior Design Detail Drawings (40+)',        'kit', 500, 90, 1),
  ('autocad-blocks',           'AutoCAD Block Library',                        'kit', 500, 90, 1),
  ('sketchup-1000',            'SketchUp 3D Model Library (1000+)',            'kit', 500, 90, 1),
  ('laminates',                'Laminates Catalogue (115+)',                   'kit', 500, 90, 1)
on conflict (id) do nothing;

-- =============================================================
-- ADMIN PANEL (admin.html)
-- After you have signed up once on the website, make yourself admin:
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com';
-- Admins can READ everything via the policies below.
-- Every admin CHANGE goes through an admin_* function that re-checks
-- admin rights on the server and writes to admin_log.
-- =============================================================

create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- anon needs it too: admin read policies call it for every visitor (returns false for them)
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create policy "admins: read" on public.admins for select using (user_id = auth.uid() or public.is_admin());

create policy "admin: read profiles"  on public.profiles     for select using (public.is_admin());
create policy "admin: read products"  on public.products     for select using (public.is_admin());
create policy "admin: read orders"    on public.orders       for select using (public.is_admin());
create policy "admin: read purchases" on public.purchases    for select using (public.is_admin());
create policy "admin: read downloads" on public.download_log for select using (public.is_admin());

create table if not exists public.admin_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid references auth.users (id) on delete set null,
  action      text not null,
  details     jsonb,
  created_at  timestamptz not null default now()
);

alter table public.admin_log enable row level security;

create policy "admin: read log" on public.admin_log for select using (public.is_admin());

-- Internal helpers (not callable from the browser)
create or replace function public.admin_require()
returns void
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_log_action(p_action text, p_details jsonb)
returns void
language sql
security definer set search_path = public
as $$
  insert into public.admin_log (admin_id, action, details) values (auth.uid(), p_action, p_details);
$$;

revoke execute on function public.admin_require() from public, anon, authenticated;
revoke execute on function public.admin_log_action(text, jsonb) from public, anon, authenticated;

-- Dashboard numbers (dates in India time)
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  perform public.admin_require();

  return jsonb_build_object(
    'revenue_today',    (select coalesce(sum(amount_inr), 0) from orders where status = 'paid' and created_at >= v_today),
    'revenue_month',    (select coalesce(sum(amount_inr), 0) from orders where status = 'paid' and created_at >= v_month),
    'revenue_total',    (select coalesce(sum(amount_inr), 0) from orders where status = 'paid'),
    'orders_today',     (select count(*) from orders where status = 'paid' and created_at >= v_today),
    'orders_paid',      (select count(*) from orders where status = 'paid'),
    'refunds',          (select count(*) from orders where status = 'refunded'),
    'customers',        (select count(*) from profiles),
    'customers_month',  (select count(*) from profiles where created_at >= v_month),
    'active_purchases', (select count(*) from purchases where expires_at > now()),
    'downloads_today',  (select count(*) from download_log where created_at >= v_today),
    'top_products', (
      select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (
        select pu.product_id, pr.title, count(*) as sold, coalesce(sum(pu.price_inr), 0) as revenue
        from purchases pu join products pr on pr.id = pu.product_id
        where pu.source = 'paid'
        group by pu.product_id, pr.title
        order by sold desc
        limit 5
      ) t
    ),
    'sales_14d', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]'::jsonb) from (
        select (g at time zone 'Asia/Kolkata')::date as day,
               coalesce(sum(o.amount_inr), 0) as revenue,
               count(o.id) as orders
        from generate_series(v_today - interval '13 days', v_today, interval '1 day') g
        left join orders o on o.status = 'paid' and o.created_at >= g and o.created_at < g + interval '1 day'
        group by g
      ) d
    )
  );
end;
$$;

-- Mark an order refunded and end access to everything bought in it.
-- (Send the money back from the Razorpay dashboard.)
create or replace function public.admin_refund_order(p_order_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  perform public.admin_require();

  update orders set status = 'refunded' where id = p_order_id and status = 'paid';
  if not found then
    raise exception 'Only paid orders can be refunded.';
  end if;

  update purchases set expires_at = now() where order_id = p_order_id and expires_at > now();
  perform public.admin_log_action('refund_order', jsonb_build_object('order_id', p_order_id));
end;
$$;

-- reset_download | extend (p_days) | revoke
create or replace function public.admin_purchase_action(p_purchase_id uuid, p_action text, p_days integer default null)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  perform public.admin_require();

  if p_action = 'reset_download' then
    update purchases set download_count = 0 where id = p_purchase_id;
  elsif p_action = 'extend' then
    if p_days is null or p_days not between 1 and 365 then
      raise exception 'Days must be between 1 and 365.';
    end if;
    update purchases set expires_at = greatest(expires_at, now()) + make_interval(days => p_days) where id = p_purchase_id;
  elsif p_action = 'revoke' then
    update purchases set expires_at = now() where id = p_purchase_id;
  else
    raise exception 'Unknown action.';
  end if;

  if not found then
    raise exception 'Purchase not found.';
  end if;

  perform public.admin_log_action(p_action, jsonb_build_object('purchase_id', p_purchase_id, 'days', p_days));
end;
$$;

-- Give a customer free access to a product (scholarship, promotion, replacement)
create or replace function public.admin_grant_purchase(p_user_id uuid, p_product_id text, p_days integer default null)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_product products;
  v_id uuid;
begin
  perform public.admin_require();

  select * into v_product from products where id = p_product_id;
  if not found then
    raise exception 'Product not found.';
  end if;
  if not exists (select 1 from profiles where id = p_user_id) then
    raise exception 'Customer not found.';
  end if;
  if p_days is not null and p_days not between 1 and 3650 then
    raise exception 'Days must be between 1 and 3650.';
  end if;

  insert into purchases (user_id, product_id, expires_at, max_downloads, price_inr, source)
  values (p_user_id, p_product_id, now() + make_interval(days => coalesce(p_days, v_product.validity_days)),
          v_product.max_downloads, 0, 'grant')
  returning id into v_id;

  perform public.admin_log_action('grant_purchase',
    jsonb_build_object('purchase_id', v_id, 'user_id', p_user_id, 'product_id', p_product_id, 'days', p_days));
  return v_id;
end;
$$;

-- Create or update a product
create or replace function public.admin_save_product(
  p_id text, p_title text, p_type text, p_price_inr integer,
  p_validity_days integer, p_max_downloads integer, p_file_path text, p_active boolean)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  perform public.admin_require();

  if p_id !~ '^[a-z0-9-]{2,60}$' then
    raise exception 'Product ID: use 2-60 lowercase letters, numbers and dashes.';
  end if;
  if coalesce(trim(p_title), '') = '' then
    raise exception 'Title is required.';
  end if;
  if p_price_inr < 0 or p_validity_days < 1 or p_max_downloads < 1 then
    raise exception 'Check the price, validity and downloads.';
  end if;

  insert into products (id, title, type, price_inr, validity_days, max_downloads, file_path, active)
  values (p_id, trim(p_title), p_type, p_price_inr, p_validity_days, p_max_downloads, nullif(trim(p_file_path), ''), p_active)
  on conflict (id) do update set
    title = excluded.title,
    type = excluded.type,
    price_inr = excluded.price_inr,
    validity_days = excluded.validity_days,
    max_downloads = excluded.max_downloads,
    file_path = excluded.file_path,
    active = excluded.active;

  perform public.admin_log_action('save_product', jsonb_build_object('product_id', p_id, 'price_inr', p_price_inr, 'active', p_active));
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_refund_order(uuid) from public, anon;
revoke execute on function public.admin_purchase_action(uuid, text, integer) from public, anon;
revoke execute on function public.admin_grant_purchase(uuid, text, integer) from public, anon;
revoke execute on function public.admin_save_product(text, text, text, integer, integer, integer, text, boolean) from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_refund_order(uuid) to authenticated;
grant execute on function public.admin_purchase_action(uuid, text, integer) to authenticated;
grant execute on function public.admin_grant_purchase(uuid, text, integer) to authenticated;
grant execute on function public.admin_save_product(text, text, text, integer, integer, integer, text, boolean) to authenticated;
