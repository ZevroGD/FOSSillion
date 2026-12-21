import { match } from "./match.js";

const $ = id => document.getElementById(id);
const day = Math.floor(Date.now() / 864e5); // UTC day number
const key = `fossillion-${day}`;
let round = [], log = [], reviewing = false;

const total = () => log.reduce((sum, r) => sum + r.points, 0);
const save = () => { try { localStorage.setItem(key, JSON.stringify(log)); } catch {} };
const load = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };

function shuffle(list) { // same order for everyone on the same day
  let seed = day;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  random(); random();
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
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
  $("bar").style.width = 0;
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
  $("pts").textContent = `+${points}`;
  requestAnimationFrame(() => requestAnimationFrame(() => $("bar").style.width = `${points}%`));
  $("msg").textContent = (found ? `${found.name} counts.` : "That isn’t on the list.") +
    ` Rarest answer: ${answers.at(-1).name}.`;
  $("g").readOnly = true;
  $("b").textContent = log.length < round.length ? "Next question" : "See results";
}

function finish() {
  progress();
  $("q").textContent = `You scored ${total()} of ${round.length * 100}`;
  $("total").textContent = "";
  $("f").hidden = $("res").hidden = true;
  $("msg").textContent = "New questions arrive at midnight UTC.";
  $("sum").replaceChildren(...log.map(r => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const points = document.createElement("strong");
    name.textContent = r.name;
    points.textContent = r.points;
    li.append(name, points);
    return li;
  }));
  $("share").hidden = false;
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

try {
  const res = await fetch("pack.json");
  if (!res.ok) throw new Error(res.status);
  round = shuffle(await res.json()).slice(0, 7);
  log = load().slice(0, round.length);
  ask();
} catch {
  $("q").textContent = "Questions didn’t load. Reload the page to try again.";
}
