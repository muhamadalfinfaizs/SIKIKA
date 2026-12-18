begin;

create table kost_ika_private.customer_username (
  username text primary key check (username ~ '^[a-z0-9_]{3,30}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade
);

revoke all on kost_ika_private.customer_username from public, anon, authenticated;

create function kost_ika_private.sync_customer_username()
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

  insert into kost_ika_private.customer_username (username, user_id) values (chosen, new.id);
  return new;
end;
$$;

revoke all on function kost_ika_private.sync_customer_username() from public, anon, authenticated;
create trigger sikika_customer_username
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function kost_ika_private.sync_customer_username();

create function public.sikika_auth_email_username(p_username text)
returns text language sql stable security definer set search_path = ''
as $$
  select u.email from kost_ika_private.customer_username n
  join auth.users u on u.id = n.user_id
  where n.username = lower(btrim(p_username))
    and not exists (select 1 from kost_ika_private.admin a where a.user_id = u.id);
$$;

revoke all on function public.sikika_auth_email_username(text) from public, anon, authenticated;
grant execute on function public.sikika_auth_email_username(text) to service_role;

commit;
