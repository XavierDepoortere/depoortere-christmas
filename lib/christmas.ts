export function normalize(str: string) {
  return str
    .normalize("NFD") // Sépare les accents
    .replace(/[\u0300-\u036f]/g, "") // Retire les accents
    .toLowerCase()
    .trim();
}

export const VIEW_DRAW = false;

export function shuffleArray<T>(array: T[]): T[] {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}
