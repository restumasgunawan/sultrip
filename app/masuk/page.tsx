"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Masuk() {
  const [daftar, setDaftar] = useState(false);
  const [akun, setAkun] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAkun(session?.user.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setProses(true);

    const data = new FormData(e.currentTarget);
    const email = String(data.get("email"));
    const password = String(data.get("password"));

    const { error } = daftar
      ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: String(data.get("nama")) } },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) setPesan(error.message);
    setProses(false);
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";
  const tombol = "w-full rounded-xl bg-blue-700 p-4 font-bold text-white";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>

        {akun ? (
          <>
            <p>Kamu sudah masuk sebagai <b>{akun}</b></p>
            <button onClick={() => supabase.auth.signOut()} className={tombol}>
              Keluar
            </button>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">
              {daftar ? "Daftar Akun" : "Masuk"}
            </h1>
            <form onSubmit={kirim} className="space-y-4">
              {daftar && (
                <input name="nama" placeholder="Nama lengkap" required className={input} />
              )}
              <input name="email" type="email" placeholder="Email" required className={input} />
              <input name="password" type="password" placeholder="Password (min. 8 karakter)" minLength={8} required className={input} />
              <button disabled={proses} className={tombol}>
                {proses ? "Memproses..." : daftar ? "Daftar" : "Masuk"}
              </button>
            </form>
            {pesan && <p className="text-sm text-red-600">{pesan}</p>}
            <button
              onClick={() => { setDaftar(!daftar); setPesan(""); }}
              className="text-sm text-blue-700"
            >
              {daftar ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}