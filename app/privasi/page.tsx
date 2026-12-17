import HalamanInfo from "@/components/HalamanInfo";

const bagian = [
  {
    judul: "Data yang kami simpan",
    isi: [
      "Nama, email, nomor HP, jenis kelamin, tanggal lahir, alamat jemput, data kendaraan sopir, riwayat pesanan, dan ulasan.",
    ],
  },
  {
    judul: "Siapa yang bisa melihat",
    isi: [
      "Sopir melihat nama, nomor HP, dan alamat jemput penumpang pada pesanan yang menunggu atau disetujui.",
      "Pengguna yang sudah masuk dapat melihat jenis kelamin penumpang pada kursi yang terisi.",
      "Admin melihat data pendaftaran sopir untuk verifikasi.",
    ],
  },
  {
    judul: "Permintaan data",
    isi: [
      "Kamu dapat meminta perbaikan atau penghapusan data lewat kontak di halaman Bantuan.",
    ],
  },
];

export default function Privasi() {
  return <HalamanInfo judul="Kebijakan Privasi" bagian={bagian} />;
}
