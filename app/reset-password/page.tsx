"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

export default function ResetPassword() {
  // Link dari email membawa sesi pemulihan. Tanpa itu, password tidak bisa diganti.
  const [siap, setSiap] = useState<boolean | null>(null);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "INITIAL_SESSION" && session)) {
        setSiap(true);
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setSiap(true);
      else setTimeout(() => setSiap((s) => (s === null ? false : s)), 1500);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setGalat(false);
    const form = new FormData(e.currentTarget);
    const baru = String(form.get("password"));
    const ulang = String(form.get("ulang"));

    if (baru !== ulang) {
      setGalat(true);
      return setPesan("Password dan ulangi password tidak sama.");
    }

    setProses(true);
    const { error } = await supabase.auth.updateUser({ password: baru });
    setProses(false);

    if (error) {
      setGalat(true);
      return setPesan(terjemahkan(error.message));
    }
    await supabase.auth.signOut();
    setSelesai(true);
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto mt-6 md:mt-10 max-w-md space-y-4 rounded-3xl bg-white p-5 md:p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Kembali ke masuk</Link>
        <h1 className="text-2xl font-bold">Password Baru</h1>

        {selesai ? (
          <>
            <p className="text-sm text-green-700">Password kamu sudah diganti. Silakan masuk dengan password baru.</p>
            <Link href="/masuk" className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white">
              Masuk
            </Link>
          </>
        ) : siap === false ? (
          <p className="text-sm text-red-600">
            Link tidak valid atau sudah kedaluwarsa. Minta link baru di halaman lupa password.
          </p>
        ) : siap === true ? (
          <form onSubmit={kirim} className="space-y-4">
            <input name="password" type="password" placeholder="Password baru (min. 8 karakter)" minLength={8} required className={input} />
            <input name="ulang" type="password" placeholder="Ulangi password baru" minLength={8} required className={input} />
            <button disabled={proses} className="w-full rounded-xl bg-blue-700 p-4 font-bold text-white disabled:opacity-50">
              {proses ? "Menyimpan..." : "Simpan password baru"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-slate-500">Memeriksa link...</p>
        )}

        {pesan && <p className={`text-sm ${galat ? "text-red-600" : "text-green-700"}`}>{pesan}</p>}
      </div>
    </main>
  );
}
