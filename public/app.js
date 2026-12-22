import { match } from "./match.js";

const $ = id => document.getElementById(id);
const day = Math.floor(Date.now() / 864e5); // UTC day number
const key = `fossillion2-${day}`;
let pool = [], round = [], log = [], reviewing = false, practice = false;

const total = () => log.reduce((sum, r) => sum + r.points, 0);
const save = () => { if (practice) return; try { localStorage.setItem(key, JSON.stringify(log)); } catch {} };
const load = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };

function shuffle(list, seed) {
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  random(); random();
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Walk through the whole pool, 7 a day, so questions don't repeat until it runs out.
function daily() {
  const order = shuffle(pool, 12345);
  return Array.from({ length: Math.min(7, order.length) }, (_, i) => order[(day * 7 + i) % order.length]);
}

// The drill sinks to a depth matching the score while the number counts up.
function dig(points) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const time = still ? 0 : 600 + points * 14;
  const drill = $("drill");
  drill.getAnimations().forEach(a => a.cancel());
  drill.textContent = "⛏️";
  const depth = `${4 + points * 0.82}%`;
  const fall = drill.animate([{ top: "4%" }, { top: depth }],
    { duration: time, easing: "cubic-bezier(.3,.1,.3,1)", fill: "forwards" });
  const start = performance.now();
  const tick = now => {
    const t = time ? Math.min(1, (now - start) / time) : 1;
    $("pts").textContent = `+${Math.round(points * t)}`;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  fall.onfinish = () => {
    drill.textContent = points >= 70 ? "🦖" : points >= 35 ? "🐚" : points ? "🪨" : "💨";
    if (!still) drill.animate([{ scale: 0.4 }, { scale: 1.6 }, { scale: 1 }], 450);
  };
}

function progress(current) {
  $("dots").replaceChildren(...round.map((_, i) => {
    const li = document.createElement("li");
    if (log[i]) li.className = log[i].points ? "done" : "miss";
    else if (i === current) li.className = "now";
    return li;
  }));
  $("total").textContent = `${total()} points`;
}

function ask() {
  if (log.length >= round.length) return finish();
  reviewing = false;
  $("q").textContent = round[log.length].prompt;
  $("f").hidden = false;
  $("res").hidden = true;
  $("msg").textContent = "";
  $("g").value = "";
  $("g").readOnly = false;
  $("b").textContent = "Lock in";
  progress(log.length);
  $("g").focus();
}

function answer() {
  const guess = $("g").value.trim();
  if (!guess) return;
  const { answers } = round[log.length];
  const found = match(guess, answers);
  const points = found ? found.score : 0;
  log.push({ name: found ? found.name : guess, points });
  save();
  reviewing = true;
  progress();
  $("res").hidden = false;
  dig(points);
  $("msg").textContent = found ? `${found.name} counts.` : "That isn’t on the list.";
  $("g").readOnly = true;
  $("b").textContent = log.length < round.length ? "Next question" : "See results";
}

function finish() {
  progress();
  $("q").textContent = `You scored ${total()} of ${round.length * 100}`;
  $("total").textContent = "";
  $("f").hidden = $("res").hidden = true;
  $("msg").textContent = practice ? "Practice round done." : "New questions arrive at midnight UTC.";
  $("sum").replaceChildren(...log.map(r => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const points = document.createElement("strong");
    name.textContent = `${r.name} (rarest: ${round[log.indexOf(r)].answers.at(-1).name})`;
    points.textContent = r.points;
    li.append(name, points);
    return li;
  }));
  $("share").hidden = practice;
  $("more").hidden = false;
}

$("f").addEventListener("submit", e => {
  e.preventDefault();
  reviewing ? ask() : answer();
});

$("share").addEventListener("click", async () => {
  const squares = log.map(r => r.points >= 70 ? "🟨" : r.points ? "🟦" : "⬛").join("");
  try {
    await navigator.clipboard.writeText(`FOSSillion ${total()} points\n${squares}\n${location.origin}`);
    $("share").textContent = "Copied";
  } catch {
    $("share").textContent = "Copy failed";
  }
});

$("more").addEventListener("click", () => {
  practice = true;
  const used = new Set(daily().map(q => q.prompt));
  round = shuffle(pool.filter(q => !used.has(q.prompt)), Date.now() % 2147483646 + 1).slice(0, 7);
  log = [];
  $("sum").replaceChildren();
  $("share").hidden = $("more").hidden = true;
  ask();
});

try {
  const res = await fetch("pack.json");
  if (!res.ok) throw new Error(res.status);
  pool = await res.json();
  round = daily();
  log = load().slice(0, round.length);
  ask();
} catch {
  $("q").textContent = "Questions didn’t load. Reload the page to try again.";
}
