create table restaurants(id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, currency text default 'INR', tax_rate numeric default 0.05, timezone text default 'Asia/Kolkata');
create table tables(id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references restaurants, table_code text not null, label text not null, qr_token text not null default replace(gen_random_uuid()::text,'-',''), is_active boolean default true, unique(restaurant_id,table_code));
create table menu_items(id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references restaurants, category text not null, name text not null, description text default '', price numeric not null check(price>=0), is_available boolean default true, veg_flag boolean default true);
create table orders(id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references restaurants, table_id uuid not null references tables, session_token text not null, status text not null default 'placed' check(status in ('placed','preparing','ready','served','paid','cancelled')), subtotal numeric default 0, tax numeric default 0, total numeric default 0, created_at timestamptz default now(), served_at timestamptz);
create table order_items(id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade, menu_item_id uuid references menu_items on delete set null, name_snapshot text, price_snapshot numeric, qty int not null check(qty between 1 and 20), notes text, item_status text default 'placed' check(item_status in ('placed','ready')));
create table staff_users(id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references restaurants, role text not null check(role in ('kitchen','owner')), auth_uid uuid unique not null references auth.users on delete cascade);

create function my_role(r uuid) returns text language sql stable security definer set search_path=public as
$$ select role from staff_users where auth_uid=auth.uid() and restaurant_id=r $$;

alter table restaurants enable row level security;
alter table tables enable row level security;
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table staff_users enable row level security;
revoke all on restaurants,tables,menu_items,orders,order_items,staff_users from anon,authenticated;
grant select on restaurants,tables,menu_items,orders,order_items,staff_users to authenticated;
grant insert,update,delete on menu_items to authenticated;
grant update(status) on orders to authenticated;
grant update(item_status) on order_items to authenticated;

create policy r on restaurants for select to authenticated using (my_role(id) is not null);
create policy r on tables for select to authenticated using (my_role(restaurant_id) is not null);
create policy r on menu_items for select to authenticated using (my_role(restaurant_id) is not null);
create policy w on menu_items for all to authenticated using (my_role(restaurant_id)='owner') with check (my_role(restaurant_id)='owner');
create policy r on orders for select to authenticated using (my_role(restaurant_id) is not null);
create policy w on orders for update to authenticated
 using (my_role(restaurant_id)='owner' or (my_role(restaurant_id)='kitchen' and status<>'paid'))
 with check (my_role(restaurant_id)='owner' or (my_role(restaurant_id)='kitchen' and status in ('preparing','ready','served')));
create policy r on order_items for select to authenticated using (exists(select 1 from orders o where o.id=order_id));
create policy w on order_items for update to authenticated using (exists(select 1 from orders o where o.id=order_id));
create policy r on staff_users for select to authenticated using (auth_uid=auth.uid());

-- Customers get no table access: only these two token-checked functions.
create function table_view(p_slug text,p_code text,p_token text) returns json language sql stable security definer set search_path=public as $$
select json_build_object('name',r.name,'currency',r.currency,'tax_rate',r.tax_rate,'table',t.label,
 'menu',(select coalesce(json_agg(m order by category,name),'[]') from menu_items m where m.restaurant_id=r.id and is_available),
 'orders',(select coalesce(json_agg(json_build_object('id',o.id,'status',o.status,'total',o.total,
   'items',(select json_agg(json_build_object('name',name_snapshot,'qty',qty)) from order_items where order_id=o.id)) order by o.created_at),'[]')
   from orders o where o.table_id=t.id and o.status not in ('paid','cancelled') and o.created_at>now()-interval '12 hours'))
from restaurants r join tables t on t.restaurant_id=r.id
where r.slug=p_slug and t.table_code=p_code and t.qr_token=p_token and t.is_active $$;

create function place_order(p_slug text,p_code text,p_token text,p_session text,p_items jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare r restaurants; t tables; m menu_items; i jsonb; v_id uuid; s numeric:=0;
begin
 select * into r from restaurants where slug=p_slug;
 select * into t from tables where restaurant_id=r.id and table_code=p_code and qr_token=p_token and is_active;
 if t.id is null then raise exception 'Invalid table QR'; end if;
 if jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Invalid cart'; end if;
 insert into orders(restaurant_id,table_id,session_token) values(r.id,t.id,p_session) returning id into v_id;
 for i in select * from jsonb_array_elements(p_items) loop
  select * into m from menu_items where id=(i->>'id')::uuid and restaurant_id=r.id and is_available;
  if m.id is null then raise exception 'An item is no longer available'; end if;
  insert into order_items(order_id,menu_item_id,name_snapshot,price_snapshot,qty,notes) values(v_id,m.id,m.name,m.price,(i->>'qty')::int,left(i->>'notes',200));
  s:=s+m.price*(i->>'qty')::int;
 end loop;
 update orders set subtotal=s,tax=round(s*r.tax_rate,2),total=s+round(s*r.tax_rate,2) where id=v_id;
 return v_id;
end $$;

create function stamp() returns trigger language plpgsql set search_path=public as
$$ begin if new.status='served' then new.served_at=coalesce(old.served_at,now()); end if; return new; end $$;
create trigger stamp before update on orders for each row execute function stamp();
create function ping() returns trigger language plpgsql security definer set search_path=public as
$$ begin perform realtime.send('{}'::jsonb,'c',(select 't:'||qr_token from tables where id=new.table_id),false); return new; end $$;
create trigger ping after insert or update on orders for each row execute function ping();
alter publication supabase_realtime add table orders,order_items;

revoke execute on function table_view(text,text,text), place_order(text,text,text,text,jsonb), my_role(uuid), ping(), stamp() from public, anon, authenticated;
grant execute on function table_view(text,text,text), place_order(text,text,text,text,jsonb) to anon, authenticated;
grant execute on function my_role(uuid) to authenticated;

with r as (insert into restaurants(slug,name) values('deccan-spice','Deccan Spice') returning id),
t as (insert into tables(restaurant_id,table_code,label) select id,'T'||n,'Table '||n from r,generate_series(1,6) n)
insert into menu_items(restaurant_id,category,name,price,veg_flag) select r.id,v.* from r,(values
('Starters','Paneer Tikka',260,true),('Starters','Chicken 65',280,false),('Starters','Gobi Manchurian',200,true),
('Mains','Hyderabadi Chicken Biryani',320,false),('Mains','Veg Dum Biryani',240,true),('Mains','Gongura Mutton',420,false),('Mains','Paneer Butter Masala',270,true),
('Breads','Butter Naan',60,true),('Breads','Tandoori Roti',35,true),
('Desserts','Double ka Meetha',120,true),('Drinks','Filter Coffee',60,true),('Drinks','Sweet Lime Soda',80,true)) v(c,n,p,veg);
