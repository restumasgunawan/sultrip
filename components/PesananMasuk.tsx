"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

type Pesanan = {
  id: string;
  kode: string;
  penumpang: string;
  hp: string | null;
  alamat: string | null;
  alamat_tujuan: string | null;
  rute: string;
  berangkat: string;
  kursi: string | null;
  total: number;
  status: string;
};

const label: Record<string, string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  completed: "Selesai",
  expired: "Kedaluwarsa",
};

export default function PesananMasuk() {
  const [daftar, setDaftar] = useState<Pesanan[]>([]);
  const [pesan, setPesan] = useState("");
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = () =>
    supabase.rpc("pesanan_masuk").then(({ data, error }) => {
      if (error) setPesan(terjemahkan(error.message));
      else setDaftar(data ?? []);
    });

  useEffect(() => {
    muat();
  }, []);

  const jawab = async (id: string, setuju: boolean) => {
    if (prosesId) return;
    if (!setuju && !window.confirm("Tolak pesanan ini?")) return;
    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc("jawab_pesanan", {
      p_booking: id, p_setuju: setuju,
    });
    setProsesId(null);
    if (error) setPesan(terjemahkan(error.message));
    muat();
  };

  return (
    <div className="space-y-3">
      <h2 className="font-bold">Pesanan Masuk</h2>
      {pesan && <p className="text-sm text-red-600">{pesan}</p>}
      {daftar.length === 0 && <p className="text-sm text-slate-500">Belum ada pesanan.</p>}

      {daftar.map((p) => (
        <div key={p.id} className="space-y-1 rounded-xl border border-slate-200 p-4 text-sm">
          <b>{p.penumpang} · {label[p.status] ?? p.status}</b>
          <p>{p.kode} · {p.rute}</p>
          <p>{new Date(p.berangkat).toLocaleString("id-ID", { timeZone: "Asia/Makassar" })} WITA</p>
          {p.kursi && <p>Kursi: {p.kursi}</p>}
          {p.alamat && <p>Jemput: {p.alamat}</p>}
          {p.alamat_tujuan && <p>Antar: {p.alamat_tujuan}</p>}
          {p.hp && <p>HP: {p.hp}</p>}
          <p>Total: Rp{Number(p.total).toLocaleString("id-ID")}</p>

          {p.status === "pending" && (
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => jawab(p.id, true)}
                disabled={prosesId === p.id}
                className="flex-1 rounded-xl bg-blue-700 p-3 font-bold text-white disabled:opacity-50"
              >
                {prosesId === p.id ? "Memproses..." : "Setujui"}
              </button>
              <button
                onClick={() => jawab(p.id, false)}
                disabled={prosesId === p.id}
                className="flex-1 rounded-xl border border-red-500 p-3 font-bold text-red-600 disabled:opacity-50"
              >
                Tolak
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}