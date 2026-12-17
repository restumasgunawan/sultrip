"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Perjalanan = {
  id: string; sopir: string; kendaraan: string; warna: string;
  berangkat: string; harga: number; kursi: number;
};

const jam = (waktu: string) =>
  Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar", hour: "2-digit", hourCycle: "h23",
  }).format(new Date(waktu)));

const rentang: Record<string, [number, number]> = {
  pagi: [0, 12], siang: [12, 18], malam: [18, 24],
};

function Hasil() {
  const params = useSearchParams();
  const asal = params.get("asal");
  const tujuan = params.get("tujuan");
  const tanggal = params.get("tanggal");
  const [daftar, setDaftar] = useState<Perjalanan[] | null>(null);
  const [pesan, setPesan] = useState("");
  const [rating, setRating] = useState<Record<string, string>>({});

  const [urut, setUrut] = useState("jam");
  const [waktu, setWaktu] = useState("");
  const [mobil, setMobil] = useState("");
  const [maks, setMaks] = useState("");

  const tampil = daftar
    ?.filter((p) => {
      if (mobil && p.kendaraan !== mobil) return false;
      if (maks && Number(p.harga) > Number(maks)) return false;
      if (!waktu) return true;
      const [dari, sampai] = rentang[waktu];
      return jam(p.berangkat) >= dari && jam(p.berangkat) < sampai;
    })
    .sort((a, b) => {
      if (urut === "murah") return Number(a.harga) - Number(b.harga);
      if (urut === "mahal") return Number(b.harga) - Number(a.harga);
      return Date.parse(a.berangkat) - Date.parse(b.berangkat);
    });

  const input = "w-full rounded-xl border border-slate-200 bg-white p-3 text-sm";

  useEffect(() => {
    supabase
      .rpc("cari_perjalanan", { p_asal: asal, p_tujuan: tujuan, p_tanggal: tanggal })
      .then(async ({ data, error }) => {
        if (error) return setPesan(pesanError(error));
        const hasil: Perjalanan[] = data ?? [];
        const { data: nilai } = await supabase.rpc("rating_jadwal", {
          p_trips: hasil.map((p) => p.id),
        });
        setRating(Object.fromEntries(
          (nilai ?? []).map((n: { trip_id: string; rata: number; jumlah: number }) => [
            n.trip_id, `★ ${n.rata} (${n.jumlah} ulasan)`,
          ])
        ));
        setDaftar(hasil);
      });
  }, [asal, tujuan, tanggal]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-16">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/" className="text-sm text-blue-700">← Ubah pencarian</Link>
        <h1 className="text-2xl font-bold">{asal} → {tujuan}</h1>
        <p className="text-sm text-slate-500">{tanggal}</p>

        {pesan && <p className="text-red-600">{pesan}</p>}
        {!pesan && daftar === null && <p>Mencari perjalanan...</p>}
        {daftar?.length === 0 && <p>Belum ada perjalanan di tanggal ini. Coba tanggal lain.</p>}

        {daftar && daftar.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Urutkan" value={urut} onChange={(e) => setUrut(e.target.value)} className={input}>
              <option value="jam">Berangkat paling awal</option>
              <option value="murah">Harga termurah</option>
              <option value="mahal">Harga tertinggi</option>
            </select>
            <select aria-label="Jam berangkat" value={waktu} onChange={(e) => setWaktu(e.target.value)} className={input}>
              <option value="">Semua jam</option>
              <option value="pagi">Sebelum 12.00</option>
              <option value="siang">12.00 sampai 17.59</option>
              <option value="malam">18.00 ke atas</option>
            </select>
            <select aria-label="Kendaraan" value={mobil} onChange={(e) => setMobil(e.target.value)} className={input}>
              <option value="">Semua kendaraan</option>
              {[...new Set(daftar.map((p) => p.kendaraan))].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input aria-label="Harga maksimal" type="number" min={0} value={maks} onChange={(e) => setMaks(e.target.value)} placeholder="Harga maksimal (Rp)" className={input} />
          </div>
        )}
        {daftar && daftar.length > 0 && tampil?.length === 0 && (
          <p>Tidak ada yang cocok dengan filter ini.</p>
        )}

        {tampil?.map((p) => (
          <div key={p.id} className="rounded-2xl bg-white p-6 shadow-sm">
            <b className="text-lg">{p.sopir}</b>
            {rating[p.id] && <p className="text-sm font-semibold text-orange-500">{rating[p.id]}</p>}
            <p className="text-sm text-slate-500">{p.kendaraan} · {p.warna}</p>
            <p className="mt-3">
  Berangkat {new Date(p.berangkat).toLocaleString("id-ID", {
    timeZone: "Asia/Makassar", weekday: "long", day: "numeric",
    month: "long", hour: "2-digit", minute: "2-digit",
  })} WITA · {p.kursi} kursi tersisa
</p>
            <p className="mt-2 text-xl font-bold text-orange-500">
              Rp{Number(p.harga).toLocaleString("id-ID")}
            </p>
            <Link href={`/pesan?id=${p.id}`} className="mt-4 inline-block rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white">
  Pilih Kursi
</Link>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function Pencarian() {
  return (
    <Suspense fallback={<div className="p-10">Memuat...</div>}>
      <Hasil />
    </Suspense>
  );
}