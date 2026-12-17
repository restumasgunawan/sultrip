"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

type Kursi = { nomor: number; terisi: boolean; gender: string | null };

function Pesan() {
  const id = useSearchParams().get("id");
  const [kursi, setKursi] = useState<Kursi[]>([]);
  const [pilih, setPilih] = useState<Record<number, string>>({});
  const [pesan, setPesan] = useState("Memuat...");
  const [kode, setKode] = useState("");
  const [belumMasuk, setBelumMasuk] = useState(false);

  useEffect(() => {
    const muat = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setBelumMasuk(true);
        return setPesan("Kamu perlu masuk sebagai penumpang untuk memesan.");
      }
      const { data, error } = await supabase.rpc("denah_kursi", { p_trip: id });
      if (error) return setPesan(terjemahkan(error.message));
      setKursi(data);
      setPesan(data.length ? "" : "Jadwal tidak tersedia.");
    };
    muat();
  }, [id]);

  const klik = (nomor: number) => {
    const baru = { ...pilih };
    if (nomor in baru) delete baru[nomor];
    else baru[nomor] = "";
    setPilih(baru);
  };

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const daftar = Object.entries(pilih).map(([nomor, gender]) => ({
      nomor: Number(nomor), gender,
    }));
    if (!daftar.length) return setPesan("Pilih minimal satu kursi.");
    setPesan("");
    const { data, error } = await supabase.rpc("pesan_kursi", {
      p_trip: id, p_kursi: daftar, p_alamat: f.get("alamat"), p_hp: f.get("hp"),
    });
    if (error) return setPesan(terjemahkan(error.message));
    setKode(data);
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";

  const baris: Kursi[][] = [];
  for (let i = 0; i < kursi.length; i += 4) baris.push(kursi.slice(i, i + 4));

  const tombolKursi = (k: Kursi) => (
    <button
      key={k.nomor}
      type="button"
      disabled={k.terisi}
      onClick={() => klik(k.nomor)}
      className={`flex h-12 w-12 flex-col items-center justify-center rounded-xl border text-sm font-bold ${
        k.terisi ? "bg-slate-200 text-slate-500"
        : k.nomor in pilih ? "bg-blue-700 text-white" : "bg-white"
      }`}
    >
      {k.nomor}
      <span className="w-full truncate text-center text-[10px] font-normal">
        {k.terisi ? k.gender : "Kursi"}
      </span>
    </button>
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-5 md:p-8 shadow-xl">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>
        <h1 className="text-2xl font-bold">Pilih Kursi</h1>

        {pesan && <p className="text-sm text-red-600">{pesan}</p>}

        {belumMasuk && (
          <Link
            href={`/masuk?next=${encodeURIComponent(`/pesan?id=${id}`)}`}
            className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white"
          >
            Masuk untuk memesan
          </Link>
        )}

        {kode ? (
          <p>Pesanan <b>{kode}</b> terkirim. Menunggu persetujuan driver.</p>
        ) : kursi.length > 0 && (
          <form onSubmit={kirim} className="space-y-4">
            <div className="mx-auto w-full max-w-xs rounded-t-[3rem] rounded-b-2xl border-2 border-slate-300 p-5 pt-8">
              <div className="mb-4 flex justify-end">
                <div className="rounded-xl bg-slate-800 px-4 py-2 text-xs text-white">Sopir</div>
              </div>
              <div className="space-y-3">
                {baris.map((b, i) => (
                  <div key={i} className="flex justify-between">
                    <div className="flex gap-2">{b.slice(0, 2).map(tombolKursi)}</div>
                    <div className="w-6" aria-hidden />
                    <div className="flex gap-2">{b.slice(2, 4).map(tombolKursi)}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-center text-xs text-slate-500">
              Putih: kosong · Biru: pilihanmu · Abu-abu: terisi
            </p>

            {Object.entries(pilih).map(([nomor, gender]) => (
              <select
                key={nomor}
                required
                value={gender}
                onChange={(e) => setPilih({ ...pilih, [Number(nomor)]: e.target.value })}
                className={input}
              >
                <option value="">Gender penumpang kursi {nomor}</option>
                <option>Laki-laki</option>
                <option>Perempuan</option>
              </select>
            ))}

            <input name="alamat" placeholder="Alamat jemput lengkap" required className={input} />
            <input name="hp" type="tel" placeholder="Nomor HP" required className={input} />
            <button className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white">
              Pesan Sekarang
            </button>
          </form>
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
