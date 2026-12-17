import HalamanInfo from "@/components/HalamanInfo";

const bagian = [
  {
    judul: "Apa itu SULTRIP",
    isi: [
      "SULTRIP mempertemukan penumpang dengan sopir travel antarkota di Sulawesi.",
      "Kami ingin informasi jadwal, harga, dan kursi bisa dilihat dengan jelas sebelum memesan.",
    ],
  },
];

export default function Tentang() {
  return <HalamanInfo judul="Tentang Kami" bagian={bagian} />;
}
