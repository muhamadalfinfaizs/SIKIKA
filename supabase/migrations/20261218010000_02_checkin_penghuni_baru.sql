begin;

create function public.kost_ika_checkin_baru(
  p_kamar_id text,
  p_nama_lengkap text,
  p_nik text,
  p_no_whatsapp text,
  p_asal_kota text,
  p_kontak_darurat text,
  p_tgl_mulai date,
  p_tgl_akhir date,
  p_durasi_bulan integer,
  p_nominal_bayar numeric,
  p_status_bayar text
)
returns public.transaksi_sewa
language plpgsql
security invoker
set search_path = ''
as $$
declare
  penghuni_baru_id text;
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akun ini tidak memiliki akses pengelola.';
  end if;

  if nullif(btrim(p_nama_lengkap), '') is null
    or nullif(btrim(p_asal_kota), '') is null
    or nullif(btrim(p_kontak_darurat), '') is null then
    raise exception 'Lengkapi nama, asal kota, dan kontak darurat.';
  end if;
  if p_nik is null or btrim(p_nik) !~ '^[0-9]{16}$' then
    raise exception 'NIK wajib berupa 16 digit angka.';
  end if;
  if p_no_whatsapp is null or btrim(p_no_whatsapp) !~ '^[0-9]{10,14}$' then
    raise exception 'Nomor WhatsApp wajib berupa 10 hingga 14 digit angka.';
  end if;

  insert into public.penghuni (nama_lengkap, nik, no_whatsapp, asal_kota, kontak_darurat)
  values (btrim(p_nama_lengkap), btrim(p_nik), btrim(p_no_whatsapp), btrim(p_asal_kota), btrim(p_kontak_darurat))
  on conflict (nik) do nothing
  returning id into penghuni_baru_id;

  if penghuni_baru_id is null then
    raise exception 'NIK sudah terdaftar. Buka data penghuni tersebut untuk mencatat check-in.';
  end if;

  return public.kost_ika_catat_sewa(
    'checkin', p_kamar_id, penghuni_baru_id, p_tgl_mulai, p_tgl_akhir,
    p_durasi_bulan, p_nominal_bayar, p_status_bayar
  );
end;
$$;

revoke all on function public.kost_ika_checkin_baru(text, text, text, text, text, text, date, date, integer, numeric, text)
  from public, anon, authenticated;
grant execute on function public.kost_ika_checkin_baru(text, text, text, text, text, text, date, date, integer, numeric, text)
  to authenticated;

commit;
