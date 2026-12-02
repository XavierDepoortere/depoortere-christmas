"use client";

import { useEffect, useState } from "react";
import { CardMini } from "../cards/XmasCard";
import { SESSION_REFRESH_EVENT } from "../session/useSession";
import { markGone } from "../cards/pocket";
import { refreshParcels } from "../cards/parcels";
import { CARD_NAMES, RARITY_LABEL, RARITY_ORDER, type CardRarity } from "../cards/collection";
import type { GameId } from "../games/discovery";
import { Explorer, type Folder } from "./LaptopExplorer";

// Bureau de l'ordinateur portable (session ouverte, gros plan) : boutons posés sur les icônes dessinées
// (ScreenArt, Office.tsx) et « Flocon », un petit navigateur inventé. Il ne va pas sur le vrai Internet :
// il affiche quelques sites imaginaires (.noel), avec barre d'adresse, recherche, précédent / suivant,
// accueil et actualiser. Adresse inconnue → « Page introuvable » ; texte sans point → recherche.
//
// Tailles en --u (1 % environ du grand côté de la dalle, conteneur .dk-screen) : mêmes proportions en paysage
// et en portrait (tablette au téléphone).

/** icônes du bureau, de haut en bas (dessinées dans ScreenArt, même ordre) */
export const DESK_ICONS = ["Internet", "Documents", "Photos", "Jeux", "Corbeille"];

// Géométrie de l'écran : w × h unités de dessin (ScreenArt, Office.tsx) ; art : taille du dessin du gros
// plan ; rect : place de la dalle dans ce dessin. Paysage : ordinateur (mode portable) ; portrait : tablette
// (téléphone).
export type ScreenGeom = { w: number; h: number; art: { w: number; h: number }; rect: { x: number; y: number; w: number; h: number } };
export const SCREEN_LANDSCAPE: ScreenGeom = { w: 160, h: 100, art: { w: 440, h: 290 }, rect: { x: 36, y: 20, w: 368, h: 230 } };
export const SCREEN_PORTRAIT: ScreenGeom = { w: 100, h: 150, art: { w: 300, h: 440 }, rect: { x: 16, y: 16, w: 268, h: 402 } };
/** place de la dalle dans le gros plan (pour y poser du HTML) */
export const screenBox = (g: ScreenGeom): React.CSSProperties => ({
  left: `${(g.rect.x / g.art.w) * 100}%`,
  top: `${(g.rect.y / g.art.h) * 100}%`,
  width: `${(g.rect.w / g.art.w) * 100}%`,
  height: `${(g.rect.h / g.art.h) * 100}%`,
});
export const TASKBAR_H = 7;
/** icône i du bureau (unités de l'écran) : en colonne en haut à gauche, la corbeille seule en bas à gauche */
export const deskIcon = (i: number, g: ScreenGeom) =>
  DESK_ICONS[i] === "Corbeille" ? { x: 6, y: g.h - TASKBAR_H - 19, size: 16 } : { x: 6, y: 6 + i * 17, size: 16 };

const HOME = "flocon.noel";

type Go = (address: string) => void;
type Site = { title: string; keywords: string[]; snippet: string; body: (go: Go, now: Date) => React.ReactNode };

const DAY = 86_400_000;

