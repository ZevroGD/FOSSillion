import { match, norm } from "./match.js";
import { scene, descend, burst, quake, TOOLS } from "./scene.js";
import { sfx, unlock, toggleMute, isMuted } from "./sound.js";
import { renderResults, tier } from "./results.js";

const $ = id => document.getElementById(id);
const day = Math.floor(Date.now() / 864e5); // UTC day number
const key = `fossillion6-${day}`;
let pool = [], round = [], log = [], busy = false, timer, practice = false;

// Rare answers this browser has found.
const finds = () => { try { return JSON.parse(localStorage.getItem("fossillion-finds")) || {}; } catch { return {}; } };
function keep(found) {
  const all = finds(), id = `${round[log.length].prompt}|${found.name}`, fresh = !all[id];
  all[id] = found.score;
  try { localStorage.setItem("fossillion-finds", JSON.stringify(all)); } catch {}
  return fresh;
}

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

// Four open prompts and one data prompt a day.
function daily() {
  const take = (list, n) => {
    const order = shuffle(list, 12345);
    return Array.from({ length: n }, (_, i) => order[(day * n + i) % order.length]);
  };
  return shuffle([...take(pool.filter(q => q.hand), 4), ...take(pool.filter(q => !q.hand), 1)], day);
}

// Days in a row with a finished round.
function streak() {
  try {
    const s = JSON.parse(localStorage.getItem("fossillion-streak")) || { day: 0, count: 0 };
    if (s.day !== day) {
      s.count = s.day === day - 1 ? s.count + 1 : 1;
      s.day = day;
      localStorage.setItem("fossillion-streak", JSON.stringify(s));
    }
    return s.count;
  } catch { return 1; }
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
  let left = 25;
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
  const fresh = points >= 70 && keep(found);
  const rarer = round[log.length].answers.filter(a => a.score > points).sort((a, b) => b.score - a.score).slice(0, 3);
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
  rank.textContent = tier(points)[0].toUpperCase();
  const score = document.createElement("div");
  score.textContent = `+${points} PTS · ${points ? TOOLS[scene.tool].name : "no dig"}`;
  reveal.prepend(rank);
  reveal.append(score);
  if (fresh) score.append(` · NEW FIND (${Object.keys(finds()).length} total)`);
  if (rarer.length) {
    const more = document.createElement("small");
    more.textContent = `You could have said: ${rarer.map(a => `${a.name} +${a.score}`).join(", ")}`;
    reveal.append(more);
  }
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
  $("card").hidden = $("f").hidden = $("reveal").hidden = $("next").hidden = true;
  $("heading").textContent = practice ? "PRACTICE DONE" : `TODAY’S DIG · 🔥 ${streak()} DAY STREAK`;
  $("final").textContent = `${total()} / ${round.length * 100}`;
  $("share").hidden = practice;
  renderResults($("rounds"), round, log);
  $("results").hidden = false;
  $("results").scrollTop = 0;
}

function startPractice() {
  practice = true;
  const used = new Set(daily().map(q => q.prompt));
  round = shuffle(pool.filter(q => !used.has(q.prompt)), Date.now() % 2147483646 + 1).slice(0, 5);
  log = [];
  scene.depth = 0;
  $("results").hidden = true;
  ask();
}

$("f").addEventListener("submit", e => { e.preventDefault(); submit(); });

$("next").addEventListener("click", ask);
$("again").addEventListener("click", startPractice);
$("open").addEventListener("click", () => {
  $("practice").disabled = false;
  const mine = Object.entries(finds()).sort((a, b) => b[1] - a[1]);
  $("finds").textContent = mine.length
    ? `${mine.length} rare finds. Best: ${mine.slice(0, 3).map(([id]) => id.split("|")[1]).join(", ")}`
    : "No rare finds yet. Score 70 or more to collect one.";
  $("menu").showModal();
});
$("close").addEventListener("click", () => $("menu").close());
$("practice").addEventListener("click", () => { $("menu").close(); startPractice(); });
$("today").addEventListener("click", () => location.reload());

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
  // Well-known answers can't score high, however they rank within their list.
  for (const q of pool) for (const a of q.answers) {
    const cap = Math.round(100 - 30 * Math.log10(Math.max(1, a.views / 50000)));
    a.score = Math.max(1, Math.min(a.score, cap));
  }
  const hand = await (await fetch("hand.json")).json();
  pool.push(...hand.map(q => ({ ...q, hand: true })));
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
