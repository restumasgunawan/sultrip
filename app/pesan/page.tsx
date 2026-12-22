"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

type Kursi = { nomor: number; terisi: boolean; gender: string | null };

type DetailPerjalanan = {
  id: string;
  asal: string;
  tujuan: string;
  berangkat: string;
  harga: number;
  sisa_kursi: number;
  total_kursi: number;
  sopir: string;
  kendaraan: string;
  jenis_kendaraan: string;
  warna: string | null;
  adalah_driver_sendiri: boolean;
  sudah_pesan: boolean;
};

type RingkasanBerhasil = {
  kode: string;
  daftarKursi: { nomor: number; gender: string }[];
  alamatJemput: string;
  alamatTujuan: string;
  hp: string;
  total: number;
};

type BarisDenah = {
  label: string;
  kiri: Kursi[];
  kanan: Kursi[];
  tengah?: boolean;
};

function formatWaktu(iso: string) {
  return `${new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WITA`;
}

function susunBarisKursi(kursi: Kursi[], jenisKendaraan: string): BarisDenah[] {
  if (!kursi.length) return [];

  const jenis = jenisKendaraan.toLowerCase();
  const total = kursi.length;
  const hasil: BarisDenah[] = [];
  let idx = 0;

  const ambil = (jumlah: number) => {
    const potong = kursi.slice(idx, idx + jumlah);
    idx += potong.length;
    return potong;
  };

  // Deteksi tipe kendaraan berdasarkan jenis_kendaraan dan kapasitas kursi
  const isSedan =
    /sedan|hatchback|city|coupe/.test(jenis) || total <= 4;
  const isMinibus =
    /hiace|elf|minibus|bus|travel|van/.test(jenis) || total >= 9;

  // Baris 1 (depan): kursi penumpang di samping sopir
  if (isMinibus && total >= 11) {
    const depan = ambil(2);
    hasil.push({ label: "Depan", kiri: depan, kanan: [] });
  } else {
    const depan = ambil(1);
    hasil.push({ label: "Depan", kiri: depan, kanan: [] });
  }

  // Baris berikutnya sesuai tipe mobil
  if (isSedan) {
    const belakang = ambil(kursi.length - idx);
    if (belakang.length) {
      hasil.push({ label: "Belakang", kiri: belakang, kanan: [], tengah: true });
    }
    return hasil;
  }

  if (!isMinibus) {
    // MPV / SUV (biasanya 5-8 kursi penumpang)
    let barisKe = 2;
    while (idx < kursi.length) {
      const sisa = kursi.length - idx;
      if (sisa <= 3) {
        hasil.push({
          label: barisKe === 2 ? "Tengah" : "Belakang",
          kiri: ambil(sisa),
          kanan: [],
          tengah: true,
        });
      } else {
        const tengah = ambil(3);
        hasil.push({
          label: `Baris ${barisKe}`,
          kiri: tengah.slice(0, 2),
          kanan: tengah.slice(2),
        });
      }
      barisKe += 1;
    }
    return hasil;
  }

  // Minibus / HiAce / Elf (9+ kursi penumpang): tata letak lorong 2-1 atau 2-2
  const perBaris = total >= 12 ? 4 : 3;
  let barisKe = 2;
  while (idx < kursi.length) {
    const sisa = kursi.length - idx;
    if (sisa <= 4 && sisa === kursi.length - idx && idx + sisa === kursi.length && sisa <= perBaris) {
      hasil.push({
        label: "Belakang",
        kiri: ambil(sisa),
        kanan: [],
        tengah: true,
      });
    } else {
      const potong = ambil(perBaris);
      hasil.push({
        label: `Baris ${barisKe}`,
        kiri: potong.slice(0, 2),
        kanan: potong.slice(2),
      });
    }
    barisKe += 1;
  }
  return hasil;
}

