"use client";

import { useEffect, useSyncExternalStore } from "react";

// Sons d'ambiance générés en Web Audio (aucun fichier à télécharger).
//
// Contrainte des navigateurs : aucun son avant le premier geste (clic, toucher, touche).
// Le contexte audio est donc créé « suspendu » et réveillé au premier geste sur la page ;
// comme on entre dans les pièces en cliquant sur une porte, le son est prêt à l'arrivée.

export const MUTE_KEY = "son-coupe";
const MASTER = 0.7;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
const listeners = new Set<() => void>();

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER;
  master.connect(ctx.destination);
  // 2 s de bruit blanc, réutilisées par tous les sons
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

if (typeof window !== "undefined") {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {}
  // réveil au premier geste (et à chaque geste tant que le navigateur n'a pas accepté)
  const unlock = () => {
    const c = audio();
    if (c && c.state !== "running" && !document.hidden) void c.resume();
  };
  for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlock, { capture: true, passive: true });
  // page cachée : on met en pause (batterie), on reprend en revenant
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {}
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.08);
  listeners.forEach((f) => f());
}

export function useMuted() {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => muted,
    () => false,
  );
}

// --------------------------------------------------------------------------- outils
// Planifie des événements sonores un peu en avance (horloge audio), sans dériver.
function scheduler(c: AudioContext, next: (t: number) => number, first: number) {
  let t = c.currentTime + first;
  const id = setInterval(() => {
    // tant que le contexte est suspendu, currentTime n'avance pas : rien ne s'accumule
    while (t < c.currentTime + 0.3) {
      if (t < c.currentTime) t = c.currentTime + 0.02;
      t += next(t);
    }
  }, 100);
  return () => clearInterval(id);
}

// rafale de bruit filtré (clic, crépitement), enveloppe exponentielle
function burst(c: AudioContext, out: AudioNode, t: number, o: { freq: number; q: number; gain: number; decay: number; type?: BiquadFilterType }) {
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "bandpass";
  f.frequency.value = o.freq;
  f.Q.value = o.q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(o.gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.decay);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5, o.decay + 0.02);
}

// fondu d'entrée / de sortie d'une boucle (évite les claquements)
function bus(c: AudioContext, level: number) {
  const g = c.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(level, c.currentTime, 0.4);
  g.connect(master!);
  return {
    node: g,
    fadeOut(after: () => void) {
      g.gain.setTargetAtTime(0, c.currentTime, 0.15);
      setTimeout(() => {
        after();
        g.disconnect();
      }, 700);
    },
  };
}

// --------------------------------------------------------------------------- tic-tac
// Une fois par seconde, en alternance « tic » (aigu) / « tac » (plus grave), comme le balancier.
function startTicking(c: AudioContext) {
  const out = bus(c, 0.5);
  let tic = true;
  const stop = scheduler(
    c,
    (t) => {
      const base = tic ? 3200 : 2500;
      burst(c, out.node, t, { freq: base, q: 6, gain: 0.35, decay: 0.03 });
      burst(c, out.node, t + 0.006, { freq: base * 0.55, q: 3, gain: 0.12, decay: 0.05 });
      tic = !tic;
      return 1;
    },
    0.2,
  );
  return () => out.fadeOut(stop);
}

// --------------------------------------------------------------------------- feu de cheminée
// Crépitements aléatoires + quelques « pops » de bois, sur un très léger sifflement des flammes.
// (pas de souffle grave modulé : il sonnait comme des vagues)
function startFire(c: AudioContext) {
  const out = bus(c, 0.9);
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const hiss = c.createBiquadFilter();
  hiss.type = "highpass";
  hiss.frequency.value = 4000;
  const hissG = c.createGain();
  hissG.gain.value = 0.012;
  src.connect(hiss).connect(hissG).connect(out.node);
  src.start();

  const stop = scheduler(
    c,
    (t) => {
      const r = Math.random();
      if (r < 0.08) {
        // pop de bois : plus grave, plus long
        burst(c, out.node, t, { freq: 700 + Math.random() * 600, q: 1.5, gain: 0.35 + Math.random() * 0.25, decay: 0.08 });
      } else {
        burst(c, out.node, t, { freq: 1800 + Math.random() * 3500, q: 1 + Math.random() * 2, gain: 0.05 + Math.random() * 0.2, decay: 0.008 + Math.random() * 0.02 });
      }
      // petites salves rapprochées, entrecoupées de silences
      return Math.random() < 0.7 ? 0.02 + Math.random() * 0.08 : 0.15 + Math.random() * 0.5;
    },
    0.3,
  );
  return () =>
    out.fadeOut(() => {
      stop();
      src.stop();
    });
}

// --------------------------------------------------------------------------- robinets qui coulent
// Robinet du lavabo qui coule (Vanity.tsx) : deux couches jouées ensemble (startWater), ruissellement et
// bulles. Ruissellement : bruit filtré en bande, étouffé, dont l'intensité ondule un peu.
function startWaterRush(c: AudioContext) {
  const out = bus(c, 0.7);
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 600; // étouffé : plus grave
  band.Q.value = 0.8;
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 1000;
  const g = c.createGain();
  g.gain.value = 0.09;
  // ondulation lente du débit
  const lfo = c.createOscillator();
  lfo.frequency.value = 3.1;
  const lfoG = c.createGain();
  lfoG.gain.value = 0.018;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(band).connect(low).connect(g).connect(out.node);
  src.start();
  lfo.start();
  return () =>
    out.fadeOut(() => {
      src.stop();
      lfo.stop();
    });
}

