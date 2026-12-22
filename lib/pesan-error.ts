// Menerjemahkan pesan error dari Supabase ke Bahasa Indonesia.
// Pesan yang dibuat di database sudah berbahasa Indonesia, jadi dibiarkan apa adanya.

const kamus: Record<string, string> = {
  "Invalid login credentials": "Email atau password salah.",
  "Email not confirmed": "Email belum dikonfirmasi. Cek kotak masuk emailmu.",
  "User already registered": "Email ini sudah terdaftar. Silakan masuk.",
  "Password should be at least 6 characters.": "Password minimal 8 karakter.",
  "Unable to validate email address: invalid format": "Format email tidak valid.",
  "Failed to fetch": "Koneksi bermasalah. Periksa internet lalu coba lagi.",
  "JWT expired": "Sesi kamu sudah habis. Silakan masuk lagi.",
  "Auth session missing!": "Kamu belum masuk.",
  "new row violates row-level security policy": "Kamu tidak punya izin untuk tindakan ini.",
};

export function terjemahkan(pesan: string | null | undefined): string {
  if (!pesan) return "Terjadi kesalahan. Coba lagi.";

  if (kamus[pesan]) return kamus[pesan];

  if (pesan.startsWith("For security purposes")) {
    return "Terlalu sering mencoba. Tunggu beberapa saat lalu coba lagi.";
  }
  if (
    pesan.includes("booking_seats_trip_id_seat_number_key") ||
    (pesan.includes("duplicate key") && pesan.includes("booking_seats"))
  ) {
    return "Kursi yang kamu pilih sudah dipesan penumpang lain. Silakan pilih kursi lain.";
  }
  if (pesan.includes("duplicate key") && pesan.includes("phone")) {
    return "Nomor HP ini sudah dipakai akun lain.";
  }
  if (pesan.includes("duplicate key")) {
    return "Data ini sudah ada.";
  }
  if (/permission denied/i.test(pesan)) {
    return "Kamu tidak punya izin untuk tindakan ini.";
  }
  if (/Could not find the function|schema cache/i.test(pesan)) {
    return "Terjadi gangguan pada sistem. Coba beberapa saat lagi.";
  }

  return pesan;
}
