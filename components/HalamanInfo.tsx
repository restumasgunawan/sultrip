import Link from "next/link";

type Bagian = { judul: string; isi: string[] };

export default function HalamanInfo({ judul, bagian }: { judul: string; bagian: Bagian[] }) {
  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-6 rounded-3xl bg-white p-8 shadow-sm">
        <Link href="/" className="text-sm text-blue-700">← Beranda</Link>
        <h1 className="text-2xl font-bold">{judul}</h1>
        {bagian.map((b) => (
          <section key={b.judul} className="space-y-2">
            <h2 className="font-bold">{b.judul}</h2>
            {b.isi.map((p) => (
              <p key={p} className="text-sm leading-relaxed text-slate-600">{p}</p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
