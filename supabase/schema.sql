begin;

create table if not exists public.store_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.store_admins enable row level security;
revoke all on public.store_admins from anon, authenticated;
grant select on public.store_admins to authenticated;
drop policy if exists own_membership on public.store_admins;
create policy own_membership on public.store_admins for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_store_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.store_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_store_admin() from public, anon;
grant execute on function public.is_store_admin() to authenticated;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  category text not null check (category in ('Outerwear','Tailoring','Accessories')),
  price numeric(10,2) not null check (price > 0 and price <= 999999),
  color text not null check (char_length(trim(color)) between 1 and 80),
  image text not null,
  description text not null check (char_length(trim(description)) between 1 and 1500),
  stock jsonb not null check (jsonb_typeof(stock) = 'object'),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
drop policy if exists published_catalog on public.products;
create policy published_catalog on public.products for select to anon, authenticated using (published);
drop policy if exists staff_catalog on public.products;
create policy staff_catalog on public.products for all to authenticated
  using ((select public.is_store_admin())) with check ((select public.is_store_admin()));

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  email text not null check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  subject text not null check (subject in ('General enquiry','Product enquiry','Sizing and fit')),
  message text not null check (char_length(trim(message)) between 1 and 3000),
  created_at timestamptz not null default now()
);
alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;
grant insert (name,email,subject,message) on public.enquiries to anon, authenticated;
grant select on public.enquiries to authenticated;
drop policy if exists submit_enquiry on public.enquiries;
create policy submit_enquiry on public.enquiries for insert to anon, authenticated with check (true);
-- Existing guest enquiries stay unassigned. Only the session sets ownership.
alter table public.enquiries add column if not exists customer_id uuid
  references auth.users(id) on delete set null;
alter table public.enquiries alter column customer_id set default auth.uid();
create index if not exists enquiries_customer_history on public.enquiries(customer_id, created_at desc);
drop policy if exists staff_inbox on public.enquiries;
drop policy if exists read_enquiries on public.enquiries;
create policy read_enquiries on public.enquiries for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_store_admin()));

alter table public.enquiries add column if not exists completed boolean not null default false;
alter table public.enquiries add column if not exists cancelled boolean not null default false;
alter table public.enquiries drop constraint if exists enquiries_single_status;
alter table public.enquiries add constraint enquiries_single_status check (not (completed and cancelled));
grant update (cancelled) on public.enquiries to authenticated;
grant update (completed) on public.enquiries to authenticated;
grant delete on public.enquiries to authenticated;
drop policy if exists staff_complete on public.enquiries;
create policy staff_complete on public.enquiries for update to authenticated
  using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
drop policy if exists staff_delete_completed on public.enquiries;
drop policy if exists staff_delete_closed on public.enquiries;
create policy staff_delete_closed on public.enquiries for delete to authenticated
  using ((completed or cancelled) and (select public.is_store_admin()));

alter table public.products add column if not exists gallery text[] not null default '{}';
alter table public.enquiries add column if not exists attachments text[] not null default '{}';
grant insert (attachments) on public.enquiries to anon, authenticated;
alter table public.enquiries add column if not exists items jsonb not null default '[]';
grant insert (items) on public.enquiries to anon, authenticated;

alter table public.products add column if not exists extra_colors jsonb not null default '{}'::jsonb
  check (jsonb_typeof(extra_colors) = 'object');

-- Keep product details as they appeared when the customer sent the enquiry.
create or replace function public.capture_enquiry_items()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  snapshots jsonb;
begin
  if cardinality(new.attachments) > 4 or exists (
    select 1 from unnest(new.attachments) as photo
    where photo is null or length(photo) > 400000 or photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
  ) then
    raise exception 'Invalid reference images' using errcode = '22023';
  end if;
  if jsonb_typeof(new.items) is distinct from 'array' then
    raise exception 'Invalid product selection';
  end if;
  if new.items = '[]'::jsonb then return new; end if;

  select jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'category', p.category, 'image', p.image,
    'description', p.description, 'gallery', p.gallery, 'color', coalesce(line.value->>'color',p.color), 'size', line.value->>'size',
    'quantity', (line.value->>'quantity')::integer
  ) order by line.position)
  into snapshots
  from jsonb_array_elements(new.items) with ordinality as line(value, position)
  join public.products p on p.id = (line.value->>'id')::uuid
  where p.published
    and (coalesce(line.value->>'color',p.color) = p.color or p.extra_colors ? (line.value->>'color'))
    and (line.value->>'quantity')::integer
    between 1 and (p.stock->>(line.value->>'size'))::integer;

  if jsonb_array_length(snapshots) is distinct from jsonb_array_length(new.items) then
    raise exception 'The product selection has changed' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(snapshots) item
    join public.products p on p.id = (item->>'id')::uuid
    group by p.id, item->>'size'
    having sum((item->>'quantity')::integer) > (p.stock->>(item->>'size'))::integer
  ) then
    raise exception 'The product selection has changed' using errcode = 'P0001';
  end if;
  new.items := snapshots;
  return new;
