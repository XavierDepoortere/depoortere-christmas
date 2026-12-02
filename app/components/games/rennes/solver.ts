// Solveur par backtracking, ligne par ligne. Il compte les solutions et s'arrête à `limit` (2 suffisent
// pour savoir si une grille a une solution unique).
//
// Une grille = N × N, `regions[r * n + c]` = numéro d'enclos (0..n-1) de la case (r, c).
// Une solution = `cols[r]` : colonne du renne de la ligne r. Règles :
//  - une colonne par renne (colonnes toutes distinctes) ;
//  - un enclos par renne (enclos tous distincts) ;
//  - pas de voisins : |cols[r] − cols[r−1]| > 1 (suffit : lignes et colonnes sont déjà distinctes).

/** jusqu'à `limit` solutions ; chaque solution est un tableau `cols` (colonne du renne de chaque ligne) */
export function findSolutions(n: number, regions: readonly number[], limit = 2): number[][] {
  const usedCol = new Array<boolean>(n).fill(false);
  const usedRegion = new Array<boolean>(n).fill(false);
  const cols: number[] = [];
  const solutions: number[][] = [];

  // après avoir rempli les lignes < r : chaque enclos encore libre doit encore avoir une case candidate
  // (sur une ligne ≥ r, colonne libre). Coupe tôt les impasses.
  const everyRegionReachable = (r: number): boolean => {
    for (let g = 0; g < n; g++) {
      if (usedRegion[g]) continue;
      let ok = false;
      for (let rr = r; rr < n && !ok; rr++) {
        for (let c = 0; c < n; c++) {
          if (!usedCol[c] && regions[rr * n + c] === g) {
            ok = true;
            break;
          }
        }
      }
      if (!ok) return false;
    }
    return true;
  };

  const place = (r: number): void => {
    if (solutions.length >= limit) return;
    if (r === n) {
      solutions.push([...cols]);
      return;
    }
    const prevCol = r > 0 ? cols[r - 1] : -2;
    for (let c = 0; c < n && solutions.length < limit; c++) {
      const region = regions[r * n + c];
      if (usedCol[c] || usedRegion[region]) continue;
      if (Math.abs(c - prevCol) <= 1) continue;
      usedCol[c] = true;
      usedRegion[region] = true;
      cols[r] = c;
      if (everyRegionReachable(r + 1)) place(r + 1);
      usedCol[c] = false;
      usedRegion[region] = false;
    }
  };

  place(0);
  return solutions;
}

export function countSolutions(n: number, regions: readonly number[], limit = 2): number {
  return findSolutions(n, regions, limit).length;
}

/** la grille a-t-elle exactement une solution ? */
export function hasUniqueSolution(n: number, regions: readonly number[]): boolean {
  return countSolutions(n, regions, 2) === 1;
}