// Bulles : « ploc » aigus dont la hauteur monte, assez serrés pour sonner
// liquide.
function startWaterBubbles(c: AudioContext) {
  const out = bus(c, 0.7);
  const stop = scheduler(
    c,
    (t) => {
      const o = c.createOscillator();
      o.type = "sine";
      const f = 450 + Math.random() * 900; // pas trop aigu
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * (1.3 + Math.random() * 0.4), t + 0.03);
      const bg = c.createGain();
      bg.gain.setValueAtTime(0, t);
      bg.gain.linearRampToValueAtTime(0.03 + Math.random() * 0.05, t + 0.004);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      o.connect(bg).connect(out.node);
      o.start(t);
      o.stop(t + 0.05);
      return 0.015 + Math.random() * 0.06;
    },
    0.2,
  );
  return () => out.fadeOut(stop);
}

function startWater(c: AudioContext) {
  const rush = startWaterRush(c);
  const bubbles = startWaterBubbles(c);
  return () => {
    rush();
    bubbles();
  };
}

// --------------------------------------------------------------------------- sons ponctuels
// Robinet quart de tour qu'on tourne : petit « tic » métallique de la butée, et un léger frottement.
function playTap(c: AudioContext) {
  const t = c.currentTime + 0.01;
  burst(c, master!, t, { freq: 2600, q: 6, gain: 0.18, decay: 0.03 });
  burst(c, master!, t + 0.15, { freq: 3400, q: 9, gain: 0.22, decay: 0.02 });
}

// Interrupteur de lampe : « clic-clac » mécanique (un peu plus aigu à l'allumage)
function playSwitch(c: AudioContext, on: boolean) {
  const t = c.currentTime + 0.01;
  const f = on ? 2600 : 2000;
  burst(c, master!, t, { freq: f, q: 5, gain: 0.5, decay: 0.025 });
  burst(c, master!, t + 0.004, { freq: f * 0.4, q: 2, gain: 0.25, decay: 0.04 });
  burst(c, master!, t + 0.05, { freq: f * 1.3, q: 6, gain: 0.18, decay: 0.015 });
}

// Déclic métallique de la poignée qu'on abaisse (ressort du bec-de-cane)
function handleClick(c: AudioContext, t: number) {
  burst(c, master!, t, { freq: 3200, q: 10, gain: 0.25, decay: 0.02 });
  burst(c, master!, t + 0.004, { freq: 1100, q: 4, gain: 0.25, decay: 0.04 });
}

// Porte fermée à clé : on abaisse la poignée deux fois, vite (deux déclics), rien ne s'ouvre
function playLockedDoor(c: AudioContext) {
  const t = c.currentTime + 0.01;
  handleClick(c, t);
  handleClick(c, t + 0.13);
}

// Porte qu'on ouvre : un seul déclic de poignée, puis le pêne qui sort de la gâche (petit clac métallique,
// une fois la poignée en bas). Pas de grincement de gonds : il sonnait comme un courant d'air.
function playDoorOpen(c: AudioContext) {
  const t = c.currentTime + 0.01;
  handleClick(c, t);
  const at = t + 0.14;
  burst(c, master!, at, { freq: 1900, q: 5, gain: 0.22, decay: 0.03 });
  burst(c, master!, at + 0.004, { freq: 650, q: 3, gain: 0.18, decay: 0.05 });
}

// Clé qu'on prend : petit tintement métallique (deux notes métalliques) + frottement sur le velours.
function playKey(c: AudioContext) {
  const t = c.currentTime + 0.01;
  burst(c, master!, t, { freq: 700, q: 0.8, gain: 0.12, decay: 0.08 });
  [
    [0.02, 2350, 0.07],
    [0.11, 3150, 0.05],
  ].forEach(([dt, f, g0]) => {
    const at = t + dt;
    for (const [mul, gm] of [
      [1, 1],
      [2.76, 0.35],
    ]) {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = f * mul;
      const g = c.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(g0 * gm, at + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      o.connect(g).connect(master!);
      o.start(at);
      o.stop(at + 0.37);
    }
    burst(c, master!, at, { freq: 5200, q: 12, gain: 0.08, decay: 0.03 });
  });
}

// Mauvaise clé : elle racle en entrant dans la serrure, bute (pas de déclic de pêne), on force un peu
// d'un côté puis de l'autre (deux petits « tac » secs), rien ne tourne.
function playWrongKey(c: AudioContext) {
  const t = c.currentTime + 0.01;
  // raclement métal contre métal en entrant
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 6;
  bp.frequency.setValueAtTime(2600, t);
  bp.frequency.exponentialRampToValueAtTime(4200, t + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random(), 0.2);
  // bute au fond
  burst(c, master!, t + 0.17, { freq: 1500, q: 5, gain: 0.3, decay: 0.03 });
  burst(c, master!, t + 0.172, { freq: 500, q: 2, gain: 0.2, decay: 0.05 });
  // on force : deux tac secs, sans rien qui tourne
  for (const at of [t + 0.34, t + 0.5]) {
    burst(c, master!, at, { freq: 2100 + Math.random() * 300, q: 8, gain: 0.28, decay: 0.025 });
    burst(c, master!, at + 0.003, { freq: 800, q: 3, gain: 0.15, decay: 0.04 });
  }
}

// Sachet de cartes qu'on déchire : arrachement (souffle aigu qui file) + crépitement de l'alu froissé.
function playPackRip(c: AudioContext) {
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(2200, t);
  bp.frequency.exponentialRampToValueAtTime(5200, t + 0.32);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.38, t + 0.03);
  g.gain.setValueAtTime(0.3, t + 0.22);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random(), 0.4);
  // alu froissé : petits crépitements irréguliers
  for (let k = 0, at = t + 0.02; k < 14; k++, at += 0.018 + Math.random() * 0.03) {
    burst(c, master!, at, { freq: 3500 + Math.random() * 4000, q: 6, gain: 0.08 + Math.random() * 0.1, decay: 0.02 });
  }
}

