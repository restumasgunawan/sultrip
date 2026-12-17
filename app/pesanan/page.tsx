"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import FormUlasan from "@/components/FormUlasan";
import { pesanError } from "@/lib/pesanError";

type Pesanan = {
  id: string;
  kode: string;
  sopir: string;
  hp_sopir: string | null;
  kendaraan: string;
  rute: string;
  berangkat: string;
  kursi: string | null;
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

export default function PesananSaya() {
  const [daftar, setDaftar] = useState<Pesanan[]>([]);
  const [pesan, setPesan] = useState("Memuat...");
  const [rating, setRating] = useState<Record<string, number>>({});
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return setPesan("Kamu belum masuk.");
    const { data, error } = await supabase.rpc("pesanan_saya");
    if (error) return setPesan(pesanError(error));
    const { data: ulasan } = await supabase.rpc("ulasan_saya");
    setRating(Object.fromEntries(
      (ulasan ?? []).map((u: { booking_id: string; rating: number }) => [u.booking_id, u.rating])
    ));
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
    if (error) return setPesan(pesanError(error));
    muat();
  };

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-md space-y-4">
        <Link href="/" className="text-sm text-blue-700">
          ← Beranda
        </Link>
        <h1 className="text-2xl font-bold">Pesanan Saya</h1>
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
            {p.hp_sopir && <p>HP driver: {p.hp_sopir}</p>}
            {p.kursi && <p>Kursi: {p.kursi}</p>}
            <p>
              {p.kode} · Rp{Number(p.total).toLocaleString("id-ID")}
            </p>
            {p.status === "completed" &&
              (rating[p.id] ? (
                <p>Rating kamu: {"★".repeat(rating[p.id])}</p>
              ) : (
                <FormUlasan bookingId={p.id} selesai={muat} />
              ))}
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