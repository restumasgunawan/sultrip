"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Notif = {
  id: string; title: string; message: string; type: string;
  is_read: boolean; created_at: string;
};

export default function Notifikasi() {
  const [daftar, setDaftar] = useState<Notif[]>([]);
  const [pesan, setPesan] = useState("Memuat...");

  useEffect(() => {
    const muat = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setPesan("Kamu belum masuk.");
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, type, is_read, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return setPesan(pesanError(error));
      setDaftar(data);
      setPesan(data.length ? "" : "Belum ada notifikasi.");
      // Tandai sudah dibaca. Penanda "Baru" tetap tampil sampai halaman dibuka lagi.
      const baru = data.filter((n) => !n.is_read).map((n) => n.id);
      if (baru.length) await supabase.from("notifications").update({ is_read: true }).in("id", baru);
    };
    muat();
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-md space-y-4">
        <Link href="/masuk" className="text-sm text-blue-700">← Akun</Link>
        <h1 className="text-2xl font-bold">Notifikasi</h1>
        {pesan && <p className="text-sm">{pesan}</p>}
        {daftar.map((n) => (
          <div key={n.id} className="space-y-1 rounded-2xl bg-white p-5 text-sm shadow-sm">
            {!n.is_read && <span className="text-xs font-bold text-orange-500">Baru</span>}
            <b className="block">{n.title}</b>
            <p>{n.message}</p>
            <p className="text-xs text-slate-500">
              {new Date(n.created_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar" })} WITA
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
