alter table public.siraty_pages
  add column if not exists page_type text not null default 'personal';

alter table public.siraty_pages
  drop constraint if exists siraty_pages_page_type_check;

alter table public.siraty_pages
  add constraint siraty_pages_page_type_check
  check (page_type in ('personal', 'store'));

create table if not exists public.store_products (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  section_name text not null default 'المنتجات' check (length(trim(section_name)) between 1 and 80),
  description text not null default '' check (length(description) <= 2000),
  product_type text not null default 'physical' check (product_type in ('physical', 'digital')),
  price numeric(12, 2) not null check (price >= 0),
  image_url text not null default '',
  is_active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_store_products_page_position
  on public.store_products (page_id, is_active, position, created_at);

drop trigger if exists trg_store_products_updated_at on public.store_products;
create trigger trg_store_products_updated_at
  before update on public.store_products
  for each row execute function public.set_updated_at();

create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  customer_name text not null check (length(trim(customer_name)) between 1 and 100),
  customer_phone text not null check (length(trim(customer_phone)) between 7 and 30),
  customer_email text not null default '' check (length(customer_email) <= 254),
  shipping_address text not null default '' check (length(shipping_address) <= 500),
  customer_note text not null default '' check (length(customer_note) <= 1000),
  payment_method text not null check (payment_method in ('cash_on_delivery', 'instapay', 'vodafone_cash')),
  status text not null check (status in ('new', 'awaiting_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled')),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  receipt_uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_store_orders_page_created
  on public.store_orders (page_id, created_at desc);
create index if not exists idx_store_orders_page_phone_created
  on public.store_orders (page_id, customer_phone, created_at desc);

drop trigger if exists trg_store_orders_updated_at on public.store_orders;
create trigger trg_store_orders_updated_at
  before update on public.store_orders
  for each row execute function public.set_updated_at();

create table if not exists public.store_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders (id) on delete cascade,
  product_id uuid references public.store_products (id) on delete set null,
  product_name text not null,
  product_type text not null check (product_type in ('physical', 'digital')),
  quantity integer not null check (quantity between 1 and 20),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_store_order_items_order
  on public.store_order_items (order_id);

alter table public.store_products enable row level security;
alter table public.store_orders enable row level security;
alter table public.store_order_items enable row level security;

drop policy if exists "Public reads active store products" on public.store_products;
create policy "Public reads active store products"
  on public.store_products for select
  using (
    (is_active and exists (
      select 1 from public.siraty_pages p
      where p.id = store_products.page_id
        and p.page_type = 'store'
        and p.is_published
        and not p.is_banned
        and not p.maintenance
    ))
    or exists (
      select 1 from public.siraty_pages p
      where p.id = store_products.page_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Store owners insert products" on public.store_products;
create policy "Store owners insert products"
  on public.store_products for insert to authenticated
  with check (exists (
    select 1 from public.siraty_pages p
    where p.id = store_products.page_id
      and p.user_id = auth.uid()
      and p.page_type = 'store'
  ));

drop policy if exists "Store owners update products" on public.store_products;
create policy "Store owners update products"
  on public.store_products for update to authenticated
  using (exists (
    select 1 from public.siraty_pages p
    where p.id = store_products.page_id
      and p.user_id = auth.uid()
      and p.page_type = 'store'
  ))
  with check (exists (
    select 1 from public.siraty_pages p
    where p.id = store_products.page_id
      and p.user_id = auth.uid()
      and p.page_type = 'store'
  ));

drop policy if exists "Store owners delete products" on public.store_products;
create policy "Store owners delete products"
  on public.store_products for delete to authenticated
  using (exists (
    select 1 from public.siraty_pages p
    where p.id = store_products.page_id
      and p.user_id = auth.uid()
      and p.page_type = 'store'
  ));

drop policy if exists "Store owners read orders" on public.store_orders;
create policy "Store owners read orders"
  on public.store_orders for select to authenticated
  using (exists (
    select 1 from public.siraty_pages p
    where p.id = store_orders.page_id and p.user_id = auth.uid()
  ));

drop policy if exists "Store owners update order status" on public.store_orders;
create policy "Store owners update order status"
  on public.store_orders for update to authenticated
  using (exists (
    select 1 from public.siraty_pages p
    where p.id = store_orders.page_id and p.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.siraty_pages p
    where p.id = store_orders.page_id and p.user_id = auth.uid()
  ));

drop policy if exists "Store owners read order items" on public.store_order_items;
create policy "Store owners read order items"
  on public.store_order_items for select to authenticated
  using (exists (
    select 1
    from public.store_orders o
    join public.siraty_pages p on p.id = o.page_id
    where o.id = store_order_items.order_id and p.user_id = auth.uid()
  ));

create or replace function public.create_store_order(
  p_page_id uuid,
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_shipping_address text,
  p_customer_note text,
  p_payment_method text,
  p_honeypot text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_page public.siraty_pages%rowtype;
  v_order_id uuid;
  v_order_number bigint;
  v_total numeric(12, 2) := 0;
  v_has_physical boolean := false;
  v_item jsonb;
  v_product public.store_products%rowtype;
  v_quantity integer;
  v_normalized_phone text;
  v_status text;
begin
  if coalesce(trim(p_honeypot), '') <> '' then
    raise exception using errcode = '22023', message = 'Invalid order request';
  end if;
  if p_page_id is null or p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid order items';
  end if;
  if jsonb_array_length(p_items) not between 1 and 20 then
    raise exception using errcode = '22023', message = 'Invalid order items';
  end if;
  if length(trim(coalesce(p_customer_name, ''))) not between 1 and 100
     or length(trim(coalesce(p_customer_phone, ''))) not between 7 and 30
     or length(coalesce(p_customer_email, '')) > 254
     or length(coalesce(p_shipping_address, '')) > 500
     or length(coalesce(p_customer_note, '')) > 1000 then
    raise exception using errcode = '22023', message = 'Invalid customer details';
  end if;
  if p_payment_method is null or p_payment_method not in ('cash_on_delivery', 'instapay', 'vodafone_cash') then
    raise exception using errcode = '22023', message = 'Unsupported payment method';
  end if;
  if length(trim(coalesce(p_customer_email, ''))) > 0
     and p_customer_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception using errcode = '22023', message = 'Enter a valid email address';
  end if;

  select * into v_page
  from public.siraty_pages p
  where p.id = p_page_id
    and p.page_type = 'store'
    and p.is_published
    and not p.is_banned
    and not p.maintenance;
  if not found then
    raise exception using errcode = 'P0002', message = 'Store is unavailable';
  end if;
  if p_payment_method = 'instapay' and length(trim(v_page.instapay)) = 0 then
    raise exception using errcode = '22023', message = 'InstaPay is not configured for this store';
  end if;
  if p_payment_method = 'vodafone_cash' and length(trim(v_page.vodafone_cash)) = 0 then
    raise exception using errcode = '22023', message = 'Vodafone Cash is not configured for this store';
  end if;

  v_normalized_phone := regexp_replace(p_customer_phone, '\D', '', 'g');
  if length(v_normalized_phone) < 7 then
    raise exception using errcode = '22023', message = 'Enter a valid phone number';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_page_id::text || ':' || v_normalized_phone, 0));
  if (
    select count(*) from public.store_orders o
    where o.page_id = p_page_id
      and regexp_replace(o.customer_phone, '\D', '', 'g') = v_normalized_phone
      and o.created_at > now() - interval '15 minutes'
  ) >= 5 then
    raise exception using errcode = 'P0001', message = 'Too many recent orders for this phone number';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    if coalesce(v_item ->> 'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_item ->> 'quantity', '') !~ '^[0-9]{1,2}$' then
      raise exception using errcode = '22023', message = 'Invalid product selection';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 20 then
      raise exception using errcode = '22023', message = 'Invalid product quantity';
    end if;

    select * into v_product
    from public.store_products sp
    where sp.id = (v_item ->> 'product_id')::uuid
      and sp.page_id = p_page_id
      and sp.is_active;
    if not found then
      raise exception using errcode = '22023', message = 'A selected product is no longer available';
    end if;
    v_total := v_total + v_product.price * v_quantity;
    v_has_physical := v_has_physical or v_product.product_type = 'physical';
  end loop;

  if v_has_physical and length(trim(coalesce(p_shipping_address, ''))) = 0 then
    raise exception using errcode = '22023', message = 'A delivery address is required';
  end if;
  if v_total > 99999999.99 then
    raise exception using errcode = '22003', message = 'Order total is too large';
  end if;

  v_status := case when p_payment_method = 'cash_on_delivery' then 'new' else 'awaiting_payment' end;
  insert into public.store_orders (
    page_id, customer_name, customer_phone, customer_email, shipping_address,
    customer_note, payment_method, status, total_amount
  ) values (
    p_page_id, trim(p_customer_name), trim(p_customer_phone), trim(coalesce(p_customer_email, '')),
    trim(coalesce(p_shipping_address, '')), trim(coalesce(p_customer_note, '')),
    p_payment_method, v_status, v_total
  )
  returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    select * into v_product
    from public.store_products sp
    where sp.id = (v_item ->> 'product_id')::uuid
      and sp.page_id = p_page_id
      and sp.is_active;
    v_quantity := (v_item ->> 'quantity')::integer;
    insert into public.store_order_items (
      order_id, product_id, product_name, product_type, quantity, unit_price, line_total
    ) values (
      v_order_id, v_product.id, v_product.name, v_product.product_type, v_quantity,
      v_product.price, v_product.price * v_quantity
    );
  end loop;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'total_amount', v_total,
    'status', v_status
  );
end;
$$;

revoke all on function public.create_store_order(uuid, jsonb, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_store_order(uuid, jsonb, text, text, text, text, text, text, text)
  to anon, authenticated;

create or replace function public.mark_store_order_receipt_uploaded(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.store_orders o
  set receipt_uploaded_at = now()
  where o.id = p_order_id
    and o.payment_method in ('instapay', 'vodafone_cash')
    and o.status = 'awaiting_payment'
    and exists (
      select 1 from storage.objects so
      where so.bucket_id = 'store-order-receipts'
        and so.name = o.id::text || '/receipt'
    );
  return found;
end;
$$;

revoke all on function public.mark_store_order_receipt_uploaded(uuid)
  from public, anon, authenticated;
grant execute on function public.mark_store_order_receipt_uploaded(uuid)
  to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-order-receipts',
  'store-order-receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public uploads one receipt per pending store order" on storage.objects;
create policy "Public uploads one receipt per pending store order"
  on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'store-order-receipts'
    and name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/receipt$'
    and exists (
      select 1 from public.store_orders o
      where name = o.id::text || '/receipt'
        and o.payment_method in ('instapay', 'vodafone_cash')
        and o.status = 'awaiting_payment'
        and o.receipt_uploaded_at is null
    )
  );

drop policy if exists "Store owners read order receipts" on storage.objects;
create policy "Store owners read order receipts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'store-order-receipts'
    and exists (
      select 1
      from public.store_orders o
      join public.siraty_pages p on p.id = o.page_id
      where name = o.id::text || '/receipt'
        and p.user_id = auth.uid()
    )
  );
