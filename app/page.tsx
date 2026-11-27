"use client";

import { shuffleArray } from "@/lib/christmas";
import { LayoutGrid, X } from "lucide-react";
import clsx from "clsx";
import { useEffect, useState } from "react";
import ChristmasParticipant from "./components/ChristmasParticipant";
import ChristmasIdea from "./components/ChristmasIdea";
import CountdownCard from "./components/CountdownCard";
import FinalScoreCard from "./components/FinalScoreCard";
import ChristmasDraw from "./components/ChristmasDraw";

export interface Participant {
  id: string;
  name: string;
  drawsMade: Array<{ drawn: { name: string } }>;
  drawsReceived: any[];
  giftIdea1: string | null;
  giftIdea2: string | null;
  giftIdea3: string | null;
}
export default function Christmas() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDraw, setIsDraw] = useState(false);
  const [isIdea, setIsIdea] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isParticipant, setIsParticipant] = useState(false);
  const [showCountdown, setShowCountdown] = useState(false);
  const [showFinalScoreCard, setShowFinalScoreCard] = useState(false);
  const [specialActive, setSpecialActive] = useState(false);
  const [gameTime, setGameTime] = useState(0);
  const [isGameActive, setIsGameActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [screenWidth, setScreenWidth] = useState<number>(0);
  const [flakesWithRandom, setGoldFlakes] = useState<
    {
      id: number;
      special: boolean;
      leftRandom: number;
      clicked: boolean;
      time: number;
    }[]
  >([]);
  const [score, setScore] = useState(-1);
  useEffect(() => {
    setScreenWidth(window.innerWidth);

    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);
  // 👉 Fonction pour récupérer les participants
  const fetchParticipants = async () => {
    const res = await fetch("/api/christmas-participants");
    return await res.json();
  };

  // 👉 Fonction pour créer les participants si vide
  const createParticipants = async () => {
    await fetch("/api/christmas-participants", {
      method: "POST",
    });
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);

      let data = await fetchParticipants();

      // S’il n’y a pas de participants → on crée
      if (!data || data.length === 0) {
        console.log("Aucun participant, création…");
        await createParticipants();

        // On recharge la liste après création
        data = await fetchParticipants();
      }

      setParticipants(data);
      setLoading(false);
      console.log("Participants chargés:", data);
    };

    init();
  }, [setParticipants]);

  useEffect(() => {
    const screenWidth = window.innerWidth;
    let maxLeft = 1500;

    if (screenWidth < 600) {
      maxLeft = 400;
    } else if (screenWidth < 1000) {
      maxLeft = 800;
    }

    const maxGoldFlakes = screenWidth < 600 ? 25 : 65;

    // Flocons normaux
    const normalFlakes = [
      { id: 10, special: false, clicked: false, time: 23 },
      { id: 11, special: false, clicked: false, time: 17 },
      { id: 12, special: false, clicked: false, time: 13 },
    ];

    // Flocons gold
    const goldFlakes = Array.from({ length: maxGoldFlakes }, (_, i) => ({
      id: 100 + i, // 🔹 IDs uniques pour éviter les conflits
      special: true,
      clicked: false,
      time: Math.floor(Math.random() * (30 - 10 + 1)) + 10,
    }));

    const shuffled = shuffleArray([...normalFlakes, ...goldFlakes]).map(
      (f) => ({
        ...f,
        leftRandom: Math.floor(Math.random() * maxLeft),
        clicked: false,
        time: f.time,
      })
    );

    setGoldFlakes(shuffled);
  }, []);

  // Mélange et ajoute leftRandom directement

  const handleGoldClick = (id: number) => {
    const flake = flakesWithRandom.find((f) => f.id === id);
    if (!flake) return;

    // Si c'est un flocon "non spécial"
    if (!flake.special && specialActive === false) {
      // 👉 Active les flocons spéciaux + lance le compte à rebours
      setSpecialActive(true);
      setShowCountdown(true);
    }
    if (gameTime == 0) return;
    // Gère le clic visuel
    setGoldFlakes((flakes) =>
      flakes.map((f) => (f.id === id ? { ...f, clicked: true } : f))
    );
    setScore((s) => s + 1);
    // Le flocon redevient visible après 10s
    setTimeout(() => {
      setGoldFlakes((flakes) =>
        flakes.map((f) => (f.id === id ? { ...f, clicked: false } : f))
      );
    }, 10000);
  };
  useEffect(() => {
    if (!isGameActive) return;

    if (gameTime > 0) {
      const timer = setInterval(() => {
        setGameTime((t) => t - 1);
      }, 1000);
      return () => clearInterval(timer);
    } else {
      setIsGameActive(false);
      setSpecialActive(false);
      setShowFinalScoreCard(true);
    }
  }, [isGameActive, gameTime]);

  const handeMenu = () => {
    setIsOpen((prev) => !prev);
  };
  const handeHome = () => {
    setIsDraw(false);
    setIsIdea(false);
    setIsParticipant(false);
  };
  const handeDraw = () => {
    setIsDraw((prev) => !prev);
    setIsOpen((prev) => !prev);
    setIsParticipant(false);
    setIsIdea(false);
  };
  const handeIdea = () => {
    setIsDraw(false);
    setIsParticipant(false);
    setIsIdea((prev) => !prev);
    setIsOpen((prev) => !prev);
  };
  const handeParticipant = () => {
    setIsDraw(false);
    setIsIdea(false);
    setIsOpen((prev) => !prev);
    setIsParticipant((prev) => !prev);
  };

  return (
    <div className="christmas">
      <div className="header">
        <div className="nav container">
          <button onClick={handeHome} className="nav__logo">
            {screenWidth > 1000 ? (
              <img
                src="/depoorteres-christmas-2025.png"
                alt="image"
                className="w-20 p-2"
              />
            ) : (
              "Depoortere's Christmas 2025"
            )}
          </button>

          <div className={`nav__menu ${isOpen ? "show-menu" : ""}`}>
            <ul className="nav__list">
              <li>
                <button onClick={handeParticipant} className="nav__link">
                  Participants
                </button>
              </li>
              <li>
                <button onClick={handeDraw} className="nav__link">
                  Tirage au sort
                </button>
              </li>
              <li>
                <button onClick={handeIdea} className="nav__link">
                  Idées cadeaux
                </button>
              </li>
            </ul>

            <div className="nav__close">
              <X onClick={handeMenu} />
            </div>
          </div>

          <div className="nav__toggle">
            <LayoutGrid onClick={handeMenu} />
          </div>
        </div>
      </div>

      <div className="main relative h-screen">
        <section className="home">
          <div className="snow">
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 17 } as React.CSSProperties}></span>
            <span style={{ "--i": 26 } as React.CSSProperties}></span>
            <span style={{ "--i": 15 } as React.CSSProperties}></span>
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 21 } as React.CSSProperties}></span>
            <span style={{ "--i": 18 } as React.CSSProperties}></span>
            <span style={{ "--i": 16 } as React.CSSProperties}></span>
            <span style={{ "--i": 19 } as React.CSSProperties}></span>
            <span style={{ "--i": 20 } as React.CSSProperties}></span>
            <span style={{ "--i": 22 } as React.CSSProperties}></span>
            <span style={{ "--i": 25 } as React.CSSProperties}></span>
            <span style={{ "--i": 28 } as React.CSSProperties}></span>
            <span style={{ "--i": 25 } as React.CSSProperties}></span>
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 15 } as React.CSSProperties}></span>
            <span style={{ "--i": 26 } as React.CSSProperties}></span>
            <span style={{ "--i": 17 } as React.CSSProperties}></span>
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 28 } as React.CSSProperties}></span>
            <span style={{ "--i": 11 } as React.CSSProperties}></span>
            <span style={{ "--i": 12 } as React.CSSProperties}></span>
            <span style={{ "--i": 24 } as React.CSSProperties}></span>
            <span style={{ "--i": 10 } as React.CSSProperties}></span>
            <span style={{ "--i": 14 } as React.CSSProperties}></span>
            <span style={{ "--i": 23 } as React.CSSProperties}></span>
            <span style={{ "--i": 18 } as React.CSSProperties}></span>
            <span style={{ "--i": 16 } as React.CSSProperties}></span>
            <span style={{ "--i": 19 } as React.CSSProperties}></span>
            <span style={{ "--i": 20 } as React.CSSProperties}></span>
            <span style={{ "--i": 21 } as React.CSSProperties}></span>
            <span style={{ "--i": 26 } as React.CSSProperties}></span>
            <span style={{ "--i": 18 } as React.CSSProperties}></span>
            <span style={{ "--i": 21 } as React.CSSProperties}></span>
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 18 } as React.CSSProperties}></span>
            <span style={{ "--i": 22 } as React.CSSProperties}></span>
            <span style={{ "--i": 17 } as React.CSSProperties}></span>
            <span style={{ "--i": 13 } as React.CSSProperties}></span>
            <span style={{ "--i": 28 } as React.CSSProperties}></span>
            <span style={{ "--i": 21 } as React.CSSProperties}></span>
            <span style={{ "--i": 28 } as React.CSSProperties}></span>
            <span style={{ "--i": 23 } as React.CSSProperties}></span>
            <span style={{ "--i": 14 } as React.CSSProperties}></span>
            <span style={{ "--i": 10 } as React.CSSProperties}></span>
            <span style={{ "--i": 24 } as React.CSSProperties}></span>
            <span style={{ "--i": 12 } as React.CSSProperties}></span>
            <span style={{ "--i": 11 } as React.CSSProperties}></span>
          </div>
          <div className="snowGold">
            {flakesWithRandom
              .filter((flake) => !flake.special || specialActive)
              .map((flake) => (
                <span
                  key={flake.id}
                  className={clsx(
                    "absolute rounded-full transition-all duration-500",
                    flake.special && "snow-special",
                    flake.clicked && "bg-transparent!"
                  )}
                  onClick={() => handleGoldClick(flake.id)}
                  style={
                    {
                      left: `${flake.leftRandom}px`,
                      ["--i"]: flake.time,
                    } as React.CSSProperties
                  }
                />
              ))}
          </div>

          <div className="home__container container">
            <img src="/img-bg.svg" alt="image" className="home__bg" />

            <img src="/cloud-1.svg" alt="image" className="home__cloud-1" />
            <img src="/cloud-2.svg" alt="image" className="home__cloud-2" />

            <img src="/sled.svg" alt="image" className="home__sled"></img>
            <div className="home__images">
              <img src="/img-1.svg" alt="image" className="home__img-1" />
              <img src="/img-2.svg" alt="image" className="home__img-2" />
              <img src="/img-3.svg" alt="image" className="home__img-3" />
              <img src="/img-4.svg" alt="image" className="home__img-4" />
              <img src="/img-5.svg" alt="image" className="home__img-5" />
              <img src="/img-6.svg" alt="image" className="home__img-6" />
              <img src="/img-7.svg" alt="image" className="home__img-7" />
              <img src="/img-8.svg" alt="image" className="home__img-8" />
              <img src="/img-9.svg" alt="image" className="home__img-9" />
              <img src="/img-10.svg" alt="image" className="home__img-10" />
              <img src="/img-11.svg" alt="image" className="home__img-11" />
              <img src="/img-12.svg" alt="image" className="home__img-12" />
              <img src="/img-13.svg" alt="image" className="home__img-13" />
              <img src="/img-14.svg" alt="image" className="home__img-14" />
              <img src="/img-15.svg" alt="image" className="home__img-15" />
              <img src="/img-16.svg" alt="image" className="home__img-16" />
            </div>

            <h1 className="home__title flex flex-col gap-2">
              <span className="inline-block -translate-x-6">Joyeux</span>
              <span className="inline-block translate-x-6">Noël !!!</span>
            </h1>
          </div>
        </section>
        {isGameActive && (
          <div className="absolute top-1 left-2/3 md:left-2/4 -translate-x-1/2 flex items-center text-yellow-300 text-xl font-bold z-100 flex-col">
            <div> Temps : {gameTime}s</div>
            <div> Score : {score}</div>
          </div>
        )}
        <div
          className={`absolute top-0 z-89 bg-black/50 w-full ${
            isDraw ? "" : "hidden"
          } `}
        >
          <ChristmasDraw participants={participants} />
        </div>
        <div
          className={`absolute top-0 z-89 bg-black/50 w-full ${
            isParticipant ? "" : "hidden"
          } `}
        >
          <ChristmasParticipant participants={participants} />
        </div>
        <div
          className={`absolute top-0 z-89 bg-black/50 w-full ${
            isIdea ? "" : "hidden"
          } `}
        >
          <ChristmasIdea
            participants={participants}
            setParticipants={setParticipants}
          />
        </div>
        {showCountdown && (
          <div className="absolute top-0 z-89 bg-black/50 w-full">
            <CountdownCard
              onFinish={() => {
                setShowCountdown(false);
                setScore(0);
                setIsGameActive(true);
                setGameTime(30);
              }}
            />
          </div>
        )}
        {showFinalScoreCard && (
          <div className="absolute top-0 z-89 bg-black/50 w-full">
            <FinalScoreCard
              score={score}
              onFinish={() => {
                setShowFinalScoreCard(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