end;
$$;
drop trigger if exists capture_enquiry_items on public.enquiries;
create trigger capture_enquiry_items before insert on public.enquiries
for each row execute function public.capture_enquiry_items();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,4194304,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists store_image_staff on storage.objects;
create policy store_image_staff on storage.objects for all to authenticated
  using (bucket_id='product-images' and (select public.is_store_admin()))
  with check (bucket_id='product-images' and (select public.is_store_admin()));

alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check check (length(trim(category)) between 1 and 80);
alter table public.products add column if not exists color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$');

create table if not exists public.catalog_options (
  kind text not null check (kind in ('category','color')),
  name text not null check (length(trim(name)) between 1 and 80),
  hex text,
  primary key (kind, name),
  check ((kind='color' and hex is not null and hex ~ '^#[0-9A-Fa-f]{6}$') or (kind='category' and hex is null))
);
alter table public.catalog_options enable row level security;
revoke all on public.catalog_options from anon, authenticated;
grant select, insert on public.catalog_options to authenticated;
drop policy if exists staff_options on public.catalog_options;
create policy staff_options on public.catalog_options for all to authenticated
using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
create unique index if not exists catalog_options_name on public.catalog_options(kind,lower(name));

-- Persist the original palette once, so deleted defaults stay deleted.
do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.catalog_options'::regclass
                 and tgname = 'sync_catalog_option') then
    insert into public.catalog_options(kind,name,hex) values
      ('category','Outerwear',null), ('category','Tailoring',null), ('category','Accessories',null),
      ('color','Cognac','#a3542d'), ('color','Graphite','#545253'),
      ('color','Espresso','#513429'), ('color','Sand','#cfb69c'),
      ('color','Black','#242324'), ('color','Stone check','#b9b3aa'),
      ('color','Oat','#dfd6c4'), ('color','Tortoiseshell','#734327')
    on conflict do nothing;
  end if;
end $$;

insert into public.catalog_options(kind,name,hex)
select 'category',category,null from public.products
union all select 'color',color,coalesce(color_hex,'#98877a') from public.products
union all select 'color',c.key,c.value from public.products p, jsonb_each_text(p.extra_colors) c
on conflict do nothing;

grant update(name,hex), delete on public.catalog_options to authenticated;

alter table public.catalog_options
  drop constraint catalog_options_kind_check,
  drop constraint catalog_options_check,
  add constraint catalog_options_kind_check check (kind in ('category','color','size')),
  add constraint catalog_options_check check (
    (kind='color' and hex is not null and hex ~ '^#[0-9A-Fa-f]{6}$')
    or (kind in ('category','size') and hex is null)
  );

insert into public.catalog_options(kind,name)
select distinct 'size', jsonb_object_keys(stock) from public.products
on conflict do nothing;

create or replace function public.sync_catalog_option() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.kind = 'size' then
    if exists(select from public.products where stock ? old.name) then
      raise exception 'Remove size from products first' using errcode = '23503';
    end if;
    if tg_op = 'DELETE' then return old; end if;
    if new.kind <> old.kind then raise exception 'Cannot change option kind'; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if exists (
      select 1 from public.products where
      (old.kind = 'category' and category = old.name) or
      (old.kind = 'color' and (color = old.name or extra_colors ? old.name))
    ) then
      raise exception 'Option is assigned to a product' using errcode = '23503';
    end if;
    return old;
  end if;
  if new.kind <> old.kind then raise exception 'Cannot change option kind'; end if;
  if old.kind = 'category' then
    update public.products set category = new.name where category = old.name;
  else
    update public.products set color = new.name, color_hex = new.hex where color = old.name;
    update public.products
      set extra_colors = (extra_colors - old.name) || jsonb_build_object(new.name,new.hex)
      where extra_colors ? old.name;
  end if;
  return new;
end $$;
revoke all on function public.sync_catalog_option() from public, anon, authenticated;
drop trigger if exists sync_catalog_option on public.catalog_options;
create trigger sync_catalog_option after update or delete on public.catalog_options
for each row execute function public.sync_catalog_option();

-- Only reverse deductions made after this feature was installed.
alter table public.enquiries add column if not exists stock_deducted boolean not null default false;

create or replace function public.adjust_enquiry_stock() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  line record;
  delta integer;
