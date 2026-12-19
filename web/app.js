import { draw, setPlan, resetCamera } from "./scene.js";
const $ = (id) => document.getElementById(id);
const boxes = [...document.querySelectorAll("#exits input")];
const mask = () => boxes.reduce((n, b, i) => n + (b.checked ? 2 ** i : 0), 0);
const names = { Nearest: "Nearest", Congestion: "Crowd", Hazard: "Hazard" };
let frames = [],
  base = [],
  config,
  t = 0,
  fork = null,
  selected = null,
  reference = false,
  heat = false,
  split = false,
  timer,
  busy = false,
  signals = true;
$("scenario").onchange = () =>
  boxes.forEach(
    (b, i) =>
      (b.checked =
        $("scenario").value === "3" || ($("scenario").value === "2" && !i)),
  );
$("strategy").onchange = () =>
  ($("cost").textContent = {
    Nearest: "Every step costs 1. Follow the shortest open path.",
    Congestion:
      "Occupied cells add 5 to path cost. The field updates each tick.",
    Hazard: "Hazard cells add 30 to path cost. They remain traversable.",
  }[$("strategy").value]);
$("strategy").onchange();
function stop() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "▸ Play";
}
async function generate(branch) {
  if (busy) return;
  stop();
  for (const key of ["count", "steps"]) if (!$(key).reportValidity()) return;
  const input = {
    scenario: $("scenario").value,
    count: $("count").value,
    steps: $("steps").value,
    strategy: $("strategy").value,
    originalMask: mask(),
  };
  if (
    branch &&
    ["scenario", "count", "steps"].some((k) => config?.[k] !== input[k])
  ) {
    $("status").textContent = "Changed setup · create a new baseline";
    return;
  }
  const c = branch ? config : input;
  if (!c) return;
  busy = true;
  const locks = document.querySelectorAll(
    "aside:first-child input,aside:first-child select,#run,#branch,footer button,footer input,footer select,#demo,#experiment",
  );
  locks.forEach((el) => (el.disabled = true));
  $("status").textContent = "Computing in Haskell…";
  try {
    const query = new URLSearchParams({
      ...c,
      fork: branch ? t : 0,
      alt: input.strategy,
      mask: mask(),
    });
    const response = await fetch("/api/run?" + query);
    const data = await response.json();
    if (!response.ok) throw Error(data.error);
    if (!branch) {
      config = c;
      base = data;
      t = 0;
      selected = null;
      reference = false;
      tab(false);
      $("scrub").max = c.steps;
      $("who").replaceChildren(
        ...data[0].people.map((p) => new Option("Occupant " + p.id, p.id)),
      );
    }
    frames = data;
    fork = branch ? t : null;
    render();
    $("status").textContent = "Engine ready";
    return true;
  } catch (err) {
    $("status").textContent = "Error: " + err.message;
    console.error(err);
  } finally {
    busy = false;
    locks.forEach((el) => (el.disabled = false));
  }
}
function graph() {
  const g = $("graph").getContext("2d"),
    end = frames.length - 1;
  g.clearRect(0, 0, 540, 164);
  g.font = "20px monospace";
  g.fillStyle = "#bc97ad";
  for (const n of [0, 50, 100]) {
    const y = 124 - n * 1.06;
    g.fillText(n + "%", 0, y + 6);
    g.fillRect(62, y, 462, 1);
  }
  const x = (i) => 64 + (i / end) * 456;
  for (const [series, color] of [
    [base, "#d0ed8c"],
    ...(fork === null ? [] : [[frames, "#ff9297"]]),
  ]) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = 4;
    series.forEach((f, i) => {
      if (f.percent !== null) g.lineTo(x(i), 124 - f.percent * 1.06);
    });
    g.stroke();
  }
  g.fillStyle = "#ffffff";
  g.fillRect(x(t), 10, 2, 120);
  g.fillText("0", 60, 155);
  g.fillText("TICK", 258, 155);
  g.fillText(end, 480, 155);
}
for (const key of ["original", "future"]) {
  $(key).onclick = (e) => {
    if (busy || !frames.length || (key === "future" && fork === null)) return;
    const rect = $(key).getBoundingClientRect();
    seek(
      Math.round(((e.clientX - rect.left) / rect.width) * (frames.length - 1)),
    );
  };
}
const pct = (i) => (100 * i) / (frames.length - 1) + "%";
function lane(id, series) {
  const alt = id === "future",
    start = alt ? fork : 0;
  const end = series.at(-1).completion;
  $(id).innerHTML =
    (alt && fork === null
      ? ""
      : (alt ? '<i style="width:' + pct(start) + '"></i>' : "") +
        "<" +
        (alt ? "b" : "i") +
        ' style="left:' +
        pct(start) +
        ';right:0"></' +
        (alt ? "b" : "i") +
        ">" +
        (alt
          ? '<u class="fork" title="Fork ' +
            fork +
            '" style="left:' +
            pct(start) +
            '"></u>'
          : "") +
        (end === null
          ? ""
          : '<u class="end" title="Complete at ' +
            end +
            '" style="left:' +
            pct(end) +
            '"></u>')) +
    '<u style="left:' +
    pct(t) +
    '"></u>';
}
function analysis(f) {
  const dual = fork !== null,
    cols = dual ? [base[t], f] : [f];
  $("summary").innerHTML =
    "<small>Evacuated · " +
    (dual ? "Alternative" : "Baseline") +
    '</small><div class="big"><b>' +
    (f.percent === null ? "—" : +f.percent.toFixed(1) + "%") +
    "</b>" +
    f.evacuated +
    " <span>/ " +
    config.count +
    "</span></div>";
  const rows = [
    [
      "Policy",
      (s) => (s.strategy === "Congestion" ? "Congestion" : names[s.strategy]),
    ],
    ["Evacuated", (s) => s.evacuated],
    ["Remaining", (s) => s.remaining],
    ["Unreachable", (s) => s.unreachable],
    ["Conflicts", (s) => s.conflicts],
    ["Peak local count", (s) => s.peak],
    ["Mean exit tick", (s) => s.average?.toFixed(1) ?? "—"],
    ["Completion tick", (s) => s.completion ?? "—"],
    ...f.exits.map((_, i) => [
      "E" + (i + 1) + (i ? " · East" : " · West"),
      (s) =>
        s.utilization[i] +
        (s.blocked.some((p) => String(p) === String(s.exits[i])) ? " ×" : ""),
    ]),
  ];
  $("metrics").innerHTML =
    '<table class="' +
    (dual ? "dual" : "") +
    '"><tr><th>Tick ' +
    t +
    "</th><th>Base</th>" +
    (dual ? "<th>Alt</th>" : "") +
    "</tr>" +
    rows
      .map(
        ([label, value]) =>
          "<tr><td>" +
          label +
          "</td>" +
          cols.map((s) => "<td>" + value(s) + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</table><p>Mean includes only evacuees. Completion requires everyone to exit. × marks a closed exit.</p>";
  graph();
  const b = base[t];
  $("comparisonResult").textContent = dual
    ? `At tick ${t}: baseline ${b.evacuated} evacuated / alternative ${f.evacuated} evacuated. Compare conflicts and completion below.`
    : "Compare two policies using the same initial population.";
  $("mission").textContent = `TICK ${t} · ${f.evacuated}/${config.count} evacuated · ${f.remaining} remaining · ${f.unreachable} unreachable`;
}
function tab(inspect) {
  $("results").hidden = inspect;
  $("detail").hidden = !inspect;
  $("analysis").setAttribute("aria-pressed", !inspect);
  $("person").setAttribute("aria-pressed", inspect);
}
function inspect() {
  const series = reference ? base : frames;
  const pair = (i) => {
    const f = series[i];
    if (!f) return null;
    return {
      tick: i,
      strategy: f.strategy,
      occupant:
        f.people.find((p) => p.id === selected) ||
        f.retired.find((p) => p.id === selected),
    };
  };
  const before = pair(t - 1),
    after = pair(t),
    p = after.occupant;
  $("inspect").textContent = JSON.stringify({ before, after }, null, 2);
  $("transition").textContent = t
    ? "State " +
      (t - 1) +
      " → State " +
      t +
      ". The prior state remains available. " +
      (fork === t && !reference ? "Fork changes policy for the next step." : "")
    : "Initial state. Each application of nextState creates one more frame.";
  if (!p) {
    $("selection").textContent = "No occupant selected.";
    return;
  }
  const kind = p.decision.split(" ")[0];
  const reason = {
    Start: "Initial placement.",
    Moved: "Moved to a vacant neighbour with a lower route cost.",
    Waiting: "No vacant neighbour had a lower cost.",
    Contested:
      "Another occupant won the proposed cell " + p.decision.slice(10) + ".",
    Unreachable: "No open exit was reachable.",
    Escaped: "Evacuated at tick " + p.exitTick + ".",
  }[kind];
  $("selection").innerHTML =
    "<p>" +
    (series === base ? "Baseline" : "Alternative") +
    " · Tick " +
    t +
    " · " +
    after.strategy +
    "</p><h2>" +
    (before ? "(" + before.occupant.pos + ") → " : "") +
    "(" +
    p.pos +
    ")</h2><strong>" +
    reason +
    "</strong><p>" +
    (p.exitTick !== null
      ? "Final exit cell shown."
      : before
        ? "Movement used " + before.strategy + " routing."
        : "Choose a person or click the model.") +
    "</p>";
}
// Only plot cells already visited by this ID, including the final exit.
function trail(series) {
  if (!selected) return [];
  return series.slice(0, t + 1).flatMap((frame) => {
    const person =
      frame.people.find((p) => p.id === selected) ??
      frame.retired.find((p) => p.id === selected && p.exitTick === frame.tick);
    return person ? [person.pos] : [];
  });
}
function render() {
  if (!frames.length) return;
  const f = frames[t];
  draw($("map"), f, heat, selected, trail(frames), signals);
  $("basePane").hidden = !split;
  if (split) draw($("baseline"), base[t], heat, selected, trail(base), signals);
  $("activeTag").textContent =
    (fork === null ? "Baseline" : t < fork ? "Shared history" : "Alternative") +
    " / " +
    f.strategy;
  $("scrub").value = t;
  const end = frames.length - 1;
  if ($("marks").dataset.end !== String(end)) {
    $("marks").dataset.end = end;
    const divisions = Math.min(end, innerWidth < 650 ? 4 : 10);
    $("marks").innerHTML = Array.from({ length: divisions + 1 }, (_, i) => {
      const n = Math.round((end * i) / divisions);
      return '<span style="left:' + pct(n) + '">' + n + "</span>";
    }).join("");
  }
  $("clock").textContent =
    "TICK " + String(t).padStart(3, "0") + " / " + config.steps;
  $("branch").textContent = "Fork at tick " + t;
  $("event").textContent =
    (fork === null ? "Baseline" : "Shared to " + fork + " · Fork " + fork) +
    (f.completion !== null
      ? " · Complete " + f.completion
      : f.unreachable
        ? " · No route for " + f.unreachable
        : "");
  lane("original", base);
  lane("future", frames);
  for (const [key, series] of [
    ["original", base],
    ["future", frames],
  ]) {
    if (key === "future" && fork === null) {
      $(key).insertAdjacentHTML(
        "afterbegin",
        '<span class="hint">Change settings and fork to compare</span>',
      );
      continue;
    }
    const points = series
      .map((s, i) => (100 * i) / end + "," + (20 - (s.percent ?? 0) * 0.18))
      .join(" ");
    $(key).insertAdjacentHTML(
      "beforeend",
      '<svg viewBox="0 0 100 22" preserveAspectRatio="none" aria-label="Evacuated share"><polygon points="0,22 ' +
        points +
        ' 100,22" fill="currentColor" opacity=".24"/><polyline points="' +
        points +
        '" vector-effect="non-scaling-stroke" stroke="currentColor" fill="none"/></svg>',
    );
  }
  analysis(f);
  inspect();
}
function pick(id, ref = false) {
  if (busy || !frames.length || !id) return;
  stop();
  if (document.body.classList.contains("wide")) $("focus").click();
  selected = id;
  reference = ref;
  $("who").value = id;
  tab(true);
  render();
  if (innerWidth <= 900) $("detail").parentElement.scrollIntoView();
}
for (const key of ["map", "baseline"])
  $(key).addEventListener("pick", (e) => pick(e.detail, key === "baseline"));
$("who").onchange = (e) => pick(+e.target.value);
$("analysis").onclick = () => tab(false);
$("person").onclick = () => pick(selected || +$("who").value, reference);
$("cameraReset").onclick = resetCamera;
for (const key of ["view", "iso"])
  $(key).onclick = () => {
    setPlan(key === "view");
    for (const k of ["view", "iso"])
      $(k).setAttribute("aria-pressed", k === key);
    render();
  };
$("heat").onclick = () => {
  heat = !heat;
  $("scale").hidden = !heat;
  $("heat").setAttribute("aria-pressed", heat);
  render();
};
$("compare").onclick = () => {
  split = !split;
  if (!split) reference = false;
  $("compare").setAttribute("aria-pressed", split);
  render();
};
$("signals").onclick = () => {
  signals = !signals;
  $("signals").setAttribute("aria-pressed", signals);
  render();
};
$("experiment").onclick = async () => {
  if (busy) return;
  for (const [key,value] of Object.entries({scenario:1,count:100,steps:120,strategy:"Nearest"})) $(key).value=value;
  $("scenario").onchange(); $("strategy").onchange();
  if (!await generate(false)) return;
  $("strategy").value="Congestion"; $("strategy").onchange();
  if (!await generate(true)) return;
  split=true; heat=true;
  $("compare").setAttribute("aria-pressed",true);
  $("heat").setAttribute("aria-pressed",true); $("scale").hidden=false;
  render();
};
$("run").onclick = () => generate(false);
$("branch").onclick = () => generate(true);
function seek(i) {
  if (busy || !frames.length) return;
  stop();
  t = Math.min(frames.length - 1, Math.max(0, i));
  render();
}
$("scrub").oninput = (e) => seek(+e.target.value);
$("reset").onclick = () => seek(0);
$("back").onclick = () => seek(t - 1);
$("forward").onclick = () => seek(t + 1);
$("end").onclick = () => { if (frames.length && !busy) { tab(false); seek(frames.length - 1); } };
function play() {
  if (timer) {
    stop();
    return;
  }
  if (!frames.length || busy) return;
  if (t === frames.length - 1) seek(0);
  $("play").textContent = "Ⅱ Pause";
  timer = setInterval(() => {
    t++;
    render();
    if (t === frames.length - 1) stop();
  }, +$("speed").value);
}
$("play").onclick = play;
$("speed").onchange = () => {
  if (timer) {
    stop();
    play();
  }
};
$("guide").onclick = () => {
  stop();
  $("help").showModal();
};
$("demo").onclick = () => {
  $("help").close();
  $("experiment").click();
};

$("focus").onclick = () => {
  const on = document.body.classList.toggle("wide");
  $("focus").setAttribute("aria-pressed", on);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("wide"))
    $("focus").click();
});

// Bind every control before the first automatic request.
generate(false);
