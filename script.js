const PURPOSES = ["summarize", "quote", "train", "commercial_use"];
const ARTICLES = [
  { id: "a1", title: "Monsoon Farming Basics", author: "Asha Rao",
    text: "Plant short-duration rice early in June, keep drainage channels open, and rotate with pulses after harvest to restore soil nitrogen.",
    policy: { summarize: true, quote: true, train: false, commercial_use: false },
    note: "Open for summaries and quotes with credit to Asha Rao. No training, no commercial use." },
  { id: "a2", title: "Rooftop Solar for Small Shops", author: "Vikram Shah",
    text: "A 3 kW rooftop system usually pays back in four to six years for shops with daytime load. Net metering rules differ by state.",
    policy: { summarize: true, quote: false, train: false, commercial_use: false },
    note: "Summaries only. No direct quotes, no training, no commercial use." },
  { id: "a3", title: "Private Interview: A Village Teacher", author: "Meera Das",
    text: "She walks six kilometres each morning to reach the school, and says the children are the reason she never misses a day.",
    policy: { summarize: false, quote: false, train: false, commercial_use: false },
    note: "No AI use of any kind. Human readers only." },
];

export function sha256(msg) {
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  const primes = [];
  for (let c = 2; primes.length < 64; c++) if (primes.every((p) => c % p)) primes.push(c);
  const frac = (x) => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0;
  const K = primes.map((p) => frac(Math.cbrt(p)));
  let H = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
  const b = Array.from(new TextEncoder().encode(msg));
  const bits = b.length * 8;
  b.push(0x80);
  while (b.length % 64 !== 56) b.push(0);
  for (const v of [Math.floor(bits / 4294967296), bits >>> 0]) b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  for (let i = 0; i < b.length; i += 64) {
    const w = new Array(64);
    for (let t = 0; t < 16; t++) w[t] = (b[i + 4 * t] << 24) | (b[i + 4 * t + 1] << 16) | (b[i + 4 * t + 2] << 8) | b[i + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rr(w[t - 15], 7) ^ rr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rr(w[t - 2], 17) ^ rr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b2, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
    }
    H = [H[0] + a, H[1] + b2, H[2] + c, H[3] + d, H[4] + e, H[5] + f, H[6] + g, H[7] + h].map((x) => x | 0);
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

class ConsentPage {
  constructor() { this.ledger = []; this.version = 0; this.granted = new Set(); this.lastDenied = null; this.status = ""; }
  catalogIds() { return ARTICLES.map((a) => a.id); }
  find(id) { return ARTICLES.find((a) => a.id === id); }
  getState() {
    return { version: this.version, purposes: PURPOSES, ledger_entries: this.ledger.length,
      articles: ARTICLES.map((a) => ({ id: a.id, title: a.title, author: a.author, policy: a.policy, policy_note: a.note })) };
  }
  checkConsent(id, purpose) {
    const a = this.find(id);
    if (!a) return { ok: false, reason: "Unknown article id.", field: "id" };
    const allowed = !!a.policy[purpose];
    if (allowed) this.granted.add(id + ":" + purpose);
    else { this.lastDenied = id + ":" + purpose; this.append(id, purpose, "denied", "Consent check refused by publisher policy."); }
    return { ok: true, allowed, article: a.title, purpose, policy_note: a.note,
      reason: allowed ? "Allowed by publisher policy." : "Publisher policy does not allow this purpose." };
  }
  readArticle(id, purpose) {
    const a = this.find(id);
    if (!a) return { ok: false, reason: "Unknown article id.", field: "id" };
    if (!a.policy[purpose]) {
      if (this.lastDenied === id + ":" + purpose) this.lastDenied = null;
      else this.append(id, purpose, "denied", "Read attempt refused by publisher policy.");
      return { ok: false, reason: "Publisher policy does not allow " + purpose + " for this article.", field: "purpose" };
    }
    this.granted.add(id + ":" + purpose);
    return { ok: true, title: a.title, author: a.author, text: a.text, policy_note: a.note };
  }
  recordProvenance(id, purpose, summary) {
    if (!this.granted.has(id + ":" + purpose)) return { ok: false, reason: "No allowed consent check on record for this use." };
    const e = this.append(id, purpose, "allowed", summary);
    return { ok: true, entry: e.index, hash_prefix: e.hash.slice(0, 12) };
  }
  payload(e) { return JSON.stringify([e.index, e.time, e.article, e.purpose, e.decision, e.note, e.prev]); }
  append(article, purpose, decision, note) {
    const prev = this.ledger.length ? this.ledger[this.ledger.length - 1].hash : "0".repeat(64);
    const e = { index: this.ledger.length, time: new Date().toISOString(), article, purpose, decision, note: String(note).slice(0, 200), prev };
    e.hash = sha256(this.payload(e));
    this.ledger.push(e); this.version++; this.status = ""; this.render();
    return e;
  }
  recent() { return this.ledger.slice(-10).map((e) => ({ index: e.index, article: e.article, purpose: e.purpose, decision: e.decision, note: e.note, hash_prefix: e.hash.slice(0, 12) })); }
  verify() {
    let prev = "0".repeat(64);
    for (const e of this.ledger) {
      if (e.prev !== prev || sha256(this.payload(e)) !== e.hash) return { ok: true, entries: this.ledger.length, recent: this.recent(), valid: false, first_broken_index: e.index };
      prev = e.hash;
    }
    return { ok: true, entries: this.ledger.length, recent: this.recent(), valid: true, first_broken_index: null };
  }
  tamper() { if (this.ledger.length) { this.ledger[0].note = "edited after the fact"; this.status = ""; this.render(); } }
  showVerify() {
    const v = this.verify();
    this.status = v.valid ? "Chain valid: " + v.entries + " entries." : "TAMPERING DETECTED at entry " + v.first_broken_index;
    this.render();
  }
  render() {
    if (typeof document === "undefined") return;
    const A = document.querySelector("#articles");
    if (A) A.innerHTML = ARTICLES.map((a) => '<div class="card"><b>' + esc(a.title) + "</b> <small>by " + esc(a.author) + "</small><div>" +
      PURPOSES.map((p) => '<span class="b ' + (a.policy[p] ? "yes" : "no") + '">' + (a.policy[p] ? "\u2713 " : "\u2717 ") + p + "</span>").join(" ") +
      "</div><small>" + esc(a.note) + "</small></div>").join("");
    const L = document.querySelector("#ledger");
    if (L) L.innerHTML = this.ledger.length ? "<table><tr><th>#</th><th>article</th><th>purpose</th><th>decision</th><th>hash</th></tr>" +
      this.ledger.map((e) => "<tr><td>" + e.index + "</td><td>" + esc(e.article) + "</td><td>" + esc(e.purpose) + "</td><td>" + esc(e.decision) +
      "</td><td><code>" + e.hash.slice(0, 10) + "</code></td></tr>").join("") + "</table>" : "<small>No entries yet.</small>";
    const S = document.querySelector("#chain-status");
    if (S) S.textContent = this.status;
  }
}

export class App { static page = new ConsentPage(); }

if (typeof document !== "undefined") {
  App.page.render();
  document.querySelector("#btn-verify")?.addEventListener("click", () => App.page.showVerify());
  document.querySelector("#btn-tamper")?.addEventListener("click", () => App.page.tamper());
}
