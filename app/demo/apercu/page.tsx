import Link from "next/link";

const PAGES = [
  ["/", "Accueil (village)"],
  ["/demo/avent", "Avent"],
  ["/demo/boule", "Boule à neige"],
  ["/demo/compte-a-rebours", "Compte à rebours"],
  ["/demo/traineau", "Traîneau"],
  ["/demo/boules-de-neige", "Boules de neige"],
];

// Aperçu de toutes les démos au format téléphone (390×844), côte à côte.
export default function Apercu() {
  return (
    <main className="min-h-dvh bg-neutral-900 p-6 text-white">
      <div className="mb-4 flex items-baseline gap-4">
        <h1 className="text-xl font-bold">Aperçu mobile (390×844)</h1>
        <Link href="/demo" className="text-sm underline opacity-70">
          ← démos
        </Link>
      </div>
      <div className="flex flex-wrap gap-6">
        {PAGES.map(([href, label]) => (
          <figure key={href} className="flex flex-col gap-2">
            <figcaption className="text-sm opacity-70">{label}</figcaption>
            <iframe
              src={href}
              title={label}
              width={390}
              height={844}
              className="rounded-[2rem] border-[6px] border-black bg-black"
            />
          </figure>
        ))}
      </div>
    </main>
  );
}