// Porte de placard : à l'ouverture, le loqueteau magnétique se décroche (petit clic) et la charnière
// grince à peine ; à la fermeture, le battant claque doucement contre le caisson.
function playCupboard(c: AudioContext, open: boolean) {
  const t = c.currentTime + 0.01;
  if (open) {
    burst(c, master!, t, { freq: 2600, q: 8, gain: 0.12, decay: 0.02 });
    burst(c, master!, t + 0.01, { freq: 700, q: 2, gain: 0.08, decay: 0.05 });
    // grincement : bruit très filtré dont la hauteur glisse
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 25;
    f.frequency.setValueAtTime(900, t + 0.05);
    f.frequency.linearRampToValueAtTime(1300, t + 0.3);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t + 0.05);
    g.gain.linearRampToValueAtTime(0.05, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    src.connect(f).connect(g).connect(master!);
    src.start(t + 0.05, Math.random(), 0.3);
  } else {
    burst(c, master!, t, { freq: 220, q: 0.9, gain: 0.3, decay: 0.12, type: "lowpass" });
    burst(c, master!, t + 0.004, { freq: 1500, q: 4, gain: 0.1, decay: 0.03 });
  }
}

// Paillasson : on le soulève (frottement de fibres de coco), puis il retombe à plat (« flop » sourd).
// on = true : soulevé ; false : retombe.
function playDoormat(c: AudioContext, lift: boolean) {
  const t = c.currentTime + 0.01;
  if (lift) {
    for (let k = 0; k < 6; k++) burst(c, master!, t + k * 0.035, { freq: 1800 + Math.random() * 900, q: 1.2, gain: 0.05, decay: 0.06 });
    burst(c, master!, t, { freq: 400, q: 0.8, gain: 0.06, decay: 0.2 });
  } else {
    burst(c, master!, t, { freq: 160, q: 0.9, gain: 0.22, decay: 0.16, type: "lowpass" });
    burst(c, master!, t + 0.005, { freq: 1400, q: 1, gain: 0.05, decay: 0.08 });
  }
}

// Rideau : froissement de tissu (souffle filtré qui glisse) + anneaux qui roulent sur la tringle.
// Dure comme l'animation du rideau (0,7 s) ; à l'ouverture le souffle monte, à la fermeture il descend.
function playCurtain(c: AudioContext, open: boolean) {
  const t = c.currentTime + 0.01;
  const D = 0.7;
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(open ? 900 : 1800, t);
  bp.frequency.exponentialRampToValueAtTime(open ? 1800 : 900, t + D);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.32, t + 0.08);
  g.gain.setValueAtTime(0.28, t + D * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + D);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random(), D + 0.05);
  // anneaux métalliques : petits tintements de plus en plus espacés (le rideau ralentit)
  for (let k = 0, at = t + 0.02, gap = 0.03; k < 6; k++, at += gap, gap *= 1.35) {
    burst(c, master!, at, { freq: 3800 + Math.random() * 1400, q: 12, gain: 0.12 + Math.random() * 0.08, decay: 0.05 });
  }
}

