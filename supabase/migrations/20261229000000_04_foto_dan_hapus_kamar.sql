begin;

alter table public.kamar alter column foto_ilustrasi set default false;

create function kost_ika_private.jaga_foto_kamar()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(cardinality(new.foto_paths), 0) = 0 then
    raise exception 'Tambahkan minimal satu foto kamar untuk katalog.';
  end if;

  if exists (
    select 1 from unnest(new.foto_paths) as f(path)
    where f.path is null
      or split_part(f.path, '/', 1) <> new.id
      or f.path !~ '^kamar_(0[1-9]|1[0-2])/[a-f0-9-]+\.(jpg|png|webp)$'
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'sikika-foto-kamar' and o.name = f.path
      )
  ) then
    raise exception 'Salah satu foto kamar belum terunggah atau tidak valid.';
  end if;

  return new;
end;
$$;

revoke all on function kost_ika_private.jaga_foto_kamar() from public, anon, authenticated;

create trigger kamar_jaga_foto
  before insert or update of foto_paths on public.kamar
  for each row execute function kost_ika_private.jaga_foto_kamar();

create or replace function public.sikika_katalog()
returns table (
  id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean, foto_ilustrasi boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    ), false
  from public.kamar k
  where k.harga_sewa is not null and cardinality(k.foto_paths) > 0
  order by k.nomor_kamar, k.id;
$$;

create function public.sikika_hapus_kamar(p_kamar text)
returns text[] language plpgsql security definer set search_path = ''
as $$
declare
  foto_dihapus text[];
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akses pengelola diperlukan.';
  end if;

  delete from public.kamar
  where id = p_kamar and status = 'Kosong'
  returning foto_paths into foto_dihapus;

  if not found then
    raise exception 'Kamar sudah tidak tersedia atau masih terisi.';
  end if;
  return foto_dihapus;
exception when foreign_key_violation then
  raise exception 'Kamar masih terhubung dengan penghuni, booking, atau riwayat sewa.';
end;
$$;

revoke all on function public.sikika_hapus_kamar(text) from public, anon, authenticated;
grant execute on function public.sikika_hapus_kamar(text) to authenticated;

commit;
