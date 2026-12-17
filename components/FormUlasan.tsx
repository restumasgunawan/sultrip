"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

export default function FormUlasan({ bookingId, selesai }: { bookingId: string; selesai: () => void }) {
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    setProses(true);
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.rpc("beri_ulasan", {
      p_booking: bookingId,
      p_rating: Number(f.get("rating")),
      p_komentar: f.get("komentar"),
    });
    setProses(false);
    if (error) return setPesan(pesanError(error));
    selesai();
  };

  const input = "w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm";

  return (
    <form onSubmit={kirim} className="space-y-2 pt-2">
      <select name="rating" required defaultValue="" className={input}>
        <option value="" disabled>Beri rating sopir</option>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
        ))}
      </select>
      <textarea name="komentar" maxLength={500} placeholder="Ulasan (boleh dikosongkan)" className={input} />
      <button disabled={proses} className="w-full rounded-xl bg-blue-700 p-3 font-bold text-white disabled:opacity-50">
        {proses ? "Mengirim..." : "Kirim ulasan"}
      </button>
      {pesan && <p className="text-red-600">{pesan}</p>}
    </form>
  );
}
