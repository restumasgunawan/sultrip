import HalamanInfo from "@/components/HalamanInfo";

const bagian = [
  {
    judul: "Bagaimana membatalkan pesanan?",
    isi: [
      "Buka Pesanan Saya, lalu tekan Batalkan Pesanan. Paling lambat 3 jam sebelum berangkat.",
    ],
  },
  {
    judul: "Kenapa nomor HP sopir belum muncul?",
    isi: [
      "Nomor HP sopir tampil setelah pesanan disetujui.",
    ],
  },
  {
    judul: "Lupa password",
    isi: [
      "Buka halaman Masuk, pilih peran, lalu tekan Lupa password.",
    ],
  },
  {
    judul: "Hubungi kami",
    isi: [
      "WhatsApp: (segera tersedia)",
      "Email: (segera tersedia)",
    ],
  },
];

export default function Bantuan() {
  return <HalamanInfo judul="Bantuan" bagian={bagian} />;
}
