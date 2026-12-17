import HalamanInfo from "@/components/HalamanInfo";

const bagian = [
  {
    judul: "Peran SULTRIP",
    isi: [
      "SULTRIP adalah platform yang mempertemukan penumpang dan sopir. Perjalanan dilaksanakan oleh sopir.",
    ],
  },
  {
    judul: "Akun",
    isi: [
      "Pengguna wajib mengisi data yang benar dan menjaga kerahasiaan passwordnya.",
    ],
  },
  {
    judul: "Pemesanan dan pembatalan",
    isi: [
      "Pesanan berlaku setelah disetujui sopir. Pesanan yang belum dijawab sampai waktu berangkat menjadi kedaluwarsa.",
      "Penumpang dapat membatalkan paling lambat 3 jam sebelum berangkat.",
    ],
  },
  {
    judul: "Pembayaran",
    isi: [
      "Pembayaran online belum tersedia. Pembayaran dilakukan langsung kepada sopir.",
    ],
  },
];

export default function Syarat() {
  return <HalamanInfo judul="Syarat Layanan" bagian={bagian} />;
}
