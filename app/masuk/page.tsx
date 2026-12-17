"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

function FormMasuk() {
  const router = useRouter();
  const tujuanAsal = useSearchParams().get("lanjut");
  // Hanya terima alamat halaman pemesanan, supaya tidak bisa diarahkan ke situs lain
  const lanjut = tujuanAsal?.startsWith("/pesan?") ? tujuanAsal : null;
  const [peran, setPeran] = useState<"Penumpang" | "Driver" | null>(
    lanjut ? "Penumpang" : null
  );
  const [daftar, setDaftar] = useState(false);
  const [akun, setAkun] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAkun(session?.user.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    const { data, error } = daftar
      ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: String(form.get("nama")) } },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) return setPesan(pesanError(error));
    if (!data.session) return setPesan("Cek email untuk konfirmasi, lalu masuk.");
    router.push(lanjut ?? (peran === "Driver" ? "/driver" : "/"));
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";
  const tombol = "block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white";
  const tombol2 = "block w-full rounded-xl bg-orange-500 p-4 text-center font-bold text-white";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>

        {akun ? (
          <>
            <p>Kamu sudah masuk sebagai <b>{akun}</b></p>
            <Link href={lanjut ?? "/"} className={tombol}>
              {lanjut ? "Lanjutkan pemesanan" : "Lanjut sebagai Penumpang"}
            </Link>
            <Link href="/driver" className={tombol2}>Lanjut sebagai Driver</Link>
            <Link href="/profil" className="block text-sm text-blue-700">Profil saya</Link>
            <Link href="/notifikasi" className="block text-sm text-blue-700">Notifikasi</Link>
            <button onClick={() => supabase.auth.signOut()} className="text-sm text-red-600">
              Keluar
            </button>
          </>
        ) : !peran ? (
          <>
            <h1 className="text-2xl font-bold">Masuk sebagai</h1>
            <button onClick={() => setPeran("Penumpang")} className={tombol}>Penumpang</button>
            <button onClick={() => setPeran("Driver")} className={tombol2}>Driver</button>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">{daftar ? "Daftar" : "Masuk"} {peran}</h1>
            <form onSubmit={kirim} className="space-y-4">
              {daftar && <input name="nama" placeholder="Nama lengkap" required className={input} />}
              <input name="email" type="email" placeholder="Email" required className={input} />
              <input name="password" type="password" placeholder="Password (min. 8 karakter)" minLength={8} required className={input} />
              <button className={tombol}>{daftar ? "Daftar" : "Masuk"}</button>
            </form>
            {pesan && <p className="text-sm text-red-600">{pesan}</p>}
            {!daftar && <Link href="/lupa-password" className="block text-sm text-blue-700">Lupa password?</Link>}
            <button onClick={() => { setDaftar(!daftar); setPesan(""); }} className="block text-sm text-blue-700">
              {daftar ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
            </button>
            <button onClick={() => { setPeran(null); setPesan(""); }} className="block text-sm text-slate-500">
              Ganti pilihan
            </button>
          </>
        )}
      </div>
    </main>
  );
}
export default function Masuk() {
  return (
    <Suspense fallback={<div className="p-10">Memuat...</div>}>
      <FormMasuk />
    </Suspense>
  );
}
