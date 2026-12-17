import HalamanHukum from "@/components/HalamanHukum";

export const metadata = { title: "Syarat Layanan | SULTRIP" };

export default function Syarat() {
  return (
    <HalamanHukum
      judul="Syarat Layanan"
      diperbarui="17 Desember 2026"
      bagian={[
        {
          judul: "Tentang SULTRIP",
          isi: [
            "SULTRIP adalah platform yang mempertemukan penumpang dengan driver travel antarkota di Sulawesi. SULTRIP menyediakan sarana pencarian jadwal dan pemesanan kursi. SULTRIP bukan penyedia jasa angkutan, dan perjalanan dilaksanakan oleh driver.",
          ],
        },
        {
          judul: "Akun",
          isi: [
            "Kamu harus memberikan data yang benar dan menjaga kerahasiaan password. Kamu bertanggung jawab atas aktivitas di akunmu. Satu nomor HP hanya dapat dipakai oleh satu akun.",
          ],
        },
        {
          judul: "Pemesanan",
          isi: [
            "Pemesanan baru berlaku setelah disetujui driver. Selama menunggu, kursi yang kamu pilih ditahan. Jika driver menolak, atau pesanan tidak dijawab sampai jam keberangkatan, pesanan berakhir dan kursi dibuka kembali.",
            "Nomor HP dan alamat jemput yang kamu isi dibagikan kepada driver untuk keperluan perjalanan.",
          ],
        },
        {
          judul: "Pembayaran",
          isi: [
            "Pada versi ini pembayaran dilakukan langsung antara penumpang dan driver. SULTRIP tidak menerima, menyimpan, atau menjamin pembayaran, dan tidak mengenakan komisi.",
          ],
        },
        {
          judul: "Pembatalan",
          isi: [
            "Penumpang dapat membatalkan pesanan paling lambat 3 jam sebelum jam berangkat. Driver dapat membatalkan jadwal, dan pesanan yang terkait ikut berubah statusnya.",
          ],
        },
        {
          judul: "Ketentuan untuk driver",
          isi: [
            "Driver wajib memberikan data diri dan kendaraan yang benar, dan baru dapat membuat jadwal setelah pendaftarannya disetujui. Driver bertanggung jawab atas kelayakan kendaraan, kepemilikan surat-surat dan izin yang diwajibkan peraturan, serta keselamatan penumpang.",
            "SULTRIP dapat menolak atau menonaktifkan akun yang memberikan data palsu atau melanggar ketentuan ini.",
          ],
        },
        {
          judul: "Larangan",
          isi: [
            "Dilarang memakai SULTRIP untuk penipuan, pelecehan, memesan kursi tanpa niat berangkat, atau mengganggu sistem.",
          ],
        },
        {
          judul: "Batasan tanggung jawab",
          isi: [
            "Sejauh diizinkan hukum, SULTRIP tidak bertanggung jawab atas keterlambatan, pembatalan, kerugian, atau kecelakaan yang terjadi selama perjalanan. Layanan diberikan apa adanya dan dapat berubah selama masa uji coba.",
          ],
        },
        {
          judul: "Perubahan syarat",
          isi: [
            "Syarat ini dapat diperbarui. Dengan terus memakai SULTRIP setelah pembaruan, kamu dianggap menyetujuinya.",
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
