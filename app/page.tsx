"use client";

import { useEffect, useState, type CSSProperties } from "react";
import SantaLetter from "./components/village/SantaLetter";
import MailLetter, { useUnreadMail } from "./components/village/MailLetter";
import VillageScene from "./components/village/VillageScene";
import SleighGame from "./components/games/SleighGame";
import SnowballGame from "./components/games/SnowballGame";
import RennesGame from "./components/games/RennesGame";
import ScoresBoard from "./components/games/ScoresBoard";
import KitchenInterior from "./components/house/KitchenInterior";
import HouseInterior from "./components/house/HouseInterior";
import Pocket from "./components/house/Pocket";
import { useOfficeOpen } from "./components/house/officeKey";
import BoosterOpen from "./components/cards/BoosterOpen";
import { usePendingSachet } from "./components/cards/sachets";
import ParcelOpen from "./components/cards/ParcelOpen";
import { useParcels, type Parcel } from "./components/cards/parcels";
import { GameId, useClue, useDiscoveredGames } from "./components/games/discovery";
import LoginDialog from "./components/session/LoginDialog";
import { useSession } from "./components/session/useSession";
import { canSeeStats } from "@/lib/statsAccess";


export interface Participant {
  id: string;
  name: string;
  giftIdea1: string | null;
  giftIdea2: string | null;
  giftIdea3: string | null;
  isGuest?: boolean; // compte invité : dans les idées cadeaux, pas dans le tirage ni la connexion famille
}

