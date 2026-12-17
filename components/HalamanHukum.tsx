import Link from "next/link";

export type Bagian = { judul: string; isi: string[] };

export default function HalamanHukum({
  judul,
  diperbarui,
  bagian,
}: {
  judul: string;
  diperbarui: string;
  bagian: Bagian[];
}) {
  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-16">
      <div className="mx-auto max-w-3xl space-y-6 rounded-3xl bg-white p-6 shadow-xl md:p-10">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>
        <div>
          <h1 className="text-3xl font-bold">{judul}</h1>
          <p className="mt-1 text-sm text-slate-500">Terakhir diperbarui: {diperbarui}</p>
        </div>
        <p className="rounded-xl bg-orange-50 p-4 text-sm text-orange-800">
          Dokumen ini masih draf dan belum diperiksa ahli hukum.
        </p>
        {bagian.map((b, i) => (
          <section key={b.judul} className="space-y-2">
            <h2 className="text-lg font-bold">{i + 1}. {b.judul}</h2>
            {b.isi.map((p) => (
              <p key={p} className="text-sm leading-relaxed text-slate-600">{p}</p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
