"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import LocationInput from "@/components/LocationInput";
import MenuAkun, { type StatusAkun } from "@/components/MenuAkun";
import RingkasanDriver from "@/components/RingkasanDriver";

function hariIniWita(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

function IsiBeranda() {
  const router = useRouter();
  const params = useSearchParams();
  const [statusAkun, setStatusAkun] = useState<StatusAkun>("memuat");
  const [errorCari, setErrorCari] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [minTanggal, setMinTanggal] = useState("");

  const asalAwal = params.get("asal") ?? "";
  const tujuanAwal = params.get("tujuan") ?? "";
  const tanggalAwal = params.get("tanggal") ?? "";

  useEffect(() => {
    setMinTanggal(hariIniWita());
    if (tanggalAwal) {
      setTanggal(tanggalAwal);
    }
  }, [tanggalAwal]);

  const cariPerjalanan = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorCari("");

    const data = new FormData(event.currentTarget);
    const asal = data.get("asal")?.toString().trim() ?? "";
    const tujuan = data.get("tujuan")?.toString().trim() ?? "";
    const tgl = data.get("tanggal")?.toString().trim() ?? "";

    if (!asal || !tujuan || !tgl) {
      setErrorCari("Lengkapi kota asal, kota tujuan, dan tanggal berangkat.");
      return;
    }

    if (asal.toLowerCase() === tujuan.toLowerCase()) {
      setErrorCari("Kota asal dan kota tujuan tidak boleh sama.");
      return;
    }

    const hariIni = hariIniWita();
    if (tgl < hariIni) {
      setErrorCari("Tanggal berangkat tidak boleh di masa lalu.");
      return;
    }

    router.push(
      `/pencarian?asal=${encodeURIComponent(asal)}&tujuan=${encodeURIComponent(tujuan)}&tanggal=${encodeURIComponent(tgl)}`
    );
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* NAVBAR */}
      <nav className="flex items-center justify-between gap-2 px-4 py-4 md:px-16 md:py-5">
        <Link href="/" className="text-2xl font-black tracking-tight text-blue-700 md:text-3xl">
          SULTRIP<span className="text-orange-500">.</span>
        </Link>

        <div className="hidden items-center gap-8 text-sm font-medium md:flex">
          <Link href="/" className="text-blue-700">Beranda</Link>
          {statusAkun === "driver" ? (
            <>
              <Link href="/driver/pesanan" className="hover:text-blue-700">Pesanan Masuk</Link>
              <Link href="/driver/jadwal" className="hover:text-blue-700">Jadwal Saya</Link>
              <Link href="/driver/buat-jadwal" className="hover:text-blue-700">Buat Jadwal</Link>
              <Link href="/pengaturan" className="hover:text-blue-700">Pengaturan</Link>
            </>
          ) : (
            <>
              <a href="#cara-kerja" className="hover:text-blue-700">Cara Kerja</a>
              <a href="#tentang" className="hover:text-blue-700">Tentang Kami</a>
              <a href="#bantuan" className="hover:text-blue-700">Bantuan</a>
            </>
          )}
        </div>

        <MenuAkun onStatusChange={setStatusAkun} />
      </nav>

      {/* HERO */}
      <section className="px-4 pb-12 pt-10 md:px-16 md:pb-16 md:pt-20">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
              {statusAkun === "driver"
                ? "Mode Driver SULTRIP"
                : "Travel Antarkota Sulawesi"}
            </span>

            <h2 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
              {statusAkun === "driver" ? (
                <>
                  Kelola perjalanan,
                  <span className="text-blue-700"> dalam satu tempat.</span>
                </>
              ) : (
                <>
                  Perjalanan jauh,
                  <span className="text-blue-700"> kini lebih mudah.</span>
                </>
              )}
            </h2>

            {/* U13: kalimat lebih jujur dan sesuai cakupan layanan */}
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-500">
              {statusAkun === "driver"
                ? "Pantau pesanan penumpang, atur jadwal keberangkatan, dan perbarui kontak agar mudah dihubungi."
                : "Cari jadwal travel antarkota di Sulawesi, pilih kursi, dan pesan perjalanan dengan titik jemput serta antar yang jelas."}
            </p>
          </div>

          {/* KONTEN UTAMA */}
          {statusAkun === "driver" ? (
            <RingkasanDriver />
          ) : statusAkun === "memuat" ? (
            <div className="mt-14 h-44 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-9" />
          ) : (
            <div className="mt-14 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-9">
              <h3 className="mb-7 text-xl font-bold">
                Mau pergi ke mana hari ini?
              </h3>

              <form onSubmit={cariPerjalanan} className="grid gap-5 md:grid-cols-4">
                <LocationInput
                  name="asal"
                  label="Kota Asal"
                  placeholder="Ketik kota asal"
                  defaultValue={asalAwal}
                />
                <LocationInput
                  name="tujuan"
                  label="Kota Tujuan"
                  placeholder="Ketik kota tujuan"
                  defaultValue={tujuanAwal}
                />

                <div>
                  <label htmlFor="tanggal-berangkat" className="mb-2 block text-sm font-semibold">
                    Tanggal Berangkat
                  </label>
                  <input
                    id="tanggal-berangkat"
                    type="date"
                    name="tanggal"
                    min={minTanggal}
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base outline-none focus:border-blue-600 md:text-sm"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white transition hover:bg-orange-600"
                  >
                    Cari Perjalanan
                  </button>
                </div>
              </form>

              {/* U7: validasi inline tanpa alert() */}
              {errorCari && (
                <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {errorCari}
                </p>
              )}
            </div>
          )}

          {/* INFORMATION (U13) */}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">🚘</div>
              <h4 className="mt-4 font-bold">Pilihan Jadwal Travel</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Lihat jadwal, sisa kursi, dan jenis kendaraan yang tersedia sebelum memesan.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">📍</div>
              <h4 className="mt-4 font-bold">Penjemputan & Pengantaran</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Tentukan alamat jemput dan alamat tujuan lengkap agar driver mudah menuju lokasimu.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">🛡️</div>
              <h4 className="mt-4 font-bold">Bayar Langsung ke Driver</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Harga ditampilkan per penumpang di awal, dan pembayaran dilakukan langsung ke driver.
              </p>
            </div>
          </div>

          {/* U1: Bagian Cara Kerja, Tentang Kami, dan Bantuan */}
          <div id="cara-kerja" className="mt-16 scroll-mt-8 rounded-3xl bg-white p-6 shadow-sm md:p-10">
            <h3 className="text-2xl font-bold">Cara Kerja</h3>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <div className="space-y-1 text-sm">
                <p className="font-bold text-blue-700">1. Cari Rute & Pilih Kursi</p>
                <p className="text-slate-600">
                  Pilih kota asal, tujuan, dan tanggal berangkat, lalu tentukan nomor kursi di denah kendaraan.
                </p>
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-bold text-blue-700">2. Isi Alamat & Konfirmasi</p>
                <p className="text-slate-600">
                  Masukkan alamat jemput, alamat tujuan, dan nomor HP, lalu tinjau ringkasan sebelum mengirim pesanan.
                </p>
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-bold text-blue-700">3. Tunggu Persetujuan Driver</p>
                <p className="text-slate-600">
                  Setelah driver menyetujui, nomor kontak driver muncul di Pesanan Saya untuk koordinasi penjemputan.
                </p>
              </div>
            </div>
          </div>

          <div id="tentang" className="mt-6 scroll-mt-8 rounded-3xl bg-white p-6 shadow-sm md:p-10">
            <h3 className="text-2xl font-bold">Tentang Kami</h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
              SULTRIP membantu penumpang dan driver travel antarkota di Sulawesi saling terhubung dengan alur pemesanan kursi yang rapi, informasi harga yang jelas per penumpang, serta koordinasi titik jemput dan antar dalam satu tempat.
            </p>
          </div>

          <div id="bantuan" className="mt-6 scroll-mt-8 rounded-3xl bg-white p-6 shadow-sm md:p-10">
            <h3 className="text-2xl font-bold">Bantuan</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              <li>
                <b>Bagaimana cara membayar?</b> Pembayaran dilakukan langsung ke driver (tidak dibayar melalui website).
              </li>
              <li>
                <b>Apakah pesanan bisa dibatalkan?</b> Penumpang dapat membatalkan pesanan melalui menu <b>Pesanan Saya</b> paling lambat 3 jam sebelum keberangkatan.
              </li>
              <li>
                <b>Kapan nomor driver muncul?</b> Nomor telepon dan tombol WhatsApp driver tampil otomatis setelah pesanan berstatus <b>Disetujui</b>.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 px-6 py-8 text-center text-sm text-slate-500">
        <p>© 2026 SULTRIP. Travel antarkota di Sulawesi.</p>
        <p className="mt-2 space-x-4">
          <Link href="/syarat" className="hover:text-blue-700">Syarat Layanan</Link>
          <Link href="/privasi" className="hover:text-blue-700">Kebijakan Privasi</Link>
        </p>
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="p-10">Memuat...</div>}>
      <IsiBeranda />
    </Suspense>
  );
}
