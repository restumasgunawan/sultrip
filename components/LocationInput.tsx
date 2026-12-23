"use client";

import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Lokasi = { name: string; province: string };
type Props = {
  name: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
};

export default function LocationInput({
  name,
  label,
  placeholder,
  defaultValue = "",
}: Props) {
  const inputId = useId();
  const [daftar, setDaftar] = useState<Lokasi[]>([]);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [teks, setTeks] = useState(defaultValue);
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultValue) setTeks(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    supabase
      .from("locations")
      .select("name, province")
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          setGagalMuat(true);
          return;
        }
        setDaftar(data ?? []);
      });
  }, []);

  useEffect(() => {
    const valid = daftar.some((l) => l.name === teks);
    inputRef.current?.setCustomValidity(
      gagalMuat
        ? "Daftar kota gagal dimuat"
        : valid
        ? ""
        : "Pilih lokasi dari daftar"
    );
  }, [teks, daftar, gagalMuat]);

  // U12: cari berdasarkan bagian kata (tidak hanya huruf awal) & provinsi
  const query = teks.trim().toLowerCase();
  const hasil = daftar.filter(
    (l) =>
      !query ||
      l.name.toLowerCase().includes(query) ||
      l.province.toLowerCase().includes(query)
  );

  const ubah = (nilai: string) => {
    const cocok = daftar.find(
      (l) => l.name.toLowerCase() === nilai.trim().toLowerCase()
    );
    setTeks(cocok ? cocok.name : nilai);
    setAktif(0);
    setBuka(true);
  };

  const pilihItem = (namaLokasi: string) => {
    setTeks(namaLokasi);
    setBuka(false);
    setAktif(-1);
  };

  const tekanTombol = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!buka || hasil.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktif((i) => (i + 1) % hasil.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktif((i) => (i <= 0 ? hasil.length - 1 : i - 1));
    } else if (e.key === "Enter" && aktif >= 0 && aktif < hasil.length) {
      e.preventDefault();
      pilihItem(hasil[aktif].name);
    } else if (e.key === "Escape") {
      setBuka(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={inputId} className="mb-2 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={inputId}
        ref={inputRef}
        name={name}
        value={teks}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={buka && hasil.length > 0}
        aria-autocomplete="list"
        required
        onChange={(e) => ubah(e.target.value)}
        onFocus={() => setBuka(true)}
        onBlur={() => setBuka(false)}
        onKeyDown={tekanTombol}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base outline-none focus:border-blue-600 md:text-sm"
      />
      {gagalMuat && (
        <p className="mt-1 text-xs text-red-600">
          Daftar kota gagal dimuat. Periksa koneksi lalu muat ulang halaman.
        </p>
      )}
      {buka && hasil.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          {hasil.map((l, idx) => (
            <li
              key={`${l.name}-${l.province}`}
              role="option"
              aria-selected={idx === aktif}
              onMouseDown={(e) => {
                e.preventDefault();
                pilihItem(l.name);
              }}
              className={`cursor-pointer px-4 py-3 text-sm ${
                idx === aktif ? "bg-blue-100" : "hover:bg-blue-50"
              }`}
            >
              <b>{l.name}</b>
              <span className="block text-xs text-slate-500">{l.province}</span>
            </li>
          ))}
        </ul>
      )}
      {buka && !gagalMuat && query && hasil.length === 0 && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500 shadow-lg">
          Kota &ldquo;{teks}&rdquo; tidak ditemukan.
        </div>
      )}
    </div>
  );
}