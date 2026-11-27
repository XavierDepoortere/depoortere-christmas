export function normalize(str: string) {
  return str
    .normalize("NFD") // Sépare les accents
    .replace(/[\u0300-\u036f]/g, "") // Retire les accents
    .toLowerCase()
    .trim();
}

export const VIEW_DRAW = false;
