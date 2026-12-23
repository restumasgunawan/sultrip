"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import MenuAkun from "@/components/MenuAkun";
import JadwalDriver from "@/components/JadwalDriver";

export default function HalamanJadwalSaya() {
  const [status, setStatus] = useState<"memuat" | "keluar" | "bukan_driver" | "ok">("memuat");

  useEffect(() => {
    const cek = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return setStatus("keluar");

      const { data: profil } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .maybeSingle();

      setStatus(profil?.role === "driver" ? "ok" : "bukan_driver");
    };
    cek();
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="flex items-center justify-between gap-2 px-4 py-4 md:px-16 md:py-5">
        <Link href="/" className="text-2xl font-black tracking-tight text-blue-700 md:text-3xl">
          SULTRIP<span className="text-orange-500">.</span>
        </Link>
        <MenuAkun />
      </nav>

      <div className="mx-auto max-w-md space-y-4 px-4 pb-12">
        <Link href="/" className="text-sm font-medium text-blue-700 hover:underline">
          ← Beranda
        </Link>
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xl md:p-8">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Jadwal Saya</h1>
            {status === "ok" && (
              <Link
                href="/driver/buat-jadwal"
                className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white hover:bg-orange-600"
              >
                + Buat
              </Link>
            )}
          </div>

          {status === "memuat" && <p className="text-sm text-slate-500">Memuat...</p>}
          {status === "keluar" && (
            <div className="space-y-3 text-sm">
              <p className="text-red-600">Kamu belum masuk.</p>
              <Link
                href="/masuk?next=/driver/jadwal"
                className="block rounded-xl bg-blue-700 p-3 text-center font-bold text-white"
              >
                Masuk
              </Link>
            </div>
          )}
          {status === "bukan_driver" && (
            <p className="text-sm text-red-600">
              Halaman ini hanya tersedia untuk driver yang sudah disetujui.
            </p>
          )}
          {status === "ok" && <JadwalDriver mode="daftar" />}
        </div>
      </div>
    </main>
  );
}