// Miaulement, construit comme une voix : une source riche en harmoniques (onde « glottale »
// douce, pas une dent de scie brute) passe par deux formants (F1, F2) et par une « bouche »
// (passe-bas) qui s'ouvre puis se referme : m… → iii → aaa → ou.
let glottal: PeriodicWave | null = null;
function playMeow(c: AudioContext) {
  const t = c.currentTime + 0.01;
  const D = 0.62 + Math.random() * 0.18;
  const p = 0.92 + Math.random() * 0.18; // chaque miaou un peu différent
  const at = (f: number) => t + D * f;

  if (!glottal) {
    const n = 40;
    const re = new Float32Array(n);
    const im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = 1 / Math.pow(k, 1.35);
    glottal = c.createPeriodicWave(re, im);
  }

  // hauteur : attaque qui monte vite, plateau, puis chute plaintive ; petit tremblement naturel
  const o = c.createOscillator();
  o.setPeriodicWave(glottal);
  o.frequency.setValueAtTime(430 * p, t);
  o.frequency.exponentialRampToValueAtTime(700 * p, at(0.22));
  o.frequency.linearRampToValueAtTime(660 * p, at(0.55));
  o.frequency.exponentialRampToValueAtTime(380 * p, at(1));
  const vib = c.createOscillator();
  vib.frequency.value = 5.5;
  const vibG = c.createGain();
  vibG.gain.value = 6;
  vib.connect(vibG).connect(o.frequency);

  // bouche : fermée (m), grande ouverte (a), puis se referme (ou)
  const mouth = c.createBiquadFilter();
  mouth.type = "lowpass";
  mouth.Q.value = 0.7;
  mouth.frequency.setValueAtTime(500, t);
  mouth.frequency.exponentialRampToValueAtTime(4200, at(0.3));
  mouth.frequency.setValueAtTime(4200, at(0.5));
  mouth.frequency.exponentialRampToValueAtTime(900, at(1));

  // formants en parallèle (+ un peu de signal direct pour le corps)
  const mix = c.createGain();
  const formant = (f: [number, number, number], q: number, g: number) => {
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f[0], t);
    bp.frequency.linearRampToValueAtTime(f[1], at(0.35));
    bp.frequency.linearRampToValueAtTime(f[2], at(1));
    const gg = c.createGain();
    gg.gain.value = g;
    mouth.connect(bp).connect(gg).connect(mix);
  };
  formant([700, 1150, 650], 4, 1.0); // F1
  formant([1900, 2700, 1300], 6, 0.7); // F2
  const dry = c.createGain();
  dry.gain.value = 0.25;
  mouth.connect(dry).connect(mix);

  // volume : naissance douce, tenue, extinction
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.35, at(0.18));
  env.gain.setValueAtTime(0.35, at(0.6));
  env.gain.exponentialRampToValueAtTime(0.0001, at(1));

  o.connect(mouth);
  mix.connect(env).connect(master!);
  o.start(t);
  vib.start(t);
  o.stop(at(1) + 0.05);
  vib.stop(at(1) + 0.05);
}

// --------------------------------------------------------------------------- boules de neige
// Ramasser de la neige : crissement granuleux (petits grains de bruit) ; la 3e poignée (boule
// prête, `full`) est un tassement plus long et plus ferme.
function playSnowGather(c: AudioContext, full: boolean) {
  const t = c.currentTime + 0.01;
  const D = full ? 0.32 : 0.18;
  const grains = full ? 16 : 8;
  for (let k = 0; k < grains; k++) {
    const at = t + (k / grains) * D + Math.random() * 0.012;
    burst(c, master!, at, { freq: 900 + Math.random() * 1800, q: 1.4, gain: 0.12 + Math.random() * 0.14, decay: 0.02 + Math.random() * 0.025 });
  }
  burst(c, master!, t, { freq: 380, q: 0.7, gain: full ? 0.3 : 0.18, decay: 0.09, type: "lowpass" });
  if (full) burst(c, master!, t + D, { freq: 320, q: 0.7, gain: 0.35, decay: 0.07, type: "lowpass" }); // tape pour la tasser
}

// grains de neige qui s'effritent après un impact
function crumble(c: AudioContext, t: number, n: number, gain: number) {
  for (let k = 0; k < n; k++) {
    burst(c, master!, t + 0.02 + Math.random() * 0.3, { freq: 2000 + Math.random() * 3500, q: 1.2, gain: gain * (0.4 + Math.random() * 0.6), decay: 0.012 + Math.random() * 0.02 });
  }
}

// Boule qui s'écrase sur un mur : « pof » sourd + éclatement de neige
function playSplatWall(c: AudioContext) {
  const t = c.currentTime + 0.01;
  burst(c, master!, t, { freq: 240, q: 0.7, gain: 0.9, decay: 0.13, type: "lowpass" });
  burst(c, master!, t, { freq: 900, q: 0.8, gain: 0.4, decay: 0.16 });
  crumble(c, t, 10, 0.12);
}

// Boule dans le sapin : choc plus mou, aiguilles qui froufroutent, neige qui tombe des branches
// et petites boules de Noël qui tintent
function playSplatTree(c: AudioContext) {
  const t = c.currentTime + 0.01;
  burst(c, master!, t, { freq: 200, q: 0.7, gain: 0.55, decay: 0.12, type: "lowpass" });
  burst(c, master!, t + 0.01, { freq: 3500, q: 0.6, gain: 0.18, decay: 0.35, type: "highpass" });
  crumble(c, t + 0.1, 14, 0.08);
  for (let k = 0; k < 3; k++) {
    tone(c, master!, t + 0.06 + k * 0.07 + Math.random() * 0.03, { f: 2400 + Math.random() * 1400, dur: 0.45, type: "sine", gain: 0.05, decay: 0.03 });
  }
}

