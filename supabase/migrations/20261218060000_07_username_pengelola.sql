begin;

alter table kost_ika_private.customer_username
  add constraint customer_username_admin_reserved check (username <> 'admin');

drop function public.sikika_auth_email_username(text);

create function public.sikika_auth_email_username(p_username text, p_portal text default 'pelanggan')
returns text language sql stable security definer set search_path = ''
as $$
  select case p_portal
    when 'pengelola' then (
      select u.email
      from kost_ika_private.admin a
      join auth.users u on u.id = a.user_id
      where lower(btrim(p_username)) = 'admin'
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

revoke all on function public.sikika_auth_email_username(text, text) from public, anon, authenticated;
grant execute on function public.sikika_auth_email_username(text, text) to service_role;

commit;
