import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { firstUid, validCopy, type Copy } from "@/app/components/cards/collection";

// Sessions des participants : un code personnel (haché en base) ouvre une session longue,
// portée par un cookie httpOnly. Les invités n'ont pas de session : ils visitent sans
// pouvoir faire de tirage ni modifier les idées cadeaux.

export const SESSION_COOKIE = "xmas_session";
const SESSION_DAYS = 60;
export const MAX_FAILED_LOGINS = 8;
export const LOCK_MINUTES = 15;

// --- codes personnels ------------------------------------------------------------------
// Format lisible à dicter / envoyer par SMS : MOT-XXXX (alphabet sans 0/O/1/I/L).
const WORDS = ["SAPIN", "NEIGE", "ETOILE", "LUTIN", "RENNE", "HOUX", "BOUGIE", "GIVRE", "FLOCON", "CLOCHE", "TRAINEAU", "BUCHE"];
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateCode() {
  const bytes = randomBytes(5);
  const word = WORDS[bytes[0] % WORDS.length];
  const tail = Array.from(bytes.subarray(1), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${word}-${tail}`;
}

// insensible à la casse, aux espaces et aux tirets oubliés
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function hashCode(code: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(normalizeCode(code), salt, 32);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyCode(code: string, stored: string | null) {
  if (!stored) return false;
  const [algo, saltHex, hashHex] = stored.split(":");
  if (algo !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(normalizeCode(code), Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

// --- sessions ---------------------------------------------------------------------------
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(participantId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await prisma.session.create({ data: { tokenHash: sha256(token), participantId, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Participant connecté, ou null (invité, cookie absent, expiré ou révoqué). */
export async function getSessionParticipant() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { participant: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.participant;
}

/** Cartes trouvées, en { id: rareté } (la date reste côté serveur, pour les statistiques). */
export function cardRarities(cards: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (cards && typeof cards === "object" && !Array.isArray(cards)) {
    for (const [id, v] of Object.entries(cards as Record<string, unknown>)) {
      const rarity = v && typeof v === "object" ? (v as { rarity?: unknown }).rarity : undefined;
      if (typeof rarity === "string") out[id] = rarity;
    }
  }
  return out;
}

/** Ce que le navigateur a le droit de savoir sur la personne connectée. */
/** doublons stockés valides (les premiers exemplaires sont déduits de cards) */
export function storedCopies(copies: unknown): Copy[] {
  return Array.isArray(copies) ? copies.filter(validCopy).filter((c) => !c.u.startsWith("first-")) : [];
}

export function publicMe(p: {
  id: string;
  name: string;
  openedDays: number[];
  discoveredGames: string[];
  clueFound: boolean;
  cards?: unknown;
  items?: string[];
  copies?: unknown;
  isGuest?: boolean;
  tradedAway?: string[];
}) {
  const cards = cardRarities(p.cards);
  return {
    id: p.id,
    name: p.name,
    openedDays: p.openedDays,
    discoveredGames: p.discoveredGames,
    clueFound: p.clueFound,
    cards,
    items: p.items ?? [],
    isGuest: !!p.isGuest,
    // exemplaires partis (laBonneCarte), premiers exemplaires compris : l'appareil doit les oublier
    gone: p.tradedAway ?? [],
    copies: [...Object.entries(cards).map(([id, r]) => ({ u: firstUid(id), id, r })), ...storedCopies(p.copies)].filter(
      (c) => !(p.tradedAway ?? []).includes(c.u),
    ),
  };
}