const SITES: Record<string, Site> = {
  "flocon.noel": {
    title: "Flocon",
    keywords: ["flocon", "accueil", "recherche"],
    snippet: "Le moteur de recherche de l'hiver.",
    body: (go) => <HomePage go={go} />,
  },
  "labonnecarte.fr": {
    title: "laBonneCarte",
    keywords: ["labonnecarte", "laboncarte", "carte", "cartes", "echange", "echanges", "annonce", "annonces", "troc", "doubles", "renne", "rennes"],
    snippet: "Petites annonces entre joueurs : échangez vos cartes de Noël.",
    body: () => <LaBonneCarte />,
  },
  "meteo.noel": {
    title: "Météo du village",
    keywords: ["meteo", "météo", "temps", "neige", "froid", "temperature", "température"],
    snippet: "Prévisions de neige pour le village, jour par jour.",
    body: (_, now) => (
      <div className="bw-page">
        <h1>Météo du village</h1>
        <div className="bw-today">
          <span className="bw-big">−3 °C</span>
          <span>Neige faible toute la soirée · vent du nord 10 km/h</span>
        </div>
        <ul className="bw-days">
          {[
            ["❄", "−2 / −6", "Neige"],
            ["☁", "−1 / −5", "Nuageux"],
            ["❄", "−4 / −9", "Fortes chutes"],
            ["☀", "0 / −7", "Grand froid sec"],
            ["❄", "−3 / −8", "Neige"],
          ].map(([icon, temp, sky], i) => (
            <li key={i}>
              <strong>{new Date(now.getTime() + (i + 1) * DAY).toLocaleDateString("fr-FR", { weekday: "short" })}</strong>
              <span className="bw-icon">{icon}</span>
              <span>{temp}</span>
              <small>{sky}</small>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  "actu.noel": {
    title: "Les Nouvelles du Village",
    keywords: ["actu", "actualite", "actualité", "actualites", "actualités", "nouvelles", "journal", "info", "infos", "marche", "marché", "rennes"],
    snippet: "Toute l'actualité du village, chaque matin.",
    body: () => (
      <div className="bw-page">
        <h1>Les Nouvelles du Village</h1>
        <article>
          <h2>Le marché de Noël ouvre ses portes</h2>
          <p>Vin chaud, marrons grillés et santons : les chalets du marché accueillent les promeneurs jusqu&apos;au 24 au soir.</p>
        </article>
        <article>
          <h2>Record de neige cette nuit</h2>
          <p>Quarante centimètres sont tombés sur le village. Les enfants ont déjà bâti plus de vingt bonshommes de neige.</p>
        </article>
        <article>
          <h2>Les rennes à l&apos;entraînement</h2>
          <p>On les aurait aperçus au-dessus des toits, tard dans la soirée. Le Pôle Nord n&apos;a pas souhaité commenter.</p>
        </article>
      </div>
    ),
  },
  "recettes.noel": {
    title: "Recettes de fête",
    keywords: ["recette", "recettes", "cuisine", "buche", "bûche", "gateau", "gâteau", "chocolat", "dessert"],
    snippet: "La bûche de Noël au chocolat, pas à pas.",
    body: () => (
      <div className="bw-page">
        <h1>Bûche de Noël au chocolat</h1>
        <h2>Ingrédients</h2>
        <ul>
          <li>4 œufs, 120 g de sucre, 100 g de farine</li>
          <li>200 g de chocolat noir, 20 cl de crème</li>
          <li>Sucre glace et houx en sucre pour décorer</li>
        </ul>
        <h2>Préparation</h2>
        <ol>
          <li>Fouetter les œufs et le sucre, ajouter la farine, étaler et cuire 10 min.</li>
          <li>Rouler le biscuit encore chaud dans un torchon.</li>
          <li>Garnir de ganache, rouler, couvrir le reste de ganache et strier à la fourchette.</li>
        </ol>
      </div>
    ),
  },
  "pere-noel.noel": {
    title: "Le suivi du Père Noël",
    keywords: ["pere", "père", "noel", "noël", "traineau", "traîneau", "cadeaux", "pole", "pôle", "nord", "suivi"],
    snippet: "Où est le Père Noël ? Compte à rebours jusqu'au départ du traîneau.",
    body: (_, now) => {
      const start = new Date(now.getFullYear(), 11, 24, 18);
      const end = new Date(now.getFullYear(), 11, 26);
      const left = start.getTime() - now.getTime();
      const days = Math.floor(left / DAY);
      const hours = Math.floor((left % DAY) / 3_600_000);
      return (
        <div className="bw-page bw-center">
          <h1>Le suivi du Père Noël</h1>
          {left > 0 ? (
            <>
              <p>Départ du traîneau du Pôle Nord dans</p>
              <p className="bw-big">
                {days} j {hours} h
              </p>
              <p>Les lutins emballent les derniers cadeaux. Les rennes sont prêts.</p>
            </>
          ) : now < end ? (
            <p className="bw-big">Le Père Noël est en route !</p>
          ) : (
            <p>Le Père Noël se repose au Pôle Nord. Rendez-vous l&apos;an prochain !</p>
          )}
        </div>
      );
    },
  },
};

// « https://www.Meteo.noel/ » → « meteo.noel »
const clean = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
// autres façons d'écrire une adresse (fautes, mot seul) → adresse du site
const ALIASES: Record<string, string> = {
  labonnecarte: "labonnecarte.fr",
  laboncarte: "labonnecarte.fr",
  "laboncarte.fr": "labonnecarte.fr",
  "labonnecarte.com": "labonnecarte.fr",
  "laboncarte.com": "labonnecarte.fr",
  flocon: HOME,
};
const searchAddress = (q: string) => `${HOME}/recherche?q=${q.trim()}`;
// mots d'une recherche, sans accents
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const plain = (s: string) => words(s).join(" ");

// laBonneCarte : petites annonces d'échange de cartes entre joueurs (serveur : app/api/trades/route.ts).
// On dépose une annonce avec une ou plusieurs de ses cartes ; les autres font une offre (une ou plusieurs
// des leurs) ; l'auteur accepte ou refuse. Seules les cartes possédées peuvent être proposées ; elles
// quittent la collection dès le dépôt (markGone) ; si l'échange se fait, l'autre les reçoit par la boîte
// aux lettres (colis) ; sinon elles reviennent aussitôt à leur place.
type TCard = { u: string; id: string; r: CardRarity };
type TradeData = {
  me: { id: string; name: string };
  mine: TCard[];
  listings: { id: string; seller: string; cards: TCard[]; wants: string; myOffer: { id: string; status: string; cards: TCard[] } | null }[];
  myListings: { id: string; cards: TCard[]; wants: string; status: string; offers: { id: string; buyer: string; cards: TCard[]; status: string }[] }[];
  myOffers: { id: string; status: string; cards: TCard[]; listing: { seller: string; cards: TCard[]; status: string } }[];
};
type LbcView = { kind: "browse" } | { kind: "post" } | { kind: "offer"; listingId: string } | { kind: "mine" };

const capName = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);
const OFFER_STATUS: Record<string, string> = {
  pending: "En attente de réponse",
  accepted: "Acceptée : tes nouvelles cartes arrivent dans la boîte aux lettres",
  refused: "Refusée : tes cartes sont revenues dans ta collection",
  withdrawn: "Retirée : tes cartes sont revenues dans ta collection",
  void: "Annonce retirée : tes cartes sont revenues dans ta collection",
};

function TradeCard({ c, on, onClick, dim }: { c: TCard; on?: boolean; onClick?: () => void; dim?: boolean }) {
  const inner = (
    <>
      <svg viewBox="0 0 250 350" aria-hidden="true">
        <CardMini rarity={c.r} x={0} y={0} w={250} id={`lbc-${c.u}`} card={c.id} />
      </svg>
      <span className="lbc-cname">{CARD_NAMES[c.id] ?? c.id}</span>
      <span className={`lbc-rar is-${c.r}`}>{RARITY_LABEL[c.r]}</span>
    </>
  );
  return onClick ? (
    <button type="button" className={`lbc-card ${on ? "is-on" : ""} ${dim ? "is-dim" : ""}`} onClick={onClick} aria-pressed={on}>
      {inner}
    </button>
  ) : (
    <div className={`lbc-card ${dim ? "is-dim" : ""}`}>{inner}</div>
  );
}

function CardRow({ cards }: { cards: TCard[] }) {
  return (
    <div className="lbc-row">
      {cards.map((c) => (
        <TradeCard key={c.u} c={c} />
      ))}
    </div>
  );
}

/** mes cartes à cocher */
function PickCards({ mine, picked, setPicked }: { mine: TradeData["mine"]; picked: string[]; setPicked: (p: string[]) => void }) {
  if (!mine.length)
    return <p className="lbc-muted">Tu n&apos;as pas de carte à échanger pour le moment.</p>;
  return (
    <div className="lbc-row is-pick">
      {mine.map((c) => (
        <TradeCard
          key={c.u}
          c={c}
          on={picked.includes(c.u)}
          onClick={() => setPicked(picked.includes(c.u) ? picked.filter((u) => u !== c.u) : picked.length < 6 ? [...picked, c.u] : picked)}
        />
      ))}
    </div>
  );
}

function LaBonneCarte() {
  const [data, setData] = useState<TradeData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<LbcView>({ kind: "browse" });
  const [picked, setPicked] = useState<string[]>([]);
  const [wants, setWants] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [rarity, setRarity] = useState<CardRarity | "">("");
  const [card, setCard] = useState<string | null>(null);

  const load = () =>
    fetch("/api/trades")
      .then(async (r) => {
        const d = await r.json();
        if (r.status === 401) setErr("login");
        else if (!r.ok) setErr(d.error || "Site momentanément indisponible");
        else {
          setErr(null);
          setData(d);
        }
      })
      .catch(() => setErr("Site momentanément indisponible"));
  useEffect(() => {
    load();
    // un échange accepté pendant notre absence : le compte (poche, album) se met à jour
    window.dispatchEvent(new Event(SESSION_REFRESH_EVENT));
  }, []);

  const act = async (body: Record<string, unknown>, done: string, then: LbcView = view) => {
    setBusy(true);
    try {
      const r = await fetch("/api/trades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      setFlash(r.ok ? done : d.error || "Erreur, réessaie");
      if (r.ok) {
        setPicked([]);
        setWants("");
        setView(then);
        // cartes déposées : elles quittent la poche et l'album tout de suite ; colis éventuels : relus
        if (Array.isArray(body.uids)) markGone(body.uids as string[]);
        window.dispatchEvent(new Event(SESSION_REFRESH_EVENT));
        refreshParcels();
      }
    } catch {
      setFlash("Erreur réseau, réessaie");
    }
    setBusy(false);
    load();
  };
  const go = (v: LbcView) => {
    setPicked([]);
    setFlash(null);
    setView(v);
  };

  const incoming = data?.myListings.reduce((n, l) => n + (l.status === "open" ? l.offers.filter((o) => o.status === "pending").length : 0), 0) ?? 0;
  const ws = words(q);
  const match = (c: TCard) =>
    (!card || c.id === card) && (!rarity || c.r === rarity) && (!ws.length || ws.every((w) => plain(CARD_NAMES[c.id] ?? c.id).includes(w)));
  const shown = (data?.listings ?? []).filter((l) => l.cards.some(match));
  const target = view.kind === "offer" ? data?.listings.find((l) => l.id === view.listingId) : undefined;

  return (
    <div className="lbc">
      <header className="lbc-head">
        <button type="button" className="lbc-logo" onClick={() => go({ kind: "browse" })}>
          la<b>Bonne</b>Carte
        </button>
        {data && (
          <div className="lbc-actions">
            <button type="button" className="lbc-mine" onClick={() => go({ kind: "mine" })}>
              Mes échanges{incoming > 0 && <span className="lbc-badge">{incoming}</span>}
            </button>
            <button type="button" className="lbc-post" onClick={() => go({ kind: "post" })}>
              + Déposer une annonce
            </button>
          </div>
        )}
      </header>
      {flash && (
        <div className="lbc-notice">
          {flash}
          <button type="button" onClick={() => setFlash(null)} aria-label="Fermer">
            ✕
          </button>
        </div>
      )}

      {err === "login" ? (
        <div className="lbc-empty">
          <strong>Connecte-toi pour échanger</strong>
          <span>Les échanges se font entre joueurs connectés à leur compte (bouton de connexion du jeu).</span>
        </div>
      ) : err ? (
        <div className="lbc-empty">
          <strong>{err}</strong>
        </div>
      ) : !data ? (
        <p className="lbc-muted lbc-pad">Chargement…</p>
      ) : view.kind === "post" ? (
        <section className="lbc-pad">
          <h2>Déposer une annonce</h2>
          <p className="lbc-muted">Choisis la ou les cartes que tu proposes (6 au plus). Elles quittent ta collection pendant l&apos;échange.</p>
          <PickCards mine={data.mine} picked={picked} setPicked={setPicked} />
          <label className="lbc-field">
            Ce que tu cherches (facultatif)
            <input value={wants} maxLength={120} onChange={(e) => setWants(e.target.value)} placeholder="ex. Rudolph rare, Comète…" />
          </label>
          <div className="lbc-btns">
            <button type="button" className="lbc-ghost" onClick={() => go({ kind: "browse" })}>
              Annuler
            </button>
            <button
              type="button"
              className="lbc-go"
              disabled={!picked.length || busy}
              onClick={() => act({ action: "list", uids: picked, wants }, "Annonce publiée ! Ces cartes ont quitté ta collection le temps de l'échange.", { kind: "mine" })}
            >
              Publier l&apos;annonce
            </button>
          </div>
        </section>
      ) : view.kind === "offer" ? (
        target ? (
          <section className="lbc-pad">
            <h2>Faire une offre à {capName(target.seller)}</h2>
            <p className="lbc-muted">Son annonce :</p>
            <CardRow cards={target.cards} />
            {target.wants && <p className="lbc-wants">Recherche : {target.wants}</p>}
            <p className="lbc-muted">Ce que tu proposes en échange (6 cartes au plus) :</p>
            <PickCards mine={data.mine} picked={picked} setPicked={setPicked} />
            <div className="lbc-btns">
              <button type="button" className="lbc-ghost" onClick={() => go({ kind: "browse" })}>
                Annuler
              </button>
              <button
                type="button"
                className="lbc-go"
                disabled={!picked.length || busy}
                onClick={() => act({ action: "offer", listingId: target.id, uids: picked }, "Offre envoyée ! Ces cartes ont quitté ta collection le temps de la réponse.", { kind: "browse" })}
              >
                Envoyer l&apos;offre
              </button>
            </div>
          </section>
        ) : (
          <p className="lbc-muted lbc-pad">Cette annonce n&apos;est plus disponible.</p>
        )
      ) : view.kind === "mine" ? (
        <section className="lbc-pad">
          <h2>Mes annonces</h2>
          {!data.myListings.length && <p className="lbc-muted">Aucune annonce.</p>}
          {data.myListings.map((l) => (
            <div key={l.id} className="lbc-ad">
              <CardRow cards={l.cards} />
              {l.wants && <p className="lbc-wants">Recherche : {l.wants}</p>}
              {l.status === "done" ? (
                <p className="lbc-ok">Échange fait avec {capName(l.offers.find((o) => o.status === "accepted")?.buyer ?? "?")}</p>
              ) : (
                <>
                  {!l.offers.length && <p className="lbc-muted">Pas encore d&apos;offre.</p>}
                  {l.offers.map((o) => (
                    <div key={o.id} className="lbc-offer">
                      <p>
                        <strong>{capName(o.buyer)}</strong> propose :
                      </p>
                      <CardRow cards={o.cards} />
                      <div className="lbc-btns">
                        <button type="button" className="lbc-ghost" disabled={busy} onClick={() => act({ action: "refuse", offerId: o.id }, "Offre refusée : ses cartes retournent dans la collection de son auteur.")}>
                          Refuser
                        </button>
                        <button type="button" className="lbc-go" disabled={busy} onClick={() => act({ action: "accept", offerId: o.id }, "Échange fait ! Tes nouvelles cartes t'attendent dans la boîte aux lettres du village.")}>
                          Accepter
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="lbc-link" disabled={busy} onClick={() => act({ action: "close", listingId: l.id }, "Annonce retirée : tes cartes sont revenues dans ta collection.")}>
                    Retirer l&apos;annonce
                  </button>
                </>
              )}
            </div>
          ))}
          <h2>Mes offres</h2>
          {!data.myOffers.length && <p className="lbc-muted">Aucune offre.</p>}
          {data.myOffers.map((o) => (
            <div key={o.id} className="lbc-ad">
              <p>
                À <strong>{capName(o.listing.seller)}</strong> : <span className={`lbc-st is-${o.status}`}>{OFFER_STATUS[o.status] ?? o.status}</span>
              </p>
              <div className="lbc-swap">
                <CardRow cards={o.cards} />
                <span className="lbc-arrow">⇄</span>
                <CardRow cards={o.listing.cards} />
              </div>
              {o.status === "pending" && (
                <button type="button" className="lbc-link" disabled={busy} onClick={() => act({ action: "withdraw", offerId: o.id }, "Offre retirée : tes cartes sont revenues dans ta collection.")}>
                  Retirer mon offre
                </button>
              )}
            </div>
          ))}
        </section>
      ) : (
        <>
          <form className="lbc-search" onSubmit={(e) => e.preventDefault()}>
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setCard(null);
              }}
              placeholder="Quelle carte cherchez-vous ?"
              aria-label="Carte recherchée"
            />
            <select value={rarity} onChange={(e) => setRarity(e.target.value as CardRarity | "")} aria-label="Rareté">
              <option value="">Toutes raretés</option>
              {RARITY_ORDER.map((r) => (
                <option key={r} value={r}>
                  {RARITY_LABEL[r]}
                </option>
              ))}
            </select>
            <button type="submit">Rechercher</button>
          </form>
          <div className="lbc-cats">
            {Object.entries(CARD_NAMES).map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={card === id ? "is-on" : ""}
                onClick={() => {
                  setCard(card === id ? null : id);
                  setQ("");
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="lbc-count">
            <strong>
              {shown.length} annonce{shown.length > 1 ? "s" : ""}
            </strong>
          </p>
          {shown.length ? (
            <div className="lbc-pad">
              {shown.map((l) => (
                <div key={l.id} className="lbc-ad">
                  <p>
                    <strong>{capName(l.seller)}</strong> propose :
                  </p>
                  <CardRow cards={l.cards} />
                  {l.wants && <p className="lbc-wants">Recherche : {l.wants}</p>}
                  {l.myOffer?.status === "pending" ? (
                    <p className="lbc-st is-pending">Ton offre est envoyée, en attente de réponse.</p>
                  ) : (
                    <button type="button" className="lbc-go" onClick={() => go({ kind: "offer", listingId: l.id })}>
                      Faire une offre
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="lbc-empty">
              <svg viewBox="0 0 60 44" aria-hidden="true">
                <rect x="6" y="6" width="22" height="32" rx="3" fill="#e7efe9" stroke="#1e7a4f" strokeWidth="1.6" transform="rotate(-10 17 22)" />
                <rect x="30" y="6" width="22" height="32" rx="3" fill="#fbe9e8" stroke="#c8302c" strokeWidth="1.6" transform="rotate(10 41 22)" />
                <path d="M24 22 h12 m-4 -4 l4 4 -4 4" fill="none" stroke="#3a4256" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <strong>Aucune annonce pour le moment</strong>
              <span>Dépose la première : propose tes cartes en double aux autres joueurs.</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// laBonneCarte n'apparaît dans les raccourcis de l'accueil qu'après une première visite (adresse tapée ou
// résultat de recherche), mémorisée sur l'appareil
const LBC = "labonnecarte.fr";
const LBC_KNOWN = "flocon-labonnecarte-connu";
function knowsLbc() {
  try {
    return localStorage.getItem(LBC_KNOWN) === "1";
  } catch {
    return false;
  }
}
function rememberLbc() {
  try {
    localStorage.setItem(LBC_KNOWN, "1");
  } catch {}
}

function HomePage({ go }: { go: Go }) {
  const [q, setQ] = useState("");
  const [lbcKnown] = useState(knowsLbc);
  return (
    <div className="bw-page bw-home">
      <div className="bw-logo">
        <span>F</span>
        <span>l</span>
        <span>o</span>
        <span>c</span>
        <span>o</span>
        <span>n</span>
      </div>
      <form
        className="bw-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) go(searchAddress(q));
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher sur Flocon" aria-label="Rechercher" />
        <button type="submit">Rechercher</button>
      </form>
      <div className="bw-tiles">
        {Object.entries(SITES)
          .filter(([a]) => a !== HOME && (a !== LBC || lbcKnown))
          .map(([a, site]) => (
            <button key={a} type="button" onClick={() => go(a)}>
              <strong>{site.title}</strong>
              <small>{a}</small>
            </button>
          ))}
      </div>
    </div>
  );
}

function Results({ q, go }: { q: string; go: Go }) {
  const ws = words(q);
  const found = Object.entries(SITES).filter(([a, site]) => a !== HOME && site.keywords.some((k) => ws.includes(plain(k))));
  return (
    <div className="bw-page">
      <p className="bw-muted">Résultats pour « {q} »</p>
      {found.length ? (
        found.map(([a, site]) => (
          <div key={a} className="bw-result">
            <button type="button" onClick={() => go(a)}>
              {site.title}
            </button>
            <small>{a}</small>
            <p>{site.snippet}</p>
          </div>
        ))
      ) : (
        <p>Aucun résultat. Essayez « laBonneCarte », « météo », « recette » ou « Père Noël ».</p>
      )}
    </div>
  );
}

function Browser({ now, onClose, bottom }: { now: Date; onClose: () => void; bottom: number }) {
  const [hist, setHist] = useState({ list: [HOME], i: 0, n: 0 });
  const address = hist.list[hist.i];
  const [typed, setTyped] = useState<string | null>(null); // texte de la barre d'adresse en cours de saisie
  const go: Go = (a) => {
    setTyped(null);
    if (a === LBC) rememberLbc();
    setHist((h) => ({ list: [...h.list.slice(0, h.i + 1), a], i: h.i + 1, n: h.n + 1 }));
  };
  const step = (d: -1 | 1) => {
    setTyped(null);
    setHist((h) => ({ ...h, i: Math.max(0, Math.min(h.list.length - 1, h.i + d)), n: h.n + 1 }));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = typed ?? address;
    const a = clean(t);
    // nom connu d'un site → le site ; un mot sans point (ou une phrase) : on le cherche ; sinon c'est une adresse
    go(ALIASES[a] ?? (/^[^\s]+\.[^\s]+$/.test(a) ? a : searchAddress(t)));
  };
  const search = address.startsWith(`${HOME}/recherche?q=`) ? address.slice(`${HOME}/recherche?q=`.length) : null;
  const site = search == null ? SITES[address] : null;
  const title = search != null ? `${search} – Flocon` : site ? site.title : "Page introuvable";
  return (
    <div className="bw" style={{ height: `${100 - bottom}%` }} onClick={(e) => e.stopPropagation()}>
      <div className="bw-tabs">
        <span className="bw-tab">{title}</span>
        <button type="button" className="bw-close" onClick={onClose} aria-label="Fermer le navigateur">
          ✕
        </button>
      </div>
      <form className="bw-bar" onSubmit={submit}>
        <button type="button" onClick={() => step(-1)} disabled={hist.i === 0} aria-label="Précédent">
          ←
        </button>
        <button type="button" onClick={() => step(1)} disabled={hist.i === hist.list.length - 1} aria-label="Suivant">
          →
        </button>
        <button type="button" onClick={() => setHist((h) => ({ ...h, n: h.n + 1 }))} aria-label="Actualiser">
          ↻
        </button>
        <button type="button" onClick={() => go(HOME)} aria-label="Accueil">
          ⌂
        </button>
        <input
          value={typed ?? address}
          onChange={(e) => setTyped(e.target.value)}
          onFocus={(e) => e.target.select()}
          aria-label="Adresse"
          spellCheck={false}
          autoComplete="off"
        />
      </form>
      {/* petite barre de chargement à chaque page (rejouée par la clé) */}
      <div className="bw-progress" key={hist.n} />
      <div className="bw-view" key={`v${hist.n}`}>
        {search != null ? (
          <Results q={search} go={go} />
        ) : site ? (
          site.body(go, now)
        ) : (
          <div className="bw-page bw-center">
            <h1>Page introuvable</h1>
            <p>Impossible de trouver « {address} ». Vérifiez l&apos;adresse.</p>
            <button type="button" className="bw-link" onClick={() => go(HOME)}>
              Retour à l&apos;accueil
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** session ouverte, gros plan : icônes cliquables et fenêtre du navigateur */
export function DesktopOverlay({ now, geom, onGame }: { now: Date; geom: ScreenGeom; onGame?: (id: GameId) => void }) {
  // une seule fenêtre à la fois : le navigateur, ou l'explorateur (Documents / Corbeille : le jeu caché)
  const [win, setWin] = useState<null | "browser" | Folder>(null);
  const portrait = geom.h > geom.w;
  const bottom = (TASKBAR_H / geom.h) * 100;
  return (
    <div className={`dk-screen ${portrait ? "is-portrait" : ""}`} style={screenBox(geom)}>
      {DESK_ICONS.map((label, i) => {
        const p = deskIcon(i, geom);
        return (
        <button
          key={label}
          type="button"
          className="dk-icon is-app"
          style={{ left: `${(p.x / geom.w) * 100}%`, top: `${(p.y / geom.h) * 100}%`, width: `${(p.size / geom.w) * 100}%`, height: `${(p.size / geom.h) * 100}%` }}
          aria-label={label}
          onClick={() => {
            if (label === "Internet") setWin("browser");
            if (label === "Documents") setWin("documents");
            if (label === "Photos") setWin("photos");
            if (label === "Jeux") setWin("jeux");
            if (label === "Corbeille") setWin("corbeille");
          }}
        />
        );
      })}
      {win === "browser" && <Browser now={now} onClose={() => setWin(null)} bottom={bottom} />}
      {win !== null && win !== "browser" && <Explorer key={win} folder={win} tablet={portrait} onClose={() => setWin(null)} onGame={onGame} bottom={bottom} />}
      <style jsx global>{`
        /* unité --u : 1 % du grand côté de l'écran (un peu plus en portrait, pour rester lisible au téléphone) */
        .dk-screen {
          position: absolute;
          container-type: size;
          --u: 1.196cqmax;
          font-family: "Segoe UI", Helvetica, Arial, sans-serif;
        }
        .dk-screen.is-portrait {
          --u: 1.15cqmax;
        }
        .dk-icon {
          position: absolute;
          border: none;
          border-radius: calc(0.6 * var(--u));
          background: transparent;
        }
        .dk-icon.is-app {
          cursor: pointer;
        }
        .dk-icon.is-app:hover {
          background: rgba(255, 255, 255, 0.14);
        }
        .bw {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          display: flex;
          flex-direction: column;
          background: #fff;
          color: #1d2330;
          font-size: calc(1.7 * var(--u));
          box-shadow: 0 0 calc(2 * var(--u)) rgba(0, 0, 0, 0.5);
          animation: bw-open 0.25s ease-out;
        }
        @keyframes bw-open {
          from {
            transform: scale(0.92);
            opacity: 0;
          }
        }
        .bw button {
          font: inherit;
          cursor: pointer;
        }
        .bw-tabs {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          background: #d9dee8;
          padding: calc(0.6 * var(--u)) calc(0.6 * var(--u)) 0;
        }
        .bw-tab {
          max-width: 60%;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          background: #f3f5f9;
          border-radius: calc(0.8 * var(--u)) calc(0.8 * var(--u)) 0 0;
          padding: calc(0.5 * var(--u)) calc(1.6 * var(--u));
        }
        .bw-close {
          border: none;
          background: none;
          padding: calc(0.4 * var(--u)) calc(1 * var(--u));
          margin-bottom: calc(0.3 * var(--u));
          border-radius: calc(0.4 * var(--u));
        }
        .bw-close:hover {
          background: #e0525a;
          color: #fff;
        }
        .bw-bar {
          display: flex;
          align-items: center;
          gap: calc(0.4 * var(--u));
          background: #f3f5f9;
          padding: calc(0.6 * var(--u));
          border-bottom: 1px solid #d9dee8;
        }
        .bw-bar button {
          border: none;
          background: none;
          width: calc(3.2 * var(--u));
          height: calc(3.2 * var(--u));
          border-radius: 50%;
          color: #3a4256;
        }
        .bw-bar button:hover:not(:disabled) {
          background: #e1e5ee;
        }
        .bw-bar button:disabled {
          color: #b3b9c6;
          cursor: default;
        }
        .bw-bar input {
          flex: 1;
          min-width: 0;
          font: inherit;
          padding: calc(0.6 * var(--u)) calc(1.4 * var(--u));
          border: 1px solid #cfd5e0;
          border-radius: calc(2 * var(--u));
          background: #fff;
          color: #1d2330;
          outline: none;
        }
        .bw-bar input:focus {
          border-color: #3d8be0;
        }
        .bw-progress {
          height: calc(0.35 * var(--u));
          background: #3d8be0;
          transform-origin: left;
          animation: bw-load 0.5s ease-out forwards;
        }
        @keyframes bw-load {
          0% {
            transform: scaleX(0);
            opacity: 1;
          }
          80% {
            transform: scaleX(1);
            opacity: 1;
          }
          100% {
            transform: scaleX(1);
            opacity: 0;
          }
        }
        .bw-view {
          flex: 1;
          overflow-y: auto;
          animation: bw-show 0.35s ease-out;
        }
        @keyframes bw-show {
          from {
            opacity: 0;
          }
        }
        .bw-page {
          padding: calc(2 * var(--u)) calc(3 * var(--u));
          line-height: 1.4;
        }
        .bw-page h1 {
          font-size: calc(3 * var(--u));
          margin: 0 0 calc(1.4 * var(--u));
          color: #b3202a;
        }
        .bw-page h2 {
          font-size: calc(2 * var(--u));
          margin: calc(1.4 * var(--u)) 0 calc(0.4 * var(--u));
        }
        .bw-page p,
        .bw-page ul,
        .bw-page ol {
          margin: calc(0.4 * var(--u)) 0;
        }
        .bw-page ul,
        .bw-page ol {
          padding-left: calc(3 * var(--u));
        }
        .bw-center {
          text-align: center;
        }
        .bw-big {
          font-size: calc(4.4 * var(--u));
          font-weight: 300;
        }
        .bw-muted {
          color: #6b7386;
        }
        .bw-home {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: calc(2 * var(--u));
          padding-top: calc(4 * var(--u));
        }
        .bw-logo {
          font-size: calc(6 * var(--u));
          font-weight: 700;
          letter-spacing: -calc(0.1 * var(--u));
        }
        .bw-logo span:nth-child(3n + 1) {
          color: #3d8be0;
        }
        .bw-logo span:nth-child(3n + 2) {
          color: #b3202a;
        }
        .bw-logo span:nth-child(3n) {
          color: #2f8a4c;
        }
        .bw-search {
          display: flex;
          gap: calc(0.8 * var(--u));
          width: min(100%, calc(60 * var(--u)));
        }
        .bw-search input {
          flex: 1;
          min-width: 0;
          font: inherit;
          padding: calc(0.9 * var(--u)) calc(1.8 * var(--u));
          border: 1px solid #cfd5e0;
          border-radius: calc(3 * var(--u));
          outline: none;
          color: #1d2330;
          background: #fff;
        }
        .bw-search button {
          border: none;
          border-radius: calc(3 * var(--u));
          padding: 0 calc(2 * var(--u));
          background: #3d8be0;
          color: #fff;
        }
        .bw-tiles {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(calc(26 * var(--u)), 1fr));
          gap: calc(1 * var(--u));
          width: min(100%, calc(60 * var(--u)));
        }
        .bw-tiles button {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: calc(1 * var(--u)) calc(1.4 * var(--u));
          border: 1px solid #e1e5ee;
          border-radius: calc(1 * var(--u));
          background: #f7f9fc;
          text-align: left;
          color: #1d2330;
        }
        .bw-tiles button:hover {
          background: #eaf2fd;
        }
        .bw-tiles small,
        .bw-result small {
          color: #2f8a4c;
        }
        .bw-result {
          margin: calc(1.4 * var(--u)) 0;
        }
        .bw-result small {
          display: block;
        }
        .bw-result button,
        .bw-link {
          border: none;
          background: none;
          padding: 0;
          color: #1a56b8;
          font-size: calc(2 * var(--u));
          text-decoration: underline;
        }
        .bw-result p {
          color: #4a5266;
        }
        .bw-today {
          display: flex;
          align-items: center;
          gap: calc(2 * var(--u));
        }
        .bw-days {
          display: flex;
          gap: calc(1 * var(--u));
          list-style: none;
          padding: 0 !important;
          margin-top: calc(2 * var(--u)) !important;
        }
        .bw-days li {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: calc(1 * var(--u)) 0;
          border-radius: calc(1 * var(--u));
          background: #eef4fc;
        }
        .bw-icon {
          font-size: calc(3 * var(--u));
          color: #3d8be0;
        }
        .lbc {
          min-height: 100%;
          background: #f4f6f5;
        }
        .lbc-head {
          display: flex;
          flex-wrap: wrap;
          gap: calc(0.8 * var(--u));
          align-items: center;
          justify-content: space-between;
          padding: calc(1.4 * var(--u)) calc(3 * var(--u));
          background: #fff;
          border-bottom: 1px solid #e1e5ee;
        }
        .lbc-logo {
          font-size: calc(3.2 * var(--u));
          font-weight: 700;
          color: #1e7a4f;
          letter-spacing: -calc(0.1 * var(--u));
        }
        .lbc-logo b {
          color: #c8302c;
        }
        .lbc-post {
          border: none;
          border-radius: calc(1 * var(--u));
          padding: calc(0.9 * var(--u)) calc(1.8 * var(--u));
          background: #c8302c;
          color: #fff;
          font-weight: 600;
        }
        .lbc-notice {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: calc(1 * var(--u));
          margin: calc(1.4 * var(--u)) calc(3 * var(--u)) 0;
          padding: calc(1 * var(--u)) calc(1.6 * var(--u));
          border-radius: calc(1 * var(--u));
          background: #e7efe9;
          color: #14532d;
        }
        .lbc-notice button {
          border: none;
          background: none;
          color: inherit;
        }
        .lbc-search {
          display: flex;
          flex-wrap: wrap;
          gap: calc(0.8 * var(--u));
          margin: calc(1.6 * var(--u)) calc(3 * var(--u)) 0;
          padding: calc(1.2 * var(--u));
          border-radius: calc(1.2 * var(--u));
          background: #fff;
          box-shadow: 0 calc(0.2 * var(--u)) calc(0.8 * var(--u)) rgba(0, 0, 0, 0.08);
        }
        .lbc-search input,
        .lbc-search select {
          font: inherit;
          min-width: 0;
          padding: calc(0.8 * var(--u)) calc(1.2 * var(--u));
          border: 1px solid #cfd5e0;
          border-radius: calc(0.8 * var(--u));
          background: #fff;
          color: #1d2330;
          outline: none;
        }
        .lbc-search input {
          flex: 1;
        }
        .lbc-search button {
          border: none;
          border-radius: calc(0.8 * var(--u));
          padding: 0 calc(1.8 * var(--u));
          background: #1e7a4f;
          color: #fff;
          font-weight: 600;
        }
        .lbc-cats {
          display: flex;
          flex-wrap: wrap;
          gap: calc(0.6 * var(--u));
          margin: calc(1.4 * var(--u)) calc(3 * var(--u)) 0;
        }
        .lbc-cats button {
          border: 1px solid #cfd5e0;
          border-radius: calc(2 * var(--u));
          padding: calc(0.3 * var(--u)) calc(1.2 * var(--u));
          background: #fff;
          color: #3a4256;
        }
        .lbc-cats button.is-on {
          border-color: #1e7a4f;
          background: #1e7a4f;
          color: #fff;
        }
        .lbc-count {
          margin: calc(1.6 * var(--u)) calc(3 * var(--u)) 0;
          color: #4a5266;
        }
        .lbc-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: calc(0.6 * var(--u));
          margin: calc(1.4 * var(--u)) calc(3 * var(--u)) calc(2 * var(--u));
          padding: calc(2.4 * var(--u));
          border-radius: calc(1.2 * var(--u));
          background: #fff;
          color: #4a5266;
          text-align: center;
        }
        .lbc-pad {
          padding: calc(1.4 * var(--u)) calc(3 * var(--u)) calc(2 * var(--u));
        }
        .lbc-pad h2 {
          font-size: calc(2.2 * var(--u));
          margin: calc(1 * var(--u)) 0 calc(0.6 * var(--u));
          color: #1d2330;
        }
        .lbc-muted {
          color: #6b7386;
        }
        .lbc-logo {
          border: none;
          background: none;
          padding: 0;
          font: inherit;
        }
        .lbc-head .lbc-logo {
          font-size: calc(3.2 * var(--u));
          font-weight: 700;
          color: #1e7a4f;
        }
        .lbc-actions {
          display: flex;
          gap: calc(0.8 * var(--u));
        }
        .lbc-mine {
          border: 1px solid #cfd5e0;
          border-radius: calc(1 * var(--u));
          padding: calc(0.8 * var(--u)) calc(1.4 * var(--u));
          background: #fff;
          color: #1d2330;
          position: relative;
        }
        .lbc-badge {
          display: inline-block;
          margin-left: calc(0.6 * var(--u));
          min-width: calc(2.2 * var(--u));
          padding: 0 calc(0.5 * var(--u));
          border-radius: calc(1.2 * var(--u));
          background: #c8302c;
          color: #fff;
          font-size: calc(1.4 * var(--u));
          text-align: center;
        }
        .lbc-row {
          display: flex;
          flex-wrap: wrap;
          gap: calc(0.8 * var(--u));
          margin: calc(0.6 * var(--u)) 0;
        }
        .lbc-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: calc(9 * var(--u));
          padding: calc(0.5 * var(--u));
          border: 2px solid transparent;
          border-radius: calc(0.8 * var(--u));
          background: #fff;
          color: #1d2330;
          font-size: calc(1.3 * var(--u));
          line-height: 1.2;
        }
        .bw button.lbc-card {
          font-size: calc(1.3 * var(--u));
          line-height: 1.2;
        }
        button.lbc-card:hover {
          border-color: #b9d6c6;
        }
        .lbc-card.is-on {
          border-color: #1e7a4f;
          background: #e7efe9;
        }
        .lbc-card.is-dim {
          opacity: 0.35;
        }
        .lbc-card svg {
          width: 100%;
          display: block;
        }
        .lbc-cname {
          margin-top: calc(0.3 * var(--u));
          font-weight: 600;
        }
        .lbc-rar {
          color: #6b7386;
        }
        .lbc-rar.is-faisceaux {
          color: #1a56b8;
        }
        .lbc-rar.is-radiant {
          color: #b07d10;
        }
        .lbc-ad {
          margin: calc(1 * var(--u)) 0;
          padding: calc(1.2 * var(--u)) calc(1.6 * var(--u));
          border-radius: calc(1.2 * var(--u));
          background: #fff;
          box-shadow: 0 calc(0.2 * var(--u)) calc(0.8 * var(--u)) rgba(0, 0, 0, 0.06);
        }
        .lbc-ad p {
          margin: calc(0.3 * var(--u)) 0;
        }
        .lbc-offer {
          margin-top: calc(1 * var(--u));
          padding-top: calc(1 * var(--u));
          border-top: 1px dashed #cfd5e0;
        }
        .lbc-wants {
          color: #4a5266;
          font-style: italic;
        }
        .lbc-btns {
          display: flex;
          justify-content: flex-end;
          gap: calc(0.8 * var(--u));
          margin-top: calc(1 * var(--u));
        }
        .lbc-go,
        .lbc-ghost {
          border-radius: calc(0.8 * var(--u));
          padding: calc(0.7 * var(--u)) calc(1.8 * var(--u));
          font-weight: 600;
        }
        .lbc-go {
          border: none;
          background: #1e7a4f;
          color: #fff;
        }
        .lbc-ghost {
          border: 1px solid #cfd5e0;
          background: #fff;
          color: #3a4256;
        }
        .lbc-go:disabled,
        .lbc-ghost:disabled,
        .lbc-link:disabled {
          opacity: 0.5;
          cursor: default;
        }
        .lbc-link {
          margin-top: calc(0.8 * var(--u));
          border: none;
          background: none;
          padding: 0;
          color: #c8302c;
          text-decoration: underline;
        }
        .lbc-field {
          display: flex;
          flex-direction: column;
          gap: calc(0.4 * var(--u));
          margin-top: calc(1.4 * var(--u));
          color: #4a5266;
        }
        .lbc-field input {
          font: inherit;
          padding: calc(0.8 * var(--u)) calc(1.2 * var(--u));
          border: 1px solid #cfd5e0;
          border-radius: calc(0.8 * var(--u));
          background: #fff;
          color: #1d2330;
          outline: none;
        }
        .lbc-ok,
        .lbc-st.is-accepted {
          color: #1e7a4f;
          font-weight: 600;
        }
        .lbc-st.is-pending {
          color: #b07d10;
        }
        .lbc-st.is-refused,
        .lbc-st.is-void,
        .lbc-st.is-withdrawn {
          color: #6b7386;
        }
        .lbc-swap {
          display: flex;
          align-items: center;
          gap: calc(1 * var(--u));
          flex-wrap: wrap;
        }
        .lbc-arrow {
          font-size: calc(3 * var(--u));
          color: #6b7386;
        }
        .lbc-empty svg {
          width: calc(10 * var(--u));
        }
        .lbc-empty strong {
          color: #1d2330;
        }
        .bw-page article {
          border-bottom: 1px solid #e1e5ee;
          padding-bottom: calc(1 * var(--u));
        }
      `}</style>
    </div>
  );
}
