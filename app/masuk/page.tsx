"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";

// Ambil tujuan setelah masuk dari ?next=. Hanya alamat di dalam website yang diizinkan.
function ambilTujuan(): string | null {
  const p = new URLSearchParams(window.location.search).get("next");
  return p && p.startsWith("/") && !p.startsWith("//") ? p : null;
}

export default function Masuk() {
  const router = useRouter();
  const [peran, setPeran] = useState<"Penumpang" | "Driver" | null>(null);
  const [daftar, setDaftar] = useState(false);
  const [akun, setAkun] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const [sedangProses, setSedangProses] = useState(false);
  const [tujuanKembali, setTujuanKembali] = useState<string | null>(null);

  useEffect(() => {
    const tujuan = ambilTujuan();
    setTujuanKembali(tujuan);
    if (tujuan?.startsWith("/pesan")) {
      setPeran("Penumpang");
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAkun(session?.user.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sedangProses) return;
    setPesan("");
    setSedangProses(true);

    try {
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

      if (error) return setPesan(terjemahkan(error.message));
      if (!data.session) return setPesan("Cek email untuk konfirmasi, lalu masuk.");
      router.push(ambilTujuan() ?? (peran === "Driver" ? "/driver" : "/"));
    } finally {
      setSedangProses(false);
    }
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm";
  const tombol = "block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white disabled:opacity-60";
  const tombol2 = "block w-full rounded-xl bg-orange-500 p-4 text-center font-bold text-white";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto mt-6 md:mt-10 max-w-md space-y-4 rounded-3xl bg-white p-5 md:p-8 shadow-xl">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>

        {tujuanKembali?.startsWith("/pesan") && !akun && (
          <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
            Setelah masuk, kamu akan langsung kembali ke halaman pilih kursi untuk melanjutkan pemesanan.
          </p>
        )}

        {akun ? (
          <>
            <p>Kamu sudah masuk sebagai <b>{akun}</b></p>
            <button onClick={() => router.push(ambilTujuan() ?? "/")} className={tombol}>
              {tujuanKembali?.startsWith("/pesan")
                ? "Lanjutkan Pemesanan"
                : "Lanjut sebagai Penumpang"}
            </button>
            <Link href="/driver" className={tombol2}>Lanjut sebagai Driver</Link>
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
              <button disabled={sedangProses} className={tombol}>
                {sedangProses ? "Memproses..." : daftar ? "Daftar" : "Masuk"}
              </button>
            </form>
            {pesan && <p className="text-sm text-red-600">{pesan}</p>}
            {!daftar && (
              <Link href="/lupa-password" className="block text-sm text-blue-700">Lupa password?</Link>
            )}
            <button
              onClick={() => { setDaftar(!daftar); setPesan(""); }}
              className="block text-sm text-blue-700"
            >
              {daftar ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
            </button>
            <button
              onClick={() => { setPeran(null); setPesan(""); }}
              className="block text-sm text-slate-500"
            >
              Ganti pilihan
            </button>
          </>
        )}
      </div>
    </main>
  );
}
