"use client";

import { useEffect, useRef, useState } from "react";

// Valeur qui glisse en douceur vers `target` (en `ms` pour un écart de 1), recalculée à chaque image :
// pour animer des dessins projetés en perspective (une transition CSS n'y suit pas la projection).
export function useTween(target: number, ms: number) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      const dir = Math.sign(target - cur.current);
      cur.current += dir * Math.min(Math.abs(target - cur.current), dt / ms);
      setV(cur.current);
      if (cur.current !== target) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms]);
  return v;
}
