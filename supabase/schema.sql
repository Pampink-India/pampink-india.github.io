-- PAMPINK database setup for Supabase.
-- Run this ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it uses "if not exists" / "create or replace".

create extension if not exists pgcrypto;

-- ============ TABLES ============
create table if not exists public.settings (
  key text primary key,
  value text not null default ''
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text not null default '',
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

-- The products table already exists (created earlier by you). Create it only if missing,
-- then add any columns the app needs. "add column if not exists" never deletes data.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null default 0,
  stock integer not null default 0,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.products add column if not exists sku text;
alter table public.products add column if not exists category text not null default 'General';
alter table public.products add column if not exists mrp numeric(10,2) not null default 0;
alter table public.products add column if not exists wholesale_price numeric(10,2);
alter table public.products add column if not exists wholesale_min_qty integer not null default 10;
do $$ begin
  alter table public.products add constraint products_price_chk check (price >= 0);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.products add constraint products_stock_chk check (stock >= 0);
exception when duplicate_object then null; end $$;

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  name text not null,
  phone text not null,
  line1 text not null,
  line2 text not null default '',
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.affiliates (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  visits integer not null default 0,
  commission_pct numeric(5,2) not null default 10 check (commission_pct between 0 and 100),
  payout_upi text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.distributors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_name text not null,
  gstin text not null default '',
  contact_phone text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create sequence if not exists public.order_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  user_id uuid not null references auth.users(id),
  order_type text not null default 'retail' check (order_type in ('retail','wholesale')),
  status text not null default 'pending_payment' check (status in
    ('pending_payment','payment_submitted','confirmed','packed','shipped','delivered','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','submitted','verified','rejected')),
  subtotal numeric(10,2) not null,
  shipping_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  ship_name text not null,
  ship_phone text not null,
  ship_address text not null,
  affiliate_id uuid references auth.users(id),
  utr text unique,
  courier text not null default '',
  tracking_no text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id);
create index if not exists orders_aff_idx on public.orders(affiliate_id);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  name text not null,
  qty integer not null check (qty > 0),
  unit_price numeric(10,2) not null
);
create index if not exists items_order_idx on public.order_items(order_id);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists events_order_idx on public.order_events(order_id);

