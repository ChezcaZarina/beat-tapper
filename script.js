const SONGS = [
  { name: "Song One",   bpm: 80,  label: "Easy" },
  { name: "Song Two",   bpm: 100, label: "Normal" },
  { name: "Song Three", bpm: 130, label: "Hard" },
  { name: "Song Four",  bpm: 160, label: "Insane" }
];
const SAMPLE = [["RHo S. Mar", 880], ["Jaja Cole", 820],["Pau S. Miringhey", 950], ["Mimi Yuh", 760], ["Kate P. Pico", 700], ["Jean V. Logue", 640]];
let players = [], nextId = 1;

function insertSorted(p) {
  players.push(p);
  let i = players.length - 2, sh = 0;
  while (i >= 0 && players[i].score < p.score) { players[i + 1] = players[i]; i--; sh++; }
  players[i + 1] = p;
  return sh;
}
function setScore(p, s) {
  const i = players.findIndex(x => x.id === p.id);
  if (i >= 0) players.splice(i, 1);
  p.score = s;
  return insertSorted(p);
}

function binarySearch(target) {
  let lo = 0, hi = players.length - 1; const steps = [];
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2), s = players[mid].score;
    steps.push(`lo=${lo}, hi=${hi}, mid=${mid} (score ${s})`);
    if (s === target) return { index: mid, steps };
    if (s > target) lo = mid + 1; else hi = mid - 1;
  }
  return { index: -1, steps };
}

function save() { try { localStorage.setItem("bt_players_v2", JSON.stringify(players)); } catch (e) {} }
function load() {
  try { const d = JSON.parse(localStorage.getItem("bt_players_v2") || "null"); if (Array.isArray(d) && d.length) { players = d; nextId = Math.max(...d.map(p => p.id)) + 1; return; } } catch (e) {}
  SAMPLE.forEach(([name, score]) => insertSorted({ id: nextId++, name, score }));
}

const $ = id => document.getElementById(id);
let cur = "home", prevRank = new Map(), autoTimer = 0;
function stopAuto() { clearInterval(autoTimer); autoTimer = 0; }
function show(id) {
  stopAuto();
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === id));
  cur = id;
 $("bgm").volume = id === "game" ? .4 : .8;
  fillHelp();
}
let highlighted = new Set(), me = "";
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function render() {
  const rows = $("rows"), old = new Map(), vis = $("board").classList.contains("on");
  rows.querySelectorAll(".row").forEach(r => old.set(+r.dataset.id, r.getBoundingClientRect().top));
  rows.innerHTML = "";
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches || !vis;
  players.forEach((p, i) => {
    const r = el("div", "row" + (highlighted.has(p.id) ? " hit" : "") + (p.name.toLowerCase() === me ? " me" : ""));
    r.dataset.id = p.id;
    r.append(el("span", "rk mono", String(i + 1).padStart(2, "0")), el("span", "nm", p.name));
    const moved = prevRank.has(p.id) ? prevRank.get(p.id) - i : 0;
    if (moved) r.append(el("span", "delta mono" + (moved < 0 ? " down" : ""), (moved > 0 ? "\u25B2" : "\u25BC") + Math.abs(moved)));
    r.append(el("span", "mono", String(p.score)));
    rows.appendChild(r);
    if (calm) return;
    if (old.has(p.id)) {
      const dy = old.get(p.id) - r.getBoundingClientRect().top;
      if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" });
    } else if (prevRank.size) r.animate([{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }], { duration: 500 });
  });
  prevRank = new Map(players.map((p, i) => [p.id, i]));
}

let audio = null;
function beep(f, d = .12, type = "triangle", v = .18) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + d);
  o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
}
const NOTES = [523, 587, 659, 784, 880];

const ROUNDS = 10, PERFECT = 70, GOOD = 160;
const tri = x => 1 - Math.abs(2 * (x % 1) - 1);
let G = null;

SONGS.forEach((s, i) => {
  const row = el("div", "song");
  const t = el("div", "t"); t.append(el("b", "", s.name), el("span", "mono", s.bpm + " BPM / " + s.label));
  const b = el("button", "btn", "Play"); b.setAttribute("aria-label", "Play " + s.name); b.onclick = () => startGame(s);
  row.append(el("span", "n mono", String(i + 1).padStart(2, "0")), t, b);
  $("songs").appendChild(row);
});

