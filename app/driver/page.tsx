"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";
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

type Awal = Record<string, string>;

const teks: Record<string, string> = {
  memuat: "Memuat...",
  keluar: "Kamu belum masuk.",
  pending: "Pendaftaran terkirim. Menunggu persetujuan admin.",
  approved: "Akun driver kamu sudah aktif.",
  rejected: "Pendaftaran kamu ditolak.",
};

export default function Driver() {
  const [status, setStatus] = useState("memuat");
  const [pesan, setPesan] = useState("");
  const [alasan, setAlasan] = useState("");
  const [awal, setAwal] = useState<Awal>({});

  useEffect(() => {
    const cek = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setStatus("keluar");

      const { data, error } = await supabase
        .from("driver_verifications")
        .select("status, rejection_reason")
        .eq("driver_id", session.user.id)
        .maybeSingle();

      if (error) return setPesan(terjemahkan(error.message));
      if (!data) return setStatus("form");

      setStatus(data.status);
      if (data.status === "rejected") {
        setAlasan(data.rejection_reason ?? "");
        const [{ data: profil }, { data: kendaraan }] = await Promise.all([
          supabase.from("profiles").select("full_name, phone").eq("id", session.user.id).maybeSingle(),
          supabase
            .from("vehicles")
            .select("vehicle_type, brand, model, plate_number, color, seat_capacity")
            .eq("driver_id", session.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);
        setAwal({
          p_nama: profil?.full_name ?? "",
          p_hp: profil?.phone ?? "",
          p_jenis: kendaraan?.vehicle_type ?? "",
          p_merek: kendaraan?.brand ?? "",
          p_model: kendaraan?.model ?? "",
          p_plat: kendaraan?.plate_number ?? "",
          p_warna: kendaraan?.color ?? "",
          p_kursi: kendaraan ? String(kendaraan.seat_capacity) : "",
        });
      }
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
    if (error) return setPesan(terjemahkan(error.message));
    setStatus("pending");
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto mt-6 md:mt-10 max-w-md space-y-4 rounded-3xl bg-white p-5 md:p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Kembali</Link>
        <h1 className="text-2xl font-bold">Halaman Driver</h1>

        {status === "form" || status === "rejected" ? (
          <>
            {status === "rejected" && (
              <div className="space-y-1 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                <b>Pendaftaranmu belum disetujui.</b>
                {alasan && <p>Alasan: {alasan}</p>}
                <p>Perbaiki data di bawah, lalu kirim ulang.</p>
              </div>
            )}
            <form key={Object.values(awal).join("|")} onSubmit={kirim} className="space-y-3">
              {kolom.map(([name, label]) => (
                <input
                  key={name}
                  name={name}
                  placeholder={label}
                  defaultValue={awal[name] ?? ""}
                  required
                  className={input}
                />
              ))}
              <input
                name="p_kursi"
                type="number"
                min={1}
                max={20}
                placeholder="Jumlah kursi penumpang"
                defaultValue={awal.p_kursi ?? ""}
                required
                className={input}
              />
              <button className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white">
                {status === "rejected" ? "Kirim ulang pendaftaran" : "Daftar sebagai Driver"}
              </button>
            </form>
          </>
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