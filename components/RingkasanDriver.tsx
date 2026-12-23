"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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

type Jadwal = {
  id: string;
  asal: string;
  tujuan: string;
  berangkat: string;
  harga: number;
  kursi: number;
  status: string;
};

export default function RingkasanDriver() {
  const [pesanan, setPesanan] = useState<Pesanan[]>([]);
  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [hpDriver, setHpDriver] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [prosesId, setProsesId] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    setPesan("");
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const [resPesanan, resJadwal, resProfil] = await Promise.all([
      supabase.rpc("pesanan_masuk"),
      supabase.rpc("jadwal_saya"),
      session
        ? supabase
            .from("profiles")
            .select("phone")
            .eq("id", session.user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (resPesanan.error) setPesan(terjemahkan(resPesanan.error.message));
    else setPesanan((resPesanan.data ?? []) as Pesanan[]);

    if (resJadwal.error) setPesan(terjemahkan(resJadwal.error.message));
    else setJadwal((resJadwal.data ?? []) as Jadwal[]);

    setHpDriver(resProfil?.data?.phone ?? null);
    setMemuat(false);
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const jawab = async (id: string, setuju: boolean) => {
    if (prosesId) return;
    if (!setuju && !window.confirm("Tolak pesanan ini?")) return;
    setPesan("");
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
    await muat();
  };

  const menunggu = pesanan.filter((p) => p.status === "pending");
  const jadwalAktif = jadwal
    .filter((j) => j.status === "scheduled" && new Date(j.berangkat) > new Date())
    .sort((a, b) => new Date(a.berangkat).getTime() - new Date(b.berangkat).getTime());
  const jadwalTerdekat = jadwalAktif[0] ?? null;
  const estimasiPendapatan = pesanan
    .filter((p) => p.status === "approved" || p.status === "completed")
    .reduce((acc, p) => acc + Number(p.total || 0), 0);

  if (memuat) {
    return (
      <div className="mt-14 h-52 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-9" />
    );
  }

  return (
    <div className="mt-12 space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-9">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-xl font-bold">Ringkasan Driver</h3>
          <p className="text-sm text-slate-500">
            Pantau pesanan, jadwal terdekat, dan atur akunmu dari menu ⋮ di pojok kanan atas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/driver/buat-jadwal"
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600"
          >
            + Buat Jadwal
          </Link>
          <Link
            href="/driver/jadwal"
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Jadwal Saya
          </Link>
          <Link
            href="/driver/pesanan"
            className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            Pesanan Masuk
          </Link>
        </div>
      </div>

      {!hpDriver && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 md:flex-row md:items-center md:justify-between">
          <span>
            Nomor HP / WhatsApp kamu belum diisi. Tambahkan nomor supaya penumpang bisa menghubungimu saat pesanan disetujui.
          </span>
          <Link
            href="/pengaturan"
            className="shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-center text-xs font-bold text-white hover:bg-amber-700"
          >
            Atur Nomor HP
          </Link>
        </div>
      )}

      {pesan && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{pesan}</p>
      )}

      {/* 3 angka ringkasan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Menunggu Jawaban
          </p>
          <p className="mt-1 text-3xl font-extrabold text-orange-500">
            {menunggu.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Jadwal Aktif
          </p>
          <p className="mt-1 text-3xl font-extrabold text-blue-700">
            {jadwalAktif.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estimasi Pendapatan
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            Rp{estimasiPendapatan.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* Jadwal terdekat & Pesanan menunggu */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold">Jadwal Terdekat</h4>
            <Link href="/driver/jadwal" className="text-xs font-semibold text-blue-700 hover:underline">
              Lihat semua →
            </Link>
          </div>
          {jadwalTerdekat ? (
            <div className="space-y-1 text-sm">
              <p className="text-base font-bold text-slate-900">
                {jadwalTerdekat.asal} → {jadwalTerdekat.tujuan}
              </p>
              <p className="text-slate-600">
                {new Date(jadwalTerdekat.berangkat).toLocaleString("id-ID", {
                  timeZone: "Asia/Makassar",
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                WITA
              </p>
              <p className="pt-1 text-slate-700">
                <b>Rp{Number(jadwalTerdekat.harga).toLocaleString("id-ID")}</b> / kursi ·{" "}
                <b>{jadwalTerdekat.kursi}</b> kursi tersisa
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Belum ada jadwal mendatang. Klik <b>+ Buat Jadwal</b> untuk menambah keberangkatan.
            </p>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold">Pesanan Menunggu</h4>
            <Link href="/driver/pesanan" className="text-xs font-semibold text-blue-700 hover:underline">
              Lihat semua →
            </Link>
          </div>
          {menunggu.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada pesanan yang menunggu persetujuan.</p>
          ) : (
            <div className="space-y-3">
              {menunggu.slice(0, 2).map((p) => (
                <div
                  key={p.id}
                  className="space-y-1 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <p className="font-bold text-slate-900">
                    {p.penumpang} · {p.rute}
                  </p>
                  {p.kursi && <p className="text-slate-600">Kursi: {p.kursi}</p>}
                  {p.alamat && <p className="text-slate-600">Jemput: {p.alamat}</p>}
                  <p className="font-semibold text-orange-600">
                    Rp{Number(p.total).toLocaleString("id-ID")}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={prosesId === p.id}
                      onClick={() => jawab(p.id, true)}
                      className="flex-1 rounded-lg bg-blue-700 py-2 font-bold text-white disabled:opacity-50"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      disabled={prosesId === p.id}
                      onClick={() => jawab(p.id, false)}
                      className="flex-1 rounded-lg border border-red-500 py-2 font-bold text-red-600 disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
