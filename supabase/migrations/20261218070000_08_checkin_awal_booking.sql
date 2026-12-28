begin;

create or replace function public.sikika_checkin_booking(p_booking uuid, p_nik text, p_kota text, p_darurat text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.booking_kamar;
  identitas public.penghuni;
  sewa public.transaksi_sewa;
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.kost_ika_is_admin() then raise exception 'Akses pengelola diperlukan.'; end if;
  select * into b from public.booking_kamar where id = p_booking for update;
  if not found or b.status <> 'Lunas' then raise exception 'Verifikasi pembayaran terlebih dahulu.'; end if;
  if hari_ini >= b.tgl_akhir then
    raise exception 'Periode sewa booking sudah berakhir.';
  end if;
  perform 1 from public.kamar where id = b.kamar_id for update;
  update public.booking_kamar set status = 'Check-in' where id = b.id;
  select * into identitas from public.penghuni where nik = btrim(p_nik);
  if found then
    if identitas.no_whatsapp <> b.whatsapp then
      raise exception 'NIK sudah terdaftar dengan nomor WhatsApp lain. Periksa identitas penghuni.';
    end if;
    sewa := public.kost_ika_catat_sewa('checkin', b.kamar_id, identitas.id,
      b.tgl_mulai, b.tgl_akhir, b.durasi_bulan, b.total, 'Lunas');
  else
    sewa := public.kost_ika_checkin_baru(b.kamar_id, b.nama, p_nik, b.whatsapp, p_kota, p_darurat,
      b.tgl_mulai, b.tgl_akhir, b.durasi_bulan, b.total, 'Lunas');
  end if;
  update public.booking_kamar set transaksi_id = sewa.id where id = b.id;
end;
$$;

commit;
