"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 text-center shadow-xl">
        <h1 className="text-2xl font-bold text-slate-900">Terjadi gangguan</h1>
        <p className="text-sm text-slate-500">
          Halaman gagal dimuat. Silakan coba lagi atau kembali ke beranda.
        </p>
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white hover:bg-orange-600"
          >
            Coba Lagi
          </button>
          <Link
            href="/"
            className="block w-full rounded-xl border border-slate-300 p-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
