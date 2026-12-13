"use client";

import { useRouter } from "next/navigation";
export default function Home() {
  const router = useRouter();
  const cariPerjalanan = (
  event: React.FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  const data = new FormData(event.currentTarget);

  const asal = data.get("asal")?.toString();
  const tujuan = data.get("tujuan")?.toString();
  const tanggal = data.get("tanggal")?.toString();

  if (!asal || !tujuan || !tanggal) {
    alert("Lengkapi semua data perjalanan!");
    return;
  }

  if (asal.toLowerCase() === tujuan.toLowerCase()) {
    alert("Kota asal dan tujuan tidak boleh sama!");
    return;
  }

  router.push(
    `/pencarian?asal=${encodeURIComponent(asal)}&tujuan=${encodeURIComponent(tujuan)}&tanggal=${tanggal}`
  );
};
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* NAVBAR */}
      <nav className="flex items-center justify-between px-6 py-5 md:px-16">
        <h1 className="text-3xl font-black tracking-tight text-blue-700">
          SULTRIP<span className="text-orange-500">.</span>
        </h1>

        <div className="hidden items-center gap-8 text-sm font-medium md:flex">
          <a href="#" className="text-blue-700">Beranda</a>
          <a href="#" className="hover:text-blue-700">Cara Kerja</a>
          <a href="#" className="hover:text-blue-700">Tentang Kami</a>
          <a href="#" className="hover:text-blue-700">Bantuan</a>
        </div>

        <button className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800">
          Masuk
        </button>
      </nav>

      {/* HERO */}
      <section className="px-6 pb-16 pt-16 md:px-16 md:pt-24">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
              Transportasi Antarkota Sulawesi
            </span>

            <h2 className="mt-8 text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
              Perjalanan jauh,
              <span className="text-blue-700"> kini lebih mudah.</span>
            </h2>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-500">
              Temukan sopir travel terpercaya dan pesan perjalanan
              antarkota di seluruh Sulawesi dalam satu platform.
            </p>
          </div>

          {/* BOOKING FORM */}
          <div className="mt-14 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-9">
            <h3 className="mb-7 text-xl font-bold">
              Mau pergi ke mana hari ini?
            </h3>


<form onSubmit={cariPerjalanan} className="grid gap-5 md:grid-cols-4">
  <div>
    <label className="mb-2 block text-sm font-semibold">
      Lokasi Penjemputan
    </label>
    <input
      name="asal"
      type="text"
      placeholder="Masukkan lokasi jemput"
      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-blue-600"
    />
  </div>

  <div>
    <label className="mb-2 block text-sm font-semibold">
      Kota Tujuan
    </label>
    <input
      name="tujuan"
      type="text"
      placeholder="Masukkan kota tujuan"
      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-blue-600"
    />
  </div>

  <div>
    <label className="mb-2 block text-sm font-semibold">
      Tanggal Berangkat
    </label>
    <input
      type="date"
      name="tanggal"
      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-blue-600"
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
</div>
          {/* INFORMATION */}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">🚘</div>
              <h4 className="mt-4 font-bold">Banyak Pilihan Sopir</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Temukan pilihan perjalanan dari berbagai kota di Sulawesi.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">📍</div>
              <h4 className="mt-4 font-bold">Penjemputan Fleksibel</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Tentukan lokasi penjemputan sesuai kebutuhan perjalanan.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="text-3xl">🛡️</div>
              <h4 className="mt-4 font-bold">Informasi Transparan</h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Lihat informasi sopir dan perjalanan sebelum memesan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 px-6 py-8 text-center text-sm text-slate-500">
        © 2026 SULTRIP. Menghubungkan perjalanan di seluruh Sulawesi.
      </footer>
    </main>
  );
}
