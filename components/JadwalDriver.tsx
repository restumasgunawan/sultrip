"use client";

import { useEffect, useState } from "react";
import LocationInput from "@/components/LocationInput";
import { supabase } from "@/lib/supabase";

type Jadwal = {
  id: string; asal: string; tujuan: string;
  berangkat: string; harga: number; kursi: number;
};

export default function JadwalDriver() {
  const [daftar, setDaftar] = useState<Jadwal[]>([]);
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  const muat = () =>
    supabase.rpc("jadwal_saya").then(({ data, error }) => {
      if (error) setPesan(error.message);
      else setDaftar(data ?? []);
    });

  useEffect(() => {
    muat();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setProses(true);
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.rpc("buat_jadwal", {
      p_asal: f.get("asal"),
      p_tujuan: f.get("tujuan"),
      p_waktu: f.get("waktu"),
      p_harga: Number(f.get("harga")),
      p_kursi: Number(f.get("kursi")),
    });
    setProses(false);
    if (error) return setPesan(error.message);
    setPesan("Jadwal tersimpan.");
    muat();
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";

  return (
    <div className="space-y-4">
      <form onSubmit={kirim} className="space-y-3">
        <LocationInput name="asal" label="Kota Asal" placeholder="Ketik kota asal" />
        <LocationInput name="tujuan" label="Kota Tujuan" placeholder="Ketik kota tujuan" />
        <label className="block text-sm font-semibold">
          Waktu berangkat (WITA)
          <input name="waktu" type="datetime-local" required className={input} />
        </label>
       <input name="harga" type="number" min={1000} placeholder="Harga per penumpang (Rp)" required onWheel={(e) => e.currentTarget.blur()} className={input} />
<input name="kursi" type="number" min={1} placeholder="Kursi yang ditawarkan" required onWheel={(e) => e.currentTarget.blur()} className={input} />
        <button disabled={proses} className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white">
          {proses ? "Menyimpan..." : "Buat Jadwal"}
        </button>
      </form>

      {pesan && <p className="text-sm text-blue-700">{pesan}</p>}

      <h2 className="font-bold">Jadwal Saya</h2>
      {daftar.map((j) => (
        <div key={j.id} className="rounded-xl border border-slate-200 p-4 text-sm">
          <b>{j.asal} → {j.tujuan}</b>
          <p>{new Date(j.berangkat).toLocaleString("id-ID", { timeZone: "Asia/Makassar" })} WITA</p>
          <p>Rp{Number(j.harga).toLocaleString("id-ID")} · {j.kursi} kursi</p>
        </div>
      ))}
    </div>
  );
}