create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  affiliate_id uuid not null references auth.users(id),
  pct numeric(5,2) not null,
  amount numeric(10,2) not null,
  status text not null default 'pending' check (status in ('pending','approved','paid','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists comm_aff_idx on public.commissions(affiliate_id);

-- ============ HELPERS ============
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.setting(k text) returns text
language sql stable security definer set search_path = public as $$
  select value from public.settings where key = k;
$$;

-- auto-create a profile when someone signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name',''),
          coalesce(nullif(new.raw_user_meta_data->>'phone',''), coalesce(new.phone,'')),
          coalesce(new.email,''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ ROW LEVEL SECURITY ============
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.addresses enable row level security;
alter table public.affiliates enable row level security;
alter table public.distributors enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.commissions enable row level security;

-- settings: everyone reads, admin writes
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- profiles: own row (name/phone only), admin reads all
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_self_upd on public.profiles;
create policy profiles_self_upd on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone) on public.profiles to authenticated;

-- products: public sees active ones, admin manages
drop policy if exists products_read on public.products;
create policy products_read on public.products for select using (is_active or public.is_admin());
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());

-- addresses: owner only
drop policy if exists addr_own on public.addresses;
create policy addr_own on public.addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- affiliates: owner reads, owner edits payout UPI only; admin reads (changes go through functions)
drop policy if exists aff_read on public.affiliates;
create policy aff_read on public.affiliates for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists aff_upd on public.affiliates;
create policy aff_upd on public.affiliates for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.affiliates from authenticated, anon;
grant update (payout_upi) on public.affiliates to authenticated;

-- distributors: owner/admin read; changes only through functions
drop policy if exists dist_read on public.distributors;
create policy dist_read on public.distributors for select using (user_id = auth.uid() or public.is_admin());

-- orders & related: owner/admin read; writes only through functions
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists items_read on public.order_items;
create policy items_read on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
drop policy if exists events_read on public.order_events;
create policy events_read on public.order_events for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

-- commissions: affiliate reads own, admin reads all
drop policy if exists comm_read on public.commissions;
create policy comm_read on public.commissions for select using (affiliate_id = auth.uid() or public.is_admin());

-- Make sure the public (not-logged-in) role can only read what it should
revoke all on all tables in schema public from anon, authenticated;
grant select on public.products, public.settings to anon;
grant select, insert, update, delete on public.products, public.settings, public.addresses to authenticated;
grant select on public.profiles, public.affiliates, public.distributors, public.orders,
  public.order_items, public.order_events, public.commissions to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant update (payout_upi) on public.affiliates to authenticated;
grant usage, select on sequence public.order_seq to authenticated;

-- ============ ORDER FUNCTIONS (all money maths happens here, not in the browser) ============
create or replace function public.place_order(p_items jsonb, p_address jsonb, p_ref text default null, p_type text default 'retail')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  it jsonb; prod public.products; q int; price numeric;
  sub numeric := 0; ship numeric := 0; oid uuid := gen_random_uuid(); ono text;
  aff public.affiliates; lines jsonb := '[]'::jsonb; addr text; free_above numeric; fee numeric;
begin
  if uid is null then raise exception 'Please log in first'; end if;
  if p_type not in ('retail','wholesale') then raise exception 'Invalid order type'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many items'; end if;
  if p_type = 'wholesale' and not exists
     (select 1 from public.distributors where user_id = uid and status = 'approved') then
    raise exception 'Wholesale ordering is only for approved distributors'; end if;
  if coalesce(trim(p_address->>'name'),'') = '' or coalesce(trim(p_address->>'phone'),'') = ''
     or coalesce(trim(p_address->>'line1'),'') = '' or coalesce(trim(p_address->>'city'),'') = ''
     or coalesce(trim(p_address->>'state'),'') = '' or coalesce(p_address->>'pincode','') !~ '^[0-9]{6}$' then
    raise exception 'Please give a complete delivery address'; end if;
  addr := trim(p_address->>'line1') || case when coalesce(trim(p_address->>'line2'),'') <> '' then ', ' || trim(p_address->>'line2') else '' end
          || ', ' || trim(p_address->>'city') || ', ' || trim(p_address->>'state') || ' - ' || (p_address->>'pincode');

  -- merge duplicate product lines, lock rows in a stable order
  for it in select jsonb_build_object('id', pid, 'qty', sum(qty)) from (
      select (e->>'id') as pid, (e->>'qty')::int as qty from jsonb_array_elements(p_items) e
    ) s group by pid order by pid
  loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 1000 then raise exception 'Invalid quantity'; end if;
    select * into prod from public.products where id = (it->>'id')::bigint and is_active for update;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if prod.stock < q then raise exception 'Only % left of %', prod.stock, prod.name; end if;
    if p_type = 'wholesale' then
      if prod.wholesale_price is null then raise exception '% is not sold wholesale', prod.name; end if;
      if q < prod.wholesale_min_qty then
        raise exception 'Minimum wholesale quantity for % is %', prod.name, prod.wholesale_min_qty; end if;
      price := prod.wholesale_price;
    else price := prod.price; end if;
    update public.products set stock = stock - q where id = prod.id;
    sub := sub + price * q;
    lines := lines || jsonb_build_object('pid', prod.id, 'name', prod.name, 'qty', q, 'price', price);
  end loop;

  if p_type = 'retail' then
    free_above := coalesce(nullif(public.setting('free_shipping_above'),'')::numeric, 0);
    fee := coalesce(nullif(public.setting('shipping_fee'),'')::numeric, 0);
    if sub < free_above then ship := fee; end if;
  end if;

  ono := 'PP' || nextval('public.order_seq');
  insert into public.orders (id, order_no, user_id, order_type, subtotal, shipping_fee, total,
                             ship_name, ship_phone, ship_address)
  values (oid, ono, uid, p_type, sub, ship, sub + ship,
          trim(p_address->>'name'), trim(p_address->>'phone'), addr);

  insert into public.order_items (order_id, product_id, name, qty, unit_price)
  select oid, (l->>'pid')::bigint, l->>'name', (l->>'qty')::int, (l->>'price')::numeric
  from jsonb_array_elements(lines) l;

  insert into public.order_events (order_id, status, note) values (oid, 'pending_payment', 'Order placed');

  -- affiliate commission (retail only, never on your own order)
  if p_type = 'retail' and coalesce(trim(p_ref),'') <> '' then
    select * into aff from public.affiliates where code = upper(trim(p_ref)) and status = 'active';
    if found and aff.user_id <> uid then
      update public.orders set affiliate_id = aff.user_id where id = oid;
      insert into public.commissions (order_id, affiliate_id, pct, amount)
      values (oid, aff.user_id, aff.commission_pct, round(sub * aff.commission_pct / 100, 2));
    end if;
  end if;

  return jsonb_build_object('id', oid, 'order_no', ono, 'total', sub + ship);
end $$;

create or replace function public.submit_payment(p_order uuid, p_utr text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders; u text := upper(trim(coalesce(p_utr,'')));
begin
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'This order was cancelled'; end if;
  if o.payment_status not in ('unpaid','rejected') then raise exception 'Payment already submitted for this order'; end if;
  if u !~ '^[0-9A-Z]{8,30}$' then raise exception 'Please enter the UTR / transaction reference from your UPI app'; end if;
  begin
    update public.orders set utr = u, payment_status = 'submitted', status = 'payment_submitted', updated_at = now() where id = o.id;
  exception when unique_violation then
    raise exception 'This UTR has already been used on another order';
  end;
  insert into public.order_events (order_id, status, note) values (o.id, 'payment_submitted', 'Payment reference submitted: ' || u);
end $$;

create or replace function public.cancel_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status <> 'pending_payment' then raise exception 'Only unpaid orders can be cancelled by you. Please contact us.'; end if;
  update public.products p set stock = p.stock + i.qty from public.order_items i where i.order_id = o.id and p.id = i.product_id;
  update public.orders set status = 'cancelled', updated_at = now() where id = o.id;
  update public.commissions set status = 'rejected' where order_id = o.id;
  insert into public.order_events (order_id, status, note) values (o.id, 'cancelled', 'Cancelled by customer');
end $$;

create or replace function public.admin_verify_payment(p_order uuid, p_ok boolean, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.payment_status <> 'submitted' then raise exception 'No payment is waiting to be checked on this order'; end if;
  if p_ok then
    update public.orders set payment_status = 'verified', status = 'confirmed', updated_at = now() where id = o.id;
    insert into public.order_events (order_id, status, note) values (o.id, 'confirmed', 'Payment verified. ' || coalesce(p_note,''));
  else
    update public.orders set payment_status = 'rejected', status = 'pending_payment', utr = null, updated_at = now() where id = o.id;
    insert into public.order_events (order_id, status, note)
    values (o.id, 'pending_payment', 'Payment could not be verified (ref ' || coalesce(o.utr,'') || '). ' || coalesce(p_note,''));
  end if;
end $$;

create or replace function public.admin_set_status(p_order uuid, p_status text, p_note text default '', p_courier text default '', p_tracking text default '')
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('packed','shipped','delivered','cancelled') then raise exception 'Invalid status'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'Order is already cancelled'; end if;
  if o.status = 'delivered' then raise exception 'Order is already delivered'; end if;
  if p_status <> 'cancelled' and o.payment_status <> 'verified' then
    raise exception 'Verify the payment before packing or shipping'; end if;
  if p_status = 'cancelled' then
    update public.products p set stock = p.stock + i.qty from public.order_items i where i.order_id = o.id and p.id = i.product_id;
    update public.commissions set status = 'rejected' where order_id = o.id;
  end if;
  if p_status = 'delivered' then
    update public.commissions set status = 'approved' where order_id = o.id and status = 'pending';
  end if;
  update public.orders set status = p_status, updated_at = now(),
    courier = case when p_courier <> '' then p_courier else courier end,
    tracking_no = case when p_tracking <> '' then p_tracking else tracking_no end
  where id = o.id;
  insert into public.order_events (order_id, status, note) values (o.id, p_status, coalesce(p_note,''));
end $$;

-- ============ AFFILIATE & DISTRIBUTOR FUNCTIONS ============
create or replace function public.register_affiliate(p_payout_upi text default '')
returns public.affiliates language plpgsql security definer set search_path = public as $$
declare a public.affiliates; c text; n int := 0;
begin
  if auth.uid() is null then raise exception 'Please log in first'; end if;
  select * into a from public.affiliates where user_id = auth.uid();
  if found then return a; end if;
  loop
    c := 'PP' || upper(substr(encode(gen_random_bytes(4),'hex'),1,6));
    exit when not exists (select 1 from public.affiliates where code = c);
    n := n + 1; if n > 20 then raise exception 'Could not create code, try again'; end if;
  end loop;
  insert into public.affiliates (user_id, code, commission_pct, payout_upi)
  values (auth.uid(), c, coalesce(nullif(public.setting('affiliate_commission_pct'),'')::numeric, 10), left(coalesce(p_payout_upi,''),100))
  returning * into a;
  return a;
end $$;

create or replace function public.affiliate_dashboard()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pending',  coalesce(sum(c.amount) filter (where c.status = 'pending'), 0),
    'approved', coalesce(sum(c.amount) filter (where c.status = 'approved'), 0),
    'paid',     coalesce(sum(c.amount) filter (where c.status = 'paid'), 0),
    'orders',   count(*),
    'rows', coalesce(jsonb_agg(jsonb_build_object(
        'order_no', o.order_no, 'order_status', o.status, 'subtotal', o.subtotal,
        'pct', c.pct, 'amount', c.amount, 'status', c.status, 'created_at', c.created_at
      ) order by c.created_at desc), '[]'::jsonb))
  from public.commissions c join public.orders o on o.id = c.order_id
  where c.affiliate_id = auth.uid();
$$;

create or replace function public.apply_distributor(p_business text, p_gstin text, p_phone text, p_address text, p_city text, p_state text, p_pincode text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please log in first'; end if;
  if coalesce(trim(p_business),'') = '' or coalesce(trim(p_phone),'') = '' or coalesce(trim(p_address),'') = ''
     or coalesce(trim(p_city),'') = '' or coalesce(trim(p_state),'') = '' then
    raise exception 'Please fill in all required fields'; end if;
  insert into public.distributors (user_id, business_name, gstin, contact_phone, address, city, state, pincode)
  values (auth.uid(), trim(p_business), trim(coalesce(p_gstin,'')), trim(p_phone), trim(p_address), trim(p_city), trim(p_state), trim(p_pincode))
  on conflict (user_id) do update set business_name = excluded.business_name, gstin = excluded.gstin,
    contact_phone = excluded.contact_phone, address = excluded.address, city = excluded.city,
    state = excluded.state, pincode = excluded.pincode,
    status = case when public.distributors.status = 'approved' then 'approved' else 'pending' end;
end $$;

create or replace function public.admin_set_distributor(p_user uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('pending','approved','rejected') then raise exception 'Invalid status'; end if;
  update public.distributors set status = p_status where user_id = p_user;
end $$;

create or replace function public.admin_update_affiliate(p_user uuid, p_status text, p_pct numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('pending','active','suspended') then raise exception 'Invalid status'; end if;
  update public.affiliates set status = p_status, commission_pct = p_pct where user_id = p_user;
end $$;

create or replace function public.admin_pay_commissions(p_affiliate uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare total numeric;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select coalesce(sum(amount),0) into total from public.commissions where affiliate_id = p_affiliate and status = 'approved';
  update public.commissions set status = 'paid' where affiliate_id = p_affiliate and status = 'approved';
  return total;
end $$;

create or replace function public.record_referral_visit(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.affiliates set visits = visits + 1
  where code = upper(trim(coalesce(p_code,''))) and status = 'active';
end $$;

-- ============ PUBLIC ORDER TRACKER (no login; needs order number AND mobile number) ============
-- Returns only status fields. Never returns the address, UTR or customer name.
create or replace function public.track_order(p_order_no text, p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders; ev jsonb; digits text;
begin
  digits := right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 10);
  if length(digits) < 10 or trim(coalesce(p_order_no,'')) = '' then
    return jsonb_build_object('found', false);
  end if;
  select * into o from public.orders
   where order_no = upper(trim(p_order_no))
     and right(regexp_replace(ship_phone, '\D', '', 'g'), 10) = digits;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'at', e.created_at) order by e.created_at), '[]'::jsonb)
    into ev from public.order_events e where e.order_id = o.id;
  return jsonb_build_object(
    'found', true, 'order_no', o.order_no, 'status', o.status, 'payment_status', o.payment_status,
    'total', o.total, 'courier', o.courier, 'tracking_no', o.tracking_no,
    'created_at', o.created_at, 'events', ev);
end $$;

-- let logged-in users call the functions (anonymous visitors cannot)
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_admin(), public.setting(text), public.record_referral_visit(text),
  public.track_order(text, text) to anon, authenticated;
grant execute on function public.place_order(jsonb,jsonb,text,text), public.submit_payment(uuid,text),
  public.cancel_order(uuid), public.admin_verify_payment(uuid,boolean,text),
  public.admin_set_status(uuid,text,text,text,text), public.register_affiliate(text),
  public.affiliate_dashboard(), public.apply_distributor(text,text,text,text,text,text,text),
  public.admin_set_distributor(uuid,text), public.admin_update_affiliate(uuid,text,numeric),
  public.admin_pay_commissions(uuid) to authenticated;

-- ============ PRODUCT IMAGE STORAGE ============
insert into storage.buckets (id, name, public) values ('product-images','product-images', true)
  on conflict (id) do nothing;
drop policy if exists "product images public read" on storage.objects;
create policy "product images public read" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "product images admin write" on storage.objects;
create policy "product images admin write" on storage.objects for all
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- ============ STORE CONTACT DETAILS (shown on the site; the owner can change them in Settings) ============
insert into public.settings (key, value) values
  ('whatsapp_number','919074122212'),
  ('address','Kochi, Ernakulam, Kerala 682023'),
  ('support_email','pampinkcare@gmail.com')
on conflict (key) do update set value = excluded.value where public.settings.value = '';

-- ============ STARTING SETTINGS & SAMPLE PRODUCTS ============
insert into public.settings (key, value) values
  ('store_name','PAMPINK'),
  ('upi_id',''),
  ('upi_name','PAMPINK'),
  ('shipping_fee','49'),
  ('free_shipping_above','499'),
  ('affiliate_commission_pct','10'),
  ('support_phone',''),
  ('support_email','')
on conflict (key) do nothing;

insert into public.products (name, description, category, mrp, price, stock, wholesale_price, wholesale_min_qty)
select * from (values
  ('Cotton Sanitary Pads - Regular (Pack of 20)', 'Soft cotton-feel top layer with a leak-guard base. Comfortable for everyday flow.', 'Sanitary Pads', 199, 149, 100, 99, 20),
  ('Cotton Sanitary Pads - XL (Pack of 15)', 'Extra-long coverage for heavy days and overnight use.', 'Sanitary Pads', 229, 179, 100, 119, 20),
  ('Reusable Menstrual Cup - Medium', 'Medical-grade silicone cup. Reusable for years. Includes a storage pouch.', 'Menstrual Cups', 599, 449, 50, 299, 10),
  ('Panty Liners (Pack of 30)', 'Thin, breathable liners for light days and daily freshness.', 'Daily Care', 129, 99, 120, 65, 24),
  ('Intimate Wash 100 ml', 'Gentle, pH-balanced wash for external intimate hygiene.', 'Intimate Care', 249, 199, 60, 135, 12),
  ('Period Care Combo Box', '10 pads, 10 liners, 1 intimate wash and a hot pouch in a gift box.', 'Combos', 799, 649, 40, 449, 6)
) as v(name, description, category, mrp, price, stock, wholesale_price, wholesale_min_qty)
where not exists (select 1 from public.products);

-- ============ PAMPINK PACKS (safe to re-run) ============
-- Pack of 20 and 40 are added as HIDDEN (is_active false) with price 0 until the owner sets the price in Admin > Products.
insert into public.products (name, description, category, mrp, price, stock, is_active)
select v.name, v.description, 'Sanitary Pads', v.mrp, v.price, 100, v.active from (values
  ('PAMPINK Sanitary Pads - Pack of 10', 'Soft, comfortable sanitary pads. Pack of 10 pads.', 149::numeric, 149::numeric, true),
  ('PAMPINK Sanitary Pads - Pack of 20', 'Soft, comfortable sanitary pads. Pack of 20 pads.', 0::numeric, 0::numeric, false),
  ('PAMPINK Sanitary Pads - Pack of 40', 'Soft, comfortable sanitary pads. Pack of 40 pads.', 0::numeric, 0::numeric, false)
) as v(name, description, mrp, price, active)
where not exists (select 1 from public.products p where p.name = v.name);
