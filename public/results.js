import { norm } from "./match.js";

export const TIERS = [["One in a Fossillion", 95, "#f2b134"], ["Legendary", 90, "#c79bff"],
  ["Rare fossil", 70, "#ff5c8a"], ["Good dig", 40, "#63e6ff"], ["Pebble", 1, "#9aa3c7"]];
export const tier = points => TIERS.find(t => points >= t[1]) || ["Nothing", 0, "#9aa3c7"];

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Every answer of one question, with rank filters and search.
function answerList(answers) {
  const box = el("div"), chips = el("div", undefined, "chips"), search = el("input"), list = el("ul");
  const sorted = [...answers].sort((a, b) => b.score - a.score);
  let only = null;
  search.placeholder = "Search all answers…";
  const draw = () => list.replaceChildren(...sorted
    .filter(a => (!only || tier(a.score) === only) && norm(a.name).includes(norm(search.value)))
    .map(a => {
      const li = el("li"), points = el("b", `+${a.score}`);
      points.style.color = tier(a.score)[2];
      li.append(el("span", a.name), points);
      return li;
    }));
  for (const t of [null, ...TIERS]) {
    const count = t ? sorted.filter(a => tier(a.score) === t).length : sorted.length;
    if (!count) continue;
    const chip = el("button", `${t ? t[0] : "All"} ${count}`);
    chip.type = "button";
    if (t) chip.style.color = t[2]; else chip.className = "on";
    chip.onclick = () => {
      only = t;
      [...chips.children].forEach(c => c.classList.toggle("on", c === chip));
      draw();
    };
    chips.append(chip);
  }
  search.oninput = draw;
  draw();
  box.append(chips, search, list);
  return box;
}

export function renderResults(target, round, log) {
  target.replaceChildren(...log.map((r, i) => {
    const row = el("details"), head = el("summary"), points = el("b", `${r.points}`);
    points.style.color = tier(r.points)[2];
    const text = el("span");
    text.append(el("small", round[i].prompt), el("div", r.name));
    head.append(text, points);
    row.append(head);
    row.addEventListener("toggle", () => {
      if (row.open && row.children.length === 1) row.append(answerList(round[i].answers));
    });
    return row;
  }));
}
