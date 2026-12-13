
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function HasilPencarian() {
  const searchParams = useSearchParams();

  const asal = searchParams.get("asal");
  const tujuan = searchParams.get("tujuan");
  const tanggal = searchParams.get("tanggal");

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-16">
      <div className="mx-auto max-w-5xl">

        <h1 className="text-3xl font-bold text-blue-700">
          SULTRIP.
        </h1>

        <h2 className="mt-10 text-2xl font-bold">
          Hasil Pencarian Perjalanan
        </h2>

        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">
            Lokasi Penjemputan
          </p>
          <p className="mt-1 font-bold">{asal}</p>

          <p className="mt-5 text-sm text-slate-500">
            Kota Tujuan
          </p>
          <p className="mt-1 font-bold">{tujuan}</p>

          <p className="mt-5 text-sm text-slate-500">
            Tanggal Keberangkatan
          </p>
          <p className="mt-1 font-bold">{tanggal}</p>
        </div>

        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <h3 className="text-lg font-bold">
            Belum Ada Perjalanan
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            Kami sedang menyiapkan daftar sopir travel
            yang tersedia untuk rute perjalanan ini.
          </p>
        </div>

        <button
          onClick={() => window.history.back()}
          className="mt-8 rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
        >
          Kembali
        </button>

      </div>
    </main>
  );
}

export default function Pencarian() {
  return (
    <Suspense fallback={<div className="p-10">Memuat hasil pencarian...</div>}>
      <HasilPencarian />
    </Suspense>
  );
}