function Pesan() {
  const id = useSearchParams().get("id");
  const [detail, setDetail] = useState<DetailPerjalanan | null>(null);
  const [kursi, setKursi] = useState<Kursi[]>([]);
  const [pilih, setPilih] = useState<Record<number, string>>({});
  const [alamatJemput, setAlamatJemput] = useState("");
  const [alamatTujuan, setAlamatTujuan] = useState("");
  const [hp, setHp] = useState("");
  const [pesan, setPesan] = useState("Memuat...");
  const [sedangProses, setSedangProses] = useState(false);
  const [tampilKonfirmasi, setTampilKonfirmasi] = useState(false);
  const [berhasil, setBerhasil] = useState<RingkasanBerhasil | null>(null);
  const [belumMasuk, setBelumMasuk] = useState(false);
  const [memuat, setMemuat] = useState(true);

  const muatDenah = useCallback(async (tripId: string) => {
    const [{ data: dataDetail, error: errDetail }, { data: dataKursi, error: errKursi }] =
      await Promise.all([
        supabase.rpc("detail_perjalanan", { p_trip: tripId }),
        supabase.rpc("denah_kursi", { p_trip: tripId }),
      ]);

    if (errDetail) {
      setPesan(terjemahkan(errDetail.message));
      return null;
    }
    const info = (dataDetail?.[0] ?? null) as DetailPerjalanan | null;
    setDetail(info);

    if (errKursi) {
      setPesan(terjemahkan(errKursi.message));
      return info;
    }

    const daftarKursi = (dataKursi ?? []) as Kursi[];
    setKursi(daftarKursi);

    // Hapus pilihan kursi yang ternyata sudah terisi oleh penumpang lain
    setPilih((sebelumnya) => {
      const terisiSet = new Set(daftarKursi.filter((k) => k.terisi).map((k) => k.nomor));
      let berubah = false;
      const baru = { ...sebelumnya };
      for (const no of Object.keys(baru)) {
        if (terisiSet.has(Number(no))) {
          delete baru[Number(no)];
          berubah = true;
        }
      }
      return berubah ? baru : sebelumnya;
    });

    return info;
  }, []);

  useEffect(() => {
    const muat = async () => {
      setMemuat(true);
      if (!id) {
        setPesan("Jadwal perjalanan tidak ditemukan.");
        setMemuat(false);
        return;
      }

      // Selalu muat detail perjalanan terlebih dahulu (P1 & P5: tamu juga bisa lihat ringkasan)
      const { data: dataDetail, error: errDetail } = await supabase.rpc(
        "detail_perjalanan",
        { p_trip: id }
      );
      if (errDetail) {
        setPesan(terjemahkan(errDetail.message));
        setMemuat(false);
        return;
      }

      const info = (dataDetail?.[0] ?? null) as DetailPerjalanan | null;
      if (!info) {
        setPesan("Jadwal tidak tersedia atau sudah berangkat.");
        setMemuat(false);
        return;
      }
      setDetail(info);

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setBelumMasuk(true);
        setPesan("Kamu perlu masuk sebagai penumpang untuk memilih kursi dan memesan.");
        setMemuat(false);
        return;
      }

      // P9: Cegah driver melihat form pesan untuk jadwalnya sendiri
      if (info.adalah_driver_sendiri) {
        setPesan("");
        setMemuat(false);
        return;
      }

      // Muat denah kursi dan nomor HP otomatis dari profil (P11)
      const [{ data: dataKursi, error: errKursi }, { data: profil }] = await Promise.all([
        supabase.rpc("denah_kursi", { p_trip: id }),
        supabase.from("profiles").select("phone").eq("id", session.user.id).maybeSingle(),
      ]);

      if (errKursi) {
        setPesan(terjemahkan(errKursi.message));
        setMemuat(false);
        return;
      }

      if (profil?.phone) {
        setHp((nilai) => nilai || profil.phone || "");
      }

      const daftarKursi = (dataKursi ?? []) as Kursi[];
      setKursi(daftarKursi);
      setPesan(daftarKursi.length ? "" : "Jadwal tidak tersedia.");
      setMemuat(false);
    };

    muat();
  }, [id]);

  const klikKursi = (nomor: number) => {
    if (sedangProses || tampilKonfirmasi) return;
    setPilih((sebelumnya) => {
      const baru = { ...sebelumnya };
      if (nomor in baru) delete baru[nomor];
      else baru[nomor] = "";
      return baru;
    });
  };

  const daftarDipilih = Object.entries(pilih)
    .map(([nomor, gender]) => ({ nomor: Number(nomor), gender }))
    .sort((a, b) => a.nomor - b.nomor);

  const totalHarga = detail ? Number(detail.harga) * daftarDipilih.length : 0;

  const bukaKonfirmasi = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sedangProses) return;

    if (!daftarDipilih.length) {
      setPesan("Pilih minimal satu kursi.");
      return;
    }
    if (daftarDipilih.some((k) => !k.gender)) {
      setPesan("Lengkapi gender untuk setiap kursi yang dipilih.");
      return;
    }
    if (!alamatJemput.trim() || !alamatTujuan.trim() || !hp.trim()) {
      setPesan("Alamat jemput, alamat tujuan, dan nomor HP wajib diisi.");
      return;
    }

    setPesan("");
    setTampilKonfirmasi(true);
  };

  const kirimPesanan = async () => {
    if (sedangProses || !id || !detail) return;
    setSedangProses(true);
    setPesan("");

    try {
      const { data, error } = await supabase.rpc("pesan_kursi", {
        p_trip: id,
        p_kursi: daftarDipilih,
        p_alamat: alamatJemput.trim(),
        p_alamat_tujuan: alamatTujuan.trim(),
        p_hp: hp.trim(),
      });

      if (error) {
        const msg = terjemahkan(error.message);
        setPesan(msg);
        // P7: muat ulang denah kursi jika kursi keburu diambil atau jadwal berubah
        if (/kursi|tidak tersedia|sisa kursi|sudah dipesan/i.test(msg)) {
          setTampilKonfirmasi(false);
          await muatDenah(id);
        }
        return;
      }

      setTampilKonfirmasi(false);
      setBerhasil({
        kode: String(data),
        daftarKursi: daftarDipilih,
        alamatJemput: alamatJemput.trim(),
        alamatTujuan: alamatTujuan.trim(),
        hp: hp.trim(),
        total: totalHarga,
      });
    } finally {
      setSedangProses(false);
    }
  };

  const input =
    "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base text-slate-900 placeholder:text-slate-400 md:text-sm";

  const baris = detail ? susunBarisKursi(kursi, detail.jenis_kendaraan) : [];

  const tombolKursi = (k: Kursi) => {
    const dipilih = k.nomor in pilih;
    const labelBawah = k.terisi
      ? k.gender === "Laki-laki"
        ? "Laki-laki"
        : k.gender === "Perempuan"
        ? "Perempuan"
        : "Terisi"
      : dipilih
      ? "Dipilih"
      : "Kosong";

    return (
      <button
        key={k.nomor}
        type="button"
        disabled={k.terisi || sedangProses || tampilKonfirmasi}
        onClick={() => klikKursi(k.nomor)}
        aria-label={`Kursi ${k.nomor}, ${labelBawah}`}
        className={`flex h-16 w-16 flex-col items-center justify-center rounded-xl border-2 transition ${
          k.terisi
            ? "cursor-not-allowed border-slate-300 bg-slate-200 text-slate-600"
            : dipilih
            ? "border-blue-700 bg-blue-700 text-white shadow-sm"
            : "border-slate-300 bg-white text-slate-900 hover:border-blue-500"
        }`}
      >
        <span className="text-base font-bold leading-tight">{k.nomor}</span>
        <span className="mt-0.5 text-[11px] font-medium leading-tight">
          {labelBawah === "Laki-laki" ? "Laki" : labelBawah === "Perempuan" ? "Prp" : labelBawah}
        </span>
      </button>
    );
  };

  const tautanMasuk = `/masuk?next=${encodeURIComponent(id ? `/pesan?id=${id}` : "/")}`;

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-xl md:p-8">
        <Link href="/" className="text-sm font-medium text-blue-700 hover:underline">
          ← Beranda
        </Link>
        <h1 className="text-2xl font-bold">Pilih Kursi</h1>

        {/* P1: Ringkasan informasi perjalanan */}
        {detail && (
          <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="text-base font-bold text-slate-900">
              {detail.asal} → {detail.tujuan}
            </p>
            <p className="text-slate-700">{formatWaktu(detail.berangkat)}</p>
            <p className="text-slate-700">
              Driver: <b>{detail.sopir}</b>
            </p>
            <p className="text-slate-700">
              Mobil: {detail.kendaraan}
              {detail.jenis_kendaraan ? ` (${detail.jenis_kendaraan})` : ""}
              {detail.warna ? ` · ${detail.warna}` : ""}
            </p>
            <div className="flex items-center justify-between pt-1">
              <span className="font-bold text-orange-600">
                Rp{Number(detail.harga).toLocaleString("id-ID")} / kursi
              </span>
              <span className="text-xs font-medium text-slate-500">
                Sisa {detail.sisa_kursi} dari {detail.total_kursi} kursi
              </span>
            </div>
          </div>
        )}

        {memuat && <p className="text-sm text-slate-500">Memuat...</p>}
        {!memuat && pesan && (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{pesan}</p>
        )}

        {/* P5: Tombol Masuk untuk tamu dengan tautan kembali ke jadwal */}
        {!memuat && belumMasuk && (
          <Link
            href={tautanMasuk}
            className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white hover:bg-blue-800"
          >
            Masuk untuk memesan
          </Link>
        )}

        {/* P9: Peringatan langsung jika driver membuka jadwalnya sendiri */}
        {!memuat && detail?.adalah_driver_sendiri && (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Ini adalah jadwal kamu sendiri.</p>
            <p>Driver tidak dapat memesan kursi pada jadwal perjalanannya sendiri.</p>
            <Link
              href="/driver"
              className="block w-full rounded-xl bg-blue-700 p-3 text-center font-bold text-white hover:bg-blue-800"
            >
              Kelola di Dasbor Driver
            </Link>
          </div>
        )}

        {/* P4: Ringkasan lengkap setelah pemesanan berhasil */}
        {berhasil && detail ? (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-green-200 bg-green-50 p-5 text-sm text-slate-800">
              <p className="text-base font-bold text-green-800">Pesanan Berhasil Terkirim!</p>
              <p>
                Kode Pesanan: <b>{berhasil.kode}</b>
              </p>
              <p>
                Status: <b>Menunggu persetujuan driver</b>
              </p>
              <div className="border-t border-green-200 pt-2 space-y-1">
                <p>
                  <b>{detail.asal} → {detail.tujuan}</b>
                </p>
                <p>{formatWaktu(detail.berangkat)}</p>
                <p>
                  {detail.sopir} · {detail.kendaraan}
                </p>
                <p>
                  Kursi:{" "}
                  {berhasil.daftarKursi
                    .map((k) => `${k.nomor} (${k.gender})`)
                    .join(", ")}
                </p>
                <p>Jemput: {berhasil.alamatJemput}</p>
                <p>Antar: {berhasil.alamatTujuan}</p>
                <p>HP: {berhasil.hp}</p>
                <p className="pt-1 text-base font-bold text-orange-600">
                  Total: Rp{berhasil.total.toLocaleString("id-ID")}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Pembayaran dilakukan langsung ke driver saat penjemputan atau sesuai kesepakatan dengan driver.
            </div>

            <div className="space-y-2">
              <Link
                href="/pesanan"
                className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white hover:bg-blue-800"
              >
                Lihat Pesanan Saya
              </Link>
              <Link
                href="/"
                className="block w-full rounded-xl border border-slate-300 p-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        ) : (
          !memuat &&
          !belumMasuk &&
          detail &&
          !detail.adalah_driver_sendiri &&
          kursi.length > 0 && (
            <>
              {/* P8: Informasi jika penumpang sudah punya pesanan di jadwal yang sama */}
              {detail.sudah_pesan && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
                  Kamu sudah memiliki pesanan aktif di jadwal ini. Kamu tetap bisa memesan kursi tambahan yang tersedia, atau kelola pesanan sebelumnya di{" "}
                  <Link href="/pesanan" className="font-bold underline">
                    Pesanan Saya
                  </Link>
                  .
                </div>
              )}

              {/* P3: Langkah konfirmasi sebelum kirim pesanan */}
              {tampilKonfirmasi ? (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-800">
                    <h2 className="text-base font-bold text-blue-900">
                      Konfirmasi Pesanan
                    </h2>
                    <p>
                      <b>{detail.asal} → {detail.tujuan}</b>
                    </p>
                    <p>{formatWaktu(detail.berangkat)}</p>
                    <p>
                      {detail.sopir} · {detail.kendaraan}
                    </p>
                    <p>
                      Kursi:{" "}
                      <b>
                        {daftarDipilih
                          .map((k) => `${k.nomor} (${k.gender})`)
                          .join(", ")}
                      </b>
                    </p>
                    <p>Jemput: {alamatJemput.trim()}</p>
                    <p>Antar: {alamatTujuan.trim()}</p>
                    <p>Nomor HP: {hp.trim()}</p>
                    <p className="pt-1 text-base font-bold text-orange-600">
                      Total Bayar: Rp{totalHarga.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <b>Info Pembayaran:</b> Pembayaran dilakukan langsung ke driver (bukan melalui aplikasi).
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={sedangProses}
                      onClick={kirimPesanan}
                      className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {sedangProses ? "Memproses..." : "Konfirmasi & Pesan"}
                    </button>
                    <button
                      type="button"
                      disabled={sedangProses}
                      onClick={() => setTampilKonfirmasi(false)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Ubah Pesanan
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={bukaKonfirmasi} className="space-y-4">
                  {/* P11: Denah kursi menyesuaikan tipe mobil */}
                  <div className="mx-auto w-full rounded-t-[2.75rem] rounded-b-2xl border-2 border-slate-300 bg-slate-50/50 p-5 pt-7">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        {detail.jenis_kendaraan || "Kendaraan"}
                      </span>
                      <div className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white">
                        Sopir
                      </div>
                    </div>

                    <div className="space-y-3">
                      {baris.map((b, i) => (
                        <div key={i} className="space-y-1">
                          <p className="text-[11px] font-medium text-slate-500">
                            {b.label}
                          </p>
                          {b.tengah ? (
                            <div className="flex flex-wrap justify-center gap-2">
                              {b.kiri.map(tombolKursi)}
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex gap-2">{b.kiri.map(tombolKursi)}</div>
                              {b.kanan.length > 0 && (
                                <>
                                  <div className="flex-1" aria-hidden />
                                  <div className="flex gap-2">
                                    {b.kanan.map(tombolKursi)}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-center text-xs text-slate-500">
                    Putih: kosong · Biru: pilihanmu · Abu-abu: terisi
                  </p>

                  {daftarDipilih.map(({ nomor, gender }) => (
                    <select
                      key={nomor}
                      required
                      value={gender}
                      onChange={(e) =>
                        setPilih({ ...pilih, [nomor]: e.target.value })
                      }
                      className={input}
                    >
                      <option value="">Gender penumpang kursi {nomor}</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  ))}

                  <input
                    name="alamat"
                    value={alamatJemput}
                    onChange={(e) => setAlamatJemput(e.target.value)}
                    placeholder="Alamat jemput lengkap"
                    required
                    className={input}
                  />
                  {/* P2: Input alamat tujuan pengantaran */}
                  <input
                    name="alamat_tujuan"
                    value={alamatTujuan}
                    onChange={(e) => setAlamatTujuan(e.target.value)}
                    placeholder="Alamat tujuan pengantaran lengkap"
                    required
                    className={input}
                  />
                  {/* P11: Nomor HP terisi otomatis dari profil jika ada */}
                  <input
                    name="hp"
                    type="tel"
                    value={hp}
                    onChange={(e) => setHp(e.target.value)}
                    placeholder="Nomor HP / WhatsApp"
                    required
                    className={input}
                  />

                  {/* P1: Ringkasan total harga langsung */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-100 px-4 py-3 text-sm">
                    <span className="text-slate-600">
                      Total ({daftarDipilih.length} kursi)
                    </span>
                    <span className="text-lg font-bold text-orange-600">
                      Rp{totalHarga.toLocaleString("id-ID")}
                    </span>
                  </div>

                  {/* P3: Keterangan pembayaran langsung ke driver */}
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Pembayaran dilakukan langsung ke driver (tidak dibayar melalui website).
                  </p>

                  {/* P6: Kunci tombol saat diproses */}
                  <button
                    type="submit"
                    disabled={sedangProses}
                    className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sedangProses ? "Memproses..." : "Lanjut ke Konfirmasi"}
                  </button>
                </form>
              )}
            </>
          )
        )}
      </div>
    </main>
  );
}

export default function Halaman() {
  return (
    <Suspense fallback={<div className="p-10">Memuat...</div>}>
      <Pesan />
    </Suspense>
  );
}
