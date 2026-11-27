"use client";

import AdventCalendar from "../../components/advent/AdventCalendar";
import BackLink from "../_lib/BackLink";

export default function AventDemo() {
  return (
    <main className="min-h-dvh">
      <BackLink />
      <AdventCalendar />
    </main>
  );
}
