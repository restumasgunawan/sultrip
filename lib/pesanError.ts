const kamus: [string, string][] = [
  ["Invalid login credentials", "Email atau password salah."],
  ["Email not confirmed", "Email belum dikonfirmasi. Cek kotak masuk kamu."],
  ["User already registered", "Email ini sudah terdaftar. Silakan masuk."],
  ["rate limit", "Terlalu banyak percobaan. Coba lagi beberapa saat."],
  ["Password should", "Password terlalu lemah. Gunakan minimal 8 karakter."],
  ["profiles_phone_key", "Nomor HP ini sudah dipakai akun lain."],
  ["vehicles_plate_number_key", "Nomor polisi ini sudah terdaftar."],
  ["booking_seats_trip_id_seat_number_key", "Kursi baru saja diambil orang lain."],
  ["Failed to fetch", "Tidak bisa terhubung. Periksa koneksi internet."],
];

// Pesan dari fungsi database kita sendiri (kode P0001) sudah berbahasa Indonesia.
export function pesanError(error: { message: string; code?: string }) {
  const cocok = kamus.find(([kunci]) => error.message.includes(kunci));
  if (cocok) return cocok[1];
  if (error.code === "P0001") return error.message;
  console.error(error);
  return "Terjadi kesalahan. Silakan coba lagi.";
}
