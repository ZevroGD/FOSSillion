// Full-screen dig: the drill sinks as deep as your score.
const LAYERS = ["#e9c48a", "#cf9058", "#a9644a", "#8d8577", "#62566f", "#35304f"];
const INK = "#1b1f3b", BONE = "#fff3da";

function fossil(c, kind, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = BONE; c.fillStyle = BONE; c.lineWidth = 4; c.lineCap = "round";
  c.beginPath();
  if (kind === 0) { // ammonite
    for (let a = 0; a < 17; a += .2) c.lineTo(Math.cos(a) * a * 1.8, Math.sin(a) * a * 1.8);
    c.stroke();
    for (let a = 8; a < 17; a += .8) {
      c.beginPath(); c.moveTo(Math.cos(a) * a * 1.8, Math.sin(a) * a * 1.8);
      c.lineTo(Math.cos(a) * (a - 6) * 1.8, Math.sin(a) * (a - 6) * 1.8); c.stroke();
    }
  } else if (kind === 1) { // bone
    c.lineWidth = 9; c.moveTo(-22, 0); c.lineTo(22, 0); c.stroke();
    for (const [dx, dy] of [[-24, -6], [-24, 6], [24, -6], [24, 6]]) {
      c.beginPath(); c.arc(dx, dy, 7, 0, 7); c.fill();
    }
  } else { // fish skeleton
    c.moveTo(-28, 0); c.lineTo(22, 0);
    for (let i = -16; i <= 10; i += 9) { c.moveTo(i + 5, -12); c.lineTo(i, 0); c.lineTo(i + 5, 12); }
    c.moveTo(-28, 0); c.lineTo(-38, -10); c.moveTo(-28, 0); c.lineTo(-38, 10);
    c.stroke(); c.beginPath(); c.arc(28, 0, 9, 0, 7); c.fill();
  }
  c.restore();
}

export function dig(points, name, buttonText) {
  const box = document.createElement("div");
  box.id = "shaft";
  box.setAttribute("role", "dialog");
  box.innerHTML = '<canvas aria-hidden="true"></canvas><p class="name"></p><div class="end" aria-live="polite"><p></p><button type="button" hidden></button></div>';
  const [canvas, title, end] = box.children, [verdict, button] = end.children;
  title.textContent = name;
  button.textContent = buttonText;
  document.body.append(box);
  document.activeElement?.blur(); // close the phone keyboard

  const c = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const time = still ? 0 : 1200 + points * 25;
  const bits = [];
  let start, skip = false, landed = 0;
  box.addEventListener("pointerdown", () => skip = true);

  function frame(now) {
    if (!box.isConnected) return;
    start ??= now;
    const w = box.clientWidth, h = box.clientHeight, dpr = devicePixelRatio || 1;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = skip || !time ? 1 : Math.min(1, (now - start) / time);
    const eased = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    const value = points * eased;
    const unit = h / 40;                       // pixels per point of depth
    const surface = h * .34;
    const tip = surface + value * unit;
    const camera = Math.max(0, tip - h * .52); // follow the drill down
    const shake = t < 1 && !still ? Math.sin(now / 18) * 2 : 0;

    c.fillStyle = "#14172c"; c.fillRect(0, 0, w, h);
    c.save(); c.translate(shake, -camera);
    const band = 100 * unit / LAYERS.length;
    LAYERS.forEach((color, i) => {
      const top = surface + i * band;
      c.fillStyle = color; c.beginPath(); c.moveTo(-5, top);
      for (let x = -5; x <= w + 25; x += 20) c.lineTo(x, top + Math.sin(x / 47 + i * 2) * 7);
      c.lineTo(w + 25, surface + 100 * unit + h); c.lineTo(-5, surface + 100 * unit + h); c.fill();
    });
    c.globalAlpha = .55;
    for (let i = 0; i < 26; i++) {
      const x = i % 2 ? w * .8 + (i * 37 % 40) - 20 : w * .18 + (i * 53 % 40) - 20;
      fossil(c, i % 3, x, surface + (i * 4 + 3) * unit, .8);
    }
    c.globalAlpha = 1;
    // tunnel
    c.fillStyle = INK; c.fillRect(w / 2 - 25, surface - 6, 50, Math.max(0, tip - surface - 30));
    // drill: cable, body, striped bit
    c.strokeStyle = BONE; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, camera); c.lineTo(w / 2, tip - 80); c.stroke();
    c.fillStyle = "#f2b134"; c.beginPath(); c.roundRect(w / 2 - 23, tip - 82, 46, 48, 10); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(w / 2, tip - 60, 9, 0, 7); c.fill();
    c.fillStyle = "#dfe3f2"; c.beginPath(); c.moveTo(w / 2 - 22, tip - 34); c.lineTo(w / 2 + 22, tip - 34); c.lineTo(w / 2, tip + 4); c.fill();
    c.strokeStyle = "#7b819e"; c.lineWidth = 3;
    const spin = t < 1 ? (now / 25) % 10 : 0;
    for (let y = spin; y < 28; y += 10) {
      const half = 22 * (1 - y / 38);
      c.beginPath(); c.moveTo(w / 2 - half, tip - 34 + y); c.lineTo(w / 2 + half, tip - 28 + y); c.stroke();
    }
    // dirt
    if (t < 1 && !still && points) for (let i = 0; i < 3; i++)
      bits.push({ x: w / 2, y: tip, vx: (Math.random() - .5) * 9, vy: -Math.random() * 7, life: 1 });
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy; b.vy += .35; b.life -= .025;
      c.globalAlpha = Math.max(0, b.life); c.fillStyle = BONE; c.fillRect(b.x, b.y, 5, 5);
    }
    c.globalAlpha = 1;
    if (t === 1) {
      landed ||= now;
      const pop = still ? 1 : Math.min(1, (now - landed) / 500);
      if (points) fossil(c, points >= 70 ? 0 : points >= 35 ? 2 : 1, w / 2, tip + 70, 2 * pop * (2 - pop));
    }
    c.restore();
    while (bits.length && bits[0].life <= 0) bits.shift();

    c.textAlign = "center"; c.font = "800 84px 'Bricolage Grotesque', system-ui";
    c.lineWidth = 10; c.lineJoin = "round"; c.strokeStyle = INK; c.fillStyle = "#fff";
    const score = `+${Math.round(value)}`;
    c.strokeText(score, w / 2, h * .25); c.fillText(score, w / 2, h * .25);

    if (t === 1 && button.hidden) {
      verdict.textContent = !points ? "Not on the list" : points >= 70 ? "Deep cut" : points >= 35 ? "Nice find" : "Surface level";
      verdict.textContent += `, ${points} points`;
      button.hidden = false; button.focus({ preventScroll: true });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return new Promise(done => button.onclick = () => { box.remove(); done(); });
}
