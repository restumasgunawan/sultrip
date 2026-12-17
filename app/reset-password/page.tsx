"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

export default function ResetPassword() {
  const [status, setStatus] = useState<"memuat" | "siap" | "tidakValid" | "selesai">("memuat");
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    // getSession menunggu sampai tautan dari email selesai dibaca
    supabase.auth.getSession().then(({ data }) => {
      setStatus(data.session ? "siap" : "tidakValid");
    });
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== f.get("ulang")) return setPesan("Kedua password tidak sama.");
    setProses(true);
    const { error } = await supabase.auth.updateUser({ password });
    setProses(false);
    if (error) {
      return setPesan(error.code === "same_password" ? "Password baru harus berbeda dari yang lama." : pesanError(error));
    }
    setStatus("selesai");
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <h1 className="text-2xl font-bold">Password Baru</h1>
        {status === "memuat" && <p>Memuat...</p>}
        {status === "tidakValid" && (
          <p>Tautan tidak berlaku atau sudah kedaluwarsa. <Link href="/lupa-password" className="text-blue-700 underline">Minta tautan baru</Link></p>
        )}
        {status === "siap" && (
          <form onSubmit={kirim} className="space-y-4">
            <input name="password" type="password" minLength={8} required placeholder="Password baru (min. 8 karakter)" className={input} />
            <input name="ulang" type="password" minLength={8} required placeholder="Ulangi password baru" className={input} />
            <button disabled={proses} className="w-full rounded-xl bg-blue-700 p-4 font-bold text-white disabled:opacity-50">
              {proses ? "Menyimpan..." : "Simpan password"}
            </button>
          </form>
        )}
        {status === "selesai" && (
          <p>Password sudah diganti. <Link href="/masuk" className="text-blue-700 underline">Lanjutkan</Link></p>
        )}
        {pesan && <p className="text-sm text-red-600">{pesan}</p>}
      </div>
    </main>
  );
}
