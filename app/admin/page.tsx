"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Pendaftar = {
  driver_id: string; nama: string | null; hp: string | null; email: string;
  kendaraan: string; plat: string | null; kursi: number | null; status: string;
};

const label: Record<string, string> = {
  pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak",
};

export default function Admin() {
  const [daftar, setDaftar] = useState<Pendaftar[] | null>(null);
  const [pesan, setPesan] = useState("");
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = () =>
    supabase.rpc("daftar_verifikasi").then(({ data, error }) => {
      if (error) setPesan(error.code === "42501" ? "Masuk dulu sebagai admin." : pesanError(error));
      else setDaftar(data ?? []);
    });

  useEffect(() => {
    muat();
  }, []);

  const jawab = async (id: string, setuju: boolean) => {
    let alasan: string | null = null;
    if (!setuju) {
      alasan = window.prompt("Alasan penolakan:");
      if (!alasan?.trim()) return;
    } else if (!window.confirm("Setujui driver ini?")) return;

    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc("jawab_verifikasi", {
      p_driver: id, p_setuju: setuju, p_alasan: alasan,
    });
    if (error) setPesan(pesanError(error));
    await muat();
    setProsesId(null);
  };

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-md space-y-4">
        <Link href="/masuk" className="text-sm text-blue-700">← Akun</Link>
        <h1 className="text-2xl font-bold">Verifikasi Driver</h1>
        {pesan && <p className="text-sm text-red-600">{pesan}</p>}
        {!pesan && daftar === null && <p>Memuat...</p>}
        {daftar?.length === 0 && <p>Belum ada pendaftar.</p>}

        {daftar?.map((d) => (
          <div key={d.driver_id} className="space-y-1 rounded-2xl bg-white p-5 text-sm shadow-sm">
            <b className="text-blue-700">{label[d.status] ?? d.status}</b>
            <p className="text-lg font-bold">{d.nama}</p>
            <p>{d.email}</p>
            <p>HP: {d.hp}</p>
            <p>{d.kendaraan} · {d.plat} · {d.kursi} kursi</p>
            {d.status === "pending" && (
              <div className="flex gap-2 pt-2">
                <button disabled={prosesId === d.driver_id} onClick={() => jawab(d.driver_id, true)} className="flex-1 rounded-xl bg-blue-700 p-3 font-bold text-white disabled:opacity-50">
                  Setujui
                </button>
                <button disabled={prosesId === d.driver_id} onClick={() => jawab(d.driver_id, false)} className="flex-1 rounded-xl border border-red-500 p-3 font-bold text-red-600 disabled:opacity-50">
                  Tolak
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
