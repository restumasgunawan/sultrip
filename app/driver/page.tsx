"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Driver() {
  const [status, setStatus] = useState("Memuat...");

  useEffect(() => {
    const cek = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setStatus("Kamu belum masuk.");

      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (error) return setStatus(error.message);
      setStatus(
        data.role === "driver"
          ? "Akun driver kamu sudah aktif."
          : "Kamu belum terdaftar sebagai driver."
      );
    };
    cek();
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Kembali</Link>
        <h1 className="text-2xl font-bold">Halaman Driver</h1>
        <p>{status}</p>
      </div>
    </main>
  );
}