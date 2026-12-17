// Headless smoke test of the built page (needs: npm i jsdom in the project folder).
// Run: node tests/smoke.mjs   (exit code 0 = all checks passed)
import { JSDOM } from "jsdom";
import fs from "fs";
const root = new URL("..", import.meta.url).pathname;
let html = fs.readFileSync(root + "index.html", "utf8").replace(/<script src="https:\/\/cdn[^"]*"><\/script>/, "");
const errors = [];
const dom = new JSDOM(html, {
  runScripts: "dangerously", pretendToBeVisual: true, url: "https://research.test/",
  beforeParse(w) {
    w.fetch = () => Promise.resolve({ ok: false, status: 500, json: async () => ({ results: [] }), text: async () => "" });
    w.speechSynthesis = { cancel() {}, speak() {}, getVoices: () => [] };
    w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    w.alert = () => {}; w.confirm = () => true; w.scrollTo = () => {};
    w.addEventListener("error", (e) => errors.push(String(e.message || e.error)));
  },
});
const w = dom.window, d = w.document;
const results = [];
const check = (name, cond) => results.push([name, !!cond]);
await new Promise((r) => setTimeout(r, 900));
check("no uncaught errors on load", errors.length === 0);
check("weather widget loads", d.getElementById("wx")?.textContent.trim().length > 0);
d.getElementById("setB").click();
check("settings opens", d.getElementById("ov").style.display === "grid");
check("settings has 6 sections", d.querySelectorAll("[data-pane-btn]").length === 6);
check("theme grid has themes", d.querySelectorAll("[data-th]").length >= 10);
check("backup buttons present", d.getElementById("sExp") && d.getElementById("sImp") && d.getElementById("sRst"));
w.eval('PF()'); // sanitiser must not throw
d.querySelector('[data-pane-btn="search"]').click();
d.getElementById("pCnt").value = "5"; d.getElementById("pCnt").dispatchEvent(new w.Event("change"));
check("results-per-page saves", JSON.parse(w.localStorage.getItem("rs_prefs") || "{}").cnt === 5);
w.eval('closeM()');
w.localStorage.setItem("rs_recent", JSON.stringify([{ q: "bts", t: Date.now() }]));
w.eval('renderRecent()');
const q = d.getElementById("q"); q.focus(); q.dispatchEvent(new w.Event("focus"));
check("suggestions show recent searches", !d.getElementById("sugBox").hidden);
q.value = "x"; q.dispatchEvent(new w.Event("input"));
const clr = q.nextElementSibling;
check("clear button shows when typing", clr && !clr.hidden);
clr.click();
check("clear button empties the field", q.value === "");
check("bottom nav has 6 items (incl. cricket)", d.querySelectorAll("[data-bnav]").length === 6);
check("main-page recent block hidden", w.getComputedStyle(d.getElementById("recent")).display === "none");
let failed = 0;
for (const [name, ok] of results) { console.log((ok ? "✓ " : "✗ ") + name); if (!ok) failed++; }
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
