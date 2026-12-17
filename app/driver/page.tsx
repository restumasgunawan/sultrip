"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";
import JadwalDriver from "@/components/JadwalDriver";
import PesananMasuk from "@/components/PesananMasuk";

const kolom = [
  ["p_nama", "Nama lengkap"],
  ["p_hp", "Nomor HP"],
  ["p_jenis", "Jenis kendaraan (misal: MPV)"],
  ["p_merek", "Merek (misal: Toyota)"],
  ["p_model", "Model (misal: Avanza)"],
  ["p_plat", "Nomor polisi"],
  ["p_warna", "Warna"],
];

const teks: Record<string, string> = {
  memuat: "Memuat...",
  keluar: "Kamu belum masuk.",
  pending: "Pendaftaran terkirim. Menunggu persetujuan admin.",
  approved: "Akun driver kamu sudah aktif.",
  rejected: "Pendaftaran kamu ditolak. Perbaiki data lalu kirim ulang.",
};

export default function Driver() {
  const [status, setStatus] = useState("memuat");
  const [pesan, setPesan] = useState("");
  const [alasan, setAlasan] = useState("");

  useEffect(() => {
    const cek = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setStatus("keluar");

      const { data, error } = await supabase
        .from("driver_verifications")
        .select("status, rejection_reason")
        .eq("driver_id", session.user.id)
        .maybeSingle();

      if (error) return setPesan(pesanError(error));
      setAlasan(data?.rejection_reason ?? "");
      setStatus(data ? data.status : "form");
    };
    cek();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    const isi = Object.fromEntries(new FormData(e.currentTarget));
    const { error } = await supabase.rpc("daftar_driver", {
      ...isi,
      p_kursi: Number(isi.p_kursi),
    });
    if (error) return setPesan(pesanError(error));
    setStatus("pending");
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Kembali</Link>
        <h1 className="text-2xl font-bold">Halaman Driver</h1>

        {status === "form" || status === "rejected" ? (
          <form onSubmit={kirim} className="space-y-3">
            {status === "rejected" && <p className="text-sm">{teks.rejected}{alasan && ` Alasan: ${alasan}`}</p>}
            {kolom.map(([name, label]) => (
              <input key={name} name={name} placeholder={label} required className={input} />
            ))}
            <input name="p_kursi" type="number" min={1} max={20} placeholder="Jumlah kursi penumpang" required className={input} />
            <button className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white">
              Daftar sebagai Driver
            </button>
          </form>
        ) : (
          <p>{teks[status]}</p>
        )}

        {pesan && <p className="text-sm text-red-600">{pesan}</p>}
        {status === "approved" && <PesananMasuk />}
        {status === "approved" && <JadwalDriver />}
      </div>
    </main>
  );
}