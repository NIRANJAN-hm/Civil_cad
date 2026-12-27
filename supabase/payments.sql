-- =============================================================
-- Razorpay payments: run once in Supabase > SQL Editor.
-- Safe to run again.
-- =============================================================

-- Training programs are sold too
alter table public.products drop constraint if exists products_type_check;
alter table public.products add constraint products_type_check
  check (type in ('kit', 'course', 'diploma', 'program'));

-- Courses, diploma and programs (no download file; access is shared by the academy)
-- Prices must match js/cart.js. Checkout always charges the price stored here.
insert into public.products (id, title, type, price_inr, validity_days, max_downloads) values
  ('course-autocad',             'AutoCAD Course',                                   'course',   1500, 180, 1),
  ('course-sketchup',            'SketchUp Pro Course',                              'course',   1500, 180, 1),
  ('course-enscape',             'Enscape Course',                                   'course',   1500, 180, 1),
  ('course-lumion',              'Lumion Course',                                    'course',   1500, 180, 1),
  ('course-tekla',               'Tekla Structures Course',                          'course',   3000, 180, 1),
  ('course-diploma',             'Master Diploma in Interior & Architecture Design', 'diploma',  7999, 180, 1),
  ('program-interior-design',    'Interior Design Training Program',                 'program', 20000,  90, 1),
  ('program-building-mastery',   'Building Mastery Program',                         'program', 25000,  90, 1),
  ('program-estimation',         'Quantity Estimation & BOQ Preparation',            'program', 15000,  90, 1),
  ('program-quantity-surveying', 'Quantity Surveying Training Program',              'program', 25000,  90, 1),
  ('program-total-station',      'Total Station Training Program',                   'program', 20000,  90, 1),
  ('program-dgps',               'DGPS Training Program',                            'program', 20000,  90, 1),
  ('program-project-management', 'Construction Project Management',                  'program', 24000,  90, 1)
on conflict (id) do update set
  title = excluded.title,
  type = excluded.type,
  price_inr = excluded.price_inr,
  validity_days = excluded.validity_days;

-- What was in each order, with the price charged: [{"product_id": "...", "price_inr": 500}, ...]
alter table public.orders add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.orders add column if not exists paid_at timestamptz;

-- Marks an order paid and creates its purchases. Called by the "payments" Edge Function
-- after the Razorpay signature is verified. Runs only once per order, so the browser
-- confirmation and the webhook can't both create purchases.
create or replace function public.fulfill_order(p_razorpay_order_id text, p_payment_id text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_order orders;
begin
  update orders
     set status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now()
   where razorpay_order_id = p_razorpay_order_id
     and status = 'created'
  returning * into v_order;

  if not found then
    return null;
  end if;

  insert into purchases (user_id, order_id, product_id, expires_at, max_downloads, price_inr, source)
  select v_order.user_id, v_order.id, pr.id,
         now() + make_interval(days => pr.validity_days), pr.max_downloads, i.price_inr, 'paid'
    from jsonb_to_recordset(v_order.items) as i (product_id text, price_inr integer)
    join products pr on pr.id = i.product_id;

  return v_order.id;
end;
$$;

revoke execute on function public.fulfill_order(text, text) from public, anon, authenticated;
grant execute on function public.fulfill_order(text, text) to service_role;

-- Check: 13 rows
select id, type, price_inr, validity_days from public.products where type <> 'kit' order by type, id;
