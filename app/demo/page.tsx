import Link from "next/link";

const ACCUEILS = [
  { href: "/demo/avent", title: "Calendrier de l'Avent", desc: "24 cases, celle du jour s'ouvre.", emoji: "📅" },
  { href: "/demo/boule", title: "Boule à neige", desc: "Touche, glisse ou secoue le téléphone.", emoji: "🔮" },
  { href: "/demo/compte-a-rebours", title: "Compte à rebours", desc: "Jusqu'au 25 décembre.", emoji: "⏳" },
  { href: "/demo/affiche", title: "Affiche à partager", desc: "Bande-annonce en image pour le groupe (bouton de téléchargement).", emoji: "🖼️" },
  { href: "/demo/carte", title: "Carte à collectionner", desc: "Rudolph : commune, rare et super rare (provisoire).", emoji: "🃏" },
];

const JEUX = [
  { href: "/demo/traineau", title: "Traîneau volant", desc: "Tape pour monter, passe entre les cheminées.", emoji: "🛷" },
  { href: "/demo/boules-de-neige", title: "Boules de neige", desc: "Vise les lutins, épargne le Père Noël.", emoji: "❄️" },
];

function Card({ href, title, desc, emoji }: (typeof ACCUEILS)[number]) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 active:scale-[0.98] transition"
    >
      <span className="text-4xl">{emoji}</span>
      <span className="flex flex-col">
        <span className="font-semibold text-white">{title}</span>
        <span className="text-sm text-white/60">{desc}</span>
      </span>
    </Link>
  );
}

export default function DemoIndex() {
  return (
    <main className="min-h-dvh bg-gradient-to-b from-[#0b1430] to-[#1a0f24] px-4 py-8 text-white">
      <div className="mx-auto flex max-w-md flex-col gap-8">
        <header>
          <h1 className="text-2xl font-bold">Démos Noël 2026</h1>
          <p className="text-white/60 text-sm">
            Prototypes : la page d&apos;accueil actuelle n&apos;est pas modifiée.
          </p>
        </header>
        <section className="flex flex-col gap-3">
          <h2 className="text-sm uppercase tracking-widest text-white/50">Accueil</h2>
          {ACCUEILS.map((c) => (
            <Card key={c.href} {...c} />
          ))}
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-sm uppercase tracking-widest text-white/50">Mini-jeux</h2>
          {JEUX.map((c) => (
            <Card key={c.href} {...c} />
          ))}
        </section>
        <Link href="/" className="text-center text-sm text-white/50 underline">
          Voir l&apos;accueil actuel
        </Link>
      </div>
    </main>
  );
}
