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

function Hasil() {
  const params = useSearchParams();
  const asal = params.get("asal");
  const tujuan = params.get("tujuan");
  const tanggal = params.get("tanggal");
  const [daftar, setDaftar] = useState<Perjalanan[] | null>(null);
  const [pesan, setPesan] = useState("");
  const [rating, setRating] = useState<Record<string, string>>({});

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

        {daftar?.map((p) => (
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