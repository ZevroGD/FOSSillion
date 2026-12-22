import { match, norm } from "./match.js";
import { scene, descend, burst, quake, TOOLS } from "./scene.js";
import { sfx, unlock, toggleMute, isMuted } from "./sound.js";

const $ = id => document.getElementById(id);
const day = Math.floor(Date.now() / 864e5); // UTC day number
const key = `fossillion3-${day}`;
let pool = [], round = [], log = [], busy = false, timer, practice = false;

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

function progress() {
  $("dots").replaceChildren(...round.map((_, i) => {
    const li = document.createElement("li");
    li.className = i < log.length ? "done" : i === log.length ? "now" : "";
    return li;
  }));
  $("total").textContent = total();
}

function ask() {
  if (log.length >= round.length) return finish();
  progress();
  scene.lines = [];
  scene.tool = 0;
  $("step").textContent = $("label").textContent = `PROMPT ${log.length + 1} OF ${round.length}`;
  $("q").textContent = round[log.length].prompt;
  $("card").hidden = $("f").hidden = false;
  $("reveal").hidden = $("next").hidden = true;
  $("msg").textContent = "";
  $("g").value = "";
  busy = false;
  let left = 30;
  $("time").textContent = left;
  clearInterval(timer);
  timer = setInterval(() => {
    $("time").textContent = --left;
    if (left <= 0) lock(null);
  }, 1000);
}

function reject(text) {
  sfx.wrong();
  $("msg").textContent = text;
  $("f").classList.remove("shake");
  void $("f").offsetWidth; // restart the animation
  $("f").classList.add("shake");
}

function submit() {
  const guess = $("g").value.trim();
  if (!guess || busy) return;
  const found = match(guess, round[log.length].answers);
  if (!found) return reject("Not a valid answer. Try another!");
  const exact = [found.name, ...found.aliases].some(n => norm(n) === norm(guess));
  if (!exact) { // fix the spelling, then wait for a second press
    $("g").value = found.name;
    return reject("Spelling fixed. Press LOCK IN again.");
  }
  lock(found);
}

async function lock(found) {
  if (busy) return;
  busy = true;
  clearInterval(timer);
  sfx.lock();
  const points = found ? found.score : 0;
  log.push({ name: found ? found.name : "Time ran out", points });
  save();
  $("g").blur();
  $("card").hidden = $("f").hidden = true;
  $("msg").textContent = "";
  const reveal = $("reveal");
  reveal.textContent = found ? `“${found.name}”` : "Time’s up!";
  reveal.hidden = false;
  await new Promise(r => setTimeout(r, 900));
  await descend(points);
  const rank = document.createElement("b");
  rank.textContent = points >= 95 ? "ONE IN A FOSSILLION" : points >= 90 ? "LEGENDARY" : points >= 70 ? "RARE FOSSIL" : points >= 40 ? "GOOD DIG" : points ? "PEBBLE" : "NOTHING";
  const score = document.createElement("div");
  score.textContent = `+${points} PTS · ${points ? TOOLS[scene.tool].name : "no dig"}`;
  reveal.prepend(rank);
  reveal.append(score);
  reveal.classList.toggle("jackpot", points >= 95);
  reveal.animate([{ scale: .3 }, { scale: 1.12 }, { scale: 1 }], { duration: 450, easing: "ease-out" });
  sfx.land(points);
  quake(points / 12);
  burst(points, ["#63e6ff", "#fff", "#ff5c8a"]);
  if (points >= 95) {
    sfx.jackpot();
    for (let i = 0; i < 8; i++) setTimeout(() => burst(50, ["#f2b134", "#fff3da", "#ff5c8a", "#63e6ff"], 20 + Math.random() * 140, 80 + Math.random() * 120, 180), i * 220);
  }
  progress();
  $("next").textContent = log.length < round.length ? "DIG DEEPER ▼" : "SEE RESULTS";
  $("next").hidden = false;
}

function finish() {
  progress();
  clearInterval(timer);
  $("step").textContent = "";
  $("label").textContent = practice ? "PRACTICE DONE" : "TODAY’S DIG";
  $("q").textContent = `${total()} of ${round.length * 100} points`;
  $("card").hidden = false;
  $("card").style.cssText = "top:132px;bottom:140px;overflow:auto";
  $("f").hidden = $("reveal").hidden = true;
  $("card").querySelector("ul")?.remove();
  const list = document.createElement("ul");
  list.style.paddingLeft = "18px";
  list.append(...log.map((r, i) => {
    const li = document.createElement("li");
    li.textContent = `${r.name}: ${r.points} (rarest: ${round[i].answers.at(-1).name})`;
    return li;
  }));
  $("card").append(list);
  $("share").hidden = practice;
  $("next").textContent = "PRACTICE ROUND";
  $("next").hidden = false;
}

$("f").addEventListener("submit", e => { e.preventDefault(); submit(); });

$("next").addEventListener("click", () => {
  if ($("label").textContent.match(/DIG$|DONE$/)) {
    practice = true;
    const used = new Set(daily().map(q => q.prompt));
    round = shuffle(pool.filter(q => !used.has(q.prompt)), Date.now() % 2147483646 + 1).slice(0, 7);
    log = [];
    scene.depth = 0;
    $("card").querySelector("ul")?.remove();
    $("card").style.cssText = "";
    $("share").hidden = true;
  }
  ask();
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

try {
  const res = await fetch("pack.json");
  if (!res.ok) throw new Error(res.status);
  pool = await res.json();
  round = daily();
  log = load().slice(0, round.length);
  scene.depth = total() * 10;
  ask();
} catch {
  $("q").textContent = "Questions didn’t load. Reload the page to try again.";
}

const sound = $("sound");
const label = () => sound.textContent = isMuted() ? "SOUND OFF" : "SOUND ON";
sound.addEventListener("click", () => { unlock(); toggleMute(); label(); });
addEventListener("pointerdown", unlock);
addEventListener("keydown", unlock);
label();
