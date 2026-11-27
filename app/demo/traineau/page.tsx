"use client";

import { useRouter } from "next/navigation";
import SleighGame from "../../components/games/SleighGame";

export default function TraineauDemo() {
  const router = useRouter();
  return <SleighGame onClose={() => router.push("/demo")} />;
}
