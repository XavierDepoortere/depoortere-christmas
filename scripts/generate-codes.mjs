// Génère les codes personnels des participants (à envoyer à chacun en privé).
//
//   npm run codes                 → un code pour chaque participant qui n'en a pas encore
//   npm run codes -- --reset max  → nouveau code pour « max » (ses sessions sont fermées)
//   npm run codes -- --reset-all  → nouveaux codes pour tout le monde
//
// Les codes ne sont affichés qu'ici, une seule fois : la base n'en garde qu'une empreinte.
// Même format et même hachage que lib/session.ts (à garder synchronisés).
import { randomBytes, scryptSync } from "crypto";
import { PrismaClient } from "@prisma/client";

// en local, lit .env ; sur le serveur (Coolify), les variables sont déjà dans l'environnement
try {
  process.loadEnvFile(".env");
} catch {}

const WORDS = ["SAPIN", "NEIGE", "ETOILE", "LUTIN", "RENNE", "HOUX", "BOUGIE", "GIVRE", "FLOCON", "CLOCHE", "TRAINEAU", "BUCHE"];
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function generateCode() {
  const bytes = randomBytes(5);
  const word = WORDS[bytes[0] % WORDS.length];
  const tail = Array.from(bytes.subarray(1), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${word}-${tail}`;
}
const normalizeCode = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
function hashCode(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(normalizeCode(code), salt, 32);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}
const normalize = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const args = process.argv.slice(2);
const resetAll = args.includes("--reset-all");
const resetIdx = args.indexOf("--reset");
const resetName = resetIdx >= 0 ? args[resetIdx + 1] : null;

const prisma = new PrismaClient();
try {
  const participants = await prisma.participant.findMany({ orderBy: { name: "asc" } });
  const targets = participants.filter((p) =>
    resetAll ? true : resetName ? p.normalizedName === normalize(resetName) : !p.codeHash,
  );
  if (resetName && targets.length === 0) {
    console.error(`Participant introuvable : ${resetName}`);
    process.exitCode = 1;
  } else if (targets.length === 0) {
    console.log("Tout le monde a déjà un code. Utilise --reset <prénom> ou --reset-all pour en refaire.");
  } else {
    console.log("\nCodes personnels (à envoyer à chacun en privé) :\n");
    for (const p of targets) {
      const code = generateCode();
      await prisma.participant.update({
        where: { id: p.id },
        data: { codeHash: hashCode(code), failedLogins: 0, lockedUntil: null },
      });
      // un nouveau code ferme les sessions ouvertes avec l'ancien
      if (resetAll || resetName) await prisma.session.deleteMany({ where: { participantId: p.id } });
      console.log(`  ${p.name.padEnd(12)} ${code}`);
    }
    console.log("");
  }
} finally {
  await prisma.$disconnect();
}
