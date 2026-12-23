"use client";
import { useEffect, useState } from "react";
import LocationInput from "@/components/LocationInput";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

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

export default function JadwalDriver({
  mode = "semua",
}: {
  mode?: "semua" | "buat" | "daftar";
}) {
  const [daftar, setDaftar] = useState<Jadwal[]>([]);
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = () =>
    supabase.rpc("jadwal_saya").then(({ data, error }) => {
      if (error) setPesan(terjemahkan(error.message));
      else setDaftar(data ?? []);
    });

  useEffect(() => {
    if (mode !== "buat") {
      muat();
    }
  }, [mode]);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setProses(true);
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const { error } = await supabase.rpc("buat_jadwal", {
      p_asal: f.get("asal"),
      p_tujuan: f.get("tujuan"),
      p_waktu: f.get("waktu"),
      p_harga: Number(f.get("harga")),
      p_kursi: Number(f.get("kursi")),
    });
    setProses(false);
    if (error) return setPesan(terjemahkan(error.message));
    formEl.reset();
    setPesan("Jadwal tersimpan.");
    if (mode !== "buat") {
      muat();
    }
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
    if (error) return setPesan(terjemahkan(error.message));
    muat();
  };

  const input =
    "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";

  return (
    <div className="space-y-4">
      {(mode === "semua" || mode === "buat") && (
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
            placeholder="Kursi yang ditawarkan"
            required
            onWheel={(e) => e.currentTarget.blur()}
            className={input}
          />
          <button
            disabled={proses}
            className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {proses ? "Menyimpan..." : "Buat Jadwal"}
          </button>
        </form>
      )}

      {pesan && (
        <p
          className={`rounded-xl p-3 text-sm ${
            pesan === "Jadwal tersimpan."
              ? "bg-green-50 text-green-800"
              : "bg-red-50 text-red-700"
          }`}
        >
          {pesan}
        </p>
      )}

      {(mode === "semua" || mode === "daftar") && (
        <div className="space-y-3">
          {mode === "semua" && <h2 className="font-bold">Jadwal Saya</h2>}
          {daftar.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada jadwal perjalanan.</p>
          )}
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
                Rp{Number(j.harga).toLocaleString("id-ID")} · {j.kursi} kursi tersisa
              </p>
              {j.status === "scheduled" && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    disabled={prosesId === j.id}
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
      )}
    </div>
  );
}