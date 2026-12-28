begin;

alter table public.kamar add column foto_ilustrasi boolean not null default true;

drop function public.sikika_katalog();
create function public.sikika_katalog()
returns table (
  id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean, foto_ilustrasi boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    ), k.foto_ilustrasi
  from public.kamar k where k.harga_sewa is not null
  order by k.nomor_kamar, k.id;
$$;

revoke all on function public.sikika_katalog() from public, anon, authenticated;
grant execute on function public.sikika_katalog() to anon, authenticated;

commit;