function startGame(song) {
  const name = $("pname").value.trim();
  if (!name) { $("homeMsg").textContent = "Type your name first."; $("pname").focus(); return; }
  $("homeMsg").textContent = ""; me = name.toLowerCase();
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  const beat = 60000 / song.bpm, gap = beat * 2, lead = beat * 4, period = beat * 8;
  const stage = $("stage"); stage.querySelectorAll(".note,.fb").forEach(n => n.remove());
  const notes = [];
  for (let k = 0; k < ROUNDS; k++) {
    const T = 1600 + k * gap;
    const n = el("div", "note"); n.append(el("i"), el("div", "ring"));
    n.style.left = (12 + Math.random() * 76) + "%"; n.style.top = (tri(T / period) * 100) + "%";
    stage.appendChild(n);
    notes.push({ T, n, ring: n.lastChild, done: false });
  }
  $("dots").innerHTML = ""; for (let i = 0; i < ROUNDS; i++) $("dots").appendChild(el("span", "dot"));
  G = { song, name, lead, period, notes, start: performance.now(), score: 0, combo: 0, results: [], raf: 0 };
  $("songInfo").textContent = song.name + " / " + song.bpm + " BPM";
  $("scoreInfo").textContent = "0"; $("roundInfo").textContent = "1 / " + ROUNDS; $("combo").textContent = "";
  show("game"); G.raf = requestAnimationFrame(loop);
}

function loop() {
  if (!G) return;
  const now = performance.now() - G.start;
  $("scan").style.top = (tri(now / G.period) * 100) + "%";
  G.notes.forEach(o => {
    if (o.done) return;
    if (now >= o.T - G.lead) {
      if (o.n.style.display !== "block") { o.n.style.display = "block"; o.n.classList.add("show"); }
      const size = 56 + 90 * Math.max(0, (o.T - now) / G.lead);
      o.ring.style.width = o.ring.style.height = size + "px";
    }
    if (now > o.T + GOOD + 40) judge(o, "miss", now);
  });
  if (G.results.length >= ROUNDS) { setTimeout(finish, 500); G.raf = 0; return; }
  G.raf = requestAnimationFrame(loop);
}

function tap() {
  if (!G) return;
  const now = performance.now() - G.start;
  const o = G.notes.find(x => !x.done);
  if (!o || o.T - now > 350) return;
  const err = Math.abs(now - o.T);
  judge(o, err <= PERFECT ? "perfect" : err <= GOOD ? "good" : "miss", now);
}

function judge(o, kind) {
  o.done = true; o.n.style.display = "none";
  G.score += kind === "perfect" ? 100 : kind === "good" ? 60 : 0;
  G.combo = kind === "miss" ? 0 : G.combo + 1;
  G.results.push(kind);
  $("dots").children[G.results.length - 1].className = "dot " + kind;
  $("scoreInfo").textContent = G.score;
  $("roundInfo").textContent = Math.min(G.results.length + 1, ROUNDS) + " / " + ROUNDS;
  G.max = Math.max(G.max || 0, G.combo);
  $("combo").textContent = G.combo > 1 ? G.combo : "";
  if (kind !== "miss") { const r = el("div", "rip"); r.style.left = o.n.style.left; r.style.top = o.n.style.top; $("stage").appendChild(r); setTimeout(() => r.remove(), 500); }
  const f = el("div", "fb mono", kind.toUpperCase());
  f.style.left = o.n.style.left; f.style.top = o.n.style.top; f.style.color = kind === "miss" ? "var(--hot)" : "var(--acc)";
  $("stage").appendChild(f); setTimeout(() => f.remove(), 700);
  if (kind === "miss") beep(140, .2, "sawtooth", .07); else beep(NOTES[(G.combo - 1) % NOTES.length], .22);
}

$("stage").addEventListener("pointerdown", tap);
document.addEventListener("keydown", e => {
  if (e.code === "Space" && G && document.activeElement.tagName !== "INPUT") { e.preventDefault(); tap(); }
});