// --------------------------------------------------------------------------- étoile qui tourne
// Calé sur l'animation de VillageScene (6 tours en 3,4 s, décélération 1-(1-p)³) : un « fouit »
// à chaque fois que l'étoile passe de profil, de plus en plus lent et doux, des scintillements
// au début et un petit « ting » quand elle s'arrête.
const SPIN = { turns: 6, duration: 3.4 };
function playStarSpin(c: AudioContext) {
  const t = c.currentTime + 0.01;
  const passes = SPIN.turns * 2;
  for (let k = 1; k <= passes; k++) {
    const p = 1 - Math.cbrt(1 - k / passes);
    const speed = 3 * Math.pow(1 - p, 2); // vitesse relative (3 au départ, 0 à la fin)
    const at = t + p * SPIN.duration;
    const src = c.createBufferSource();
    src.buffer = noise;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.5;
    const len = 0.06 + (1 - speed / 3) * 0.12;
    bp.frequency.setValueAtTime(1400 + speed * 500, at);
    bp.frequency.exponentialRampToValueAtTime(700 + speed * 300, at + len);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.05 + speed * 0.09, at + len * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(bp).connect(g).connect(master!);
    src.start(at, Math.random() * 1.5, len + 0.02);
  }
  // scintillements (étoile magique) qui s'espacent
  for (let k = 0; k < 9; k++) {
    const at = t + Math.pow(k / 9, 1.6) * SPIN.duration * 0.8;
    tone(c, master!, at, { f: hz(84 + [0, 4, 7, 12][k % 4]), dur: 0.5, type: "sine", gain: 0.05 * (1 - k / 12), decay: 0.04 });
  }
  tone(c, master!, t + SPIN.duration, { f: hz(91), dur: 0.9, type: "sine", gain: 0.07, decay: 0.05 });
}

// --------------------------------------------------------------------------- livres
// Doigt qui passe sur un dos de livre : petit frottement de papier très court
function playPage(c: AudioContext) {
  const t = c.currentTime + 0.005;
  burst(c, master!, t, { freq: 3200 + Math.random() * 1500, q: 0.9, gain: 0.07, decay: 0.035 });
  burst(c, master!, t + 0.012, { freq: 1800 + Math.random() * 800, q: 1.2, gain: 0.04, decay: 0.03 });
}

// Livre qu'on sort de l'étagère : glissement contre les voisins, puis petit « tap » de la couverture
function playBookOut(c: AudioContext) {
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1;
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.exponentialRampToValueAtTime(2200, t + 0.22);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random(), 0.26);
  burst(c, master!, t + 0.26, { freq: 350, q: 0.8, gain: 0.35, decay: 0.06, type: "lowpass" });
}

// Livre qu'on ouvre : la couverture bascule (souffle) puis les pages se posent (froissement léger)
function playBookOpen(c: AudioContext) {
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.7;
  bp.frequency.setValueAtTime(600, t);
  bp.frequency.exponentialRampToValueAtTime(1800, t + 0.3);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.14, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random(), 0.36);
  for (let k = 0; k < 5; k++) {
    burst(c, master!, t + 0.22 + k * 0.035 + Math.random() * 0.02, { freq: 2500 + Math.random() * 2500, q: 1, gain: 0.04, decay: 0.03 });
  }
}

// Carte sortie de l'album : petit arpège de clochettes ; une nouvelle carte a en plus une gerbe
// de scintillements
function playCardReveal(c: AudioContext, isNew: boolean) {
  const t = c.currentTime + 0.02;
  [76, 81, 84, 88].forEach((m, k) => tone(c, master!, t + k * 0.07, { f: hz(m), dur: 0.7, type: "sine", gain: 0.12, decay: 0.05 }));
  if (isNew) {
    for (let k = 0; k < 10; k++) {
      tone(c, master!, t + 0.3 + k * 0.05 + Math.random() * 0.03, { f: hz(91 + Math.floor(Math.random() * 8)), dur: 0.4, type: "sine", gain: 0.05, decay: 0.03 });
    }
  }
}

// Remontoir : la clé entre (petit choc), puis le cliquet du ressort, une série de « clic » réguliers
// sur trois tours, et l'horloge sonne trois coups (timbre de cloche : partiels inharmoniques).
function playWind(c: AudioContext) {
  const t = c.currentTime + 0.01;
  burst(c, master!, t, { freq: 900, q: 1, gain: 0.12, decay: 0.07 });
  for (let k = 0; k < 15; k++) {
    const at = t + 0.25 + k * 0.1 + (k % 5 === 4 ? 0.12 : 0) + Math.floor(k / 5) * 0.18;
    burst(c, master!, at, { freq: 3800 + Math.random() * 600, q: 6, gain: 0.09, decay: 0.025 });
    burst(c, master!, at + 0.012, { freq: 1500, q: 3, gain: 0.04, decay: 0.03 });
  }
  [0, 0.9, 1.8].forEach((dt) => {
    const at = t + 2.3 + dt;
    for (const [mul, g0, dur] of [
      [1, 0.09, 2.2],
      [2.0, 0.04, 1.4],
      [2.76, 0.03, 0.9],
      [5.4, 0.015, 0.4],
    ]) {
      tone(c, master!, at, { f: hz(64) * mul, dur, type: "sine", gain: g0, decay: 0.05 });
    }
    burst(c, master!, at, { freq: 2600, q: 2, gain: 0.05, decay: 0.02 });
  });
}

// Molette du coffre-fort : petit cran sec à chaque chiffre (« on = true » : cran des dizaines, plus marqué)
function playDialTick(c: AudioContext, big: boolean) {
  const t = c.currentTime + 0.005;
  burst(c, master!, t, { freq: big ? 2200 : 2900, q: 2.5, gain: big ? 0.24 : 0.15, decay: big ? 0.045 : 0.03 });
  // petit corps métallique sous le clic (le cran qui retombe)
  burst(c, master!, t + 0.004, { freq: big ? 900 : 1200, q: 1.5, gain: big ? 0.12 : 0.07, decay: 0.025 });
}

