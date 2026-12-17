import HalamanHukum from "@/components/HalamanHukum";

export const metadata = { title: "Kebijakan Privasi | SULTRIP" };

export default function Privasi() {
  return (
    <HalamanHukum
      judul="Kebijakan Privasi"
      diperbarui="17 Desember 2026"
      bagian={[
        {
          judul: "Data yang kami kumpulkan",
          isi: [
            "Akun: nama, email, dan password (disimpan dalam bentuk terenkripsi oleh layanan autentikasi). Profil: nomor HP, jenis kelamin, dan tanggal lahir jika kamu mengisinya.",
            "Pemesanan: kursi yang dipilih, jenis kelamin penumpang tiap kursi, alamat jemput, dan riwayat pesanan.",
            "Driver: data diri, nomor HP, dan data kendaraan (jenis, merek, model, nomor polisi, warna, jumlah kursi).",
          ],
        },
        {
          judul: "Cara kami memakai data",
          isi: [
            "Data dipakai untuk membuat akun, menampilkan jadwal, memproses pemesanan, menghubungkan penumpang dengan driver, dan menjaga keamanan layanan.",
          ],
        },
        {
          judul: "Siapa yang dapat melihat datamu",
          isi: [
            "Driver melihat nama, nomor HP, alamat jemput, dan kursi penumpang yang memesan jadwalnya. Penumpang melihat nomor HP dan nomor polisi driver hanya setelah pesanannya disetujui.",
            "Jenis kelamin penumpang pada kursi yang sudah terisi tampil di denah kursi kepada pengguna lain. Nama, umur, dan nomor HP tidak ditampilkan di denah.",
            "Kami tidak menjual datamu.",
          ],
        },
        {
          judul: "Penyimpanan dan keamanan",
          isi: [
            "Data disimpan di layanan basis data Supabase dengan pembatasan akses per pengguna. Tidak ada sistem yang sepenuhnya bebas risiko, jadi gunakan password yang kuat dan jangan membagikannya.",
          ],
        },
        {
          judul: "Hak kamu",
          isi: [
            "Kamu dapat melihat dan mengubah data profilmu di halaman profil. Untuk meminta penghapusan akun atau menanyakan datamu, hubungi kontak di bawah.",
          ],
        },
        {
          judul: "Anak-anak",
          isi: [
            "Akun ditujukan untuk pengguna dewasa. Pemesanan untuk anak dilakukan oleh orang tua atau wali.",
          ],
        },
        {
          judul: "Perubahan kebijakan",
          isi: [
            "Kebijakan ini dapat diperbarui. Tanggal pembaruan terakhir tertera di bagian atas halaman.",
          ],
        },
        {
          judul: "Kontak",
          isi: [
            "WhatsApp: segera tersedia. Email: segera tersedia.",
          ],
        },
      ]}
    />
  );
}
