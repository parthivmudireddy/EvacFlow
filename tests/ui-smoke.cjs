// Test the real app.js control handlers in isolation. DOM, canvas and HTTP
// are test doubles. These synthetic responses are not evacuation results.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "web/index.html"), "utf8");
const source = fs.readFileSync(path.join(root, "web/app.js"), "utf8");
const noop = () => {};
const canvas = new Proxy({}, {get: () => noop});
function element() {
  return {
    value: "", textContent: "", hidden: false, innerHTML: "",
    attrs: {}, dataset: {}, disabled: false, checked: false,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener: noop, insertAdjacentHTML: noop,
    replaceChildren(...children) { this.value = children[0]?.value ?? ""; },
    getContext: () => canvas, reportValidity: () => true,
    getBoundingClientRect: () => ({left: 0, width: 100}),
    click() { return this.onclick?.(); },
    showModal() { this.open = true; }, close() { this.open = false; },
  };
}
const entries = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1],element()]);
assert.equal(new Set(entries.map(e => e[0])).size, entries.length);
const els = Object.fromEntries(entries);
for (const [, id] of source.matchAll(/\$\("([^"]+)"\)/g))
  assert.ok(els[id], "Missing HTML element: "+id);
const boxes = Array.from({length:3},element);
for (const [k,v] of Object.entries({scenario:"5",count:"42",steps:"120",strategy:"Nearest",speed:"250"})) els[k].value=v;
const calls = [], draws = [];
let task = null;
const ctx = {
  document: {
    getElementById: id => els[id] ?? null,
    querySelectorAll: selector => selector === "#exits input" ? boxes : [...Object.values(els),...boxes],
    body: {classList: {contains: () => false, toggle: () => true}},
    addEventListener: noop,
  },
  innerWidth: 1440, URLSearchParams, console,
  Option: function(text, value) { this.value = String(value); },
  draw: (el, f, heat, selected, trail, signals) => draws.push({el,f,heat,selected,signals}),
  setPlan: noop, resetCamera: noop,
  clearInterval: () => { task = null; },
  setInterval: fn => { task = fn; return 1; },
  fetch: async url => {
    const q = Object.fromEntries(new URLSearchParams(url.split("?")[1]));
    calls.push(q);
    const data = Array.from({length:+q.steps+1}, (_, tick) => ({
      tick, strategy: tick >= +q.fork ? q.alt : q.strategy,
      people: [{id:1,pos:[1,2],decision:"Waiting",exitTick:null}],
      retired: [], percent:0, completion:null, evacuated:0, remaining:+q.count,
      conflicts:0, unreachable:0, average:null, peak:1, exits:[[0,7],[23,3],[23,12]],
      blocked: [], utilization:[0,0,0],
    }));
    return {ok:true,json:async()=>data};
  }
};
(async () => {
  await vm.runInNewContext(source.replace(/^import[^\n]+\n/,""), ctx);
  assert.equal(els.status.textContent,"Engine ready");
  assert.match(els.clock.textContent,/TICK 000/);
  for (const id of ["run","branch","experiment","signals","heat","compare","play","end","back","forward","person","guide","demo","focus","view","iso","cameraReset","reset","analysis"])
    assert.equal(typeof els[id].onclick,"function",id);
  await els.experiment.click();
  assert.equal(calls.length,3);
  assert.deepEqual([calls[1].count,calls[1].strategy,calls[1].mask],["100","Nearest","0"]);
  assert.deepEqual([calls[2].fork,calls[2].strategy,calls[2].alt],["0","Nearest","Congestion"]);
  assert.equal(els.basePane.hidden,false);
  assert.match(els.clock.textContent,/TICK 000/);
  els.play.click(); task(); task(); els.play.click();
  assert.match(els.clock.textContent,/TICK 002/);
  els.end.click();
  assert.match(els.clock.textContent,/TICK 120/);
  els.back.click(); assert.match(els.clock.textContent,/TICK 119/);
  els.scrub.oninput({target:{value:"10"}});
  els.person.click(); assert.match(els.selection.innerHTML,/Tick 10/);
  els.forward.click(); assert.match(els.selection.innerHTML,/Tick 11/);
  els.signals.click(); assert.equal(draws.at(-1).signals,false);
  els.heat.click(); assert.equal(draws.at(-1).heat,false);
  boxes[0].checked=true;
  await els.branch.click();
  assert.equal(calls.at(-1).fork,"11");
  assert.equal(calls.at(-1).mask,"1");
  assert.equal(calls.at(-1).originalMask,"0");
  assert.match(els.event.textContent,/Fork 11/);
  els.reset.click(); assert.match(els.clock.textContent,/TICK 000/);
  console.log("UI control smoke test passed (mock DOM, renderer and API).");
})().catch(err => { console.error(err); process.exitCode=1; });