let pending = null;
function countUp(to) {
  const t0 = performance.now();
  (function f(n) { const k = Math.min(1, (n - t0) / 900); $("rScore").textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
}
function finish() {
  const { name, score, results, song, max } = G; G = null;
  const ex = players.find(p => p.name.toLowerCase() === name.toLowerCase());
  const c = k => results.filter(r => r === k).length;
  const acc = score / (ROUNDS * 100);
  const grade = acc >= .95 ? "S" : acc >= .8 ? "A" : acc >= .6 ? "B" : acc >= .4 ? "C" : "D";
  $("rSong").textContent = song.name + " / " + song.bpm + " BPM";
  $("rRank").textContent = grade; countUp(score);
  $("rMsg").textContent = (!ex || score > ex.score) ? "NEW BEST" : "Best: " + ex.score;
  $("rTally").innerHTML = "";
  [["Perfect", c("perfect")], ["Good", c("good")], ["Miss", c("miss")], ["Max combo", max || 0]].forEach(([k, v]) => $("rTally").append(el("dt", "", k), el("dd", "mono", String(v))));
  pending = { name, score };
  show("result");
}

$("rNext").onclick = () => {
  const { name, score } = pending;
  const existing = players.find(p => p.name.toLowerCase() === name.toLowerCase());
  clearSearch(); show("board"); render();
  if (existing && score <= existing.score) { $("boardMsg").textContent = `Your best is still ${existing.score}.`; return; }
  $("boardMsg").textContent = "";
  setTimeout(() => {
    const sh = existing ? setScore(existing, score) : insertSorted({ id: nextId++, name, score });
    save(); render();
    const rank = players.findIndex(p => p.name.toLowerCase() === name.toLowerCase()) + 1;
    $("boardMsg").textContent = `You are now rank #${rank}. Insertion sort shifted ${sh} ${sh === 1 ? "player" : "players"} down.`;
  }, 450);
};

function clearSearch() { $("steps").innerHTML = ""; $("searchMsg").textContent = ""; $("searchMsg").className = "msg"; highlighted.clear(); }

function search() {
  const raw = $("target2").value, msg = $("searchMsg"); clearSearch();
  if (raw === "" || !Number.isInteger(Number(raw))) { msg.className = "msg err"; msg.textContent = "Enter a whole number."; return; }
  const target = Number(raw), { index, steps } = binarySearch(target);
  steps.forEach(s => $("steps").appendChild(el("li", "mono", s)));
  if (index === -1) msg.textContent = `Nobody has ${target}. (${steps.length} checks)`;
  else {
    let a = index, b = index;
    while (a > 0 && players[a - 1].score === target) a--;
    while (b < players.length - 1 && players[b + 1].score === target) b++;
    for (let i = a; i <= b; i++) highlighted.add(players[i].id);
    msg.textContent = `Found at rank #${a + 1}${b > a ? " (tie)" : ""} in ${steps.length} checks.`;
  }
  render();
}

function simulate() {
  clearSearch();
  [...players].forEach(p => setScore(p, Math.max(0, p.score + Math.floor(Math.random() * 301) - 100)));
  save(); render(); $("boardMsg").textContent = "Round played. Scores updated.";
}

$("searchBtn").onclick = search;
$("target2").addEventListener("keydown", e => { if (e.key === "Enter") search(); });
$("simBtn").onclick = simulate;
$("toBoard").onclick = () => { render(); show("board"); };
$("toHome").onclick = () => show("home");

const HELP = {
  home: ["Start here", ["Type a name and pick a song. Your score becomes a number in an array.", "Want the theory first? Open Learn and play with the demos."]],
  game: ["Playing", ["Perfect is 100 points, good is 60, miss is 0.", "Your final score decides where you land in the leaderboard array."]],
  result: ["Results", ["Press Next. Your score gets inserted into the leaderboard using insertion sort."]],
  board: ["The leaderboard", ["players is an array kept sorted from high to low.", "A new score goes in with insertion sort: lower scores shift down one spot to make room. Watch the arrows.", "Searching a score uses binary search: check the middle, throw away half, repeat. This works because scores are sorted.", "Searching a name uses linear search: names are not sorted, so each player is checked in order. The steps list shows every check.", "Simulate a round changes everyone's score and re-sorts the array."]],
  learn: ["Learn", ["Read the tutor bubbles, then try the demo under them.", "Step runs one move at a time so you can see what the algorithm is doing."]]
};
function fillHelp() {
  const [t, ps] = HELP[cur];
  $("helpT").textContent = t; $("helpB").innerHTML = "";
  ps.forEach(x => $("helpB").appendChild(el("p", "", x)));
}
const btn = (label, fn) => { const b = el("button", "btn", label); b.onclick = fn; return b; };
const bar = (...bs) => { const d = el("div", "bar"); d.append(...bs); return d; };
let asc = true;
const rnd = () => 10 + Math.floor(Math.random() * 90);
const orderLabel = () => "Order: " + (asc ? "low to high" : "high to low");
const orderBtn = fn => { const b = btn(orderLabel(), () => { asc = !asc; b.textContent = orderLabel(); fn(); }); return b; };

function demoArray(box) {
  let a = [42, 17, 93, 8, 55];
  const row = el("div", "cells"), msg = el("p", "msg", "Click a box.");
  const draw = () => {
    row.innerHTML = "";
    a.forEach((v, i) => {
      const c = el("button", "cell");
      c.append(el("b", "mono", String(v)), el("small", "mono", "[" + i + "]"));
      c.onclick = () => { msg.textContent = `a[${i}] is ${v}. One step, no searching needed.`; };
      row.appendChild(c);
    });
  };
  box.append(row, bar(
    btn("Add to end", () => { if (a.length < 9) { a.push(rnd()); msg.textContent = "Added at the end in 1 step."; draw(); } }),
    btn("Add to front", () => { if (a.length < 9) { a.unshift(rnd()); msg.textContent = `Added at the front. Every other value had to shift right: ${a.length - 1} moves.`; draw(); } }),
    btn("Remove last", () => { a.pop(); msg.textContent = "Removed the last one in 1 step."; draw(); })
  ), msg);
  draw();
}

function demoInsertion(box) {
  const lane = el("div", "lane"), msg = el("p", "msg"), els = {};
  let pos, gen, shifts;
  function* steps(a) {
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      yield { t: `Take ${key.v} as the key and lift it out.`, key: key.id, upto: i - 1 };
      let j = i - 1;
      while (j >= 0 && (asc ? a[j].v > key.v : a[j].v < key.v)) {
        a[j + 1] = a[j]; pos[a[j].id] = j + 1; shifts++;
        yield { t: `${a[j].v} is ${asc ? "bigger" : "smaller"} than ${key.v}, so it shifts one spot right.`, key: key.id, upto: i - 1 };
        j--;
      }
      a[j + 1] = key; pos[key.id] = j + 1;
      yield { t: `Nothing smaller on the left. Drop ${key.v} into index ${j + 1}.`, key: null, upto: i };
    }
    yield { t: `Sorted from ${asc ? "low to high" : "high to low"} with ${shifts} shifts.`, key: null, upto: a.length - 1, done: true };
  }
  function draw(st) {
    Object.keys(els).forEach(id => {
      const lift = st.key === +id;
      els[id].style.left = pos[id] * 50 + "px";
      els[id].style.top = lift ? "0px" : "54px";
      els[id].className = "box mono" + (lift ? " lift" : pos[id] <= st.upto ? " sorted" : "");
    });
    msg.textContent = st.t;
  }
  function reset() {
    stopAuto(); lane.innerHTML = ""; shifts = 0; pos = {};
    const a = Array.from({ length: 6 }, (_, id) => ({ id, v: rnd() }));
    a.forEach((o, i) => { pos[o.id] = i; els[o.id] = el("div", "box mono", String(o.v)); lane.appendChild(els[o.id]); });
    gen = steps(a);
    draw({ key: null, upto: 0, t: "Press Step. The first box counts as already sorted." });
  }
  function step() {
    const r = gen.next();
    if (r.done) { stopAuto(); return; }
    draw(r.value);
    if (r.value.done) stopAuto();
  }
  box.append(lane, bar(btn("Step", step), btn("Auto", () => { if (autoTimer) stopAuto(); else autoTimer = setInterval(step, 800); }), btn("New numbers", reset), orderBtn(reset)), msg);
  reset();
}

function demoBinary(box) {
  const row = el("div", "cells"), msg = el("p", "msg");
  let arr, cells, gen;
  function* steps(t) {
    let lo = 0, hi = arr.length - 1, c = 0;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2), s = arr[mid];
      c++;
      if (s === t) { yield { lo, hi, mid, found: true, t: `Check ${c}: the middle is ${s}. Found it at index ${mid}. Checking one by one would have taken ${arr.indexOf(t) + 1}.` }; return; }
      yield { lo, hi, mid, t: `Check ${c}: the middle is ${s}, which is ${s > t ? "bigger" : "smaller"} than ${t}. The list goes ${asc ? "low to high" : "high to low"}, so look ${(s > t) === asc ? "left" : "right"} and throw away the other half.` };
      if ((s > t) === asc) hi = mid - 1; else lo = mid + 1;
    }
    yield { lo: 1, hi: 0, mid: -1, t: `Nothing left to check. ${t} is not in the list (${c} checks).` };
  }
  function draw(st) {
    cells.forEach((c, i) => {
      c.className = "cell" + (i < st.lo || i > st.hi ? " out" : "") + (i === st.mid ? (st.found ? " found" : " mid") : "");
      c.querySelector(".tag").textContent = [i === st.lo && "lo", i === st.mid && "mid", i === st.hi && "hi"].filter(Boolean).join("/");
    });
    if (st.t) msg.textContent = st.t;
  }
  function pick(v) {
    gen = steps(v);
    draw({ lo: 0, hi: arr.length - 1, mid: -1 });
    msg.textContent = `Looking for ${v}. Press Step.`;
  }
  function reset() {
    const s = new Set();
    while (s.size < 9) s.add(rnd());
    arr = [...s].sort((a, b) => asc ? a - b : b - a); gen = null; row.innerHTML = "";
    cells = arr.map((v, i) => {
      const c = el("button", "cell");
      c.append(el("b", "mono", String(v)), el("small", "mono", "[" + i + "]"), el("span", "tag mono"));
      c.onclick = () => pick(v);
      row.appendChild(c);
      return c;
    });
    msg.textContent = "Click a box to pick the score to find.";
  }
  function step() {
    if (!gen) { msg.textContent = "Pick a score first."; return; }
    const r = gen.next();
    if (!r.done) draw(r.value);
  }
  box.append(row, bar(
    btn("Step", step),
    btn("Try a missing number", () => { let v = rnd(); while (arr.includes(v)) v = rnd(); pick(v); }),
    btn("New list", reset),
    orderBtn(reset)
  ), msg);
  reset();
}

