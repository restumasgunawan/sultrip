import HalamanInfo from "@/components/HalamanInfo";

const bagian = [
  {
    judul: "Untuk penumpang",
    isi: [
      "1. Pilih kota asal, kota tujuan, dan tanggal.",
      "2. Pilih sopir dan kursi, lalu isi alamat jemput dan nomor HP.",
      "3. Tunggu sopir menyetujui pesanan. Nomor HP sopir tampil setelah disetujui.",
      "4. Setelah perjalanan selesai, beri rating dan ulasan.",
    ],
  },
  {
    judul: "Untuk sopir",
    isi: [
      "1. Daftar dengan data diri dan kendaraan.",
      "2. Tunggu persetujuan admin.",
      "3. Buat jadwal perjalanan, lalu setujui atau tolak pesanan yang masuk.",
      "4. Tandai jadwal selesai setelah perjalanan berakhir.",
    ],
  },
];

export default function CaraKerja() {
  return <HalamanInfo judul="Cara Kerja" bagian={bagian} />;
}
