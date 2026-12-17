"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Kursi = { nomor: number; terisi: boolean; gender: string | null };

function Pesan() {
  const id = useSearchParams().get("id");
  const [kursi, setKursi] = useState<Kursi[]>([]);
  const [pilih, setPilih] = useState<Record<number, string>>({});
  const [pesan, setPesan] = useState("Memuat...");
  const [kode, setKode] = useState("");
  const [perluMasuk, setPerluMasuk] = useState(false);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    const muat = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setPerluMasuk(true);
        return setPesan("Masuk dulu untuk memesan perjalanan ini.");
      }
      const { data, error } = await supabase.rpc("denah_kursi", { p_trip: id });
      if (error) return setPesan(pesanError(error));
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
    setProses(true);
    const { data, error } = await supabase.rpc("pesan_kursi", {
      p_trip: id, p_kursi: daftar, p_alamat: f.get("alamat"), p_hp: f.get("hp"),
    });
    setProses(false);
    if (error) {
      // Muat ulang denah supaya kursi yang baru terisi ikut terlihat
      const { data: denah } = await supabase.rpc("denah_kursi", { p_trip: id });
      if (denah) setKursi(denah);
      setPilih({});
      return setPesan(pesanError(error));
    }
    setKode(data);
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>
        <h1 className="text-2xl font-bold">Pilih Kursi</h1>

        {kode ? (
          <p>
            Pesanan <b>{kode}</b> terkirim. Menunggu persetujuan driver.{" "}
            <Link href="/pesanan" className="text-blue-700 underline">Lihat Pesanan Saya</Link>
          </p>
        ) : kursi.length > 0 && (
          <form onSubmit={kirim} className="space-y-4">
<div className="mx-auto w-60 rounded-t-[3rem] rounded-b-2xl border-2 border-slate-300 p-4 pt-8">
  <div className="grid grid-cols-3 gap-2">
    <div className="col-start-3 row-start-1 rounded-xl bg-slate-800 p-3 text-center text-xs text-white">
      Sopir
    </div>
    {kursi.map((k) => (
      <button
        key={k.nomor}
        type="button"
        disabled={k.terisi}
        onClick={() => klik(k.nomor)}
        className={`rounded-xl border p-2 text-sm font-bold ${k.nomor === 2 ? "col-start-1" : ""} ${
          k.terisi ? "bg-slate-200 text-slate-500"
          : k.nomor in pilih ? "bg-blue-700 text-white" : "bg-white"
        }`}
      >
        {k.nomor}
        <span className="block text-[10px] font-normal">
          {k.terisi ? k.gender : "Kursi"}
        </span>
      </button>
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
            <button disabled={proses} className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white disabled:opacity-50">
              {proses ? "Mengirim..." : "Pesan Sekarang"}
            </button>
          </form>
        )}

        {pesan && <p className="text-sm text-red-600">{pesan}</p>}
        {perluMasuk && (
          <Link
            href={`/masuk?lanjut=${encodeURIComponent(`/pesan?id=${id}`)}`}
            className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white"
          >
            Masuk
          </Link>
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