"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export type StatusAkun = "memuat" | "tamu" | "penumpang" | "driver";

export default function MenuAkun({
  onStatusChange,
}: {
  onStatusChange?: (status: StatusAkun) => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusAkun>("memuat");
  const [buka, setBuka] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const perbarui = (baru: StatusAkun) => {
      setStatus(baru);
      onStatusChange?.(baru);
    };

    // setTimeout menghindari pemanggilan Supabase langsung di dalam callback auth
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(async () => {
        if (!session) {
          perbarui("tamu");
          return;
        }
        const { data: profil } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .maybeSingle();
        perbarui(profil?.role === "driver" ? "driver" : "penumpang");
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [onStatusChange]);

  useEffect(() => {
    if (!buka) return;
    const klikLuar = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setBuka(false);
      }
    };
    const tekanEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBuka(false);
    };
    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", tekanEsc);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", tekanEsc);
    };
  }, [buka]);

  const keluar = async () => {
    setBuka(false);
    await supabase.auth.signOut();
    router.push("/");
  };

  if (status === "memuat") {
    return <div className="h-10 w-24" aria-hidden />;
  }

  const itemKelas =
    "block w-full rounded-xl px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-blue-700";

  // U2: tamu juga punya menu ⋮ di HP agar Cara Kerja, Tentang Kami, dan Bantuan tetap bisa diakses
  if (status === "tamu") {
    return (
      <div ref={menuRef} className="relative flex items-center gap-2">
        <Link
          href="/masuk"
          className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 md:px-6 md:py-3"
        >
          Masuk
        </Link>

        <button
          type="button"
          aria-label="Buka menu navigasi"
          aria-expanded={buka}
          onClick={() => setBuka((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl font-bold text-slate-700 shadow-sm transition hover:bg-slate-100 md:hidden"
        >
          ⋮
        </button>

        {buka && (
          <div
            role="menu"
            className="absolute right-0 top-12 z-50 w-52 space-y-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl md:hidden"
          >
            <Link href="/#cara-kerja" onClick={() => setBuka(false)} className={itemKelas}>
              Cara Kerja
            </Link>
            <Link href="/#tentang" onClick={() => setBuka(false)} className={itemKelas}>
              Tentang Kami
            </Link>
            <Link href="/#bantuan" onClick={() => setBuka(false)} className={itemKelas}>
              Bantuan
            </Link>
            <div className="my-1 border-t border-slate-100" />
            <Link href="/syarat" onClick={() => setBuka(false)} className={itemKelas}>
              Syarat Layanan
            </Link>
            <Link href="/privasi" onClick={() => setBuka(false)} className={itemKelas}>
              Kebijakan Privasi
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={menuRef} className="relative flex items-center gap-2">
      <Link
        href={status === "driver" ? "/driver/pesanan" : "/pesanan"}
        className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 md:block"
      >
        {status === "driver" ? "Pesanan Masuk" : "Pesanan Saya"}
      </Link>

      <button
        type="button"
        aria-label="Buka menu navigasi"
        aria-expanded={buka}
        onClick={() => setBuka((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl font-bold text-slate-700 shadow-sm transition hover:bg-slate-100"
      >
        ⋮
      </button>

      {buka && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-56 space-y-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            {status === "driver" ? "Menu Driver" : "Menu Akun"}
          </p>

          <Link href="/" onClick={() => setBuka(false)} className={itemKelas}>
            Beranda
          </Link>

          {status === "driver" ? (
            <>
              <Link href="/driver/pesanan" onClick={() => setBuka(false)} className={itemKelas}>
                Pesanan Masuk
              </Link>
              <Link href="/driver/jadwal" onClick={() => setBuka(false)} className={itemKelas}>
                Jadwal Saya
              </Link>
              <Link href="/driver/buat-jadwal" onClick={() => setBuka(false)} className={itemKelas}>
                Buat Jadwal Baru
              </Link>
              <Link href="/driver" onClick={() => setBuka(false)} className={itemKelas}>
                Dasbor Driver Lengkap
              </Link>
            </>
          ) : (
            <>
              <Link href="/pesanan" onClick={() => setBuka(false)} className={itemKelas}>
                Pesanan Saya
              </Link>
              <Link href="/#cara-kerja" onClick={() => setBuka(false)} className={itemKelas}>
                Cara Kerja
              </Link>
              <Link href="/#tentang" onClick={() => setBuka(false)} className={itemKelas}>
                Tentang Kami
              </Link>
              <Link href="/#bantuan" onClick={() => setBuka(false)} className={itemKelas}>
                Bantuan
              </Link>
            </>
          )}

          <div className="my-1 border-t border-slate-100" />

          <Link href="/pengaturan" onClick={() => setBuka(false)} className={itemKelas}>
            Pengaturan Akun
          </Link>
          <Link href="/syarat" onClick={() => setBuka(false)} className={itemKelas}>
            Syarat Layanan
          </Link>
          <Link href="/privasi" onClick={() => setBuka(false)} className={itemKelas}>
            Kebijakan Privasi
          </Link>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            onClick={keluar}
            className="block w-full rounded-xl px-4 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
