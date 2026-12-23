"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

type Pesanan = {
  id: string;
  kode: string;
  sopir: string;
  hp_sopir: string | null;
  kendaraan: string;
  rute: string;
  berangkat: string;
  kursi: string | null;
  alamat_jemput: string | null;
  alamat_tujuan: string | null;
  total: number;
  status: string;
};

const label: Record<string, string> = {
  pending: "Menunggu persetujuan",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  completed: "Selesai",
  expired: "Kedaluwarsa",
};

function formatWa(nomor: string) {
  const bersih = nomor.replace(/[^0-9]/g, "");
  if (bersih.startsWith("0")) return `62${bersih.slice(1)}`;
  if (bersih.startsWith("62")) return bersih;
  return `62${bersih}`;
}

export default function PesananSaya() {
  const [daftar, setDaftar] = useState<Pesanan[]>([]);
  const [pesan, setPesan] = useState("Memuat...");
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return setPesan("Kamu belum masuk.");
    const { data, error } = await supabase.rpc("pesanan_saya");
    if (error) return setPesan(terjemahkan(error.message));
    setDaftar(data ?? []);
    setPesan(data?.length ? "" : "Belum ada pesanan.");
  };

  useEffect(() => {
    muat();
  }, []);

  const batalkan = async (id: string) => {
    if (!window.confirm("Batalkan pesanan ini? Kursi akan dibuka kembali.")) {
      return;
    }
    setPesan("");
    setProsesId(id);
    const { error } = await supabase.rpc("batalkan_pesanan", {
      p_booking: id,
    });
    setProsesId(null);
    if (error) return setPesan(terjemahkan(error.message));
    muat();
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto max-w-md space-y-4">
        <Link href="/" className="text-sm text-blue-700">
          ← Beranda
        </Link>
        <h1 className="text-2xl font-bold">Pesanan Saya</h1>

        {/* P3: Keterangan pembayaran langsung ke driver */}
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Pembayaran dilakukan langsung ke driver (tidak dibayar melalui website).
        </p>

        {pesan && <p className="text-sm text-red-600">{pesan}</p>}
        {daftar.map((p) => (
          <div
            key={p.id}
            className="space-y-1 rounded-2xl bg-white p-5 text-sm shadow-sm"
          >
            <b className="text-blue-700">{label[p.status] ?? p.status}</b>
            <p className="text-lg font-bold">{p.rute}</p>
            <p>
              {new Date(p.berangkat).toLocaleString("id-ID", {
                timeZone: "Asia/Makassar",
              })}{" "}
              WITA
            </p>
            <p>
              {p.sopir} · {p.kendaraan}
            </p>
            {p.hp_sopir && (
              <div className="space-y-2 py-1">
                <p>
                  HP driver: <b>{p.hp_sopir}</b>
                </p>
                <div className="flex gap-2">
                  <a
                    href={`tel:${p.hp_sopir.replace(/\s+/g, "")}`}
                    className="flex-1 rounded-xl border border-blue-600 py-2 text-center text-xs font-bold text-blue-700 hover:bg-blue-50"
                  >
                    Telepon Driver
                  </a>
                  <a
                    href={`https://wa.me/${formatWa(p.hp_sopir)}?text=${encodeURIComponent(
                      `Halo ${p.sopir}, saya penumpang SULTRIP kode pesanan ${p.kode} (${p.rute}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 rounded-xl bg-green-600 py-2 text-center text-xs font-bold text-white hover:bg-green-700"
                  >
                    Chat WhatsApp
                  </a>
                </div>
              </div>
            )}
            {p.kursi && <p>Kursi: {p.kursi}</p>}
            {p.alamat_jemput && <p>Jemput: {p.alamat_jemput}</p>}
            {p.alamat_tujuan && <p>Antar: {p.alamat_tujuan}</p>}
            <p>
              {p.kode} · Rp{Number(p.total).toLocaleString("id-ID")}
            </p>
            {(p.status === "pending" || p.status === "approved") && (
              <button
                onClick={() => batalkan(p.id)}
                disabled={prosesId === p.id}
                className="mt-2 w-full rounded-xl border border-red-500 p-3 font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                {prosesId === p.id ? "Membatalkan..." : "Batalkan Pesanan"}
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}