// Pixel-art sprites, drawn at full screen resolution so motion stays smooth. Depth is in metres.
import { sfx } from "./sound.js";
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
export const scene = { depth: 0, digging: false, lines: [], tool: 0 };
export const TOOLS = [
  { name: "CLAWS", from: 0, speed: 210 },
  { name: "SHOVEL", from: 40, speed: 330 },
  { name: "PICKAXE", from: 70, speed: 500 },
  { name: "MEGA DRILL", from: 95, speed: 750 },
];
const ART = [null,
  [".ww.", "wwww", "wwww", ".bb.", ".bb.", ".bb."],
  ["wwwwwww", "w..b..w", "...b...", "...b...", "...b..."],
  ["yyyyy", "ykyky", "wwwww", ".www.", "..w.."]];
let bits = [], shake = 0, last = 0;
export function burst(count, colors, x = W / 2, y = innerHeight * W / innerWidth * .6, power = 120) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < count; i++) bits.push({ x, y, vx: (Math.random() - .5) * power,
    vy: -Math.random() * power, life: .6 + Math.random(), color: colors[i % colors.length] });
}
export const quake = amount => { shake = amount; };

function rect(x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }
function sprite(rows, x, y, color, s = 1) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") rect(x + i * s, y + j * s, s, s, color || COLORS[ch]); }));
}
const noise = n => Math.abs(Math.sin(n * 91.7) * 4375.5) % 1;

function draw(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0);
  last = now;
  const width = Math.round(innerWidth * devicePixelRatio), height = Math.round(innerHeight * devicePixelRatio);
  if (c.canvas.width !== width || c.canvas.height !== height) { c.canvas.width = width; c.canvas.height = height; }
  const k = width / W, H = height / k;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  shake = still ? 0 : shake * Math.pow(.002, dt);
  c.setTransform(k, 0, 0, k, (Math.random() - .5) * shake * k, (Math.random() - .5) * shake * k);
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
  const swing = scene.digging ? Math.sin(now / (70 - scene.tool * 12)) : Math.sin(now / 400) * .25;
  const squash = scene.digging ? swing * 1.5 : swing * 2;
  sprite(MOLE, W / 2 - 14, moleY - 22 + squash, null, 2);
  if (ART[scene.tool]) {
    c.save(); c.translate(W / 2 + 14, moleY - 8); c.rotate(scene.tool === 3 ? 0 : swing * .9);
    sprite(ART[scene.tool], -6, -10, null, 2); c.restore();
  }
  if (scene.digging) burst(1 + scene.tool, ["#e9c48a", "#8a5a3a", "#fff"], W / 2, moleY, 90 + scene.tool * 40);
  for (const p of bits) {
    p.life -= dt; p.vy += 220 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    c.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    rect(p.x, p.y, 2.5, 2.5, p.color);
  }
  c.globalAlpha = 1;
  bits = bits.filter(p => p.life > 0);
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

// The mole picks up a better tool each time it passes a line, and digs faster.
export function descend(points) {
  const from = scene.depth, goal = from + points * 10;
  scene.tool = 0;
  scene.lines = TOOLS.slice(1).map(t => ({ at: from + t.from * 10, text: `${t.name} · ${t.from * 10}m` }));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { scene.depth = goal; return Promise.resolve(); }
  scene.digging = true;
  return new Promise(done => {
    let before = performance.now(), hit = 0;
    const step = now => {
      const dt = Math.min(.05, Math.max(0, now - before) / 1000);
      before = now;
      const brake = Math.max(.18, Math.min(1, (goal - scene.depth) / 120)); // crawl at the end
      scene.depth = Math.min(goal, scene.depth + TOOLS[scene.tool].speed * brake * dt);
      const next = TOOLS[scene.tool + 1];
      if (next && points >= next.from && scene.depth >= from + next.from * 10) {
        scene.tool++;
        sfx.upgrade(); quake(4); burst(30, ["#63e6ff", "#fff", "#f2b134"]);
      }
      if ((hit += dt) > .2 - scene.tool * .04) { hit = 0; sfx.hit(scene.tool); quake(1 + scene.tool * .6); }
      if (scene.depth < goal) return requestAnimationFrame(step);
      scene.digging = false;
      done();
    };
    requestAnimationFrame(step);
  });
}
