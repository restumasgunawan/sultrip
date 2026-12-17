"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Status = "memuat" | "tamu" | "penumpang" | "driver";

export default function MenuAkun() {
  const [status, setStatus] = useState<Status>("memuat");

  useEffect(() => {
    // setTimeout menghindari pemanggilan Supabase langsung di dalam callback auth
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(async () => {
        if (!session) {
          setStatus("tamu");
          return;
        }
        const { data: profil } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .maybeSingle();
        setStatus(profil?.role === "driver" ? "driver" : "penumpang");
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (status === "memuat") {
    return <div className="h-12 w-44" aria-hidden />;
  }

  if (status === "tamu") {
    return (
      <Link
        href="/masuk"
        className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold md:px-6 md:py-3 text-white hover:bg-blue-800"
      >
        Masuk
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {status === "driver" ? (
        <Link href="/driver" className="px-2 py-2 text-xs md:px-3 md:py-3 md:text-sm font-semibold text-blue-700">
          Dasbor Driver
        </Link>
      ) : (
        <Link href="/pesanan" className="px-2 py-2 text-xs md:px-3 md:py-3 md:text-sm font-semibold text-blue-700">
          Pesanan Saya
        </Link>
      )}
      <button
        type="button"
        onClick={() => supabase.auth.signOut()}
        className="px-2 py-2 text-xs md:px-3 md:py-3 md:text-sm font-semibold text-red-600"
      >
        Keluar
      </button>
    </div>
  );
}
