"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

type Perjalanan = {
  id: string;
  sopir: string;
  kendaraan: string;
  warna: string;
  berangkat: string;
  harga: number;
  kursi: number;
};

function validTanggal(tgl: string | null): boolean {
  if (!tgl || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return false;
  const d = new Date(`${tgl}T00:00:00+08:00`);
  return !Number.isNaN(d.getTime());
}

function formatTanggalIndo(tgl: string): string {
  return new Date(`${tgl}T00:00:00+08:00`).toLocaleDateString("id-ID", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function tanggalWitaDariIso(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

function Hasil() {
  const params = useSearchParams();
  const asal = params.get("asal")?.trim() ?? "";
  const tujuan = params.get("tujuan")?.trim() ?? "";
  const tanggal = params.get("tanggal")?.trim() ?? "";
  const [daftar, setDaftar] = useState<Perjalanan[] | null>(null);
  const [pesan, setPesan] = useState("");

  const paramValid = Boolean(asal && tujuan && validTanggal(tanggal));

  useEffect(() => {
    if (!paramValid) {
      setDaftar([]);
      setPesan("Data pencarian tidak lengkap atau format tanggal tidak valid.");
      return;
    }

    setPesan("");
    setDaftar(null);
    supabase
      .rpc("cari_perjalanan", {
        p_asal: asal,
        p_tujuan: tujuan,
        p_tanggal: tanggal,
      })
      .then(({ data, error }) => {
        if (error) setPesan(terjemahkan(error.message));
        else setDaftar((data ?? []) as Perjalanan[]);
      });
  }, [asal, tujuan, tanggal, paramValid]);

  // U11: bawa kembali parameter pencarian ke beranda
  const tautanUbah =
    asal || tujuan || tanggal
      ? `/?asal=${encodeURIComponent(asal)}&tujuan=${encodeURIComponent(tujuan)}&tanggal=${encodeURIComponent(tanggal)}`
      : "/";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-16">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href={tautanUbah} className="text-sm font-medium text-blue-700 hover:underline">
          ← Ubah pencarian
        </Link>

        {/* U10: jangan tampilkan judul kosong */}
        {paramValid ? (
          <>
            <h1 className="break-words text-xl font-bold md:text-2xl">
              {asal} → {tujuan}
            </h1>
            <p className="text-sm text-slate-500">
              Tanggal pilihan: {formatTanggalIndo(tanggal)}
            </p>
          </>
        ) : (
          <h1 className="text-xl font-bold md:text-2xl">Pencarian Perjalanan</h1>
        )}

        {pesan && (
          <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>{pesan}</p>
            <Link
              href={tautanUbah}
              className="inline-block rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              Kembali ke Formulir Pencarian
            </Link>
          </div>
        )}

        {!pesan && daftar === null && <p>Mencari perjalanan...</p>}
        {!pesan && daftar?.length === 0 && (
          <div className="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm">
            Belum ada perjalanan untuk rute ini dalam rentang 7 hari dari tanggal pilihanmu.
          </div>
        )}

        {!pesan &&
          daftar?.map((p) => {
            const tglTrip = tanggalWitaDariIso(p.berangkat);
            const bedaTanggal = tglTrip !== tanggal;

            return (
              <div key={p.id} className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-lg">{p.sopir}</b>
                  {bedaTanggal && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                      Tanggal berbeda
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500">
                  {p.kendaraan}
                  {p.warna ? ` · ${p.warna}` : ""}
                </p>
                <p className="mt-3 text-sm">
                  Berangkat{" "}
                  <b>
                    {new Date(p.berangkat).toLocaleString("id-ID", {
                      timeZone: "Asia/Makassar",
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    WITA
                  </b>{" "}
                  · {p.kursi} kursi tersisa
                </p>
                <p className="mt-2 text-xl font-bold text-orange-500">
                  Rp{Number(p.harga).toLocaleString("id-ID")}{" "}
                  <span className="text-sm font-normal text-slate-500">
                    / penumpang
                  </span>
                </p>
                <Link
                  href={`/pesan?id=${p.id}`}
                  className="mt-4 block rounded-xl bg-blue-700 px-6 py-3 text-center font-semibold text-white hover:bg-blue-800"
                >
                  Pilih Kursi
                </Link>
              </div>
            );
          })}
      </div>
    </main>
  );
}

export default function Pencarian() {
  return (
    <Suspense fallback={<div className="p-10">Memuat...</div>}>
      <Hasil />
    </Suspense>
  );
}