const LESSONS = [
  { n: "Array", demo: demoArray, say: [
    "An array is a row of boxes. Each box has a number called an index, and the first index is 0.",
    "Your leaderboard is exactly that: players[0] is rank 1, players[1] is rank 2, and so on.",
    "Click a box to read it. Reading by index is instant because the computer jumps straight there. Try adding to the front and see how many values have to move."
  ] },
  { n: "Insertion sort", demo: demoInsertion, say: [
    "Insertion sort works like sorting playing cards in your hand: pick up the next card, then slide it left until it sits in the right spot.",
    "Boxes with a white border are already sorted. The pink lifted box is the key. Anything smaller than the key shifts one spot right to make room.",
    "This is what happens when you finish a song: your score is the new card, and lower scores get shifted down the leaderboard. Press Step, or Auto to watch it run.",
    "Most textbooks sort low to high. A leaderboard needs high to low, so only the comparison flips. Use the Order button to try both."
  ] },
  { n: "Binary search", demo: demoBinary, say: [
    "Binary search finds a value without checking everything. Check the middle, throw away the half that cannot have it, and repeat.",
    "It only works if the array is already sorted, which is why the leaderboard is kept sorted with insertion sort.",
    "Click a box to choose a score to find, then press Step. Try the missing number too. Each check cuts the list in half, so 1,000 scores need about 10 checks.",
    "Player names are not sorted, so searching by name on the leaderboard checks one by one instead. That is called linear search."
  ] }
];