begin
  if new.completed = old.completed or old.items = '[]'::jsonb
     or (not new.completed and not old.stock_deducted) then
    return new;
  end if;

  -- Consistent lock order for concurrent orders. Colors share stock by size.
  for line in
    select (entry->>'id')::uuid as product_id, entry->>'size' as size,
           sum((entry->>'quantity')::integer) as units
    from jsonb_array_elements(old.items) entry
    group by 1, 2 order by 1, 2
  loop
    if line.units is null or line.units <= 0 then
      raise exception 'Invalid quantity' using errcode = '22023';
    end if;
    delta := case when new.completed then -line.units else line.units end;
    update public.products
      set stock = jsonb_set(stock, array[line.size], to_jsonb((stock->>line.size)::integer + delta), false)
      where id = line.product_id and (stock->>line.size)::integer + delta >= 0;
    if not found then
      raise exception 'Size unavailable or stock insufficient' using errcode = 'P1001';
    end if;
  end loop;
  new.stock_deducted := new.completed;
  return new;
end $$;
revoke all on function public.adjust_enquiry_stock() from public, anon, authenticated;
drop trigger if exists adjust_enquiry_stock on public.enquiries;
create trigger adjust_enquiry_stock before update of completed on public.enquiries
for each row execute function public.adjust_enquiry_stock();

-- Keep closed records in customer history when staff clear the inbox.
alter table public.enquiries
  add column if not exists inbox_hidden boolean not null default false check (not inbox_hidden or completed or cancelled),
  add column if not exists cancelled_items jsonb not null default '[]',
  add column if not exists revision integer not null default 0;
grant update (inbox_hidden) on public.enquiries to authenticated;

drop policy if exists submit_enquiry on public.enquiries;
create policy submit_enquiry on public.enquiries for insert to anon, authenticated
with check (
  (items = '[]'::jsonb and subject <> 'Product enquiry')
  or (customer_id = (select auth.uid())
      and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)
      and lower(email) = lower((select auth.jwt())->>'email'))
);

-- Only this operation can move captured product snapshots out of active stock calculations.
create schema if not exists private;
grant usage on schema private to authenticated;
create or replace function private.cancel_customer_enquiry(p_id uuid, p_revision integer, p_line integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  lines jsonb;
begin
  select items into lines from public.enquiries
  where id = p_id and customer_id = auth.uid() and revision = p_revision
    and not completed and not cancelled for update;
  if not found or (p_line is not null and (p_line < 0 or p_line >= jsonb_array_length(lines))) then
    raise exception 'Enquiry unavailable or changed';
  end if;
  update public.enquiries set
    cancelled_items = cancelled_items || case when p_line is null then lines else jsonb_build_array(lines -> p_line) end,
    items = case when p_line is null then '[]'::jsonb else lines - p_line end,
    cancelled = p_line is null or jsonb_array_length(lines) = 1,
    revision = revision + 1
  where id = p_id;
end;
$$;
revoke all on function private.cancel_customer_enquiry(uuid,integer,integer) from public, anon;
grant execute on function private.cancel_customer_enquiry(uuid,integer,integer) to authenticated;

create or replace function public.cancel_customer_enquiry(p_id uuid, p_revision integer, p_line integer)
returns void language sql security invoker set search_path = '' as $$
  select private.cancel_customer_enquiry(p_id, p_revision, p_line);
$$;
revoke all on function public.cancel_customer_enquiry(uuid,integer,integer) from public, anon;
grant execute on function public.cancel_customer_enquiry(uuid,integer,integer) to authenticated;

commit;

-- Staff-only deletes use the existing staff_catalog RLS policy.
create or replace function public.guard_product_delete()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from public.enquiries
    where not completed and not cancelled
      and items @> jsonb_build_array(jsonb_build_object('id', old.id))
  ) then
    raise exception 'Product has pending enquiries' using errcode = 'P1002';
  end if;
  return old;
end $$;
revoke all on function public.guard_product_delete() from public, anon, authenticated;
drop trigger if exists guard_product_delete on public.products;
create trigger guard_product_delete before delete on public.products
for each row execute function public.guard_product_delete();

-- Serialize new and reopened enquiries with deletes, including simultaneous submissions.
create or replace function public.lock_enquiry_products()
returns trigger language plpgsql security definer set search_path = '' as $$
declare product_id uuid;
begin
  for product_id in select distinct (item->>'id')::uuid
    from jsonb_array_elements(new.items) item order by 1
  loop
    perform 1 from public.products where id = product_id for key share;
    if not found then
      raise exception 'Product no longer available' using errcode = 'P1003';
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.lock_enquiry_products() from public, anon, authenticated;
drop trigger if exists lock_enquiry_products on public.enquiries;
create trigger lock_enquiry_products after insert or update of completed, cancelled on public.enquiries
for each row when (not new.completed and not new.cancelled)
execute function public.lock_enquiry_products();

grant delete on public.products to authenticated;
