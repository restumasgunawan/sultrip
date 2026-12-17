"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

export default function LupaPassword() {
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setProses(true);
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setProses(false);
    setPesan(error ? pesanError(error) : "Kalau email itu terdaftar, tautan reset sudah dikirim. Cek kotak masuk dan folder spam.");
  };

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Masuk</Link>
        <h1 className="text-2xl font-bold">Lupa Password</h1>
        <form onSubmit={kirim} className="space-y-4">
          <input name="email" type="email" placeholder="Email" required className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm" />
          <button disabled={proses} className="w-full rounded-xl bg-blue-700 p-4 font-bold text-white disabled:opacity-50">
            {proses ? "Mengirim..." : "Kirim tautan reset"}
          </button>
        </form>
        {pesan && <p className="text-sm">{pesan}</p>}
      </div>
    </main>
  );
}