function openLesson(k) {
  stopAuto();
  $("tabs").innerHTML = ""; $("lesson").innerHTML = "";
  LESSONS.forEach((l, i) => { const b = el("button", "tab" + (i === k ? " on" : ""), l.n); b.onclick = () => openLesson(i); $("tabs").appendChild(b); });
  LESSONS[k].say.forEach(s => { const b = el("div", "bubble"); b.append(el("i", "", "B"), el("p", "", s)); $("lesson").appendChild(b); });
  LESSONS[k].demo($("lesson"));
}

function nameSearch() {
  const q = $("nameQ").value.trim().toLowerCase(), msg = $("searchMsg");
  clearSearch();
  if (!q) { msg.className = "msg err"; msg.textContent = "Type a name."; return; }
  let found = -1;
  for (let i = 0; i < players.length; i++) {
    const hit = players[i].name.toLowerCase().includes(q);
    $("steps").appendChild(el("li", "mono", `rank ${i + 1}: ${players[i].name}${hit ? " (match)" : ""}`));
    if (hit) { found = i; break; }
  }
  if (found < 0) msg.textContent = `No player matches "${$("nameQ").value.trim()}". (${players.length} checks)`;
  else { highlighted.add(players[found].id); msg.textContent = `Found at rank #${found + 1} in ${found + 1} checks. Names are not sorted, so each one is checked in order.`; }
  render();
}
$("nameBtn").onclick = nameSearch;
$("nameQ").addEventListener("keydown", e => { if (e.key === "Enter") nameSearch(); });
$("toLearn").onclick = () => { show("learn"); openLesson(0); };
$("learnBack").onclick = () => show("home");
$("helpBtn").onclick = () => $("help").classList.toggle("open");
$("helpClose").onclick = () => $("help").classList.remove("open");
if (innerWidth >= 900) $("help").classList.add("open");
fillHelp();

let musicOn = true;
const bgm = $("bgm");
bgm.volume = .8;
document.addEventListener("pointerdown", () => { if (musicOn) bgm.play().catch(() => {}); }, { once: true });
$("muteBtn").onclick = () => {
  musicOn = !musicOn;
  $("muteBtn").classList.toggle("off", !musicOn);
  if (musicOn) bgm.play().catch(() => {}); else bgm.pause();
};

load(); render();
