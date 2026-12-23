import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 text-center shadow-xl">
        <p className="text-5xl font-black text-blue-700">404</p>
        <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
        <p className="text-sm text-slate-500">
          Tautan yang kamu buka mungkin salah atau halaman sudah dipindahkan.
        </p>
        <Link
          href="/"
          className="mt-2 block w-full rounded-xl bg-blue-700 p-4 font-bold text-white hover:bg-blue-800"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
