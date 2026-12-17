"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Lokasi = { name: string; province: string };
type Props = { name: string; label: string; placeholder: string };

export default function LocationInput({ name, label, placeholder }: Props) {
  const [daftar, setDaftar] = useState<Lokasi[]>([]);
  const [teks, setTeks] = useState("");
  const [buka, setBuka] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase
      .from("locations")
      .select("name, province")
      .order("name")
      .then(({ data }) => setDaftar(data ?? []));
  }, []);

  useEffect(() => {
    const valid = daftar.some((l) => l.name === teks);
    inputRef.current?.setCustomValidity(valid ? "" : "Pilih lokasi dari daftar");
  }, [teks, daftar]);

  const hasil = daftar.filter((l) =>
    l.name.toLowerCase().startsWith(teks.toLowerCase())
  );

  const ubah = (nilai: string) => {
    const cocok = daftar.find((l) => l.name.toLowerCase() === nilai.toLowerCase());
    setTeks(cocok ? cocok.name : nilai);
    setBuka(true);
  };

  return (
    <div className="relative">
      <label className="mb-2 block text-sm font-semibold">{label}</label>
      <input
        ref={inputRef}
        name={name}
        value={teks}
        placeholder={placeholder}
        autoComplete="off"
        required
        onChange={(e) => ubah(e.target.value)}
        onFocus={() => setBuka(true)}
        onBlur={() => setBuka(false)}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base md:text-sm outline-none focus:border-blue-600"
      />
      {buka && hasil.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {hasil.map((l) => (
            <li
              key={`${l.name}-${l.province}`}
              onMouseDown={(e) => {
                e.preventDefault();
                setTeks(l.name);
                setBuka(false);
              }}
              className="cursor-pointer px-4 py-3 text-sm hover:bg-blue-50"
            >
              <b>{l.name}</b>
              <span className="block text-xs text-slate-500">{l.province}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}