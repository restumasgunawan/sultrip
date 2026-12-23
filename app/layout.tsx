import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SULTRIP — Travel Antarkota Sulawesi",
    template: "%s | SULTRIP",
  },
  description:
    "Cari jadwal travel antarkota di Sulawesi, pilih kursi, tentukan titik jemput dan antar, dan pesan langsung dengan driver.",
  openGraph: {
    title: "SULTRIP — Travel Antarkota Sulawesi",
    description:
      "Cari jadwal travel antarkota di Sulawesi, pilih kursi, dan pesan perjalanan dengan mudah.",
    type: "website",
    locale: "id_ID",
    siteName: "SULTRIP",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