export default function Christmas() {
  // lettre au Père Noël (boîte aux lettres du village) : le tirage au sort ; une fois SON bureau ouvert,
  // la réponse du Père Noël est posée sur le bureau de la maison et n'est plus dans la boîte
  const [letterOpen, setLetterOpen] = useState(false);
  const [game, setGame] = useState<GameId | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  // Dans la maison familiale (porte du village) et tableau des scores (trophée du salon)
  const [inside, setInside] = useState(false);
  const [inKitchen, setInKitchen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const { discovered, discover } = useDiscoveredGames();
  const { clueFound, findClue } = useClue();
  // personne connectée (code personnel ; compte invité possible) ; null = visiteur sans compte
  const { me, login, createGuest, logout } = useSession();
  // seuls les participants (pas les comptes invités) ont la lettre au Père Noël ; les invités ont aussi
  // leurs idées cadeaux
  const family = me && !me.isGuest ? me : null;
  // la famille seule (tirage, connexion par prénom) ; les idées cadeaux montrent aussi les invités
  const familyList = participants.filter((p) => !p.isGuest);
  // fenêtre de connexion : "login" (depuis la lettre / la cuisine), "account" (bouton du village : mon compte)
  const [loginOpen, setLoginOpen] = useState<false | "login" | "account">(false);
  // sachet de cartes qui attend dans la boîte aux lettres, et celui qu'on est en train d'ouvrir
  const pendingSachet = usePendingSachet();
  const [sachetOpen, setSachetOpen] = useState<string | null>(null);
  // courrier du Père Noël (annonce) pas encore lu, et sa fenêtre
  const unreadMail = useUnreadMail();
  const [mailOpen, setMailOpen] = useState(false);
  // colis de laBonneCarte (cartes échangées ou rendues), prioritaires dans la boîte aux lettres
  const parcels = useParcels();
  const officeOpen = useOfficeOpen();
  const [parcelOpen, setParcelOpen] = useState<Parcel | null>(null);

  useEffect(() => {
    const fetchParticipants = async () => (await fetch("/api/christmas-participants")).json();
    const init = async () => {
      let data = await fetchParticipants();
      // S'il n'y a pas encore de participants, on les crée
      if (!data || data.length === 0) {
        await fetch("/api/christmas-participants", { method: "POST" });
        data = await fetchParticipants();
      }
      // en cas d'erreur du serveur ({ error }), on garde une liste vide plutôt que de tout casser
      setParticipants(Array.isArray(data) ? data : []);
    };
    init();
  }, []);

  // Idées cadeaux : saisies sur la liste scotchée à la hotte de la cuisine
  const saveIdeas = async (participantId: string, [giftIdea1, giftIdea2, giftIdea3]: [string, string, string]) => {
    const res = await fetch("/api/christmas-gift-ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId, giftIdea1, giftIdea2, giftIdea3 }),
    });
    if (!res.ok) throw new Error("Enregistrement des idées impossible");
    const updated: Pick<Participant, "id" | "giftIdea1" | "giftIdea2" | "giftIdea3"> = await res.json();
    setParticipants((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
  };

  const openGame = (id: GameId) => {
    discover(id);
    setLetterOpen(false);
    setScoresOpen(false);
    setGame(id);
  };

  return (
    // sans barre de navigation : les fenêtres plein écran n'ont plus à laisser sa place en haut
    <div className="christmas" style={{ "--header-height": "0px" } as CSSProperties}>
      <div className="main relative min-h-dvh">
        <VillageScene
          paused={game !== null || inside || inKitchen || letterOpen || mailOpen || sachetOpen !== null || parcelOpen !== null}
          discovered={discovered}
          onEnterHouse={() => setInside(true)}
          onEnterKitchen={() => setInKitchen(true)}
          clueFound={clueFound}
          onSleigh={() => openGame("traineau")}
          onElf={() => openGame("boules")}
          onMailbox={() => (parcels[0] ? setParcelOpen(parcels[0]) : pendingSachet ? setSachetOpen(pendingSachet) : unreadMail ? setMailOpen(true) : setLetterOpen(true))}
          hasMail={parcels.length > 0 || !!pendingSachet || unreadMail}
          playerName={me?.name ?? null}
          statsAllowed={canSeeStats(me)}
        />

        {mailOpen && <MailLetter onClose={() => setMailOpen(false)} />}
        {letterOpen && (
          <SantaLetter
            me={family}
            total={familyList.length}
            officeOpen={officeOpen}
            onLogin={() => setLoginOpen("login")}
            onClose={() => setLetterOpen(false)}
          />
        )}
        {inside && (
          <HouseInterior
            onExit={() => {
              setInside(false);
              setScoresOpen(false);
            }}
            onTrophy={() => setScoresOpen(true)}
            onClue={findClue}
            onGame={openGame}
            me={family}
          />
        )}
        {inKitchen && (
          <KitchenInterior
            onExit={() => setInKitchen(false)}
            participants={participants}
            onSaveIdeas={saveIdeas}
            meId={me?.id ?? null}
            onLogin={() => setLoginOpen("login")}
          />
        )}
        {inside && scoresOpen && (
          <div className="absolute top-0 z-89 w-full bg-black/50">
            <ScoresBoard discovered={discovered} onPlay={openGame} onClose={() => setScoresOpen(false)} />
          </div>
        )}
      </div>

      {/* poche (clé, cartes à ranger) : suit le joueur dehors et dans les maisons, cachée pendant les jeux */}
      {game === null && !letterOpen && !mailOpen && <Pocket />}
      {sachetOpen && <BoosterOpen name={sachetOpen} onClose={() => setSachetOpen(null)} />}
      {parcelOpen && <ParcelOpen parcel={parcelOpen} onClose={() => setParcelOpen(null)} />}
      {game === "traineau" && <SleighGame onClose={() => setGame(null)} />}
      {game === "boules" && <SnowballGame onClose={() => setGame(null)} />}
      {game === "rennes" && <RennesGame onClose={() => setGame(null)} />}
      {/* mon compte (dehors seulement) : se connecter, créer un compte invité, se déconnecter */}
      {!inside && !inKitchen && !letterOpen && !mailOpen && game === null && !sachetOpen && !parcelOpen && (
        <button className="pg-account" onClick={() => setLoginOpen("account")} aria-label="Mon compte" title={me ? `Connecté : ${me.name}` : "Se connecter ou créer un compte"}>
          {me ? me.name.charAt(0).toLocaleUpperCase("fr") : "👤"}
        </button>
      )}
      {loginOpen && (
        <LoginDialog
          names={familyList.map((p) => p.name)}
          me={loginOpen === "account" ? me : null}
          onLogin={login}
          onCreateGuest={createGuest}
          onLogout={logout}
          onClose={() => setLoginOpen(false)}
        />
      )}
      <style jsx>{`
        .pg-account {
          position: fixed;
          top: 0.75rem;
          right: 0.75rem;
          z-index: 40;
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          border: 1.5px solid rgba(255, 255, 255, 0.35);
          color: #fff;
          font-weight: 800;
          font-size: 1.05rem;
          line-height: 1;
          -webkit-tap-highlight-color: transparent;
        }
      `}</style>
    </div>
  );
}
