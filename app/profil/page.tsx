"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pesanError } from "@/lib/pesanError";

type Profil = {
  full_name: string | null; phone: string | null;
  gender: string | null; birth_date: string | null;
};

export default function HalamanProfil() {
  const [id, setId] = useState("");
  const [profil, setProfil] = useState<Profil | null>(null);
  const [status, setStatus] = useState("Memuat...");
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    const muat = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setStatus("Kamu belum masuk.");
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone, gender, birth_date")
        .eq("id", session.user.id)
        .single();
      if (error) return setStatus(pesanError(error));
      setId(session.user.id);
      setProfil(data);
      setStatus("");
    };
    muat();
  }, []);

  const simpan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesan("");
    const f = new FormData(e.currentTarget);
    const isi = (nama: string) => String(f.get(nama) ?? "").trim() || null;
    if (!isi("full_name")) return setPesan("Nama wajib diisi.");
    setProses(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: isi("full_name"),
        phone: isi("phone"),
        gender: isi("gender"),
        birth_date: isi("birth_date"),
      })
      .eq("id", id);
    setProses(false);
    setPesan(error ? pesanError(error) : "Profil tersimpan.");
  };

  const input = "mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto mt-10 max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <Link href="/masuk" className="text-sm text-blue-700">← Akun</Link>
        <h1 className="text-2xl font-bold">Profil Saya</h1>
        {status && <p>{status}</p>}
        {profil && (
          <form onSubmit={simpan} className="space-y-3 text-sm font-semibold">
            <label className="block">
              Nama lengkap
              <input name="full_name" required defaultValue={profil.full_name ?? ""} className={input} />
            </label>
            <label className="block">
              Nomor HP
              <input name="phone" type="tel" defaultValue={profil.phone ?? ""} className={input} />
            </label>
            <label className="block">
              Jenis kelamin
              <select name="gender" defaultValue={profil.gender ?? ""} className={input}>
                <option value="">Belum diisi</option>
                <option>Laki-laki</option>
                <option>Perempuan</option>
              </select>
            </label>
            <label className="block">
              Tanggal lahir
              <input name="birth_date" type="date" defaultValue={profil.birth_date ?? ""} className={input} />
            </label>
            <button disabled={proses} className="w-full rounded-xl bg-orange-500 p-4 font-bold text-white disabled:opacity-50">
              {proses ? "Menyimpan..." : "Simpan"}
            </button>
          </form>
        )}
        {pesan && <p className="text-sm text-blue-700">{pesan}</p>}
      </div>
    </main>
  );
}
