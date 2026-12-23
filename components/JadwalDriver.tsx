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

const gayaStatus: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-slate-200 text-slate-700",
};

function keInputDatetimeWita(iso: string) {
  const d = new Date(iso);
  const wita = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  return wita.toISOString().slice(0, 16);
}

export default function JadwalDriver({
  mode = "semua",
}: {
  mode?: "semua" | "buat" | "daftar";
}) {
  const [daftar, setDaftar] = useState<Jadwal[]>([]);
  const [memuat, setMemuat] = useState(mode !== "buat");
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);
  const [prosesId, setProsesId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editWaktu, setEditWaktu] = useState("");
  const [editHarga, setEditHarga] = useState("");

  const muat = () => {
    setMemuat(true);
    return supabase.rpc("jadwal_saya").then(({ data, error }) => {
      if (error) setPesan(terjemahkan(error.message));
      else {
        const rows = (data ?? []) as Jadwal[];
        // D5: jadwal aktif mendatang paling atas
        rows.sort((a, b) => {
          const aAktif = a.status === "scheduled" && new Date(a.berangkat) > new Date();
          const bAktif = b.status === "scheduled" && new Date(b.berangkat) > new Date();
          if (aAktif !== bAktif) return aAktif ? -1 : 1;
          return new Date(a.berangkat).getTime() - new Date(b.berangkat).getTime();
        });
        setDaftar(rows);
      }
      setMemuat(false);
    });
  };

  useEffect(() => {
    if (mode !== "buat") {
      muat();
    }
  }, [mode]);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (proses) return;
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

  const mulaiEdit = (j: Jadwal) => {
    setPesan("");
    setEditId(j.id);
    setEditWaktu(keInputDatetimeWita(j.berangkat));
    setEditHarga(String(j.harga));
  };

  const simpanEdit = async (id: string) => {
    if (prosesId) return;
    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc("ubah_jadwal", {
      p_trip: id,
      p_waktu: editWaktu,
      p_harga: Number(editHarga),
    });
    setProsesId(null);
    if (error) return setPesan(terjemahkan(error.message));
    setEditId(null);
    setPesan("Jadwal berhasil diperbarui.");
    muat();
  };

  const kelola = async (
    id: string,
    aksi: "batalkan_jadwal" | "selesaikan_jadwal"
  ) => {
    if (prosesId) return;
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
            min={10000}
            max={5000000}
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
            className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {proses ? "Menyimpan..." : "Buat Jadwal"}
          </button>
        </form>
      )}

      {pesan && (
        <p
          className={`rounded-xl p-3 text-sm ${
            pesan === "Jadwal tersimpan." || pesan === "Jadwal berhasil diperbarui."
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
          {memuat ? (
            <p className="text-sm text-slate-500">Memuat jadwal...</p>
          ) : daftar.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada jadwal perjalanan.</p>
          ) : (
            daftar.map((j) => (
              <div
                key={j.id}
                className="space-y-1.5 rounded-xl border border-slate-200 p-4 text-sm"
              >
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    gayaStatus[j.status] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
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
                  Rp{Number(j.harga).toLocaleString("id-ID")} ·{" "}
                  <b>{j.kursi} kursi tersisa</b>
                </p>

                {editId === j.id ? (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3 pt-2">
                    <label className="block text-xs font-semibold text-slate-600">
                      Waktu berangkat baru (WITA)
                      <input
                        type="datetime-local"
                        value={editWaktu}
                        onChange={(e) => setEditWaktu(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-600">
                      Harga per penumpang (Rp)
                      <input
                        type="number"
                        min={10000}
                        max={5000000}
                        value={editHarga}
                        onChange={(e) => setEditHarga(e.target.value)}
                        onWheel={(e) => e.currentTarget.blur()}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={prosesId === j.id}
                        onClick={() => simpanEdit(j.id)}
                        className="flex-1 rounded-lg bg-blue-700 py-2 text-xs font-bold text-white disabled:opacity-50"
                      >
                        {prosesId === j.id ? "Menyimpan..." : "Simpan"}
                      </button>
                      <button
                        type="button"
                        disabled={prosesId === j.id}
                        onClick={() => setEditId(null)}
                        className="flex-1 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  j.status === "scheduled" && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        disabled={prosesId === j.id}
                        onClick={() => mulaiEdit(j)}
                        className="flex-1 rounded-xl border border-blue-600 p-2 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        disabled={prosesId === j.id}
                        onClick={() => kelola(j.id, "selesaikan_jadwal")}
                        className="flex-1 rounded-xl bg-blue-700 p-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        Selesaikan
                      </button>
                      <button
                        type="button"
                        disabled={prosesId === j.id}
                        onClick={() => kelola(j.id, "batalkan_jadwal")}
                        className="flex-1 rounded-xl border border-red-500 p-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Batalkan
                      </button>
                    </div>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}