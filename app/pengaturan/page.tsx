"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { terjemahkan } from "@/lib/pesan-error";
import MenuAkun from "@/components/MenuAkun";

type Kendaraan = {
  vehicle_type: string;
  brand: string;
  model: string;
  plate_number: string;
  color: string | null;
  seat_capacity: number;
};

export default function Pengaturan() {
  const router = useRouter();
  const [memuat, setMemuat] = useState(true);
  const [belumMasuk, setBelumMasuk] = useState(false);
  const [role, setRole] = useState<string>("passenger");
  const [emailLama, setEmailLama] = useState("");
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [kendaraan, setKendaraan] = useState<Kendaraan | null>(null);

  const [jenis, setJenis] = useState("");
  const [merek, setMerek] = useState("");
  const [model, setModel] = useState("");
  const [warna, setWarna] = useState("");
  const [kursi, setKursi] = useState("");
  const [pesanMobil, setPesanMobil] = useState("");
  const [suksesMobil, setSuksesMobil] = useState("");
  const [simpanMobil, setSimpanMobil] = useState(false);

  const [pesanProfil, setPesanProfil] = useState("");
  const [suksesProfil, setSuksesProfil] = useState("");
  const [simpanProfil, setSimpanProfil] = useState(false);

  const [emailBaru, setEmailBaru] = useState("");
  const [pesanEmail, setPesanEmail] = useState("");
  const [suksesEmail, setSuksesEmail] = useState("");
  const [simpanEmail, setSimpanEmail] = useState(false);

  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [pesanPassword, setPesanPassword] = useState("");
  const [suksesPassword, setSuksesPassword] = useState("");
  const [simpanPassword, setSimpanPassword] = useState(false);

  useEffect(() => {
    const muat = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setBelumMasuk(true);
        setMemuat(false);
        return;
      }

      setEmailLama(session.user.email ?? "");
      setEmailBaru(session.user.email ?? "");

      const { data: profil } = await supabase
        .from("profiles")
        .select("full_name, phone, role")
        .eq("id", session.user.id)
        .maybeSingle();

      setNama(profil?.full_name ?? "");
      setHp(profil?.phone ?? "");
      setRole(profil?.role ?? "passenger");

      if (profil?.role === "driver") {
        const { data: mobil } = await supabase
          .from("vehicles")
          .select("vehicle_type, brand, model, plate_number, color, seat_capacity")
          .eq("driver_id", session.user.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (mobil) {
          const m = mobil as Kendaraan;
          setKendaraan(m);
          setJenis(m.vehicle_type);
          setMerek(m.brand);
          setModel(m.model);
          setWarna(m.color ?? "");
          setKursi(String(m.seat_capacity));
        }
      }

      setMemuat(false);
    };

    muat();
  }, []);

  const perbaruiProfil = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (simpanProfil) return;
    setPesanProfil("");
    setSuksesProfil("");

    const hpBersih = hp.trim();
    if (hpBersih && !/^[0-9+\-\s()]{8,18}$/.test(hpBersih)) {
      setPesanProfil("Format nomor HP tidak valid. Gunakan angka (contoh: 081234567890).");
      return;
    }

    setSimpanProfil(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setPesanProfil("Kamu belum masuk.");
        return;
      }

      // K5: driver yang sudah disetujui hanya memperbarui nomor HP (nama dikunci di server)
      const payload =
        role === "driver"
          ? { phone: hpBersih || null, updated_at: new Date().toISOString() }
          : {
              full_name: nama.trim(),
              phone: hpBersih || null,
              updated_at: new Date().toISOString(),
            };

      const { error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", session.user.id);

      if (error) {
        setPesanProfil(terjemahkan(error.message));
        return;
      }

      setSuksesProfil(
        role === "driver"
          ? "Nomor HP / WhatsApp berhasil disimpan."
          : "Profil dan nomor HP berhasil disimpan."
      );
    } finally {
      setSimpanProfil(false);
    }
  };

  const perbaruiKendaraan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (simpanMobil) return;
    setPesanMobil("");
    setSuksesMobil("");

    setSimpanMobil(true);
    try {
      const { error } = await supabase.rpc("ubah_kendaraan", {
        p_jenis: jenis.trim(),
        p_merek: merek.trim(),
        p_model: model.trim(),
        p_warna: warna.trim(),
        p_kursi: Number(kursi),
      });
      if (error) {
        setPesanMobil(terjemahkan(error.message));
        return;
      }
      setSuksesMobil("Data kendaraan berhasil diperbarui.");
    } finally {
      setSimpanMobil(false);
    }
  };

  const gantiEmail = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (simpanEmail) return;
    setPesanEmail("");
    setSuksesEmail("");

    const target = emailBaru.trim().toLowerCase();
    if (!target || target === emailLama.toLowerCase()) {
      setPesanEmail("Masukkan alamat email baru yang berbeda.");
      return;
    }

    setSimpanEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: target });
      if (error) {
        setPesanEmail(terjemahkan(error.message));
        return;
      }
      setSuksesEmail(
        "Link konfirmasi telah dikirim ke email baru kamu. Buka email tersebut untuk menyelesaikan perubahan."
      );
    } finally {
      setSimpanEmail(false);
    }
  };

  const gantiPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (simpanPassword) return;
    setPesanPassword("");
    setSuksesPassword("");

    if (passwordBaru.length < 8) {
      setPesanPassword("Password baru minimal 8 karakter.");
      return;
    }
    if (passwordBaru !== konfirmasiPassword) {
      setPesanPassword("Konfirmasi password tidak sama.");
      return;
    }

    setSimpanPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: passwordBaru });
      if (error) {
        setPesanPassword(terjemahkan(error.message));
        return;
      }
      setPasswordBaru("");
      setKonfirmasiPassword("");
      setSuksesPassword("Password berhasil diperbarui.");
    } finally {
      setSimpanPassword(false);
    }
  };

  const keluar = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const input =
    "w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-base text-slate-900 placeholder:text-slate-400 disabled:bg-slate-200 disabled:text-slate-500 md:text-sm";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="flex items-center justify-between gap-2 px-4 py-4 md:px-16 md:py-5">
        <Link href="/" className="text-2xl font-black tracking-tight text-blue-700 md:text-3xl">
          SULTRIP<span className="text-orange-500">.</span>
        </Link>
        <MenuAkun />
      </nav>

      <div className="mx-auto max-w-lg space-y-5 px-4 pb-14">
        <Link href="/" className="text-sm font-medium text-blue-700 hover:underline">
          ← Beranda
        </Link>
        <h1 className="text-2xl font-bold">Pengaturan Akun</h1>

        {memuat ? (
          <div className="rounded-3xl bg-white p-6 text-sm text-slate-500 shadow-sm">
            Memuat pengaturan...
          </div>
        ) : belumMasuk ? (
          <div className="space-y-3 rounded-3xl bg-white p-6 text-sm shadow-xl">
            <p className="text-red-600">Kamu perlu masuk untuk membuka pengaturan akun.</p>
            <Link
              href="/masuk?next=/pengaturan"
              className="block w-full rounded-xl bg-blue-700 p-4 text-center font-bold text-white"
            >
              Masuk
            </Link>
          </div>
        ) : (
          <>
            {/* 1. PROFIL & NOMOR KONTAK */}
            <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
              <div>
                <h2 className="text-lg font-bold">Profil & Kontak</h2>
                <p className="text-xs text-slate-500">
                  {role === "driver"
                    ? "Nomor HP / WhatsApp ini ditampilkan kepada penumpang setelah pesanan disetujui agar mudah dihubungi."
                    : "Nomor HP / WhatsApp digunakan driver untuk menghubungi saat penjemputan."}
                </p>
              </div>

              <form onSubmit={perbaruiProfil} className="space-y-3">
                <label className="block space-y-1 text-sm font-semibold">
                  <span>Nama Lengkap</span>
                  <input
                    type="text"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap kamu"
                    disabled={role === "driver"}
                    required
                    className={input}
                  />
                  {role === "driver" && (
                    <span className="block text-[11px] font-normal text-slate-500">
                      Nama driver yang sudah disetujui tidak dapat diubah sendiri. Hubungi admin untuk perubahan identitas.
                    </span>
                  )}
                </label>

                <label className="block space-y-1 text-sm font-semibold">
                  <span>Nomor HP / WhatsApp</span>
                  <input
                    type="tel"
                    value={hp}
                    onChange={(e) => setHp(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className={input}
                  />
                </label>

                {pesanProfil && (
                  <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{pesanProfil}</p>
                )}
                {suksesProfil && (
                  <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">{suksesProfil}</p>
                )}

                <button
                  type="submit"
                  disabled={simpanProfil}
                  className="w-full rounded-xl bg-blue-700 p-3.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {simpanProfil ? "Menyimpan..." : "Simpan Profil & Nomor HP"}
                </button>
              </form>
            </section>

            {/* 2. D6: UBAH DATA KENDARAAN (KHUSUS DRIVER) */}
            {role === "driver" && kendaraan && (
              <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold">Data Kendaraan</h2>
                  <p className="text-xs text-slate-500">
                    Nomor polisi terdaftar: <b>{kendaraan.plate_number}</b> (hubungi admin untuk mengubah plat nomor).
                  </p>
                </div>

                <form onSubmit={perbaruiKendaraan} className="space-y-3">
                  <input
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value)}
                    placeholder="Jenis kendaraan (misal: MPV)"
                    required
                    className={input}
                  />
                  <input
                    value={merek}
                    onChange={(e) => setMerek(e.target.value)}
                    placeholder="Merek (misal: Toyota)"
                    required
                    className={input}
                  />
                  <input
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Model (misal: Avanza)"
                    required
                    className={input}
                  />
                  <input
                    value={warna}
                    onChange={(e) => setWarna(e.target.value)}
                    placeholder="Warna"
                    required
                    className={input}
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={kursi}
                    onChange={(e) => setKursi(e.target.value)}
                    placeholder="Jumlah kursi penumpang"
                    required
                    className={input}
                  />

                  {pesanMobil && (
                    <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{pesanMobil}</p>
                  )}
                  {suksesMobil && (
                    <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">{suksesMobil}</p>
                  )}

                  <button
                    type="submit"
                    disabled={simpanMobil}
                    className="w-full rounded-xl bg-blue-700 p-3.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {simpanMobil ? "Menyimpan..." : "Simpan Data Kendaraan"}
                  </button>
                </form>
              </section>
            )}

            {/* 3. GANTI EMAIL */}
            <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
              <div>
                <h2 className="text-lg font-bold">Ganti Email</h2>
                <p className="text-xs text-slate-500">
                  Email saat ini: <b>{emailLama}</b>
                </p>
              </div>

              <form onSubmit={gantiEmail} className="space-y-3">
                <input
                  type="email"
                  value={emailBaru}
                  onChange={(e) => setEmailBaru(e.target.value)}
                  placeholder="Email baru"
                  required
                  className={input}
                />

                {pesanEmail && (
                  <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{pesanEmail}</p>
                )}
                {suksesEmail && (
                  <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">{suksesEmail}</p>
                )}

                <button
                  type="submit"
                  disabled={simpanEmail}
                  className="w-full rounded-xl border border-blue-700 p-3.5 text-sm font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
                >
                  {simpanEmail ? "Mengirim..." : "Ubah Email"}
                </button>
              </form>
            </section>

            {/* 4. GANTI PASSWORD */}
            <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
              <div>
                <h2 className="text-lg font-bold">Ganti Password</h2>
                <p className="text-xs text-slate-500">
                  Gunakan minimal 8 karakter untuk keamanan akun kamu.
                </p>
              </div>

              <form onSubmit={gantiPassword} className="space-y-3">
                <input
                  type="password"
                  value={passwordBaru}
                  onChange={(e) => setPasswordBaru(e.target.value)}
                  placeholder="Password baru (min. 8 karakter)"
                  minLength={8}
                  required
                  className={input}
                />
                <input
                  type="password"
                  value={konfirmasiPassword}
                  onChange={(e) => setKonfirmasiPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  minLength={8}
                  required
                  className={input}
                />

                {pesanPassword && (
                  <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{pesanPassword}</p>
                )}
                {suksesPassword && (
                  <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">{suksesPassword}</p>
                )}

                <button
                  type="submit"
                  disabled={simpanPassword}
                  className="w-full rounded-xl bg-orange-500 p-3.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                >
                  {simpanPassword ? "Memperbarui..." : "Simpan Password Baru"}
                </button>
              </form>
            </section>

            {/* 5. LAINNYA & KELUAR */}
            <section className="space-y-2 rounded-3xl bg-white p-6 text-sm shadow-sm">
              <h2 className="mb-2 text-lg font-bold">Lainnya</h2>
              <Link
                href="/syarat"
                className="block rounded-xl border border-slate-200 px-4 py-3 font-medium hover:bg-slate-50"
              >
                Syarat Layanan
              </Link>
              <Link
                href="/privasi"
                className="block rounded-xl border border-slate-200 px-4 py-3 font-medium hover:bg-slate-50"
              >
                Kebijakan Privasi
              </Link>
              <button
                type="button"
                onClick={keluar}
                className="mt-2 w-full rounded-xl border border-red-500 p-3.5 font-bold text-red-600 hover:bg-red-50"
              >
                Keluar dari Akun
              </button>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
