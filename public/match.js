export const norm = s =>
  s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

// Edit distance between two strings.
function distance(a, b) {
  let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = row;
  }
  return prev[b.length];
}

export function match(guess, answers) {
  const g = norm(guess);
  if (!g) return null;
  const table = new Map();
  for (const a of answers) for (const n of a.aliases) table.set(norm(n), a);
  for (const a of answers) table.set(norm(a.name), a); // real names win
  if (table.has(g)) return table.get(g);
  if (g.length < 4) return null;
  // Forgive typos only when exactly one answer is close.
  const limit = g.length > 8 ? 2 : 1;
  const near = new Set();
  for (const [key, a] of table) if (distance(g, key) <= limit) near.add(a);
  return near.size === 1 ? [...near][0] : null;
}
