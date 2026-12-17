"use client";
import { useEffect, useState } from "react";
import LocationInput from "@/components/LocationInput";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Jadwal = {
  id: string;
  asal: string;
  tujuan: string;
  berangkat: string;
  harga: number;
  kursi: number;
  status: string;
};

const labelStatus: Record<string, string> = {
  scheduled: "Terjadwal",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export default function JadwalDriver() {
  const [daftar, setDaftar] = useState<Jadwal[]>([]);
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = () =>
    supabase.rpc("jadwal_saya").then(({ data, error }) => {
      if (error) setPesan(pesanError(error));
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
    if (error) return setPesan(pesanError(error));
    setPesan("Jadwal tersimpan.");
    muat();
  };

  const kelola = async (
    id: string,
    aksi: "batalkan_jadwal" | "selesaikan_jadwal"
  ) => {
    const konfirmasi =
      aksi === "batalkan_jadwal"
        ? "Batalkan jadwal ini? Semua pesanan aktif pada jadwal ini ikut dibatalkan."
        : "Tandai jadwal ini selesai? Pesanan yang disetujui ikut selesai dan yang masih menunggu akan ditolak.";
    if (!window.confirm(konfirmasi)) return;

    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc(aksi, { p_trip: id });
    setProsesId(null);
    if (error) return setPesan(pesanError(error));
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
        <input
          name="harga"
          type="number"
          min={1000}
          placeholder="Harga per penumpang (Rp)"
          required
          onWheel={(e) => e.currentTarget.blur()}
          className={input}
        />
        <input
          name="kursi"
          type="number"
          min={1}
          max={20}
          placeholder="Kursi yang ditawarkan"
          required
          onWheel={(e) => e.currentTarget.blur()}
          className={input}
        />
        <button
          disabled={proses}
          className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white"
        >
          {proses ? "Menyimpan..." : "Buat Jadwal"}
        </button>
      </form>

      {pesan && <p className="text-sm text-blue-700">{pesan}</p>}

      <h2 className="font-bold">Jadwal Saya</h2>
      {daftar.map((j) => (
        <div
          key={j.id}
          className="space-y-1 rounded-xl border border-slate-200 p-4 text-sm"
        >
          <span className="text-xs font-bold text-blue-700">
            {labelStatus[j.status] ?? j.status}
          </span>
          <b className="block">
            {j.asal} → {j.tujuan}
          </b>
          <p>
            {new Date(j.berangkat).toLocaleString("id-ID", {
              timeZone: "Asia/Makassar",
            })}{" "}
            WITA
          </p>
          <p>
            Rp{Number(j.harga).toLocaleString("id-ID")} · {j.kursi} kursi
          </p>
          {j.status === "scheduled" && (
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={prosesId === j.id || new Date(j.berangkat) > new Date()}
                onClick={() => kelola(j.id, "selesaikan_jadwal")}
                className="flex-1 rounded-xl bg-blue-700 p-2.5 font-bold text-white disabled:opacity-50"
              >
                Selesaikan
              </button>
              <button
                type="button"
                disabled={prosesId === j.id}
                onClick={() => kelola(j.id, "batalkan_jadwal")}
                className="flex-1 rounded-xl border border-red-500 p-2.5 font-bold text-red-600 disabled:opacity-50"
              >
                Batalkan Jadwal
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}