// Coffre-fort qui se déverrouille (bonne combinaison) : « CLIC-CLAC » métallique net et bien audible (le pêne
// d'acier qui saute hors de sa gâche), joué un instant après le tic de la molette pour ne pas se confondre avec lui.
// Chaque impact : claquement large bande très bref + résonance métallique courte (partiels inharmoniques) + corps.
function metalHit(c: AudioContext, at: number, base: number, k: number) {
  burst(c, master!, at, { freq: 3000, q: 0.7, gain: 0.55 * k, decay: 0.012, type: "highpass" });
  burst(c, master!, at, { freq: base * 1.9, q: 5, gain: 0.35 * k, decay: 0.03 });
  for (const [mul, g0, d] of [
    [1, 0.16, 0.11],
    [2.41, 0.09, 0.07],
    [3.93, 0.05, 0.05],
  ]) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = base * mul;
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(g0 * k, at + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, at + d);
    o.connect(g).connect(master!);
    o.start(at);
    o.stop(at + d + 0.01);
  }
  burst(c, master!, at + 0.002, { freq: 420, q: 1, gain: 0.3 * k, decay: 0.06, type: "lowpass" });
}
function playSafe(c: AudioContext) {
  const t = c.currentTime + 0.12;
  metalHit(c, t, 1250, 1); // clic
  metalHit(c, t + 0.09, 880, 1.15); // clac (plus grave, le pêne en butée)
}

// --------------------------------------------------------------------------- globe terrestre
// Globe qui tourne sur ses pivots, son volontairement sourd : frottement continu (souffle coupé dans les
// aigus, un peu plus ouvert quand il tourne vite), grondement du pied et petits « toc » étouffés du pivot,
// d'autant plus serrés qu'il va vite.
// Piloté en continu par la vitesse (setGlobeSpin) ; s'éteint seul si plus rien n'arrive (doigt arrêté).
let spinVoice: {
  air: GainNode;
  airF: BiquadFilterNode;
  hum: GainNode;
  srcs: AudioBufferSourceNode[];
  angle: number;
  last: number;
  idle: ReturnType<typeof setTimeout> | null;
  stop: ReturnType<typeof setTimeout> | null;
} | null = null;

function spinVoiceFor(c: AudioContext) {
  if (spinVoice) return spinVoice;
  const loop = () => {
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.start(c.currentTime, Math.random() * 1.5);
    return src;
  };
  const a = loop();
  const airF = c.createBiquadFilter();
  airF.type = "lowpass"; // sourd : on ne garde que le bas du souffle
  airF.Q.value = 0.7;
  airF.frequency.value = 300;
  const air = c.createGain();
  air.gain.value = 0;
  a.connect(airF).connect(air).connect(master!);
  const h = loop();
  const humF = c.createBiquadFilter();
  humF.type = "lowpass";
  humF.frequency.value = 110;
  const hum = c.createGain();
  hum.gain.value = 0;
  h.connect(humF).connect(hum).connect(master!);
  spinVoice = { air, airF, hum, srcs: [a, h], angle: 0, last: performance.now(), idle: null, stop: null };
  return spinVoice;
}

/** vitesse de rotation du globe (radians par milliseconde, signe ignoré) ; 0 = arrêté */
export function setGlobeSpin(speed: number) {
  const c = audio();
  if (!c) return;
  if (c.state !== "running") void c.resume();
  const k = Math.min(1, Math.abs(speed) / 0.012);
  if (k < 0.01 && !spinVoice) return;
  const v = spinVoiceFor(c);
  const t = c.currentTime;
  v.air.gain.setTargetAtTime(0.104 * Math.pow(k, 0.8), t, 0.06);
  v.airF.frequency.setTargetAtTime(260 + 420 * k, t, 0.08);
  v.hum.gain.setTargetAtTime(0.192 * k, t, 0.08);
  // cliquetis du pivot : un petit clic métallique tous les 20° parcourus
  const now = performance.now();
  v.angle += Math.abs(speed) * Math.min(100, now - v.last);
  v.last = now;
  while (v.angle > 0.35) {
    v.angle -= 0.35;
    if (k > 0.05) burst(c, master!, t + Math.random() * 0.01, { freq: 520 + Math.random() * 160, q: 2, gain: 0.032 + 0.032 * k, decay: 0.03 });
  }
  // plus de nouvelles (doigt immobile) : on se tait ; silence prolongé : on libère les sources
  if (v.idle) clearTimeout(v.idle);
  if (v.stop) clearTimeout(v.stop);
  v.idle = k > 0.01 ? setTimeout(() => setGlobeSpin(0), 150) : null;
  v.stop =
    k > 0.01
      ? null
      : setTimeout(() => {
          v.srcs.forEach((src) => {
            src.stop();
            src.disconnect();
          });
          v.air.disconnect();
          v.hum.disconnect();
          if (spinVoice === v) spinVoice = null;
        }, 1500);
}

const EFFECTS = {
  page: playPage,
  carte: playCardReveal,
  "livre-ouvre": playBookOpen,
  "livre-sort": playBookOut,
  interrupteur: playSwitch,
  "porte-fermee": playLockedDoor,
  "porte-ouvre": playDoorOpen,
  robinet: playTap,
  cle: playKey,
  "cle-refus": playWrongKey,
  "horloge-remonte": playWind,
  sachet: playPackRip,
  rideau: playCurtain,
  paillasson: playDoormat,
  placard: playCupboard,
  miaou: playMeow,
  neige: playSnowGather,
  "boule-mur": playSplatWall,
  "boule-sapin": playSplatTree,
  "etoile-tourne": playStarSpin,
  molette: playDialTick,
  coffre: playSafe,
};
export type Effect = keyof typeof EFFECTS;

