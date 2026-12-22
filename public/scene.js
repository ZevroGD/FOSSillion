// Pixel-art world, drawn small and scaled up. Depth is in metres.
const c = document.getElementById("c").getContext("2d");
const W = 180, PX = 0.35; // canvas pixels per metre
const SPRITES = [
  ["..####..", ".#....#.", "#..##..#", "#.#..#.#", "#.#.##.#", "#..#...#", ".#....#.", "..####.."], // ammonite
  ["##....##", "########", "##....##"],                                                              // bone
  [".#####.", "#######", "#..#..#", "#..#..#", "#######", ".#.#.#."],                               // skull
];
const MOLE = [".....yyyy.....", "....yyyyyy....", "...yywwyyyy...", "..bbbbbbbbbb..", ".bbkbbbbbbkbb.",
  ".bbbbbppbbbbb.", "pbbbbbppbbbbbp", "ppbbbbbbbbbbpp", "..bbbbbbbbbb..", "...bbbbbbbb...", "....pp..pp...."];
const COLORS = { y: "#f2b134", w: "#fff", b: "#6b4a3a", k: "#000", p: "#ff9aa8" };
export const scene = { depth: 0, digging: false, lines: [] };

function rect(x, y, w, h, color) { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); }
function sprite(rows, x, y, color, s = 1) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") rect(x + i * s, y + j * s, s, s, color || COLORS[ch]); }));
}
const noise = n => Math.abs(Math.sin(n * 91.7) * 4375.5) % 1;

function draw(now) {
  const H = Math.round(W * innerHeight / innerWidth);
  if (c.canvas.height !== H || c.canvas.width !== W) { c.canvas.width = W; c.canvas.height = H; }
  const moleY = H * .6, camera = scene.depth * PX - moleY; // screen y = world - camera
  const ground = -camera;
  rect(0, 0, W, H, "#8fd0ef");
  for (let i = 0; i < 4; i++) { // clouds
    const x = (i * 57 + now / 300) % (W + 40) - 30, y = ground - 120 + i * 17;
    rect(x, y, 26, 5, "#fff"); rect(x + 6, y - 4, 13, 4, "#fff");
  }
  const bands = ["#a86b45", "#87533f", "#66434a", "#4a3650", "#322b4b", "#211f3d", "#14172c"];
  bands.forEach((color, i) => {
    const y = ground + i * 1000 * PX;
    rect(0, y, W, i === 6 ? H * 9 : Math.ceil(1000 * PX), color);
    for (let x = 0; x < W; x += 4) rect(x, y - 2 - (noise(x + i) * 3 | 0), 4, 6, color);
  });
  rect(0, ground - 4, W, 4, "#5d9b4a");
  rect(30, ground - 17, 2, 14, "#333"); rect(32, ground - 17, 12, 7, "#ff5c8a"); // flag
  const first = Math.max(1, Math.floor(camera / 26));
  for (let i = first; i < first + H / 26 + 2; i++) {
    const x = noise(i) * (W - 30) + 4, y = i * 26 - camera;
    sprite(SPRITES[i % 3], x, y, "#ffffff38");
    rect(noise(i + 7) * W, y + 13, 2, 2, "#00000050");
  }
  rect(W / 2 - 10, ground, 20, Math.max(0, moleY - ground), "#100d1c"); // tunnel
  const bob = scene.digging ? (now / 60 | 0) % 2 * 2 : (now / 500 | 0) % 2;
  sprite(MOLE, W / 2 - 14, moleY - 22 + bob, null, 2);
  if (scene.digging) for (let i = 0; i < 14; i++) {
    const t = (now / 350 + noise(i)) % 1;
    rect(W / 2 + (noise(i + 3) - .5) * 70 * t, moleY - 34 * t + 30 * t * t, 2, 2, "#e9c48a");
  }
  c.font = "10px VT323, monospace"; c.textAlign = "right";
  for (let m = Math.max(0, Math.ceil(camera / PX / 100) * 100); m * PX - camera < H; m += 100) {
    const y = m * PX - camera, big = m % 500 === 0;
    rect(W - (big ? 8 : 4), y, big ? 8 : 4, 1, "#fff9");
    if (big) { c.fillStyle = "#fffc"; c.fillText(`${m}m`, W - 10, y + 3); }
  }
  c.textAlign = "left";
  for (const line of scene.lines) {
    const y = line.at * PX - camera, color = scene.depth >= line.at ? "#63e6ff" : "#ffffff70";
    for (let x = 0; x < W - 34; x += 6) rect(x, y, 3, 1, color);
    c.fillStyle = color; c.fillText(line.text, 4, y - 3);
  }
  document.getElementById("depth").textContent = `${Math.round(scene.depth)}m`;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// Fast at first, then crawls, to keep the suspense.
export function descend(points) {
  const from = scene.depth, metres = points * 10;
  const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2000 + points * 35;
  scene.lines = [[40, "GOOD DIG"], [70, "RARE FOSSIL"], [90, "LEGENDARY"]].map(([p, text]) => ({ at: from + p * 10, text }));
  scene.digging = true;
  return new Promise(done => {
    const start = performance.now();
    const step = now => {
      const t = time ? Math.min(1, Math.max(0, now - start) / time) : 1;
      scene.depth = from + metres * (1 - (1 - t) ** 3);
      if (t < 1) return requestAnimationFrame(step);
      scene.digging = false;
      done();
    };
    requestAnimationFrame(step);
  });
}
