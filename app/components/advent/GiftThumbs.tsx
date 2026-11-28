"use client";

import type { ReactNode } from "react";
import { TreeBody, TreeOrnaments, TreeStar } from "../house/IndoorTreeArt";
import {
  BellsArt,
  BowArt,
  CandyJarArt,
  CranberryGarlandArt,
  GingerbreadHouseArt,
  GreetingCardsArt,
  LanternArt,
  MiniSnowGlobeArt,
  MittArt,
  NutcrackerArt,
  PlushSnowmanArt,
  PuppyArt,
  SaintNicolasArt,
  SignArt,
  StockingsArt,
  TowelArt,
  TrainArt,
  WindowLightsArt,
} from "../house/KitchenCloseups";

// Miniatures du calendrier de l'Avent : chaque case montre l'objet qu'elle ajoute dans la
// cuisine, avec les mêmes dessins que les gros plans (cases 1 à 21). null : pas d'objet.

const THUMBS: Record<number, () => ReactNode> = {
  1: () => (
    <svg viewBox="-96 -306 192 318" aria-hidden>
      <TreeBody />
    </svg>
  ),
  2: () => (
    <svg viewBox="-96 -306 192 318" aria-hidden>
      <TreeBody />
      <TreeOrnaments />
    </svg>
  ),
  3: () => (
    <svg viewBox="-26 -326 52 52" aria-hidden>
      <TreeStar />
    </svg>
  ),
  4: () => <StockingsArt />,
  5: () => <PlushSnowmanArt />,
  6: () => <SaintNicolasArt />,
  7: () => <MittArt />,
  8: () => <MiniSnowGlobeArt />,
  9: () => <GreetingCardsArt />,
  10: () => <NutcrackerArt />,
  11: () => <BowArt />,
  12: () => <BellsArt />,
  13: () => <SignArt />,
  14: () => <PuppyArt />,
  15: () => <LanternArt />,
  16: () => <TowelArt />,
  17: () => <TrainArt />,
  18: () => <CranberryGarlandArt />,
  19: () => <WindowLightsArt />,
  20: () => <CandyJarArt />,
  21: () => <GingerbreadHouseArt />,
};

export const hasGiftThumb = (day: number) => day in THUMBS;

export default function GiftThumb({ day, className }: { day: number; className?: string }) {
  const draw = THUMBS[day];
  if (!draw) return null;
  return <span className={className}>{draw()}</span>;
}
