import { App } from "./script.js";

const page = App.page;
const KEY = "agentconsent.ledger.v1";
const $ = (s) => document.querySelector(s);
const head = () => (page.ledger.length ? page.ledger[page.ledger.length - 1].hash : "0".repeat(64));

function updateHead() { const el = $("#head-hash"); if (el) el.textContent = head(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(page.ledger)); } catch (e) {} }
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : null;
    if (Array.isArray(arr) && arr.every((e) => e && typeof e.hash === "string" && typeof e.prev === "string")) return arr;
  } catch (e) {}
  return null;
}

const origRender = page.render.bind(page);
page.render = function () { origRender(); updateHead(); };
const origAppend = page.append.bind(page);
page.append = function (a, p, d, n) { const e = origAppend(a, p, d, n); save(); return e; };

async function loadPolicies() {
  const out = $("#policy-source");
  try {
    const r = await fetch("./.well-known/agent-consent.json", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    let n = 0;
    for (const [id, pol] of Object.entries(j.articles || {})) {
      const a = page.find(id);
      if (!a) continue;
      a.policy = { summarize: !!pol.summarize, quote: !!pol.quote, train: !!pol.train, commercial_use: !!pol.commercial_use };
      if (pol.note) a.note = String(pol.note);
      n++;
    }
    if (out) out.textContent = "Policies loaded from .well-known/agent-consent.json (" + n + " articles).";
  } catch (e) {
    if (out) out.textContent = "Using built-in default policies (could not load .well-known/agent-consent.json).";
  }
  page.render();
}

function runDemo() {
  const id = $("#demo-article").value;
  const purpose = $("#demo-purpose").value;
  const out = $("#demo-out");
  const c = page.checkConsent(id, purpose);
  if (!c.ok) { out.textContent = c.reason; return; }
  if (!c.allowed) {
    out.textContent = "REFUSED (" + c.article + ", " + purpose + "): " + c.policy_note + " The article text was not read. Refusal logged.";
    return;
  }
  const r = page.readArticle(id, purpose);
  const e = page.recordProvenance(id, purpose, "Keyless demo: " + purpose + " of " + id);
  out.textContent = "ALLOWED (" + c.article + ", " + purpose + "). Text the agent may use: " + r.text + " Logged as ledger entry " + e.entry + ".";
}

function compareHead() {
  const s = ($("#saved-head").value || "").trim().toLowerCase();
  const out = $("#head-status");
  if (!/^[0-9a-f]{64}$/.test(s)) { out.textContent = "Paste a 64-character head hash."; return; }
  const v = page.verify();
  const i = page.ledger.findIndex((e) => e.hash === s);
  if (!v.valid) out.textContent = "Chain is broken at entry " + v.first_broken_index + ".";
  else if (i < 0) out.textContent = "Saved head NOT found: history was rewritten or replaced.";
  else out.textContent = "OK: saved head is entry " + i + "; chain is intact, " + (page.ledger.length - 1 - i) + " newer entries follow it.";
}

async function copyHead() {
  const out = $("#head-status");
  try { await navigator.clipboard.writeText(head()); out.textContent = "Head copied. Save it somewhere outside this page."; }
  catch (e) { out.textContent = "Copy failed: long-press the hash above to copy it."; }
}

function reset() {
  page.ledger = []; page.version = 0; page.granted = new Set(); page.lastDenied = null; page.status = "";
  try { localStorage.removeItem(KEY); } catch (e) {}
  page.render();
}

const stored = load();
if (stored) { page.ledger = stored; page.version = stored.length; }
$("#btn-demo")?.addEventListener("click", runDemo);
$("#btn-compare")?.addEventListener("click", compareHead);
$("#btn-copy-head")?.addEventListener("click", copyHead);
$("#btn-reset")?.addEventListener("click", reset);
page.render();
loadPolicies();