// Joue un son ponctuel (appelé depuis un clic : le contexte audio est forcément réveillé)
export function playEffect(name: Effect, on = false) {
  const c = audio();
  if (!c) return;
  if (c.state !== "running") void c.resume();
  EFFECTS[name](c, on);
}

// --------------------------------------------------------------------------- radio : « Jingle Bells »
// (James Lord Pierpont, 1857 — domaine public). Mélodie + basse « oum-pa » + accords + grelots,
// le tout passé dans un filtre de vieux poste (bande étroite) avec un léger grésillement.
const BEAT = 60 / 132;
const A1: [number, number][] = [
  [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
];
const JINGLE: [number, number][] = [
  ...A1,
  [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
  ...A1,
  [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [79, 1], [79, 1], [77, 1], [74, 1], [72, 4],
];
// un accord par mesure : [fondamentale (basse), notes de l'accord]
const C: [number, number[]] = [48, [60, 64, 67]];
const F: [number, number[]] = [53, [60, 65, 69]];
const G: [number, number[]] = [43, [59, 62, 67]];
const G7: [number, number[]] = [43, [59, 65, 67]];
const D7: [number, number[]] = [50, [62, 66, 72]];
const BARS = [C, C, C, C, F, C, D7, G, C, C, C, C, F, C, G7, C];
const SONG_BEATS = BARS.length * 4;
const LOOP_BEATS = SONG_BEATS + 4; // une mesure de silence entre deux passages

// notes de la mélodie indexées par demi-temps
const MELODY_AT = new Map<number, [number, number]>();
{
  let b = 0;
  for (const [m, d] of JINGLE) {
    MELODY_AT.set(Math.round(b * 2), [m, d]);
    b += d;
  }
}
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function tone(c: AudioContext, out: AudioNode, t: number, o: { f: number; dur: number; type: OscillatorType; gain: number; decay?: number }) {
  const osc = c.createOscillator();
  osc.type = o.type;
  osc.frequency.value = o.f;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(o.gain * 0.55, t + (o.decay ?? 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

function startRadio(c: AudioContext) {
  const out = bus(c, 0.55);
  // timbre de vieux poste : bande 280 Hz – 3,2 kHz avec une petite bosse dans les médiums
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 280;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 3200;
  const peak = c.createBiquadFilter();
  peak.type = "peaking";
  peak.frequency.value = 1400;
  peak.gain.value = 5;
  hp.connect(lp).connect(peak).connect(out.node);
  const radio = hp;

  // souffle de fond très léger
  const hiss = c.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  const hissF = c.createBiquadFilter();
  hissF.type = "bandpass";
  hissF.frequency.value = 2500;
  hissF.Q.value = 0.6;
  const hissG = c.createGain();
  hissG.gain.value = 0.012;
  hiss.connect(hissF).connect(hissG).connect(out.node);
  hiss.start();

  let half = 0; // demi-temps courant dans la boucle
  const stop = scheduler(
    c,
    (t) => {
      const beat = half / 2;
      if (beat < SONG_BEATS) {
        const mel = MELODY_AT.get(half);
        if (mel) {
          const [m, d] = mel;
          const dur = d * BEAT * 0.92;
          tone(c, radio, t, { f: hz(m), dur, type: "triangle", gain: 0.32 });
          tone(c, radio, t, { f: hz(m + 12), dur: Math.min(dur, 0.35), type: "sine", gain: 0.08, decay: 0.05 }); // éclat de clochette
        }
        if (half % 2 === 0) {
          const [root, chord] = BARS[Math.floor(beat / 4)];
          const inBar = beat % 4;
          if (inBar === 0 || inBar === 2) {
            // basse : fondamentale puis quinte (une octave plus haut : le petit haut-parleur coupe les graves)
            tone(c, radio, t, { f: hz((inBar === 0 ? root : root + 7) + 12), dur: BEAT * 0.8, type: "triangle", gain: 0.3, decay: 0.08 });
          } else {
            // « pa » : accord bref
            for (const n of chord) tone(c, radio, t, { f: hz(n), dur: BEAT * 0.45, type: "square", gain: 0.025, decay: 0.05 });
          }
        }
        // grelots sur chaque temps (plus forts sur les temps 2 et 4)
        if (half % 2 === 0) {
          const strong = (beat % 2) === 1;
          burst(c, radio, t, { freq: 6500, q: 2, gain: strong ? 0.18 : 0.08, decay: 0.09, type: "highpass" });
          burst(c, radio, t + 0.03, { freq: 7500, q: 2, gain: strong ? 0.1 : 0.04, decay: 0.06, type: "highpass" });
        }
      }
      // grésillement occasionnel
      if (Math.random() < 0.04) burst(c, out.node, t + Math.random() * 0.2, { freq: 3000 + Math.random() * 3000, q: 1, gain: 0.04, decay: 0.006 });
      half = (half + 1) % (LOOP_BEATS * 2);
      return BEAT / 2;
    },
    0.4,
  );
  return () =>
    out.fadeOut(() => {
      stop();
      hiss.stop();
    });
}

// --------------------------------------------------------------------------- tourne-disque : « Douce nuit »
// (Franz Xaver Gruber, 1818 — domaine public). En 6/8, lent : mélodie de piano doux sur des arpèges,
// avec les craquements d'un vieux vinyle (pas de souffle grave continu : il sonnait comme des vagues).
const EIGHTH = 60 / (54 * 3); // noire pointée à 54
const SILENT_NIGHT: { mel: [number, number][]; chord: number[] }[] = (() => {
  const Cc = [48, 52, 55];
  const Ff = [41, 45, 48];
  const Gg = [43, 47, 50];
  const G7c = [43, 47, 53];
  const a: [number, number][] = [[67, 3], [69, 1], [67, 2]];
  const e: [number, number][] = [[64, 6]];
  return [
    { mel: a, chord: Cc }, { mel: e, chord: Cc }, { mel: a, chord: Cc }, { mel: e, chord: Cc },
    { mel: [[74, 4], [74, 2]], chord: Gg }, { mel: [[71, 6]], chord: Gg },
    { mel: [[72, 4], [72, 2]], chord: Cc }, { mel: [[67, 6]], chord: Cc },
    { mel: [[69, 4], [69, 2]], chord: Ff }, { mel: [[72, 3], [71, 1], [69, 2]], chord: Ff },
    { mel: a, chord: Cc }, { mel: e, chord: Cc },
    { mel: [[69, 4], [69, 2]], chord: Ff }, { mel: [[72, 3], [71, 1], [69, 2]], chord: Ff },
    { mel: a, chord: Cc }, { mel: e, chord: Cc },
    { mel: [[74, 4], [74, 2]], chord: G7c }, { mel: [[77, 3], [74, 1], [71, 2]], chord: G7c },
    { mel: [[72, 6]], chord: Cc }, { mel: [[76, 6]], chord: Cc },
    { mel: [[72, 3], [67, 1], [64, 2]], chord: Cc }, { mel: [[67, 3], [65, 1], [62, 2]], chord: G7c },
    { mel: [[60, 6]], chord: Cc }, { mel: [], chord: Cc },
  ];
})();

// note de piano doux : fondamentale + un peu d'octave, attaque nette, longue décroissance
function piano(c: AudioContext, out: AudioNode, t: number, m: number, dur: number, gain: number) {
  const f = hz(m) * Math.pow(2, (Math.random() - 0.5) * 0.004); // léger flottement du vinyle
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  g.connect(out);
  for (const [mult, type, lvl] of [[1, "triangle", 1], [2, "sine", 0.25], [3, "sine", 0.08]] as const) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f * mult;
    const og = c.createGain();
    og.gain.value = lvl;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + dur + 0.3);
  }
}

function startVinyl(c: AudioContext) {
  const out = bus(c, 0.6);
  // son « disque » : aigus adoucis
  const warm = c.createBiquadFilter();
  warm.type = "lowpass";
  warm.frequency.value = 5000;
  warm.connect(out.node);

  // pose du diamant : petit choc, puis la musique démarre
  const t0 = c.currentTime + 0.05;
  burst(c, out.node, t0, { freq: 300, q: 1, gain: 0.5, decay: 0.08 });
  burst(c, out.node, t0 + 0.01, { freq: 2500, q: 1, gain: 0.2, decay: 0.02 });

  const BAR = 6;
  const LOOP = SILENT_NIGHT.length * BAR;
  let step = 0; // en croches
  const stop = scheduler(
    c,
    (t) => {
      const bar = SILENT_NIGHT[Math.floor(step / BAR)];
      const inBar = step % BAR;
      // mélodie
      let pos = 0;
      for (const [m, d] of bar.mel) {
        if (pos === inBar) piano(c, warm, t, m, d * EIGHTH * 0.95, 0.3);
        pos += d;
      }
      // arpège : fondamentale, quinte, octave, tierce aiguë, octave, quinte
      const [r, th, fi] = bar.chord;
      const arp = [r, fi, r + 12, th + 12, r + 12, fi];
      piano(c, warm, t, arp[inBar], EIGHTH * 1.6, inBar === 0 ? 0.12 : 0.07);
      // craquements du vinyle : petits clics fréquents, un « pop » de temps en temps
      for (let k = 0; k < 3; k++) {
        if (Math.random() < 0.55) burst(c, out.node, t + Math.random() * EIGHTH, { freq: 2000 + Math.random() * 5000, q: 0.8, gain: 0.015 + Math.random() * 0.035, decay: 0.004 });
      }
      if (Math.random() < 0.03) burst(c, out.node, t + Math.random() * EIGHTH, { freq: 900 + Math.random() * 800, q: 1, gain: 0.12, decay: 0.03 });
      step = (step + 1) % LOOP;
      return EIGHTH;
    },
    0.7,
  );
  return () => out.fadeOut(stop);
}

const AMBIENCES = { tictac: startTicking, feu: startFire, radio: startRadio, vinyle: startVinyl, eau: startWater };
export type Ambience = keyof typeof AMBIENCES;

// Joue une ambiance en continu tant que le composant est monté et `on` vrai.
export function useAmbience(name: Ambience, on = true) {
  useEffect(() => {
    if (!on) return;
    const c = audio();
    if (!c) return;
    return AMBIENCES[name](c);
  }, [name, on]);
}
