"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

export default function LupaPassword() {
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState(false);
  const [proses, setProses] = useState(false);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setGalat(false);
    setProses(true);
    const email = String(new FormData(e.currentTarget).get("email"));

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    setProses(false);
    if (error) {
      setGalat(true);
      return setPesan(terjemahkan(error.message));
    }
    // Pesan sama untuk email terdaftar maupun tidak, supaya tidak bisa dipakai untuk menebak akun
    setPesan("Jika email terdaftar, link untuk membuat password baru sudah dikirim. Cek juga folder spam.");
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto mt-6 md:mt-10 max-w-md space-y-4 rounded-3xl bg-white p-5 md:p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Kembali ke masuk</Link>
        <h1 className="text-2xl font-bold">Lupa Password</h1>
        <p className="text-sm text-slate-500">Masukkan email akunmu. Kami akan kirim link untuk membuat password baru.</p>
        <form onSubmit={kirim} className="space-y-4">
          <input name="email" type="email" placeholder="Email" required className={input} />
          <button disabled={proses} className="w-full rounded-xl bg-blue-700 p-4 font-bold text-white disabled:opacity-50">
            {proses ? "Mengirim..." : "Kirim link reset"}
          </button>
        </form>
        {pesan && <p className={`text-sm ${galat ? "text-red-600" : "text-green-700"}`}>{pesan}</p>}
      </div>
    </main>
  );
}
