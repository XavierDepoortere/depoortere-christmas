"use client";

import { useRouter } from "next/navigation";
import SnowballGame from "../../components/games/SnowballGame";

export default function BoulesDeNeigeDemo() {
  const router = useRouter();
  return <SnowballGame onClose={() => router.push("/demo")} />;
}
