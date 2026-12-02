"use client";

import { useEffect } from "react";

// Pas de zoom à deux doigts dans le jeu : il permettait de lire les petits détails des gros plans sans la
// loupe (qui est faite pour ça). Android respecte le viewport (layout.tsx : userScalable false) ; Safari
// (iPhone) l'ignore, d'où ces écouteurs : geste de pincement et glissé à plusieurs doigts annulés.
export default function NoPinchZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const multi = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", stop, { passive: false });
    document.addEventListener("gesturechange", stop, { passive: false });
    document.addEventListener("touchmove", multi, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", multi);
    };
  }, []);
  return null;
}
