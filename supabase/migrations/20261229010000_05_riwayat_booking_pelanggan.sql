begin;

alter table public.booking_kamar
  add column if not exists riwayat_disembunyikan boolean not null default false;

create or replace function public.sikika_hapus_riwayat_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.sikika_is_customer() then
    raise exception 'Akses akun pelanggan diperlukan.';
  end if;

  update public.booking_kamar
  set riwayat_disembunyikan = true
  where id = p_booking and customer_id = (select auth.uid())
    and (status in ('Ditolak', 'Dibatalkan')
      or tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date);

  if not found then
    raise exception 'Hanya riwayat booking yang sudah selesai atau dibatalkan yang bisa dihapus.';
  end if;
end;
$$;

revoke all on function public.sikika_hapus_riwayat_booking(uuid) from public, anon, authenticated;
grant execute on function public.sikika_hapus_riwayat_booking(uuid) to authenticated;

commit;
