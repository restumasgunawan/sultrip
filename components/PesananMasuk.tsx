"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const gayaBadge: Record<string, string> = {
  pending: "bg-orange-100 text-orange-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-slate-200 text-slate-700",
  completed: "bg-blue-100 text-blue-800",
  expired: "bg-slate-200 text-slate-600",
};

export default function PesananMasuk() {
  const [daftar, setDaftar] = useState<Pesanan[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [infoBaru, setInfoBaru] = useState("");
  const [prosesId, setProsesId] = useState<string | null>(null);
  const [terakhirMuat, setTerakhirMuat] = useState<string>("");
  const [izinNotif, setIzinNotif] = useState<string>("default");
  const pendingSebelumnyaRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setIzinNotif(Notification.permission);
    }
  }, []);

  const muat = useCallback(async (senyap = false) => {
    if (!senyap) setMemuat(true);
    const { data, error } = await supabase.rpc("pesanan_masuk");
    if (error) {
      setPesan(terjemahkan(error.message));
      setMemuat(false);
      return;
    }

    const hasil = (data ?? []) as Pesanan[];
    const pendingBaru = hasil.filter((p) => p.status === "pending");
    const setIdBaru = new Set(pendingBaru.map((p) => p.id));

    // D1: deteksi pesanan baru yang masuk sejak pengecekan terakhir
    if (pendingSebelumnyaRef.current !== null) {
      const adaBaru = pendingBaru.filter((p) => !pendingSebelumnyaRef.current!.has(p.id));
      if (adaBaru.length > 0) {
        setInfoBaru(`Ada ${adaBaru.length} pesanan baru menunggu jawaban kamu!`);
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          new Notification("Pesanan Baru di SULTRIP", {
            body: `${adaBaru[0].penumpang} memesan ${adaBaru[0].rute} (${adaBaru[0].kode}).`,
          });
        }
      }
    }
    pendingSebelumnyaRef.current = setIdBaru;

    setDaftar(hasil);
    setTerakhirMuat(
      new Date().toLocaleTimeString("id-ID", {
        timeZone: "Asia/Makassar",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );
    setMemuat(false);
  }, []);

  useEffect(() => {
    muat(false);
    // D1: periksa otomatis setiap 20 detik selama halaman terbuka
    const timer = setInterval(() => {
      muat(true);
    }, 20000);
    return () => clearInterval(timer);
  }, [muat]);

  const aktifkanNotifikasi = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPesan("Browser ini tidak mendukung notifikasi.");
      return;
    }
    const hasil = await Notification.requestPermission();
    setIzinNotif(hasil);
  };

  const jawab = async (id: string, setuju: boolean) => {
    if (prosesId) return;
    // D8: konfirmasi sebelum menyetujui maupun menolak
    const teksKonfirmasi = setuju
      ? "Setujui pesanan ini? Kursi akan dikonfirmasi dan nomor HP kamu akan ditampilkan ke penumpang."
      : "Tolak pesanan ini? Kursi akan dibuka kembali untuk penumpang lain.";
    if (!window.confirm(teksKonfirmasi)) return;

    setPesan("");
    setInfoBaru("");
    setProsesId(id);
    const { error } = await supabase.rpc("jawab_pesanan", {
      p_booking: id,
      p_setuju: setuju,
    });
    setProsesId(null);
    if (error) {
      setPesan(terjemahkan(error.message));
      return;
    }
    muat(true);
  };

  const batalkanDisetujui = async (id: string) => {
    if (prosesId) return;
    if (
      !window.confirm(
        "Batalkan pesanan yang sudah disetujui ini? Kursi akan dibuka kembali. Pastikan kamu sudah menghubungi penumpang."
      )
    ) {
      return;
    }
    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc("batalkan_pesanan_driver", {
      p_booking: id,
    });
    setProsesId(null);
    if (error) {
      setPesan(terjemahkan(error.message));
      return;
    }
    muat(true);
  };

  const jumlahMenunggu = daftar.filter((p) => p.status === "pending").length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-bold">Pesanan Masuk</h2>
          {jumlahMenunggu > 0 && (
            <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-xs font-bold text-white">
              {jumlahMenunggu} menunggu
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setInfoBaru("");
            muat(true);
          }}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
        >
          Segarkan
        </button>
      </div>

      {terakhirMuat && (
        <p className="text-[11px] text-slate-400">
          Otomatis diperbarui tiap 20 detik · Terakhir dicek {terakhirMuat} WITA
        </p>
      )}

      {izinNotif === "default" && (
        <button
          type="button"
          onClick={aktifkanNotifikasi}
          className="w-full rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
        >
          Aktifkan Notifikasi Browser untuk Pesanan Baru
        </button>
      )}

      {infoBaru && (
        <p className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs font-semibold text-orange-900">
          {infoBaru}
        </p>
      )}

      {pesan && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{pesan}</p>
      )}

      {/* D8: tampilkan state memuat agar 'Belum ada pesanan' tidak berkedip */}
      {memuat ? (
        <p className="text-sm text-slate-500">Memuat pesanan...</p>
      ) : daftar.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada pesanan.</p>
      ) : (
        daftar.map((p) => {
          const sudahLewat = new Date(p.berangkat) <= new Date();

          return (
            <div
              key={p.id}
              className="space-y-1.5 rounded-xl border border-slate-200 p-4 text-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <b>{p.penumpang}</b>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    gayaBadge[p.status] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {label[p.status] ?? p.status}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {p.kode} · {p.rute}
              </p>
              <p>
                {new Date(p.berangkat).toLocaleString("id-ID", {
                  timeZone: "Asia/Makassar",
                })}{" "}
                WITA
              </p>
              {p.kursi && <p>Kursi: {p.kursi}</p>}
              {p.alamat && <p>Jemput: {p.alamat}</p>}
              {p.alamat_tujuan && <p>Antar: {p.alamat_tujuan}</p>}
              {p.hp && <p>HP: {p.hp}</p>}
              <p className="font-semibold text-orange-600">
                Total: Rp{Number(p.total).toLocaleString("id-ID")}
              </p>

              {/* D4: sembunyikan tombol Setujui/Tolak jika waktu berangkat sudah lewat */}
              {p.status === "pending" && !sudahLewat && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => jawab(p.id, true)}
                    disabled={prosesId === p.id}
                    className="flex-1 rounded-xl bg-blue-700 p-3 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {prosesId === p.id ? "Memproses..." : "Setujui"}
                  </button>
                  <button
                    type="button"
                    onClick={() => jawab(p.id, false)}
                    disabled={prosesId === p.id}
                    className="flex-1 rounded-xl border border-red-500 p-3 font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    Tolak
                  </button>
                </div>
              )}

              {p.status === "pending" && sudahLewat && (
                <p className="pt-1 text-xs text-slate-500">
                  Sudah melewati waktu berangkat.
                </p>
              )}

              {/* D4: driver dapat membatalkan pesanan yang sudah disetujui sebelum berangkat */}
              {p.status === "approved" && !sudahLewat && (
                <button
                  type="button"
                  onClick={() => batalkanDisetujui(p.id)}
                  disabled={prosesId === p.id}
                  className="mt-2 w-full rounded-xl border border-red-500 p-2.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {prosesId === p.id ? "Membatalkan..." : "Batalkan Pesanan"}
                </button>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}