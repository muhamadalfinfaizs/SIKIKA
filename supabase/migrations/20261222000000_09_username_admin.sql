begin;

alter table kost_ika_private.admin
  add column if not exists username text not null default 'admin';

create or replace function kost_ika_private.normalize_admin_username()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.username := lower(btrim(coalesce(nullif(new.username, ''), 'admin')));
  if new.username !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username pengelola harus terdiri dari 3-30 huruf, angka, atau garis bawah.';
  end if;
  if exists (select 1 from kost_ika_private.customer_username where username = new.username) then
    raise exception 'Username tersebut sudah dipakai akun pelanggan.';
  end if;
  return new;
end;
$$;

revoke all on function kost_ika_private.normalize_admin_username() from public, anon, authenticated;

drop trigger if exists sikika_admin_username on kost_ika_private.admin;
create trigger sikika_admin_username
  before insert or update of username on kost_ika_private.admin
  for each row execute function kost_ika_private.normalize_admin_username();

alter table kost_ika_private.admin
  drop constraint if exists admin_username_format;
alter table kost_ika_private.admin
  add constraint admin_username_format check (username ~ '^[a-z0-9_]{3,30}$');

create or replace function kost_ika_private.sync_customer_username()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  chosen text := nullif(lower(btrim(new.raw_user_meta_data->>'username')), '');
  registered text;
begin
  if tg_op = 'UPDATE'
    and new.raw_user_meta_data->>'username' is not distinct from old.raw_user_meta_data->>'username' then
    return new;
  end if;

  select username into registered from kost_ika_private.customer_username where user_id = new.id;
  if found then
    if chosen is distinct from registered then raise exception 'Username pelanggan sudah terdaftar.'; end if;
    return new;
  end if;

  if chosen is null then return new; end if;
  if chosen !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username harus terdiri dari 3–30 huruf, angka, atau garis bawah.';
  end if;
  if exists (select 1 from kost_ika_private.admin where user_id = new.id) then
    raise exception 'Username ini hanya tersedia untuk akun pelanggan.';
  end if;
  if chosen = 'admin' or exists (select 1 from kost_ika_private.admin where username = chosen) then
    raise exception 'Username ini dicadangkan untuk pengelola.';
  end if;

  insert into kost_ika_private.customer_username (username, user_id) values (chosen, new.id);
  return new;
end;
$$;

create or replace function public.sikika_auth_email_username(p_username text, p_portal text default 'pelanggan')
returns text language sql stable security definer set search_path = ''
as $$
  select case p_portal
    when 'pengelola' then (
      select u.email
      from kost_ika_private.admin a
      join auth.users u on u.id = a.user_id
      where lower(btrim(p_username)) = a.username
    )
    when 'pelanggan' then (
      select u.email
      from kost_ika_private.customer_username n
      join auth.users u on u.id = n.user_id
      where n.username = lower(btrim(p_username))
        and not exists (select 1 from kost_ika_private.admin a where a.user_id = u.id)
    )
  end;
$$;

commit;
