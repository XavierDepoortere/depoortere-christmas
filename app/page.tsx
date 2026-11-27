"use client";

import { useEffect, useState, type CSSProperties } from "react";
import SantaLetter from "./components/village/SantaLetter";
import VillageScene from "./components/village/VillageScene";
import SleighGame from "./components/games/SleighGame";
import SnowballGame from "./components/games/SnowballGame";
import ScoresBoard from "./components/games/ScoresBoard";
import KitchenInterior from "./components/house/KitchenInterior";
import HouseInterior from "./components/house/HouseInterior";
import { GameId, useClue, useDiscoveredGames } from "./components/games/discovery";
import LoginDialog from "./components/session/LoginDialog";
import { useSession } from "./components/session/useSession";


export interface Participant {
  id: string;
  name: string;
  giftIdea1: string | null;
  giftIdea2: string | null;
  giftIdea3: string | null;
}

export default function Christmas() {
  // lettre au Père Noël (boîte aux lettres du village) : le tirage au sort
  const [letterOpen, setLetterOpen] = useState(false);
  const [game, setGame] = useState<GameId | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  // Dans la maison familiale (porte du village) et tableau des scores (trophée du salon)
  const [inside, setInside] = useState(false);
  const [inKitchen, setInKitchen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const { discovered, discover } = useDiscoveredGames();
  const { clueFound, findClue } = useClue();
  // participant connecté (code personnel) ; null = invité
  const { me, login } = useSession();
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    const fetchParticipants = async () => (await fetch("/api/christmas-participants")).json();
    const init = async () => {
      let data = await fetchParticipants();
      // S'il n'y a pas encore de participants, on les crée
      if (!data || data.length === 0) {
        await fetch("/api/christmas-participants", { method: "POST" });
        data = await fetchParticipants();
      }
      setParticipants(data);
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
          paused={game !== null || inside || inKitchen || letterOpen}
          discovered={discovered}
          onEnterHouse={() => setInside(true)}
          onEnterKitchen={() => setInKitchen(true)}
          clueFound={clueFound}
          onSleigh={() => openGame("traineau")}
          onElf={() => openGame("boules")}
          onMailbox={() => setLetterOpen(true)}
          playerName={me?.name ?? null}
        />

        {letterOpen && <SantaLetter me={me} total={participants.length} onLogin={() => setLoginOpen(true)} onClose={() => setLetterOpen(false)} />}
        {inside && (
          <HouseInterior
            onExit={() => {
              setInside(false);
              setScoresOpen(false);
            }}
            onTrophy={() => setScoresOpen(true)}
            onClue={findClue}
          />
        )}
        {inKitchen && (
          <KitchenInterior
            onExit={() => setInKitchen(false)}
            participants={participants}
            onSaveIdeas={saveIdeas}
            meId={me?.id ?? null}
            onLogin={() => setLoginOpen(true)}
          />
        )}
        {inside && scoresOpen && (
          <div className="absolute top-0 z-89 w-full bg-black/50">
            <ScoresBoard discovered={discovered} onPlay={openGame} onClose={() => setScoresOpen(false)} />
          </div>
        )}
      </div>

      {game === "traineau" && <SleighGame onClose={() => setGame(null)} />}
      {game === "boules" && <SnowballGame onClose={() => setGame(null)} />}
      {loginOpen && <LoginDialog names={participants.map((p) => p.name)} onLogin={login} onClose={() => setLoginOpen(false)} />}
    </div>
  );
}
