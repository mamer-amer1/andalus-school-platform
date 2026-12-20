// Andalus School Platform – Cloudflare Worker (API + protection layer)
// Static files come from ./dist; this Worker answers /api/* and /_blob/*.
// Secrets (Cloudflare → Settings → Variables and Secrets): SUPABASE_SECRET, ADMIN_PASSWORD, STAFF_PASSWORD
// Plain var (wrangler.jsonc): SUPABASE_URL

const RULES = [["", "view", "admin"], ["students", "admin", "admin"], ["gbb", "admin", "admin"], ["gbd", "admin", "admin"], ["gblog", "admin", "admin"], ["gbpre", "admin", "admin"], ["gbpre_del", "admin", "admin"], ["gbcfg", "admin", "admin"], ["gbplan", "admin", "admin"], ["gbplan_del", "admin", "admin"], ["gbhon", "admin", "admin"], ["gbhon_del", "admin", "admin"], ["gbarch", "admin", "admin"], ["gbbak", "admin", "admin"], ["requests", "admin", "admin"], ["achievements", "admin", "admin"], ["outbox", "admin", "admin"], ["templates", "admin", "admin"], ["secure", "admin", "admin"], ["registrations", "admin", "admin"], ["registrations/{self}", "interact", "interact"], ["practice", "admin", "admin"], ["practice/{self}", "interact", "interact"], ["qzp", "admin", "admin"], ["qzp/{self}", "interact", "interact"], ["roomplay", "view", "admin"], ["roomplay/{self}", "interact", "interact"], ["wpsec", "admin", "admin"], ["wplog", "admin", "admin"], ["wpt", "interact", "admin"], ["wpt/{self}", "interact", "interact"], ["wpsub", "admin", "admin"], ["wpsubcfg", "admin", "admin"], ["wpswap", "admin", "admin"], ["rwpsec", "admin", "admin"], ["rwplog", "admin", "admin"], ["rwpt", "interact", "admin"], ["rwpt/{self}", "interact", "interact"], ["rwpsub", "admin", "admin"], ["rwpsubcfg", "admin", "admin"], ["rwpswap", "admin", "admin"], ["accts", "admin", "admin"], ["acctreq", "admin", "admin"], ["acctreq/{self}", "interact", "interact"], ["commap", "interact", "interact"], ["plans", "view", "interact"], ["pln", "view", "interact"], ["pcfg", "view", "admin"], ["usage", "admin", "admin"], ["usage/{self}", "interact", "interact"], ["calendar", "view", "interact"], ["exams", "view", "interact"], ["rltt", "view", "interact"], ["rllinks", "view", "interact"], ["rlcfg", "view", "interact"], ["rllog", "interact", "interact"], ["rlatt", "admin", "admin"], ["rlatt/{self}", "interact", "interact"], ["gax", "admin", "admin"], ["gar", "admin", "admin"], ["gastu", "admin", "admin"], ["gaplan", "admin", "admin"], ["gacfg", "admin", "admin"], ["gat", "view", "admin"], ["gap", "view", "admin"], ["gaprog", "admin", "admin"], ["gaprog/{self}", "interact", "interact"], ["gaent", "admin", "admin"], ["gaent/{self}", "interact", "interact"], ["ttarch", "admin", "admin"], ["ttlog", "admin", "admin"]];
const LV = { view: 0, interact: 1, admin: 2 };
/* «شطرنج أندلس» lives under chess/… with the rules it had on Claude ("owner" → platform admin). */
const CHESS_RULES = [["", "view", "admin"], ["private", "admin", "admin"], ["members", "admin", "admin"], ["finance", "admin", "admin"], ["roles", "admin", "admin"], ["backups", "admin", "admin"], ["audit", "interact", "admin"], ["incidents", "interact", "admin"], ["requests", "admin", "admin"], ["survey", "admin", "admin"]];
/* official (external) registration reports: each family writes its own; reviews are admin-only (readable by status id) */
/* family contact map: the public directory, and each family's own message thread (staff read and reply) */
RULES.push(["wpsubcfg/sup", "interact", "admin"], ["ctlcfg", "admin", "admin"], ["ctlsched", "admin", "admin"], ["ctlstu", "admin", "admin"], ["ctlcom", "admin", "admin"], ["ctlroute", "admin", "admin"], ["ctlcor", "admin", "admin"], ["ctltask", "admin", "admin"], ["ctlusr", "admin", "admin"], ["ctllog", "admin", "admin"], ["ctl_del", "admin", "admin"], ["ctlobs", "admin", "admin"], ["ctlatt", "admin", "admin"], ["ctlenv", "admin", "admin"], ["ctlarc", "admin", "admin"], ["ctlhall", "admin", "admin"], ["ctldv", "admin", "admin"], ["ctlmeta", "admin", "admin"], ["ctlduty", "admin", "admin"], ["ctlcors", "admin", "admin"], ["ctlundo", "admin", "admin"], ["here", "admin", "admin"], ["gbex", "admin", "admin"], ["gbex_del", "admin", "admin"], ["gbrem", "admin", "admin"], ["gbtn", "admin", "admin"], ["gbopen", "admin", "admin"], ["ntflog", "admin", "admin"], ["ntfsrc", "admin", "admin"], ["cvplan", "admin", "admin"], ["excfg", "admin", "admin"], ["exev", "admin", "admin"], ["exnom", "admin", "admin"], ["exobj", "admin", "admin"], ["exprize", "admin", "admin"], ["exlog", "admin", "admin"], ["exstate", "admin", "admin"], ["exarch", "admin", "admin"], ["wpss", "admin", "admin"], ["wpsrev", "admin", "admin"], ["expub", "view", "admin"], ["expubc", "admin", "admin"], ["cvisit", "admin", "admin"], ["cvfb", "admin", "admin"], ["cvcfg", "interact", "admin"], ["cvbank", "interact", "admin"]);
RULES.push(["famdir", "view", "interact"], ["fammsg", "admin", "admin"], ["fammsg/{self}", "view", "view"], ["pmsg", "admin", "admin"], ["pmcfg", "admin", "admin"]);
RULES.push(["rtpl", "admin", "admin"], ["extreg", "admin", "admin"], ["extreg/{self}", "view", "view"], ["extrev", "view", "admin"]);
RULES.push(...CHESS_RULES.map(([p, r, w]) => [p ? "chess/t/" + p : "chess", r, w]));
/* each visitor may send and follow their own registration request / survey answer */
RULES.push(["chess/t/requests/{self}", "view", "view"], ["chess/t/survey/{self}", "view", "view"]);
const enc = new TextEncoder();

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const bad = (msg, status = 400) => json({ error: msg }, status);

function normDigits(s) {
  return String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
}
function intlPhone(p) {
  let d = normDigits(p).replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("05")) d = "966" + d.slice(1);
  else if (d.startsWith("5") && d.length === 9) d = "966" + d;
  return d;
}
async function sha256hex(s) {
  const b = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function b64url(buf) {
  let s = ""; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function hmacKey(env) {
  return crypto.subtle.importKey("raw", enc.encode("andalus-token|" + env.SUPABASE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function makeToken(env, payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return body + "." + b64url(sig);
}
async function readToken(env, tok) {
  if (!tok || tok.indexOf(".") < 0) return null;
  const [body, sig] = tok.split(".");
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(env), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}
function sameSecret(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- who is calling ----------
async function who(req, env) {
  const auth = req.headers.get("authorization") || "";
  const t = await readToken(env, auth.startsWith("Bearer ") ? auth.slice(7) : "");
  let uid = req.headers.get("x-uid") || "";
  if (!/^[a-z0-9]{16,64}$/.test(uid)) uid = "";
  const role = t && t.r === "admin" ? "admin" : t && (t.r === "staff" || t.r === "sup") ? "interact" : "view";
  const fam = t && t.r === "fam" ? { secs: Array.isArray(t.secs) ? t.secs : [], sids: Array.isArray(t.sids) ? t.sids : [] } : null;
  /* a token that was sent but is expired / no longer valid must NOT be silently treated as a visitor:
     the page would keep its signed-in screens and show them empty. The caller gets 401 "session" instead. */
  const sent = auth.startsWith("Bearer ") && auth.length > 12;
  return { level: LV[role], uid, sup: !!(t && t.r === "sup"), pid: (t && t.id) || "", tok: t, badTok: sent && !t, fam };
}

/* sliding sessions: an active user's token is renewed in the background (at most every 12 hours),
   so a signed-in admin / teacher is never dropped while using the platform. The renewal re-checks
   that the admin phone / staff account is still allowed, so a removed account still expires. */
const LIFE = { admin: 7 * 864e5, staff: 30 * 864e5, sup: 30 * 864e5, fam: 30 * 864e5 };
async function renewToken(env, t) {
  try {
    if (!t || !LIFE[t.r]) return null;
    const life = LIFE[t.r], left = t.exp - Date.now();
    if (left > life - 12 * 36e5) return null;
    if (t.r === "admin" && t.id && t.id !== "adm_root") {
      const auth = await getDoc(env, "secure/auth");
      const users = auth && auth.kind === "phone" && Array.isArray(auth.users) ? auth.users : [];
      if (users.length && !users.some(x => "adm_" + String(x.hash || "").slice(0, 20) === t.id)) return null;
    }
    if ((t.r === "staff" || t.r === "sup") && t.id) {
      const rows = await sbRows(env, "col", ["accts"], "id,data");
      let ok = false;
      for (const r of rows) { const a = r.data || {}; if (a.status !== "active" || !STAFF_ROLES.includes(a.role) || !a.phone) continue;
        if ("a_" + (await sha256hex("pid|" + intlPhone(a.phone))).slice(0, 24) === t.id) { ok = true; break; } }
      if (!ok) return null;
    }
    if (t.r === "fam") {
      const fam = await famOf(env, null, null, t.sids || []);
      if (!fam || !fam.sids.length) return null;
      return await makeToken(env, { ...t, secs: fam.secs, sids: fam.sids, exp: Date.now() + life });
    }
    return await makeToken(env, { ...t, exp: Date.now() + life });
  } catch (e) { return null; }
}

// ---------- access rules (same rules the platform used on Claude) ----------
const segs = p => String(p).replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
function cleanPath(p) {
  const s = segs(p);
  if (!s.length || s.some(x => x === "." || x === ".." || x.length > 200)) return null;
  return s.join("/");
}
let RULES_PS = null;   // patterns split once (this check runs for every row returned, so it must be cheap)
function ruleFor(path, uid) {
  if (!RULES_PS || RULES_PS.length !== RULES.length) RULES_PS = RULES.map(([pat, read, write]) => [pat ? pat.split("/") : [], read, write]);
  const s = segs(path); let best = null, bestLen = -1, self = false;
  for (const [ps, read, write] of RULES_PS) {
    if (ps.length > s.length) continue;
    let ok = true, usesSelf = false;
    for (let i = 0; i < ps.length; i++) {
      if (ps[i] === "{self}") { if (!uid || s[i] !== uid) { ok = false; break; } usesSelf = true; }
      else if (ps[i] !== s[i]) { ok = false; break; }
    }
    if (ok && ps.length > bestLen) { best = [read, write]; bestLen = ps.length; self = usesSelf; }
  }
  return { read: LV[best[0]], write: LV[best[1]], self };
}
function privateUserPath(path, uid) {
  const s = segs(path);
  if (s[0] === "data" && s[1] === "users") return s.length >= 3 && !!uid && s[2] === uid ? "own" : "deny";
  return null;
}
// Supervisors (unified accounts with a lead role) review weekly plans: they may also update these.
const SUP_WRITE = ["wpweeks", "rwpweeks", "wplog", "rwplog", "wpt", "rwpt"];
const SUP_READ = ["wplog", "rwplog"];
// Own entries that only signed-in staff may create (teacher plans, grade entry, attendance).
const STAFF_SELF = ["wpt", "rwpt", "gaent", "gaprog", "rlatt"];
const top = p => segs(p)[0] || "";
async function chessLevel(env, u) {
  if (u.chessLv !== undefined) return u.chessLv;
  u.chessLv = u.level;
  if (u.level < LV.admin && u.pid) { const r = await getDoc(env, "chess/t/roles/" + u.pid).catch(() => null); if (r && r.role) u.chessLv = LV.admin; }
  return u.chessLv;
}
async function forChess(env, path, u) { if (segs(path)[0] !== "chess") return u; const lv = await chessLevel(env, u); return { ...u, level: lv, uid: u.pid || u.uid }; }
/* weekly plans published to families: staff see every class; a parent / student sees only the classes
   of the children linked to the signed-in account (decided here, on the server, from the school's records) */
const FAM_ONLY = ["wppub", "rwppub", "expubc"];
function famRead(path, u) {
  const s = segs(path);
  if (u.level >= LV.interact) return true;
  if (!u.fam) return false;
  if (s.length === 1) return true;                                   // the collection: rows are filtered one by one
  const sec = String(s[1] || "").split("_").slice(1).join("_");
  return u.fam.secs.includes(sec);
}
/* substitute-cover supervisor: a separate permission the principal grants to a staff account (wpsubcfg/sup) */
const SUBS_PATHS = ["wpsub", "wpsubcfg", "wpswap", "wpt"];
async function subSupOf(env, u) {
  if (u.subsup !== undefined) return u.subsup;
  u.subsup = false;
  if (u.level >= LV.interact && u.level < LV.admin && u.pid) { const d = await getDoc(env, "wpsubcfg/sup").catch(() => null); u.subsup = !!(d && Array.isArray(d.pids) && d.pids.includes(u.pid)); }
  return u.subsup;
}
function ownFeed(path, u) { const s = segs(path); return s.length === 2 && !!(u.tok && u.tok.id) && s[1] === u.tok.id; }
function canRead(path, u) {
  const pv = privateUserPath(path, u.uid); if (pv) return pv === "own";
  if (u.tok && u.tok.ss && u.level < LV.admin && (top(path) === "wpt" || top(path) === "rwpt")) { const s = segs(path); return s.length === 2 && s[1] === u.uid; }   /* مشرف تخصصي: own doc; others via ssWptFor */
  if (top(path) === "srv") return false;
  if (top(path) === "ntf") return ownFeed(path, u);
  if (u.subsup && SUBS_PATHS.includes(top(path))) return true;
  if (FAM_ONLY.includes(top(path))) return famRead(path, u);
  const r = ruleFor(path, u.uid);
  if (u.sup && SUP_READ.includes(top(path))) return true;
  const sg = segs(path); if (sg[0] === "chess" && sg[2] === "roles" && sg.length === 4 && u.pid && sg[3] === u.pid) return true;
  return r.self ? true : u.level >= r.read;            // a visitor may always read their own {self} entry
}
function canWrite(path, u) {
  const pv = privateUserPath(path, u.uid); if (pv) return pv === "own";
  if (top(path) === "srv") return false;
  if (top(path) === "ntf") return ownFeed(path, u);
  if (u.subsup && ["wpsub", "wpswap"].includes(top(path))) return true;
  if (u.subsup && top(path) === "wpsubcfg" && segs(path)[1] !== "sup") return true;
  const r = ruleFor(path, u.uid);
  if (u.sup && SUP_WRITE.includes(top(path))) return true;
  if (r.self) return STAFF_SELF.includes(top(path)) ? u.level >= LV.interact : true;
  return u.level >= r.write;
}

// ---------- database: Cloudflare D1 (when bound and switched on) or Supabase ----------
/* Every read and write of the server goes through sb(). When the D1 database is bound (binding "DB") and the data
   has been moved into it (d1meta.live = 1), sb() answers from D1 with exactly the replies Supabase gave, so the rest
   of the server is unchanged. Until then everything keeps running on Supabase. */
async function sb(env, path, init = {}) {
  if (await d1On(env)) return d1Rest(env, path, init);
  return sbHttp(env, path, init);
}
const D1_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS app_docs (id TEXT PRIMARY KEY, col TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', updated_at TEXT)",
  "CREATE INDEX IF NOT EXISTS app_docs_col ON app_docs (col, id)",
  "CREATE TABLE IF NOT EXISTS app_assets (id TEXT NOT NULL, part INTEGER NOT NULL DEFAULT 0, type TEXT, b64 TEXT, size INTEGER, created_at TEXT, PRIMARY KEY (id, part))",
  /* one row per collection: number of records + newest change. Kept by the database itself, so "anything new?"
     costs one row per collection instead of reading every record (D1 counts rows read) */
  "CREATE TABLE IF NOT EXISTS colver (col TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, mx TEXT NOT NULL DEFAULT '')",
  "CREATE TABLE IF NOT EXISTS d1meta (k TEXT PRIMARY KEY, v TEXT)",
  "CREATE TRIGGER IF NOT EXISTS app_docs_ai AFTER INSERT ON app_docs BEGIN INSERT INTO colver (col, n, mx) VALUES (NEW.col, 1, COALESCE(NEW.updated_at, '')) ON CONFLICT (col) DO UPDATE SET n = n + 1, mx = MAX(mx, excluded.mx); END",
  "CREATE TRIGGER IF NOT EXISTS app_docs_ad AFTER DELETE ON app_docs BEGIN UPDATE colver SET n = n - 1 WHERE col = OLD.col; END",
  "CREATE TRIGGER IF NOT EXISTS app_docs_au AFTER UPDATE ON app_docs BEGIN UPDATE colver SET n = n - 1 WHERE col = OLD.col; INSERT INTO colver (col, n, mx) VALUES (NEW.col, 1, COALESCE(NEW.updated_at, '')) ON CONFLICT (col) DO UPDATE SET n = n + 1, mx = MAX(mx, excluded.mx); END"
];
let D1_LIVE = null, D1_AT = 0;
async function d1On(env) {
  if (!env.DB) return false;
  if (D1_LIVE === true) return true;
  if (D1_LIVE === false && Date.now() - D1_AT < 20e3) return false;
  try { const r = await env.DB.prepare("SELECT v FROM d1meta WHERE k = 'live'").first(); D1_LIVE = !!(r && r.v === "1"); }
  catch (e) { D1_LIVE = false; }
  D1_AT = Date.now(); return D1_LIVE;
}
/* ---- a PostgREST-style request → SQL on D1 ---- */
const D1_CHUNK = 200;                       // rows per internal query (keeps every reply value far below D1's 2 MB)
const D1_PART = 900000;                     // characters of a file per row (D1 rows are limited to 2 MB)
const d1Key = k => { if (!/^[A-Za-z0-9_]{1,60}$/.test(k)) throw new Error("bad key"); return k; };
/* data->>key gives text, exactly like PostgreSQL */
const d1Txt = k => { const p = `'$.${d1Key(k)}'`; return `(CASE json_type(data, ${p}) WHEN 'true' THEN 'true' WHEN 'false' THEN 'false' WHEN 'null' THEN NULL WHEN 'object' THEN json_extract(data, ${p}) WHEN 'array' THEN json_extract(data, ${p}) ELSE CAST(json_extract(data, ${p}) AS TEXT) END)`; };
function d1List(s) {                        // in.("a","b",c) → ["a","b","c"]
  s = String(s).replace(/^\(/, "").replace(/\)$/, ""); const out = []; let i = 0;
  while (i < s.length) {
    if (s[i] === ",") { i++; continue; }
    if (s[i] === '"') { let v = ""; i++; while (i < s.length && s[i] !== '"') { if (s[i] === "\\" && i + 1 < s.length) i++; v += s[i++]; } i++; out.push(v); }
    else { let j = s.indexOf(",", i); if (j < 0) j = s.length; out.push(s.slice(i, j)); i = j; }
  }
  return out;
}
function d1Where(params, table) {
  const w = [], b = [];
  for (const [k, raw] of params) {
    if (["select", "order", "limit", "offset", "on_conflict"].includes(k)) continue;
    let col;
    const jm = k.match(/^data->>([A-Za-z0-9_]+)$/);
    if (jm) col = d1Txt(jm[1]);
    else if (["id", "col", "updated_at"].includes(k) || (table === "app_assets" && k === "id")) col = k;
    else throw new Error("filter " + k);
    const dot = raw.indexOf("."); const op = raw.slice(0, dot), v = raw.slice(dot + 1);
    if (op === "eq") { w.push(`${col} = ?`); b.push(v); }
    else if (op === "gte") { w.push(`${col} >= ?`); b.push(v); }
    else if (op === "lte") { w.push(`${col} <= ?`); b.push(v); }
    else if (op === "gt") { w.push(`${col} > ?`); b.push(v); }
    else if (op === "lt") { w.push(`${col} < ?`); b.push(v); }
    else if (op === "like") { w.push(`${col} LIKE ?`); b.push(v.replace(/\*/g, "%")); }
    else if (op === "is" && v === "null") w.push(`${col} IS NULL`);
    else if (op === "in") { const L = d1List(v); if (!L.length) w.push("0"); else { w.push(`${col} IN (${L.map(() => "?").join(",")})`); b.push(...L); } }
    else throw new Error("op " + op);
  }
  return { where: w.length ? " WHERE " + w.join(" AND ") : "", binds: b };
}
function d1Select(sel) {                    // select=id,col,data,sec:data->>sec → json_object(...)
  const parts = String(sel || "id,col,data,updated_at").split(",").map(x => x.trim()).filter(Boolean).map(it => {
    const am = it.match(/^([A-Za-z0-9_]+):data->>([A-Za-z0-9_]+)$/); if (am) return `'${d1Key(am[1])}', ${d1Txt(am[2])}`;
    if (it === "data") return "'data', json(data)";
    if (["id", "col", "updated_at"].includes(it)) return `'${it}', ${it}`;
    throw new Error("select " + it);
  });
  return "json_object(" + parts.join(", ") + ")";
}
const d1Res = (text, status = 200, extra = {}) => new Response(text, { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });
async function d1Rest(env, path, init) {
  const DB = env.DB; const u = new URL(path, "https://d1.local"); const table = u.pathname.split("/").pop();
  const method = (init.method || "GET").toUpperCase(); const hdr = init.headers || {}; const prefer = String(hdr.Prefer || hdr.prefer || "");
  const params = [...u.searchParams.entries()]; const q = k => u.searchParams.get(k);
  try {
    if (table === "app_assets") return await d1Assets(env, method, u, init);
    if (table !== "app_docs") return d1Res('{"message":"unknown table"}', 404);
    if (method === "GET") {
      const { where, binds } = d1Where(params, table);
      const desc = /\.desc$/.test(q("order") || ""); const ordCol = (q("order") || "id.asc").split(".")[0] === "id" ? "id" : "id";
      const all = /count=exact/.test(prefer);                      // paged reader: everything in one answer, with the true count
      let left = all ? Infinity : (q("limit") ? +q("limit") : Infinity); const skip = all ? 0 : +(q("offset") || 0);
      const sel = d1Select(q("select")); const pieces = []; let last = null, n = 0, skipped = 0;
      while (left > 0) {
        const lim = Math.min(D1_CHUNK, left === Infinity ? D1_CHUNK : left + Math.max(0, skip - skipped));
        const kw = last == null ? "" : (where ? " AND " : " WHERE ") + `${ordCol} ${desc ? "<" : ">"} ?`;
        const sql = `SELECT json_group_array(json(j)) AS a, ${desc ? "MIN" : "MAX"}(k) AS lastk, COUNT(*) AS c FROM (SELECT ${sel} AS j, ${ordCol} AS k FROM app_docs${where}${kw} ORDER BY ${ordCol} ${desc ? "DESC" : "ASC"} LIMIT ?)`;
        const r = await DB.prepare(sql).bind(...binds, ...(last == null ? [] : [last]), lim).first();
        const c = r ? +r.c : 0; if (!c) break;
        let a = r.a; last = r.lastk;
        if (skipped < skip) { const arr = JSON.parse(a); const drop = Math.min(arr.length, skip - skipped); skipped += drop; const rest = arr.slice(drop); if (left !== Infinity) rest.splice(left); if (rest.length) { pieces.push(JSON.stringify(rest).slice(1, -1)); n += rest.length; left -= rest.length; } }
        else { if (a.length > 2) pieces.push(a.slice(1, -1)); n += c; if (left !== Infinity) left -= c; }
        if (c < lim) break;
      }
      const extra = all ? { "content-range": n ? `0-${n - 1}/${n}` : `*/0` } : {};
      return d1Res("[" + pieces.join(",") + "]", 200, extra);
    }
    if (method === "DELETE") {
      const { where, binds } = d1Where(params, table); if (!where) throw new Error("delete without filter");
      await DB.prepare(`DELETE FROM app_docs${where}`).bind(...binds).run(); return new Response(null, { status: 204 });
    }
    if (method === "PATCH") {
      const { where, binds } = d1Where(params, table); if (!where) throw new Error("patch without filter");
      const body = JSON.parse(init.body || "{}"); const sets = [], sb2 = [];
      if (body.data !== undefined) { sets.push("data = ?"); sb2.push(JSON.stringify(body.data)); }
      if (body.updated_at !== undefined) { sets.push("updated_at = ?"); sb2.push(body.updated_at); }
      if (body.col !== undefined) { sets.push("col = ?"); sb2.push(body.col); }
      const rows = (await DB.prepare(`UPDATE app_docs SET ${sets.join(", ")}${where} RETURNING json_object('id', id, 'col', col, 'data', json(data), 'updated_at', updated_at) AS j`).bind(...sb2, ...binds).all()).results || [];
      return /return=representation/.test(prefer) ? d1Res("[" + rows.map(r => r.j).join(",") + "]") : new Response(null, { status: 204 });
    }
    if (method === "POST") {
      const rows = JSON.parse(init.body || "[]"); const list = Array.isArray(rows) ? rows : [rows];
      const ignore = /ignore-duplicates/.test(prefer); const now = new Date().toISOString();
      const st = list.map(r => DB.prepare(ignore
        ? "INSERT INTO app_docs (id, col, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING json_object('id', id, 'col', col, 'data', json(data), 'updated_at', updated_at) AS j"
        : "INSERT INTO app_docs (id, col, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET col = excluded.col, data = excluded.data, updated_at = excluded.updated_at RETURNING json_object('id', id, 'col', col, 'data', json(data), 'updated_at', updated_at) AS j")
        .bind(String(r.id), String(r.col == null ? "" : r.col), JSON.stringify(r.data === undefined ? {} : r.data), r.updated_at || now));
      const out = st.length ? await DB.batch(st) : [];
      const got = out.flatMap(x => (x && x.results) || []).map(x => x.j);
      return /return=representation/.test(prefer) ? d1Res("[" + got.join(",") + "]", 201) : new Response(null, { status: 201 });
    }
    return d1Res('{"message":"method"}', 405);
  } catch (e) { return d1Res(JSON.stringify({ message: "d1: " + String(e && e.message || e).slice(0, 180) }), 500); }
}
/* files are split into parts of 0.9 MB (D1 limits a row to 2 MB) and joined again when read */
async function d1Assets(env, method, u, init) {
  const DB = env.DB;
  if (method === "GET") {
    const id = (u.searchParams.get("id") || "").replace(/^eq\./, "");
    const rows = (await DB.prepare("SELECT type, b64 FROM app_assets WHERE id = ? ORDER BY part").bind(id).all()).results || [];
    if (!rows.length) return d1Res("[]");
    return d1Res(JSON.stringify([{ type: rows[0].type, b64: rows.map(r => r.b64 || "").join("") }]));
  }
  if (method === "POST") {
    const list = JSON.parse(init.body || "[]"); const now = new Date().toISOString(); const st = [];
    for (const r of (Array.isArray(list) ? list : [list])) {
      const s = String(r.b64 || ""); st.push(DB.prepare("DELETE FROM app_assets WHERE id = ?").bind(String(r.id)));
      for (let i = 0, part = 0; i < Math.max(1, s.length); i += D1_PART, part++) st.push(DB.prepare("INSERT INTO app_assets (id, part, type, b64, size, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(String(r.id), part, String(r.type || ""), s.slice(i, i + D1_PART), part ? null : (r.size || 0), r.created_at || now));
    }
    await DB.batch(st); return new Response(null, { status: 201 });
  }
  return d1Res('{"message":"method"}', 405);
}
/* collection versions straight from the colver table ("n|newest change") */
async function d1ColVer(env, cols) {
  const out = new Map(); for (let i = 0; i < cols.length; i += 90) { const part = cols.slice(i, i + 90);
    const rows = (await env.DB.prepare(`SELECT col, n, mx FROM colver WHERE col IN (${part.map(() => "?").join(",")})`).bind(...part).all()).results || [];
    rows.forEach(r => out.set(r.col, { n: Math.max(0, +r.n || 0), mx: r.mx || "" })); }
  return out;
}

/* ---------- moving the data from Supabase into D1 (administration only) ----------
   init → docs (in batches) → assets (one file at a time) → finish (catch-up + verification + switch) → sweep */
const D1_UPSERT_JSON = `INSERT INTO app_docs (id, col, data, updated_at)
  SELECT json_extract(value, '$.id'), COALESCE(json_extract(value, '$.col'), ''), (CASE WHEN json_type(value, '$.data') IN ('object', 'array') THEN json_extract(value, '$.data') WHEN json_type(value, '$.data') IS NULL OR json_type(value, '$.data') = 'null' THEN '{}' ELSE json_quote(json_extract(value, '$.data')) END),
         COALESCE(strftime('%Y-%m-%dT%H:%M:%fZ', json_extract(value, '$.updated_at')), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  FROM json_each(?) WHERE 1
  ON CONFLICT (id) DO UPDATE SET col = excluded.col, data = excluded.data, updated_at = excluded.updated_at`;
const D1_UPSERT_NEWER = D1_UPSERT_JSON + " WHERE excluded.updated_at > app_docs.updated_at OR app_docs.updated_at IS NULL";
async function supaText(env, q) { const r = await sbHttp(env, "/rest/v1/" + q); if (!r.ok) throw new Error("supabase " + r.status + " " + (await r.text()).slice(0, 120)); return await r.text(); }
async function supaCount(env, table) { const r = await sbHttp(env, `/rest/v1/${table}?select=id&limit=1`, { headers: { Prefer: "count=exact" } }); const m = String(r.headers.get("content-range") || "").match(/\/(\d+)/); return m ? +m[1] : -1; }
async function supaIds(env, table) { const out = []; let after = "";
  for (;;) { const a = JSON.parse(await supaText(env, `${table}?select=id&order=id.asc&limit=1000${after ? "&id=gt." + encodeURIComponent(after) : ""}`)); a.forEach(x => out.push(x.id)); if (a.length < 1000) break; after = a[a.length - 1].id; }
  return [...new Set(out)]; }
async function handleD1(req, env) {
  const u = await who(req, env);
  if (!u.tok || u.tok.r !== "admin" || u.level < LV.admin) return bad("forbidden", 403);
  if (!env.DB) return json({ error: "no-binding", hint: "D1 database is not bound as DB in wrangler.jsonc" }, 400);
  const b = await req.json().catch(() => ({})); const DB = env.DB; const meta = async k => { try { const r = await DB.prepare("SELECT v FROM d1meta WHERE k = ?").bind(k).first(); return r ? r.v : null; } catch (e) { return null; } };
  const setMeta = (k, v) => DB.prepare("INSERT INTO d1meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(k, String(v)).run();
  if (b.act === "status") {
    let d1docs = -1, d1assets = -1; try { d1docs = (await DB.prepare("SELECT COUNT(*) c FROM app_docs").first()).c; d1assets = (await DB.prepare("SELECT COUNT(DISTINCT id) c FROM app_assets").first()).c; } catch (e) {}
    let sdocs = -1, sassets = -1; try { sdocs = await supaCount(env, "app_docs"); sassets = await supaCount(env, "app_assets"); } catch (e) {}
    return json({ ok: true, live: (await meta("live")) === "1", liveAt: await meta("liveAt"), started: await meta("start"), d1: { docs: d1docs, assets: d1assets }, supabase: { docs: sdocs, assets: sassets } });
  }
  if ((await meta("live")) === "1" && !["sweep"].includes(b.act)) return json({ error: "already-live" }, 409);
  if (b.act === "init") {
    for (const q of D1_SCHEMA) await DB.prepare(q).run();
    await setMeta("start", new Date(Date.now() - 60e3).toISOString());
    return json({ ok: true });
  }
  if (b.act === "docs") {
    const after = String(b.after || ""); const lim = Math.min(80, Math.max(5, +b.limit || 40));
    const txt = await supaText(env, `app_docs?select=id,col,data,updated_at&order=id.asc&limit=${lim}${after ? "&id=gt." + encodeURIComponent(after) : ""}`);
    const [, info] = await DB.batch([DB.prepare(D1_UPSERT_JSON).bind(txt), DB.prepare("SELECT json_array_length(?1) c, json_extract(?1, '$[#-1].id') last").bind(txt)]);
    const r = (info.results || [])[0] || { c: 0, last: null };
    return json({ ok: true, n: +r.c, last: r.last, done: +r.c < lim });
  }
  if (b.act === "assetIds") return json({ ok: true, ids: await supaIds(env, "app_assets") });
  if (b.act === "asset") {
    const id = String(b.id || ""); if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return bad("bad id");
    const rows = JSON.parse(await supaText(env, `app_assets?select=id,type,b64,size,created_at&id=eq.${encodeURIComponent(id)}`));
    if (rows[0]) await d1Assets(env, "POST", new URL("https://d1.local/app_assets"), { body: JSON.stringify([rows[0]]) });
    return json({ ok: true, size: rows[0] ? String(rows[0].b64 || "").length : 0 });
  }
  if (b.act === "finish" || b.act === "sweep") {
    const since = b.act === "sweep" ? (await meta("liveAt")) || (await meta("start")) : await meta("start");
    /* 1) whatever changed in Supabase while copying (or, for "sweep", in the last moments before the switch) */
    let after = "", caught = 0;
    for (;;) { const txt = await supaText(env, `app_docs?select=id,col,data,updated_at&updated_at=gte.${encodeURIComponent(since)}&order=id.asc&limit=40${after ? "&id=gt." + encodeURIComponent(after) : ""}`);
      const [, info] = await DB.batch([DB.prepare(b.act === "sweep" ? D1_UPSERT_NEWER : D1_UPSERT_JSON).bind(txt), DB.prepare("SELECT json_array_length(?1) c, json_extract(?1, '$[#-1].id') last").bind(txt)]);
      const r = (info.results || [])[0] || { c: 0 }; caught += +r.c; if (+r.c < 40) break; after = r.last; }
    if (b.act === "sweep") { await setMeta("swept", new Date().toISOString()); return json({ ok: true, caught }); }
    /* 2) records deleted in Supabase meanwhile are deleted in D1 too */
    const sIds = new Set(await supaIds(env, "app_docs")); const dIds = ((await DB.prepare("SELECT id FROM app_docs").all()).results || []).map(r => r.id);
    const extra = dIds.filter(id => !sIds.has(id)); for (let i = 0; i < extra.length; i += 90) { const p = extra.slice(i, i + 90); await DB.prepare(`DELETE FROM app_docs WHERE id IN (${p.map(() => "?").join(",")})`).bind(...p).run(); }
    const missing = [...sIds].filter(id => !dIds.includes(id));
    /* 3) versions rebuilt from scratch, then verification */
    await DB.batch([DB.prepare("DELETE FROM colver"), DB.prepare("INSERT INTO colver (col, n, mx) SELECT col, COUNT(*), COALESCE(MAX(updated_at), '') FROM app_docs GROUP BY col")]);
    const d1docs = (await DB.prepare("SELECT COUNT(*) c FROM app_docs").first()).c; const d1assets = (await DB.prepare("SELECT COUNT(DISTINCT id) c FROM app_assets").first()).c;
    const sAssets = await supaCount(env, "app_assets");
    if (missing.length || d1docs !== sIds.size || d1assets !== sAssets) return json({ ok: false, error: "mismatch", d1: { docs: d1docs, assets: d1assets }, supabase: { docs: sIds.size, assets: sAssets }, missing: missing.slice(0, 20) });
    if (b.dry) return json({ ok: true, dry: true, d1: { docs: d1docs, assets: d1assets }, caught, removed: extra.length });
    const at = new Date().toISOString(); await setMeta("liveAt", at); await setMeta("live", "1"); D1_LIVE = true;
    return json({ ok: true, live: true, at, d1: { docs: d1docs, assets: d1assets }, caught, removed: extra.length });
  }
  return bad("act");
}
const D1_PAGE = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>نقل البيانات إلى Cloudflare D1</title>
<style>body{font-family:system-ui,Tahoma,sans-serif;background:#f4f7fb;color:#0f172a;margin:0;padding:24px}.c{max-width:720px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px}h1{font-size:20px;margin:0 0 6px}p{line-height:1.8}button{font:inherit;padding:10px 18px;border-radius:10px;border:1px solid #17347e;background:#17347e;color:#fff;cursor:pointer}button[disabled]{opacity:.5}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border:1px solid #e2e8f0;padding:6px 8px;text-align:center}#log{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:10px;height:220px;overflow:auto;font-size:13px;white-space:pre-wrap}.ok{color:#15803d;font-weight:700}.bad{color:#b91c1c;font-weight:700}.bar{height:10px;background:#e2e8f0;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:#12a5c9;width:0}</style></head><body><div class="c">
<h1>نقل بيانات المنصة إلى Cloudflare D1</h1><p>تُنسخ كل البيانات والملفات من Supabase إلى قاعدة D1، ثم يُتحقق من تطابق الأعداد، وبعدها فقط تتحول المنصة للعمل على D1 تلقائياً. Supabase لا يُعدَّل ولا يُحذف منه شيء ويبقى نسخة احتياطية. يُفضّل التنفيذ في وقت قليل الاستخدام، وعدم إغلاق هذه الصفحة حتى تظهر «اكتمل النقل».</p>
<table><tr><th></th><th>Supabase</th><th>D1</th></tr><tr><td>السجلات</td><td id="sd">…</td><td id="dd">…</td></tr><tr><td>الملفات</td><td id="sa">…</td><td id="da">…</td></tr><tr><td>الحالة</td><td colspan="2" id="st">…</td></tr></table>
<div class="bar"><i id="bar"></i></div><p><button id="go" disabled>ابدأ النقل</button></p><div id="log"></div></div>
<script>
const T=localStorage.getItem("andalusTok"); const L=document.getElementById("log"); const log=(m,c)=>{ const d=document.createElement("div"); if(c) d.className=c; d.textContent=new Date().toLocaleTimeString("ar-SA")+"  "+m; L.appendChild(d); L.scrollTop=1e9; };
const api=async(b)=>{ const r=await fetch("/api/d1/migrate",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+T},body:JSON.stringify(b)}); const j=await r.json().catch(()=>({})); if(!r.ok&&!j.error) j.error="HTTP "+r.status; return j; };
const $=id=>document.getElementById(id); const bar=p=>$("bar").style.width=Math.round(p*100)+"%";
async function status(){ const s=await api({act:"status"}); if(s.error){ $("st").innerHTML='<span class="bad">'+(s.error==="forbidden"?"سجّل الدخول كإدارة في المنصة أولاً (بوابة الإدارة) ثم افتح هذه الصفحة":s.error==="no-binding"?"قاعدة D1 غير مربوطة بالخادم (DB) — راجع wrangler.jsonc":s.error)+"</span>"; return s; }
  $("sd").textContent=s.supabase.docs; $("sa").textContent=s.supabase.assets; $("dd").textContent=s.d1.docs<0?"—":s.d1.docs; $("da").textContent=s.d1.assets<0?"—":s.d1.assets;
  $("st").innerHTML=s.live?'<span class="ok">✓ المنصة تعمل الآن على D1 (منذ '+new Date(s.liveAt).toLocaleString("ar-SA")+')</span>':"المنصة تعمل على Supabase"; $("go").disabled=!!s.live; return s; }
async function run(){ $("go").disabled=true; try{
  const s0=await status(); const total=Math.max(1,s0.supabase.docs);
  log("تجهيز قاعدة D1…"); let j=await api({act:"init"}); if(j.error) throw j.error;
  let after="", n=0; for(;;){ j=await api({act:"docs",after}); if(j.error) throw j.error; n+=j.n; bar(0.8*n/total); log("نُسخ "+n+" من "+total+" سجل"); if(j.done) break; after=j.last; }
  j=await api({act:"assetIds"}); if(j.error) throw j.error; const ids=j.ids; for(let i=0;i<ids.length;i++){ const a=await api({act:"asset",id:ids[i]}); if(a.error) throw a.error; bar(0.8+0.15*(i+1)/Math.max(1,ids.length)); log("ملف "+(i+1)+" من "+ids.length); }
  log("مطابقة التغييرات الأخيرة والتحقق…"); j=await api({act:"finish"}); if(!j.ok){ log("لم يتطابق العدد: D1 "+JSON.stringify(j.d1)+" / Supabase "+JSON.stringify(j.supabase)+" — أعد المحاولة","bad"); throw "mismatch"; }
  bar(0.97); log("✓ تطابق: "+j.d1.docs+" سجل و"+j.d1.assets+" ملف. تحوّلت المنصة إلى D1.","ok");
  log("انتظار 30 ثانية لالتقاط أي حفظ أخير…"); await new Promise(r=>setTimeout(r,30000)); const sw=await api({act:"sweep"}); log("✓ اكتمل النقل"+(sw.caught?" (التُقط "+sw.caught+" تحديث أخير)":""),"ok"); bar(1);
}catch(e){ log("توقف النقل: "+e+" — لم يتغير شيء في عمل المنصة، ويمكن إعادة المحاولة بأمان.","bad"); } await status(); }
$("go").onclick=()=>{ if(confirm("بدء نقل البيانات إلى D1؟")) run(); }; if(!T) $("st").innerHTML='<span class="bad">سجّل الدخول كإدارة في المنصة أولاً ثم افتح هذه الصفحة</span>'; else status();
</script></body></html>`;

// ---------- Supabase ----------
async function sbHttp(env, path, init = {}) {
  const h = { apikey: env.SUPABASE_SECRET, "content-type": "application/json", ...(init.headers || {}) };
  const url = env.SUPABASE_URL.replace(/\/+$/, "") + path;
  /* a passing database hiccup (network / 5xx / rate limit) is retried twice before it reaches the page */
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...init, headers: h });
      if ((r.status >= 500 || r.status === 429) && i < 2) { await new Promise(ok => setTimeout(ok, 300 * (i + 1))); continue; }
      return r;
    } catch (e) { if (i >= 2) throw e; await new Promise(ok => setTimeout(ok, 300 * (i + 1))); }
  }
}
const quoteIn = arr => "(" + arr.map(v => '"' + String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"').join(",") + ")";
/* the database answers at most 1000 rows per request (Supabase max-rows): every read is paged
   (ordered by id) until the last page, so a large reply is never cut off silently */
const PAGE = 1000;
async function sbPaged(env, field, part, select, each) {
  for (let off = 0; ; ) {
    const r = await sb(env, `/rest/v1/app_docs?select=${select}&${field}=in.${encodeURIComponent(quoteIn(part))}&order=id.asc&limit=${PAGE}&offset=${off}`, { headers: { Prefer: "count=exact" } });
    if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
    const m = String(r.headers.get("content-range") || "").match(/^(\d+)-(\d+)\/(\d+)/);
    await each(r);
    if (!m || +m[2] + 1 >= +m[3]) return;   /* last page (or nothing more to read) */
    off = +m[2] + 1;
  }
}
async function sbRows(env, field, values, select) {
  const out = [];
  for (let i = 0; i < values.length; i += 60) {
    await sbPaged(env, field, values.slice(i, i + 60), select, async r => { out.push(...(await r.json())); });
  }
  return out;
}
/* the same query, but the database reply is passed through as text: no parsing on the server
   (parsing large replies is what used up the CPU allowance of the free plan) */
async function sbRaw(env, field, values, select) {
  const parts = [];
  for (let i = 0; i < values.length; i += 60) {
    await sbPaged(env, field, values.slice(i, i + 60), select, async r => { const t = (await r.text()).trim(); if (t.length > 2) parts.push(t.slice(1, -1)); });
  }
  return "[" + parts.join(",") + "]";
}
async function getDoc(env, id) {
  const rows = await sbRows(env, "id", [id], "id,data");
  return rows[0] ? rows[0].data : null;
}
async function upsert(env, rows) {
  const r = await sb(env, "/rest/v1/app_docs", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows)
  });
  if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
  /* central notifications: a write to an event's document updates the notices that event created */
  for (const row of rows) if (row && NTF_TRACK.has(String(row.id || "").split("/")[0])) await ntfReconcile(env, row.id, row.data).catch(() => {});
}

// ---------- handlers ----------
async function handleQuery(req, env) {
  const u = await who(req, env);
  if (u.badTok) return bad("session", 401);
  await subSupOf(env, u).catch(() => { u.subsup = false; });
  const body = await req.json().catch(() => ({}));
  const docIds = [...new Set((body.docs || []).map(cleanPath).filter(Boolean))].slice(0, 400);
  const cols = [...new Set((body.cols || []).map(cleanPath).filter(Boolean))].slice(0, 200);
  const res = { docs: {}, cols: {}, denied: [] };

  const uc = docIds.concat(cols).some(p => segs(p)[0] === "chess") ? await forChess(env, "chess", u) : u;
  const rd = p => canRead(p, segs(p)[0] === "chess" ? uc : u);
  const uidOf = p => (segs(p)[0] === "chess" ? uc : u).uid;
  const readable = docIds.filter(id => rd(id));
  docIds.filter(id => !readable.includes(id)).forEach(id => res.denied.push(id));
  /* one failing piece must never take the whole page down: on an error the request is split, and only the
     pieces that still fail are reported back as "failed" (the page keeps everything else and retries those) */
  res.failed = []; res.err = "";
  const safeRows = async (field, list, select) => {
    try { return await sbRows(env, field, list, select); }
    catch (e) {
      res.err = String(e && e.message || e).slice(0, 160); const out = [];
      for (const one of list) { try { out.push(...await sbRows(env, field, [one], select)); } catch (e2) { res.failed.push(one); res.err = String(e2 && e2.message || e2).slice(0, 160); } }
      return out;
    }
  };
  /* "unchanged" answers: the page sends the version it already has; only what changed is sent back in full.
     Most polls change nothing, so the server only reads ids + timestamps (light work, small replies). */
  const have = body.ver && typeof body.ver === "object" ? body.ver : {};
  const raw = { d: "", c: "", x: "" };
  res.ver = {}; res.same = [];
  if (readable.length) {
    const vis = readable.filter(id => top(id) !== "chess");
    const meta = vis.length ? await safeRows("id", vis, "id,updated_at") : [];
    const mv = new Map(meta.map(r => [r.id, String(r.updated_at || "")]));
    const need = readable.filter(id => {
      if (top(id) === "chess" || res.failed.includes(id)) return top(id) === "chess";
      const v = mv.has(id) ? mv.get(id) : "none"; res.ver["d:" + id] = v;
      if (have["d:" + id] === v) { res.same.push("d:" + id); return false; } return true; });
    need.forEach(id => { if (!res.failed.includes(id)) res.docs[id] = null; });
    const plain = need.filter(id => top(id) !== "chess"), parsed = need.filter(id => top(id) === "chess");
    if (plain.length) { try { raw.d = await sbRaw(env, "id", plain, "id,data"); } catch (e) { plain.forEach(id => { res.failed.push(id); delete res.docs[id]; }); res.err = String(e && e.message || e).slice(0, 160); } }
    const rows = parsed.length ? await safeRows("id", parsed, "id,data") : [];
    rows.forEach(r => res.docs[r.id] = r.data);
  }

  const fullCols = [], selfCols = [];
  for (const c of cols) {
    if (rd(c)) fullCols.push(c);
    else if (uidOf(c) && rd(c + "/" + uidOf(c))) selfCols.push(c);
    else res.denied.push(c);
  }
  if (fullCols.length) {
    /* rows of a collection with no finer rule are readable exactly when the collection is: no per-row check */
    const fast = new Set(fullCols.filter(c => top(c) !== "chess" && !FAM_ONLY.includes(top(c)) && !["ntf", "srv", "data"].includes(top(c)) && !RULES.some(r => r[0].startsWith(c + "/"))));
    const rowOK = r => fast.has(r.col) || rd(r.id);
    /* D1: versions come from the colver table (one row per collection); record lists are read only when needed */
    const d1 = await d1On(env); let meta = null; const agg = new Map(fullCols.map(c => [c, { n: 0, mx: "" }]));
    if (d1) { try { const cv = await d1ColVer(env, fullCols); cv.forEach((v, c) => agg.set(c, v)); } catch (e) { fullCols.forEach(c => res.failed.push(c)); res.err = String(e && e.message || e).slice(0, 160); } }
    else { meta = await safeRows("col", fullCols, "id,col,updated_at");
      meta.forEach(r => { const a = agg.get(r.col); if (!a || !rowOK(r)) return; a.n++; const t = String(r.updated_at || ""); if (t > a.mx) a.mx = t; }); }
    const need = fullCols.filter(c => {
      if (res.failed.includes(c)) return false;
      if (top(c) === "chess") return true;
      const a = agg.get(c); const v = a.n + "|" + a.mx; res.ver["c:" + c] = v;
      if (have["c:" + c] === v) { res.same.push("c:" + c); return false; } return true; });
    if (need.length) {
      /* collections readable as a whole: passed through as text, one per request */
      const fl0 = need.filter(c => fast.has(c)); const fl = [];
      if (d1 && body.dx === 1) { const cand = fl0.filter(c => typeof have["c:" + c] === "string" && /^\d+\|/.test(have["c:" + c])); meta = cand.length ? await safeRows("col", cand, "id,col,updated_at") : []; }
      for (const c of fl0) {
        const m = body.dx === 1 && typeof have["c:" + c] === "string" ? have["c:" + c].match(/^(\d+)\|(.*)$/) : null;
        const rowsC = m ? meta.filter(r => r.col === c && rowOK(r)) : null; const ch = m ? rowsC.filter(r => String(r.updated_at || "") >= m[2]) : null;
        /* a delta is sent only when the record count can be trusted (never fewer records than the page holds minus the changed ones) */
        if (m && ch.length <= Math.max(3, Math.floor(rowsC.length * 0.5)) && rowsC.length >= +m[1] - Math.max(2, Math.floor(+m[1] * 0.1))) { (res.delta = res.delta || {})[c] = { ids: rowsC.map(r => r.id), ch: ch.map(r => r.id) }; }
        else fl.push(c);
      }
      if (fl.length) { try { raw.c = await sbRaw(env, "col", fl, "id,col,data"); res.rcols = fl; } catch (e) { fl.forEach(c => res.failed.push(c)); res.err = String(e && e.message || e).slice(0, 160); } }
      const chIds = Object.values(res.delta || {}).flatMap(x => x.ch);
      if (chIds.length) { try { raw.x = await sbRaw(env, "id", chIds, "id,col,data"); } catch (e) { Object.keys(res.delta).forEach(c => res.failed.push(c)); delete res.delta; res.err = String(e && e.message || e).slice(0, 160); } }
      const slow = need.filter(c => !fast.has(c));
      if (slow.length) {
        const rows = await safeRows("col", slow, "id,col,data");
        slow.forEach(c => { if (!res.failed.includes(c)) res.cols[c] = []; });
        rows.forEach(r => { if (res.cols[r.col] && rowOK(r)) res.cols[r.col].push({ id: r.id, data: r.data }); });
      }
    }
  }
  if (selfCols.length) {
    const ids = selfCols.map(c => c + "/" + uidOf(c));
    const rows = await safeRows("id", ids, "id,col,data");
    selfCols.forEach(c => res.cols[c] = []);
    rows.forEach(r => res.cols[r.col] && res.cols[r.col].push({ id: r.id, data: r.data }));
  }
  /* family messages: a teacher receives ONLY the messages addressed to them (never the whole collection) */
  if (cols.includes("fammsg") && u.level === LV.interact && res.denied.includes("fammsg")) {
    res.denied = res.denied.filter(x => x !== "fammsg");
    try { res.cols.fammsg = await famMsgFor(env, u); } catch (e) { res.failed.push("fammsg"); res.err = String(e && e.message || e).slice(0, 160); }
  }
  for (const c of ["wpt", "rwpt"]) if (cols.includes(c) && u.tok && u.tok.ss && u.level === LV.interact && res.denied.includes(c)) {
    res.denied = res.denied.filter(x => x !== c);
    try { res.cols[c] = await ssWptFor(env, u, c); } catch (e) { res.failed.push(c); res.err = String(e && e.message || e).slice(0, 160); }
  }
  if (cols.includes("cvisit") && u.level === LV.interact && res.denied.includes("cvisit")) {
    res.denied = res.denied.filter(x => x !== "cvisit");
    try { res.cols.cvisit = await cvFor(env, u); } catch (e) { res.failed.push("cvisit"); res.err = String(e && e.message || e).slice(0, 160); }
  }
  /* chess: visitors never see other participants' payment state */
  if (uc.level < LV.admin) {
    const isP = id => String(id).startsWith(CH + "players/");
    const has = Object.keys(res.docs).some(isP) || Object.values(res.cols).some(L => L.some(x => isP(x.id)));
    if (has) {
      const own = new Set((await sbRows(env, "col", [CH + "private"], "id,data")).filter(r => uc.uid && (r.data || {}).by === uc.uid).map(r => r.id.split("/").pop()));
      const red = (id, d) => { if (!d || own.has(String(id).split("/").pop())) return d; const o = { ...d }; delete o.paid; if (o.status === "await" || o.status === "paid") o.status = "new"; return o; };
      Object.keys(res.docs).forEach(id => { if (isP(id)) res.docs[id] = red(id, res.docs[id]); });
      Object.values(res.cols).forEach(L => L.forEach(x => { if (isP(x.id)) x.data = red(x.id, x.data); }));
    }
  }
  try { const nt = await renewToken(env, u.tok); if (nt) res.renew = nt; } catch (e) { }
  if (!res.failed.length) { delete res.failed; delete res.err; }
  if (!raw.d && !raw.c && !raw.x) return json(res);
  const head = "{" + (raw.d ? `"rd":${raw.d},` : "") + (raw.c ? `"rc":${raw.c},` : "") + (raw.x ? `"rx":${raw.x},` : "");
  return new Response(head + JSON.stringify(res).slice(1), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

/* ---------- path patches: change only the given fields of a document ----------
   The page sends [[path, value], …]. The server applies them to the CURRENT stored copy and writes it back only if
   nobody changed the row in between (compare-and-swap on updated_at), retrying otherwise. So a teacher saving lesson
   after lesson, or an admin approving class after class, can never erase an earlier save. */
const PATH_BAD = new Set(["__proto__", "constructor", "prototype"]);
function okPatch(list) {
  return Array.isArray(list) && list.length > 0 && list.length <= 800 && list.every(e => Array.isArray(e) && e.length === 2 && Array.isArray(e[0]) && e[0].length >= 1 && e[0].length <= 8
    && e[0].every(k => typeof k === "string" && k.length > 0 && k.length <= 160 && !PATH_BAD.has(k)));
}
function applyPaths(base, list, inPlace) {
  const out = base && typeof base === "object" && !Array.isArray(base) ? (inPlace ? base : JSON.parse(JSON.stringify(base))) : {};
  for (const [path, val] of list) {
    let cur = out;
    for (let i = 0; i < path.length - 1; i++) { const k = path[i]; if (!cur[k] || typeof cur[k] !== "object" || Array.isArray(cur[k])) cur[k] = {}; cur = cur[k]; }
    const last = path[path.length - 1];
    if (val && typeof val === "object" && !Array.isArray(val) && val.$del === 1) delete cur[last]; else cur[last] = val;
  }
  return out;
}
async function patchDoc(env, id, col, list) {
  /* on D1: the lean path — the stored text is decoded once, changed in place, encoded once and written with a compare-and-swap UPDATE
     that returns nothing back. A big document (a teacher's whole term of plans) costs two passes instead of about eight, which keeps
     the request inside the Worker's CPU limit (otherwise Cloudflare answers 503 / error 1102). */
  if (await d1On(env)) {
    for (let i = 0; i < 8; i++) {
      const row = await env.DB.prepare("SELECT data, updated_at FROM app_docs WHERE id = ?").bind(id).first();
      let base = {}; try { base = row && row.data ? JSON.parse(row.data) : {}; } catch (e) { base = {}; }
      const data = applyPaths(base, list, true); const txt = JSON.stringify(data); if (txt.length > 2_000_000) return { tooLarge: true };
      let t = Date.now(); const prev = row && row.updated_at ? Date.parse(row.updated_at) : 0; if (prev && t <= prev) t = prev + 1; const at = new Date(t).toISOString();
      const r = row
        ? await env.DB.prepare("UPDATE app_docs SET data = ?, updated_at = ? WHERE id = ? AND updated_at IS ? RETURNING id").bind(txt, at, id, row.updated_at == null ? null : row.updated_at).all()
        : await env.DB.prepare("INSERT INTO app_docs (id, col, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id").bind(id, col, txt, at).all();
      if (r && Array.isArray(r.results) && r.results.length) return { data, at };   /* only the id comes back, never the document */
      await new Promise(ok => setTimeout(ok, 30 + Math.random() * 150));
    }
    return { busy: true };
  }
  for (let i = 0; i < 8; i++) {
    const row = (await sbRows(env, "id", [id], "id,data,updated_at"))[0];
    const data = applyPaths(row && row.data, list);
    if (JSON.stringify(data).length > 2_000_000) return { tooLarge: true };
    let t = Date.now(); const prev = row && row.updated_at ? Date.parse(row.updated_at) : 0; if (prev && t <= prev) t = prev + 1;   // strictly newer than the copy we read
    const at = new Date(t).toISOString();
    const r = row
      ? await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}&updated_at=${row.updated_at ? "eq." + encodeURIComponent(row.updated_at) : "is.null"}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ data, updated_at: at }) })
      : await sb(env, "/rest/v1/app_docs", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify([{ id, col, data, updated_at: at }]) });
    if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
    const got = await r.json().catch(() => []);
    if (Array.isArray(got) && got.length) return { data, at };
    await new Promise(ok => setTimeout(ok, 30 + Math.random() * 150));      // someone wrote in between: read again and re-apply
  }
  return { busy: true };
}

/* ---------- exam periods & closed days: the server refuses teacher writes into them ----------
   wpweeks/<wk>.examSlots = {id:{d, g:{"<grade>":[period,…]}, on}} and wpweeks/<wk>.locks = [{d, secs:"all"|[ids]}] */
async function closedCell(env, pre, keys) {
  const byWk = {};
  for (const k of keys) { const [wk, sec, d, p] = String(k).split("|"); if (!wk || !sec || d === undefined || p === undefined) continue; (byWk[wk] = byWk[wk] || []).push({ k, sec, d: +d, p: +p }); }
  const wks = Object.keys(byWk); if (!wks.length) return null;
  const rows = await sbRows(env, "id", wks.map(w => pre + "wpweeks/" + w), "id,data"); let tt = null;
  for (const r of rows) {
    const W = r.data || {}; const wk = r.id.split("/").pop();
    const slots = Object.values(W.examSlots || {}).filter(x => x && x.on !== false); const locks = Array.isArray(W.locks) ? W.locks : [];
    if (!slots.length && !locks.length) continue;
    for (const c of byWk[wk] || []) {
      if (locks.some(l => l && +l.d === c.d && (l.secs === "all" || (Array.isArray(l.secs) && l.secs.includes(c.sec))))) return c.k;
      const day = slots.filter(x => +x.d === c.d); if (!day.length) continue;
      if (!tt) { tt = {}; (await sbRows(env, "col", [pre + "wptt"], "id,data")).forEach(x => { const g = (x.data || {}).grade; tt[x.id.split("/").pop()] = g; if (x.data && x.data.id) tt[x.data.id] = g; }); }
      const g = String(tt[c.sec]); if (day.some(x => Array.isArray((x.g || {})[g]) && x.g[g].map(Number).includes(c.p))) return c.k;
    }
  }
  return null;
}
const changedCells = (a, b) => { const A = (a && a.cells) || {}, B = (b && b.cells) || {}; return [...new Set([...Object.keys(A), ...Object.keys(B)])].filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k])); };

function stableJSON(v) { if (Array.isArray(v)) return "[" + v.map(stableJSON).join(",") + "]"; if (v && typeof v === "object") return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + stableJSON(v[k])).join(",") + "}"; return JSON.stringify(v === undefined ? null : v); }
function omitStamp(o) { if (!o || typeof o !== "object" || Array.isArray(o)) return o; const { updatedAt, ...rest } = o; return rest; }
/* ===== plans engine (خطة المراجعة والمهام الأدائية): the rules the weekly plan has, kept per kind ===== */
const PLN_KINDS = ["review", "tasks"];
const PLN_TEACHER_STATUS = ["draft", "review"];   /* a teacher only keeps a plan as a draft or sends it for review */
const PLN_ADMIN_FIELDS = ["pubRows", "publishAt", "publishedAt", "publishedBy", "approvedAt", "approvedBy", "hold", "ssNotes", "deletedFrom"];
const plnRoute = k => (k === "tasks" ? "tsk" : "rev");
const plnTitle = k => (k === "tasks" ? "المهام الأدائية" : "خطة المراجعة");
const plnLocked = g => !!g && (g.mode === "closed" || (g.mode !== "open" && !!((g.openAt && Date.parse(g.openAt) > Date.now()) || (g.lockAt && Date.parse(g.lockAt) <= Date.now()))));
/* a teacher writes only his own plan, only as a draft or for review, only while the kind is open, and never patches a plan */
async function plnGuard(env, id, b, u) {
  const old = await getDoc(env, id).catch(() => null);
  const kind = old ? old.kind : (b.data && b.data.kind);
  if (!PLN_KINDS.includes(kind)) return null;
  if (b.op === "patch") return bad("forbidden", 403);
  const d = b.data;
  if (!d || typeof d !== "object") return bad("bad data");
  const mine = nName(u.tok && u.tok.n);
  if (!mine || nName(d.teacher) !== mine || (old && nName(old.teacher) !== mine)) return bad("forbidden", 403);
  if (!PLN_TEACHER_STATUS.includes(d.status)) return bad("forbidden", 403);
  const g = ((await getDoc(env, "pcfg/gate").catch(() => null)) || {})[kind];
  const reop = !!(g && g.reopen && Object.keys(g.reopen).some(x => nName(x) === mine));   /* reopened for this teacher only (from «المراجعة والنشر») */
  if (plnLocked(g) && !reop) return json({ error: "gate-locked", kind }, 423);
  /* «السماح للمعلم بالتعديل بعد الإرسال» off: once sent, the plan changes only if the admin / supervisor returns it or reopens it for him */
  if (g && g.noEdit && !reop && old && ["review", "approved", "published"].includes(old.status)) return json({ error: "sent-locked", kind }, 423);
  /* approval and publishing fields belong to the admin: keep the stored values, whatever the teacher's copy says */
  for (const f of PLN_ADMIN_FIELDS) { if (old && old[f] !== undefined) d[f] = old[f]; else delete d[f]; }
  return null;
}
/* after any write of an approved plan: publish now, or set its scheduled publishing time (pcfg/autopub) */
async function plnAfter(env, id) {
  const d = await getDoc(env, id).catch(() => null);
  if (!d || d.status !== "approved" || !PLN_KINDS.includes(d.kind) || d.hold) return;   /* hold: unpublished / schedule cancelled by the admin */
  if (d.publishAt) return;   /* a plan with its own publishing time is published by the 5-minute job (plnDue) */
  const cfg = ((await getDoc(env, "pcfg/autopub").catch(() => null)) || {})[d.kind] || {};
  if (!cfg.on) return;
  if (cfg.at && Date.parse(cfg.at) > Date.now() + 6e4) { await patchDoc(env, id, "pln", [[["publishAt"], cfg.at]]); return; }
  await plnPublish(env, id, d, "نشر تلقائي بعد الاعتماد", "نشر تلقائي");
}
async function plnPublish(env, id, d, note, by) {
  const now = new Date().toISOString();
  const hist = [...(Array.isArray(d.hist) ? d.hist : []), { at: now, by, from: "approved", to: "published", note }].slice(-60);
  const up = { status: "published", pubRows: d.rows || [], publishedAt: now, publishedBy: by, publishAt: null, hist };
  const r = await patchDoc(env, id, "pln", Object.entries(up).map(([k, v]) => [[k], v]));
  if (r && r.data) await autoNotify(env, id, r.data, null);
}
/* scheduled publishing: approved plans whose publishing time has come */
async function plnDue(env) {
  const rows = JSON.parse(await exRaw(env, `col=eq.pln&data->>status=eq.approved&data->>publishAt=lte.${encodeURIComponent(new Date().toISOString())}&select=id,data`));
  for (const r of rows) { const d = r.data || {}; if (PLN_KINDS.includes(d.kind) && d.publishAt && !d.hold) await plnPublish(env, r.id, d, "نشر مجدول", "مجدول"); }
}
/* once a day after the due date: teachers whose plan for the current period is still a draft or was returned, and one summary for the admin */
async function plnLateDaily(env) {
  const now = new Date(Date.now() + 3 * 36e5); if (now.getUTCHours() < 9) return;
  const today = now.toISOString().slice(0, 10);
  const [due, per, exc] = await Promise.all([getDoc(env, "pcfg/due").catch(() => null), getDoc(env, "pcfg/periods").catch(() => null), getDoc(env, "pcfg/excl").catch(() => null)]);
  for (const k of PLN_KINDS) {
    const dd = String((due || {})[k] || "").slice(0, 10); if (!dd || today <= dd) continue;
    const cur = ((per || {}).cur || {})[k]; if (!cur) continue;
    if (!(await claimOnce(env, "srv/plnlate/" + k + "/" + cur + "/" + today))) continue;
    const late = (await sbRows(env, "col", ["pln"], "id,data")).map(r => r.data || {})
      .filter(x => x.kind === k && x.period === cur && x.teacher && (!x.status || x.status === "draft" || x.status === "returned"))
      .filter(x => !(((exc || {})[k] || {}).teachers || []).some(t => nName(t) === nName(x.teacher)));   /* excluded teachers get no reminder */
    if (!late.length) continue;
    for (const x of late) await notifyUsers(env, { key: "plnlate:" + k + ":" + cur + ":" + nName(x.teacher) + ":" + today, title: "⏰ " + plnTitle(k) + " متأخرة", body: "لم تُرسل " + plnTitle(k) + " بعد موعد " + dd + ". أرسلها للمراجعة من صفحتك.", url: "#" + plnRoute(k) + "-my", kind: "plan", imp: "high", exp: addD(today, 3) }, { names: [x.teacher] });
    await notifyUsers(env, { key: "plnlate-adm:" + k + ":" + cur + ":" + today, title: "⏰ " + plnTitle(k) + ": متأخرات", body: `${late.length} معلم لم يرسل بعد: ${late.slice(0, 6).map(x => x.teacher).join("، ")}${late.length > 6 ? "…" : ""}`, url: "#" + plnRoute(k) + "-admin-dash", kind: "plan", exp: addD(today, 3) }, { roles: ["adm"] });
  }
}

async function handleWrite(req, env, ctx) {
  const u = await who(req, env);
  if (u.badTok) return bad("session", 401);
  await subSupOf(env, u);
  const b = await req.json().catch(() => null);
  if (!b) return bad("bad body");
  const id = cleanPath(b.id);
  if (!id || segs(id).length % 2 !== 0) return bad("bad id");
  if (/^chess\/t\/roles(\/|$)/.test(id) && u.level < LV.admin) return bad("forbidden", 403);
  if (!canWrite(id, await forChess(env, id, u))) return bad("forbidden", 403);
  const col = segs(id).slice(0, -1).join("/");
  if (b.op === "delete" && u.level < LV.admin && ["wpweeks", "rwpweeks"].includes(segs(id)[0])) return bad("forbidden", 403);   // a week (and its exam periods) is removed by the admin only
  if (b.op === "delete" && u.level < LV.admin && segs(id)[0] === "pln") return bad("forbidden", 403);   // plan documents: the admin only (unpublish / soft-delete is a status change)
  if (b.op === "delete") {
    const r = await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!r.ok) return bad("db " + r.status, 502);
    if (NTF_TRACK.has(segs(id)[0])) await ntfReconcile(env, id, null).catch(() => {});      /* the event is gone: so are its notices */
    return json({ ok: true });
  }
  const top0 = segs(id)[0];
  /* teachers cannot write into periods closed for exams (or days closed by the admin) – whatever page or tool they use */
  if ((top0 === "wpt" || top0 === "rwpt") && u.level < LV.admin && !u.sup && b.op !== "delete") {
    const keys = b.op === "patch" ? (Array.isArray(b.patch) ? b.patch.filter(e => Array.isArray(e) && Array.isArray(e[0]) && e[0][0] === "cells" && e[0].length >= 2).map(e => e[0][1]) : [])
      : changedCells(await getDoc(env, id), b.data);
    const hit = keys.length ? await closedCell(env, top0 === "rwpt" ? "r" : "", keys) : null;
    if (hit) return json({ error: "exam-locked:" + hit }, 423);
  }
  /* exam periods are managed by the admin only (supervisors may still edit other week settings) */
  if ((top0 === "wpweeks" || top0 === "rwpweeks") && u.level < LV.admin) {
    if (b.op === "patch" && Array.isArray(b.patch) && b.patch.some(e => Array.isArray(e) && Array.isArray(e[0]) && e[0][0] === "examSlots")) return bad("forbidden", 403);
    if (b.op !== "patch" && b.data && JSON.stringify((await getDoc(env, id) || {}).examSlots || {}) !== JSON.stringify(b.data.examSlots || {})) return bad("forbidden", 403);
  }
  if (segs(id)[0] === "pln" && u.level < LV.admin) { const g = await plnGuard(env, id, b, u); if (g) return g; }
  if (b.op === "patch") {
    if (!okPatch(b.patch)) return bad("bad patch");
    if (["fammsg", "cvisit"].includes(segs(id)[0])) return bad("patch not allowed", 400);
    const res = await patchDoc(env, id, col, b.patch);
    if (res.tooLarge) return bad("too large");
    if (res.busy) return bad("busy", 409);
    if (NTF_TRACK.has(segs(id)[0])) await ntfReconcile(env, id, res.data).catch(() => {});
    if (ctx && ["announcements", "calendar", "wppub", "rwppub", "wpsub", "pln"].includes(segs(id)[0])) ctx.waitUntil(autoNotify(env, id, res.data, u));
    if (ctx && ["wpt", "rwpt"].includes(segs(id)[0])) {          /* handed in → the teacher's subject supervisor is told */
      const sub = {}; b.patch.forEach(([k, v]) => { if (k[0] === "meta" && k[2] === "secs" && k[3] && v && v.submittedAt) (sub[k[1]] = sub[k[1]] || []).push(k[3]); if (k[0] === "meta" && k.length === 3 && k[2] === "submittedAt" && v) sub[k[1]] = sub[k[1]] || [""]; });
      const pv = k => (b.patch.find(e => e[0].length === 1 && e[0][0] === k) || [])[1]; const who = { tid: pv("tid"), name: pv("name") };
      for (const [wk, sids] of Object.entries(sub)) ctx.waitUntil(ssNotifySubmit(env, segs(id)[1], wk, sids, segs(id)[0] === "rwpt", who).catch(() => {}));
    }
    if (segs(id)[0] === "pln") await plnAfter(env, id).catch(() => {});
    return json({ ok: true, at: res.at });
  }
  const data = b.data;
  if (data === undefined || JSON.stringify(data).length > 2_000_000) return bad("too large");
  /* a family writing its own message thread may only ADD its own messages: it can never change, remove
     or invent a reply from the school (replies go through /api/fammsg/reply) */
  if (segs(id)[0] === "cvisit" && data && data.pub && data.status !== "cancelled" && !data.force) {
    const who = x => x.aid ? "a:" + x.aid : "n:" + nName(x.name);
    const mine = [who({ aid: data.teacherAid, name: data.teacher }), ...(data.visitors || []).map(who)];
    const clash = (await sbRows(env, "col", ["cvisit"], "id,data")).find(r => { const o = r.data || {}; if (r.id === id || !o.pub || o.status === "cancelled" || o.date !== data.date || +o.p !== +data.p) return false;
      const theirs = [who({ aid: o.teacherAid, name: o.teacher }), ...(o.visitors || []).map(who)]; return theirs.some(x => mine.includes(x)); });
    if (clash) return json({ error: "conflict", with: clash.id, teacher: (clash.data || {}).teacher, date: data.date, p: data.p }, 409);
  }
  /* one visit per class per day: a NEW visit, or a changed date / class, never lands on a class already visited that day */
  if (segs(id)[0] === "cvisit" && data && data.pub && data.status !== "cancelled" && data.sec && data.date) {
    const old1 = await getDoc(env, id).catch(() => null);
    if (!old1 || old1.date !== data.date || String(old1.sec || "") !== String(data.sec) || old1.status === "cancelled") {
      const dup = (await sbRows(env, "col", ["cvisit"], "id,data")).find(r => { const o = r.data || {}; return r.id !== id && o.pub && o.status !== "cancelled" && o.date === data.date && String(o.sec || "") === String(data.sec); });
      if (dup) return json({ error: "sec-day", with: dup.id, teacher: (dup.data || {}).teacher, sec: data.secLabel || data.sec, date: data.date }, 409);
    }
  }
  /* a teacher excluded from class visits cannot get a NEW visit (old visits stay untouched) */
  if (segs(id)[0] === "cvisit" && data && data.status !== "cancelled" && data.teacher) {
    const cvc = (await getDoc(env, "cvcfg/main").catch(() => null)) || {};
    /* a visitor is never scheduled in one of his busy times (new visit, or date / period / visitors changed) */
    const busy = Array.isArray(cvc.busy) ? cvc.busy : [];
    if (busy.length && data.date) { const old0 = await getDoc(env, id).catch(() => null); const dd = new Date(String(data.date) + "T12:00:00Z").getUTCDay();
      const sig = x => x ? [x.date, +x.p, (x.visitors || []).map(v => nName(v.name)).sort().join(",")].join("|") : "";
      if (!old0 || sig(old0) !== sig(data)) { const hit = (data.visitors || []).find(v => busy.some(bz => nName(bz.name) === nName(v.name) && (bz.days || []).map(Number).includes(dd) && (bz.ps || []).map(Number).includes(+data.p)));
        if (hit) return json({ error: "visitor-busy", visitor: hit.name, date: data.date, p: data.p }, 409); } }
    const xc = cvc.exclude || {};
    if (Object.keys(xc).length) { const k = nName(data.teacher); const hit = Object.keys(xc).some(x => nName(x) === k || nName((xc[x] || {}).name) === k);
      if (hit) { const old = await getDoc(env, id).catch(() => null); if (!old || nName(old.teacher) !== k) return json({ error: "teacher-excluded", teacher: data.teacher }, 409); } }
  }
  if (segs(id)[0] === "ntf" && data && typeof data === "object") { const cur = (await getDoc(env, id).catch(() => null)) || { items: [] }; const mine = new Map((Array.isArray(data.items) ? data.items : []).map(x => [x && x.id, x || {}]));
    data.items = (cur.items || []).map(x => { const c = mine.get(x.id); return c ? { ...x, read: !!c.read || !!x.read, ...(c.del ? { del: true } : {}) } : x; }); }
  if (segs(id)[0] === "cvisit" && data) delete data.force;
  if (segs(id)[0] === "cvisit" && data && data.evals && typeof data.evals === "object" && Object.keys(data.evals).length) Object.assign(data, cvUnify(data));
  else if (segs(id)[0] === "cvisit" && data && data.report) data.report = cvCardFix(data.report);
  if (segs(id)[0] === "fammsg" && u.level < LV.admin) {
    const old = (await getDoc(env, id)) || {}; const ot = Array.isArray(old.thread) ? old.thread : []; const nt = Array.isArray(data && data.thread) ? data.thread : [];
    const seen = new Set(ot.map(m => JSON.stringify(m)));
    const newOnes = nt.filter(m => !seen.has(JSON.stringify(m)));
    if (newOnes.length > 5 || newOnes.some(m => !m || m.from !== "fam" || m.by || m.byPid || String(m.text || "").length > 1500)) return bad("forbidden", 403);
    data.thread = [...ot, ...newOnes.map(m => ({ from: "fam", to: String(m.to || ""), toName: String(m.toName || ""), about: String(m.about || ""), text: String(m.text || ""), at: new Date().toISOString() }))].slice(-200);
  }
  /* identical content (key order and the "updatedAt" stamp ignored) → nothing is written: the document keeps its version,
     so no open page has to download it again (the database stores objects with its own key order) */
  { const cur0 = await getDoc(env, id).catch(() => null);
    if (cur0 && data && typeof data === "object" && stableJSON(omitStamp(cur0)) === stableJSON(omitStamp(data))) return json({ ok: true, same: true }); }
  await upsert(env, [{ id, col, data, updated_at: new Date().toISOString() }]);
  if (segs(id)[0] === "pln") await plnAfter(env, id).catch(() => {});
  if (ctx && ["announcements", "calendar", "wppub", "rwppub", "wpsub", "fammsg", "pln"].includes(segs(id)[0])) ctx.waitUntil(autoNotify(env, id, data, u));
  if (ctx && segs(id)[0] === "cvisit") ctx.waitUntil(cvNotify(env, id, data).catch(() => {}));
  return json({ ok: true });
}

async function handleLogin(req, env) {
  const b = await req.json().catch(() => ({}));
  const pw = normDigits(b.password || "").trim();
  await new Promise(r => setTimeout(r, 400));             // slows down password guessing
  if (env.ADMIN_PASSWORD && sameSecret(pw, env.ADMIN_PASSWORD)) {
    const auth = await getDoc(env, "secure/auth");
    const users = auth && auth.kind === "phone" && Array.isArray(auth.users) ? auth.users : [];
    let hash = null, name = "إدارة المدرسة";
    if (users.length) {
      const ph = intlPhone(b.phone || "");
      if (!/^9665\d{8}$/.test(ph)) return bad("phone", 401);
      hash = await sha256hex("ph:" + ph + "|" + ph);
      const hit = users.find(x => x.hash === hash);
      if (!hit) return bad("phone", 401);
      name = hit.name || name;
    }
    const token = await makeToken(env, { r: "admin", n: name, id: hash ? "adm_" + hash.slice(0, 20) : "adm_root", exp: Date.now() + 7 * 864e5 });
    return json({ token, role: "admin", name, hash });
  }
  if (env.STAFF_PASSWORD && sameSecret(pw, env.STAFF_PASSWORD)) {
    const token = await makeToken(env, { r: "staff", n: "staff", exp: Date.now() + 30 * 864e5 });
    return json({ token, role: "staff", name: "المعلمون" });
  }
  return bad("password", 401);
}

// Teachers sign in with the platform's own accounts (phone + personal code).
// The server checks the same account and, for staff roles, issues a staff pass so their saves are accepted.
const STAFF_ROLES = ["teacher", "supervisor", "principal", "deputy", "admin", "coordinator", "staff", "subjsup"];
const LEAD_ROLES = ["supervisor", "deputy", "principal"];
async function handleAcct(req, env) {
  const b = await req.json().catch(() => ({}));
  await new Promise(r => setTimeout(r, 300));
  const code = normDigits(b.code || "").replace(/\s/g, "");
  if (!code) return bad("code", 401);
  let ok = false, name = "", lead = false, aid = "", ss = false;
  {
    const ph = intlPhone(b.phone || "");
    if (!/^9665\d{8}$/.test(ph)) return bad("phone", 401);
    const local = "0" + ph.slice(3);
    const rows = await sbRows(env, "col", ["accts"], "id,data");
    const hitRow = rows.find(r => { const a = r.data || {}; return intlPhone(a.phone) === ph && a.status === "active" && STAFF_ROLES.includes(a.role) &&
      [normDigits(a.code || "").trim()].some(c => c && (c === code || (intlPhone(code) === ph && c === local))); });
    if (hitRow) aid = String(hitRow.id).split("/").pop();
    const hit = rows.map(r => r.data || {}).find(a =>
      intlPhone(a.phone) === ph && a.status === "active" && STAFF_ROLES.includes(a.role) &&
      [normDigits(a.code || "").trim()].some(c => c && (c === code || (intlPhone(code) === ph && c === local))));
    if (hit) { ok = true; name = hit.name || ""; lead = LEAD_ROLES.includes(hit.role) || LEAD_ROLES.includes(hit.rk); ss = hit.role === "subjsup"; }
  }
  if (!ok) return bad("not staff", 401);
  const r = lead ? "sup" : "staff";
  const pid = "a_" + (await sha256hex("pid|" + intlPhone(b.phone || ""))).slice(0, 24);
  const token = await makeToken(env, { r, n: name, id: pid, aid, ...(ss ? { ss: 1 } : {}), exp: Date.now() + 30 * 864e5 });
  return json({ token, role: r, name });
}

/* ---------- families: a parent / student signs in with the school's records (phone + student ID or account code) ---------- */
const gradeNo = g => { const t = normDigits(g); return /ثالث|3/.test(t) ? 3 : /ثاني|2/.test(t) ? 2 : /أول|اول|1/.test(t) ? 1 : 0; };
const secOf = s => { const g = gradeNo(s.grade); const c = (normDigits(s.cls || s.section || "").match(/\d+/g) || []).pop(); return g && c ? g + "-" + (+c) : ""; };
async function famOf(env, ph, code, onlyIds) {
  const [accts, studs] = await Promise.all([sbRows(env, "col", ["accts"], "id,data"), sbRows(env, "col", ["students"], "id,data")]);
  const S = studs.map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() }));
  const nidOf = s => normDigits(s.nid || "").replace(/\D/g, "");
  let kids = [];
  if (onlyIds) kids = S.filter(s => onlyIds.includes(s.id));
  else {
    const mine = accts.map(r => r.data || {}).filter(a => a.status === "active" && intlPhone(a.phone) === ph);
    for (const a of mine) {
      const ks = (a.studentIds || []).map(id => S.find(s => s.id === id)).filter(Boolean);
      const ac = normDigits(a.code || "").replace(/\D/g, "");
      if ((ac && ac === code) || ks.some(s => nidOf(s) === code)) kids.push(...ks);
    }
    if (!kids.length) { const ks = S.filter(s => intlPhone(s.phone) === ph || intlPhone(s.phone2) === ph); if (ks.some(s => nidOf(s) === code)) kids.push(...ks); }
  }
  kids = [...new Map(kids.map(k => [k.id, k])).values()];
  return { sids: kids.map(k => k.id), secs: [...new Set(kids.map(secOf).filter(Boolean))], kids: kids.map(k => ({ id: k.id, name: k.name || "", grade: k.grade || "", cls: k.cls || "", sec: secOf(k) })) };
}
/* which directory cards belong to this staff member (same phone), and is a message addressed to them */
async function myDirIds(env, u) {
  const rows = await sbRows(env, "col", ["commap"], "id,data"); const ids = new Set();
  for (const r of rows) { const d = r.data || {}; if (d.sheet && d.sheet !== "dir") continue; if (d.phone && (await staffKey(d.phone)) === u.pid) ids.add(r.id.split("/").pop()); }
  return ids;
}
const msgToMe = (m, ids, name) => m && m.from === "fam" && (ids.has(String(m.to || "")) || (!!name && (nName(m.toName) === nName(name) || String(m.to || "") === "t:" + name)));
async function famMsgFor(env, u) {
  if (!u.pid) return [];
  const ids = await myDirIds(env, u); const name = (u.tok && u.tok.n) || "";
  const rows = await sbRows(env, "col", ["fammsg"], "id,data"); const out = [];
  for (const r of rows) { const d = r.data || {}; const th = Array.isArray(d.thread) ? d.thread : [];
    if (!th.some(m => msgToMe(m, ids, name))) continue;
    /* only this teacher's part of the conversation: what was sent to them and what they replied */
    const mine = th.filter(m => msgToMe(m, ids, name) || (m.from === "school" && m.byPid === u.pid));
    out.push({ id: r.id, data: { name: d.name || "", kids: d.kids || [], phone: d.phone || "", updatedAt: d.updatedAt || "", thread: mine } }); }
  return out;
}
/* ===================== teacher ⇄ parent messages (with the administration's approval) =====================
   One record per message in the private collection "pmsg" (nobody reads it directly: /api/pm filters every answer).
   teacher → parent: waits in the administration's box until approved; parent → teacher: delivered to the teacher and
   the administration at once (or reviewed first if the administration switches that on). Every action is logged. */
const PM_CATS = ["edu", "beh", "drop", "weak", "gen", "praise", "inq"];
const PM_SUP = ["tamkeen", "extra", "plan", "follow", "contact"];
const pmTkey = n => "t:" + nName(n);
async function pmTT(env) {           // section → [{t, s}] and teacher key → Set(sections), from the in-person and the remote timetables
  const rows = await sbRows(env, "col", ["wptt", "rwptt"], "id,data"); const bySec = new Map(), byT = new Map();
  for (const r of rows) { const sec = r.id.split("/").pop(); const d = r.data || {};
    (d.days || []).forEach(row => (row || []).forEach(c => { if (!c || !c.t) return; const k = pmTkey(c.t);
      if (!bySec.has(sec)) bySec.set(sec, new Map()); const m = bySec.get(sec); if (!m.has(k)) m.set(k, { t: String(c.t), s: new Set() }); if (c.s) m.get(k).s.add(String(c.s));
      if (!byT.has(k)) byT.set(k, new Set()); byT.get(k).add(sec); })); }
  return { bySec, byT };
}
const pmSecLabel = s => { const g = gradeNo(s.grade); const c = (normDigits(s.cls || "").match(/\d+/g) || []).pop(); return g && c ? `${["", "الأول", "الثاني", "الثالث"][g] || g} متوسط – ${+c}` : (s.grade || ""); };
const pmMask = ph => { const d = String(ph || "").replace(/\D/g, ""); return d.length > 4 ? "•••• " + d.slice(-4) : ""; };
async function pmCtx(env, u) {
  const role = u.level >= LV.admin ? "admin" : u.fam ? "fam" : u.level >= LV.interact ? "teacher" : "guest";
  return { role, name: (u.tok && u.tok.n) || "", tkey: (u.tok && u.tok.n) ? pmTkey(u.tok.n) : "" };
}
async function pmVer(env) {          // "anything new?" for the messages collection (one row on D1)
  if (await d1On(env)) { const v = (await d1ColVer(env, ["pmsg"])).get("pmsg"); return v ? v.n + "|" + v.mx : "0|"; }
  const m = await sbRows(env, "col", ["pmsg"], "id,col,updated_at").catch(() => []); let mx = ""; m.forEach(r => { if (String(r.updated_at || "") > mx) mx = String(r.updated_at); }); return m.length + "|" + mx;
}
function pmVisible(m, c, u) {
  if (!m || m.status === "deleted" && c.role !== "admin") return false;
  if (c.role === "admin") return true;
  if (c.role === "teacher") return m.tkey === c.tkey && (m.dir === "t2p" || m.status === "sent");
  if (c.role === "fam") return (u.fam.sids || []).includes(m.sid) && (m.dir === "p2t" || m.status === "sent");
  return false;
}
function pmOut(m, c) {               // what each side may see of a message
  const o = { ...m }; delete o.famKeys;
  if (c.role !== "admin") { delete o.hist; delete o.adminNote; if (o.by) o.by = { name: o.by.name, role: o.by.role }; }
  if (c.role === "fam") { delete o.sup; delete o.rejectWhy; if (o.dir === "a2p" || (o.by && o.by.role === "admin")) o.by = { name: "إدارة المدرسة", role: "admin" }; }
  return o;
}
async function pmNotify(env, m, kind) {
  const base = { url: "#pm", kind: "msg", exp: addD(todayKSA(), 30) };
  const stu = m.stu || "الطالب";
  if (kind === "toParent") await notifyUsers(env, { ...base, src: "pmsg/" + m.id, ev: "p", key: "pm:p:" + m.id + ":" + (m.v || 1), title: m.dir === "a2p" ? "✉️ رسالة من إدارة المدرسة" : "✉️ رسالة من معلم " + stu, body: String(m.text || "").slice(0, 160) }, { keys: m.famKeys || [] }).catch(() => {});
  if (kind === "toTeacher") await notifyUsers(env, { ...base, src: "pmsg/" + m.id, ev: "t", key: "pm:t:" + m.id + ":" + (m.v || 1), title: m.dir === "p2t" ? "✉️ رسالة من ولي أمر " + stu : "✉️ " + (m.status === "rejected" ? "رُفضت رسالتك" : "رسالة من الإدارة") + " – " + stu, body: String(m.dir === "t2p" && m.status === "rejected" ? (m.rejectWhy || "") : m.text || "").slice(0, 160) }, { names: [m.teacher] }).catch(() => {});
  if (kind === "toAdmin") await notifyUsers(env, { ...base, url: "#pm-admin", src: "pmsg/" + m.id, ev: "a", key: "pm:a:" + m.id + ":" + (m.v || 1), title: m.dir === "t2p" ? "📥 رسالة معلم بانتظار الاعتماد" : "✉️ رسالة ولي أمر – " + stu, body: (m.teacher ? m.teacher + ": " : "") + String(m.text || "").slice(0, 140) }, { roles: ["adm"] }).catch(() => {});
}
async function handlePM(req, env, ctx) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const c = await pmCtx(env, u); if (c.role === "guest") return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const act = String(b.act || "me"); const now = new Date().toISOString();
  const cfg = (await getDoc(env, "pmcfg/main").catch(() => null)) || {};
  const allMsgs = async () => (await sbRows(env, "col", ["pmsg"], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() }));
  const getMsg = async id => { const d = await getDoc(env, "pmsg/" + String(id || "").replace(/[^A-Za-z0-9_-]/g, "")); return d ? { ...d, id: String(id) } : null; };
  const save = async m => { const { id, ...d } = m; d.updatedAt = now; await upsert(env, [{ id: "pmsg/" + id, col: "pmsg", data: d, updated_at: now }]); };
  const studs = async () => (await sbRows(env, "col", ["students"], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() }));
  const log = (m, act2, extra) => { m.hist = [...(m.hist || []), { at: now, by: c.name || (c.role === "fam" ? "ولي الأمر" : "إدارة المدرسة"), role: c.role, act: act2, ...(extra || {}) }].slice(-60); };
  if (act === "me") {
    const v = await pmVer(env); if (b.v && b.v === v && !b.full) return json({ ok: true, same: true, v });
    const [tt, S, M] = await Promise.all([pmTT(env), studs(), allMsgs()]);
    const out = { ok: true, v, role: c.role, name: c.name, famReview: !!cfg.famReview };
    if (c.role === "teacher") { const secs = tt.byT.get(c.tkey) || new Set();
      out.students = S.filter(s => secs.has(secOf(s))).map(s => ({ id: s.id, name: s.name || "", sec: secOf(s), secLabel: pmSecLabel(s), guardian: s.guardian || "", relation: s.relation || "", phone: pmMask(s.phone) }));
      out.secs = [...secs]; }
    if (c.role === "fam") { const mine = S.filter(s => (u.fam.sids || []).includes(s.id));
      out.kids = mine.map(s => { const m = tt.bySec.get(secOf(s)) || new Map(); return { id: s.id, name: s.name || "", sec: secOf(s), secLabel: pmSecLabel(s), teachers: [...m.values()].map(x => ({ name: x.t, subj: [...x.s].join("، ") })) }; }); }
    if (c.role === "admin") { out.students = S.map(s => ({ id: s.id, name: s.name || "", sec: secOf(s), secLabel: pmSecLabel(s), guardian: s.guardian || "", relation: s.relation || "", phone: pmMask(s.phone) }));
      out.teachers = [...tt.byT.keys()].map(k => { const any = [...tt.bySec.values()].map(m => m.get(k)).find(Boolean); return { key: k, name: any ? any.t : k.slice(2), secs: [...tt.byT.get(k)] }; }); }
    out.msgs = M.filter(m => pmVisible(m, c, u)).map(m => pmOut(m, c)).sort((a, z) => String(z.createdAt).localeCompare(String(a.createdAt)));
    return json(out);
  }
  if (act === "send") {
    const text = String(b.text || "").trim().slice(0, 2000); if (!text) return bad("empty");
    const cat = PM_CATS.includes(b.cat) ? b.cat : (c.role === "fam" ? "inq" : "gen");
    const att = (Array.isArray(b.att) ? b.att : []).slice(0, 5).filter(a => a && /^[A-Za-z0-9_-]{6,80}$/.test(String(a.id || ""))).map(a => ({ id: String(a.id), name: String(a.name || "ملف").slice(0, 120), type: String(a.type || "").slice(0, 80), size: +a.size || 0 }));
    const sup = (Array.isArray(b.sup) ? b.sup : []).filter(x => PM_SUP.includes(x));
    const S = await studs(); const st = S.find(s => s.id === String(b.sid || "")); if (!st) return bad("student", 404);
    const sec = secOf(st); const tt = await pmTT(env); let teacher = "", dir;
    if (c.role === "teacher") { if (!(tt.byT.get(c.tkey) || new Set()).has(sec)) return bad("not-your-student", 403); teacher = c.name; dir = "t2p"; }
    else if (c.role === "fam") { if (!(u.fam.sids || []).includes(st.id)) return bad("not-your-child", 403);
      const tk = pmTkey(b.teacher || ""); const m = tt.bySec.get(sec); if (!b.teacher || !m || !m.has(tk)) return bad("teacher", 403); teacher = m.get(tk).t; dir = "p2t"; }
    else { teacher = String(b.teacher || "").slice(0, 80); dir = b.to === "t" ? "a2t" : "a2p"; }
    const famKeys = [...new Set(await Promise.all([st.phone, st.phone2].filter(Boolean).map(famKey)))];
    const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const pending = dir === "t2p" || (dir === "p2t" && cfg.famReview);
    const m = { id, dir, sid: st.id, stu: st.name || "", sec, secLabel: pmSecLabel(st), teacher, tkey: teacher ? pmTkey(teacher) : "", famKeys, cat, text, att, sup: dir === "t2p" ? sup : [],
      status: pending ? "pending" : "sent", createdAt: now, by: { name: c.name || (c.role === "fam" ? (st.guardian || "ولي الأمر") : "إدارة المدرسة"), role: c.role, pid: u.pid || "" },
      replyTo: String(b.replyTo || "").slice(0, 40), ...(pending ? {} : { sentAt: now }), v: 1 };
    log(m, pending ? "إنشاء – بانتظار الاعتماد" : "إرسال"); await save(m);
    if (ctx) ctx.waitUntil((async () => { if (pending) await pmNotify(env, m, "toAdmin");
      else if (dir === "p2t") { await pmNotify(env, m, "toTeacher"); await pmNotify(env, m, "toAdmin"); }
      else if (dir === "a2p") { await pmNotify(env, m, "toParent"); if (teacher) await pmNotify(env, m, "toTeacher"); }
      else if (dir === "a2t") await pmNotify(env, m, "toTeacher"); })());
    return json({ ok: true, id, status: m.status });
  }
  if (act === "read") {
    const ids = (Array.isArray(b.ids) ? b.ids : []).slice(0, 200).map(String); let n = 0; const fld = c.role === "fam" ? "readP" : c.role === "teacher" ? "readT" : "readA";
    for (const id of ids) { const m = await getMsg(id); if (!m || !pmVisible(m, c, u) || m[fld]) continue;
      if (c.role === "fam" && m.dir === "p2t") continue; if (c.role === "teacher" && m.dir === "t2p") continue;
      m[fld] = now; await save(m); n++; }
    return json({ ok: true, n });
  }
  /* ---- the administration ---- */
  if (c.role !== "admin") return bad("forbidden", 403);
  if (act === "cfg") { const nc = { ...cfg, famReview: !!b.famReview, updatedAt: now, by: c.name }; await upsert(env, [{ id: "pmcfg/main", col: "pmcfg", data: nc, updated_at: now }]); return json({ ok: true }); }
  const m = await getMsg(b.id); if (!m) return bad("not found", 404);
  if (act === "approve") {
    if (!["pending", "rejected"].includes(m.status)) return bad("state", 409);
    if (typeof b.text === "string" && b.text.trim() && b.text.trim() !== m.text) { log(m, "تعديل قبل الاعتماد", { old: m.text }); m.text = b.text.trim().slice(0, 2000); }
    m.status = "sent"; m.approvedAt = now; m.approvedBy = c.name || "إدارة المدرسة"; m.sentAt = now; m.v = (m.v || 1) + 1; log(m, "اعتماد وإرسال"); await save(m);
    if (ctx) ctx.waitUntil((async () => { if (m.dir === "t2p") { await pmNotify(env, m, "toParent"); } else if (m.dir === "p2t") await pmNotify(env, m, "toTeacher"); })());
    return json({ ok: true });
  }
  if (act === "reject") { if (m.status !== "pending") return bad("state", 409); m.status = "rejected"; m.rejectedAt = now; m.rejectedBy = c.name; m.rejectWhy = String(b.why || "").slice(0, 500); m.v = (m.v || 1) + 1; log(m, "رفض", { why: m.rejectWhy }); await save(m);
    if (ctx && m.dir === "t2p") ctx.waitUntil(pmNotify(env, m, "toTeacher")); return json({ ok: true }); }
  if (act === "edit") { const t = String(b.text || "").trim().slice(0, 2000); if (!t) return bad("empty"); log(m, "تعديل", { old: m.text, oldCat: m.cat }); m.text = t; if (PM_CATS.includes(b.cat)) m.cat = b.cat; m.editedAt = now; await save(m); return json({ ok: true }); }
  if (act === "delete") { if (m.status === "deleted") return json({ ok: true }); log(m, "حذف", { why: String(b.why || "").slice(0, 300), was: m.status }); m.prevStatus = m.status; m.status = "deleted"; m.deletedAt = now; m.deletedBy = c.name; await save(m); return json({ ok: true }); }
  if (act === "restore") { if (m.status !== "deleted") return bad("state", 409); m.status = m.prevStatus || "pending"; log(m, "استعادة"); await save(m); return json({ ok: true }); }
  if (act === "note") { m.adminNote = String(b.note || "").slice(0, 800); log(m, "ملاحظة إدارية"); await save(m); return json({ ok: true }); }
  return bad("act");
}

/* replies are appended on the server, so a reply can never overwrite or reveal the rest of a thread */
async function handleFamReply(req, env, ctx) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (u.level < LV.interact) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const id = cleanPath("fammsg/" + String(b.id || "").replace(/^fammsg\//, "")); const text = String(b.text || "").trim().slice(0, 1500);
  if (!text || segs(id).length !== 2) return bad("bad");
  const d = await getDoc(env, id); if (!d) return bad("not found", 404);
  const th = Array.isArray(d.thread) ? d.thread : [];
  if (u.level < LV.admin) { const ids = await myDirIds(env, u); if (!th.some(m => msgToMe(m, ids, (u.tok && u.tok.n) || ""))) return bad("forbidden", 403); }
  const data = { ...d, thread: [...th, { from: "school", by: (u.tok && u.tok.n) || (u.level >= LV.admin ? "إدارة المدرسة" : "المعلم"), byPid: u.pid || "", text, at: new Date().toISOString() }].slice(-200), updatedAt: new Date().toISOString() };
  await upsert(env, [{ id, col: "fammsg", data, updated_at: data.updatedAt }]);
  if (ctx) ctx.waitUntil(autoNotify(env, id, data, u));
  return json({ ok: true });
}
/* families sign in with the student's national ID only. The ID must belong to a student registered in the platform;
   the family (brothers and sisters) is found from the parent's phone saved on that student's record. */
const FAM_TRIES = new Map();   // per-address failed attempts (slows down guessing IDs)
function famThrottle(ip, failed) {
  const now = Date.now(); const x = FAM_TRIES.get(ip) || { n: 0, t: now };
  if (now - x.t > 15 * 60e3) { x.n = 0; x.t = now; }
  if (failed) { x.n++; FAM_TRIES.set(ip, x); if (FAM_TRIES.size > 5000) FAM_TRIES.clear(); }
  return x.n;
}
const nidOk = v => /^[12]\d{9}$/.test(v);
async function famByNid(env, nid) {
  const [studs, accts] = await Promise.all([sbRows(env, "col", ["students"], "id,data"), sbRows(env, "col", ["accts"], "id,data")]);
  const S = studs.map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() }));
  const s = S.find(x => normDigits(x.nid || "").replace(/\D/g, "") === nid);
  let ph = "";
  if (s) {
    ph = intlPhone(s.phone) || intlPhone(s.phone2) || "";
    if (!ph) { const a = accts.map(r => r.data || {}).find(a => a.status === "active" && (a.studentIds || []).includes(s.id) && intlPhone(a.phone)); if (a) ph = intlPhone(a.phone); }
  } else {
    /* a student known only from a registration request */
    const reqs = await sbRows(env, "col", ["requests"], "id,data").catch(() => []);
    const r = reqs.map(x => x.data || {}).find(x => normDigits(x.nid || "").replace(/\D/g, "") === nid && x.status !== "مرفوض");
    if (r) ph = intlPhone(r.phone) || "";
  }
  if (ph && /^9665\d{8}$/.test(ph)) { const fam = await famOf(env, ph, nid); if (fam.sids.length) return { fam, ph }; }
  if (s) return { fam: { sids: [s.id], secs: [secOf(s)].filter(Boolean), kids: [{ id: s.id, name: s.name || "", grade: s.grade || "", cls: s.cls || "", sec: secOf(s) }] }, ph };
  return null;
}
async function handleFam(req, env) {
  const b = await req.json().catch(() => ({}));
  const ip = req.headers.get("cf-connecting-ip") || "x";
  const tries = famThrottle(ip, false);
  await new Promise(r => setTimeout(r, 300 + Math.min(tries, 10) * 200));
  if (tries >= 12) return bad("too many", 429);
  const nid = normDigits(b.nid || "").replace(/\D/g, "");
  if (!nidOk(nid)) { famThrottle(ip, true); return bad("use nid", 401); }     // phone + code is no longer accepted for families
  const hit = await famByNid(env, nid);
  if (!hit || !hit.fam.sids.length) { famThrottle(ip, true); return bad("not found", 401); }
  const fam = hit.fam;
  const id = "f_" + (await sha256hex(hit.ph ? "fam|" + hit.ph : "fam|nid|" + nid)).slice(0, 24);   // same id as before for families with a phone (keeps their notifications and messages)
  const token = await makeToken(env, { r: "fam", n: fam.kids.map(k => k.name.split(/\s+/)[0]).join(" و"), id, sids: fam.sids, secs: fam.secs, exp: Date.now() + 30 * 864e5 });
  return json({ token, role: "fam", kids: fam.kids });
}

async function handlePeople(req, env) {
  const u = await forChess(env, "chess", await who(req, env));
  if (u.level < LV.admin) return bad("forbidden", 403);
  const rows = await sbRows(env, "col", ["accts"], "id,data");
  const out = [];
  for (const r of rows) { const a = r.data || {}; if (a.status !== "active" || !STAFF_ROLES.includes(a.role) || !a.phone) continue;
    out.push({ id: "a_" + (await sha256hex("pid|" + intlPhone(a.phone))).slice(0, 24), name: a.name || "", role: a.role }); }
  return json({ people: out });
}



/* =====================================================================================
   Notifications: in-platform notification centre (ntf/<user>) + Web Push to phones/browsers.
   No external service: the Worker keeps its own VAPID keys (srv/…, never readable by any page).
   ===================================================================================== */
const u8 = a => new Uint8Array(a);
const cat = (...arrs) => { const n = arrs.reduce((s, a) => s + a.length, 0); const o = new Uint8Array(n); let i = 0; for (const a of arrs) { o.set(a, i); i += a.length; } return o; };
async function srvGet(env, id) { return getDoc(env, "srv/" + id); }
async function srvSet(env, id, data) { await upsert(env, [{ id: "srv/" + id, col: "srv/" + id.split("/").slice(0, -1).join("/") || "srv", data, updated_at: new Date().toISOString() }]); }
async function claimOnce(env, id) {
  const r = await sb(env, "/rest/v1/app_docs?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify([{ id, col: "srv/sent", data: { at: new Date().toISOString() }, updated_at: new Date().toISOString() }]) });
  if (!r.ok) return false; const rows = await r.json().catch(() => []); return Array.isArray(rows) && rows.length > 0;
}
async function vapid(env) {
  if (env.__vapid) return env.__vapid;
  let v = await srvGet(env, "keys/vapid").catch(() => null);
  if (!v || !v.jwk) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey); const pub = b64url(await crypto.subtle.exportKey("raw", kp.publicKey));
    v = { jwk, pub, at: new Date().toISOString() }; await srvSet(env, "keys/vapid", v);
  }
  v.key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  env.__vapid = v; return v;
}
async function hkdf(salt, ikm, info, len) { const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]); return u8(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8)); }
async function encryptPush(sub, payload) {
  const ua = fromB64url(sub.keys.p256dh), auth = fromB64url(sub.keys.auth);
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = u8(await crypto.subtle.exportKey("raw", kp.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = u8(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, kp.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = u8(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(payload), u8([2]))));
  return cat(salt, u8([0, 0, 16, 0]), u8([65]), asPub, ct);
}
async function sendPush(env, sub, msg) {
  const v = await vapid(env); const url = new URL(sub.endpoint);
  const h = b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))), p = b64url(enc.encode(JSON.stringify({ aud: url.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:noreply@andalus-school.sa" })));
  const sig = b64url(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, enc.encode(h + "." + p)));
  const body = await encryptPush(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, { method: "POST", headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: msg.imp === "urgent" ? "high" : "normal", Authorization: `vapid t=${h}.${p}.${sig}, k=${v.pub}` }, body });
  return r.status;
}
/* who receives what: recipients are worked out from the school's records, never from the sender's page */
const famKey = async ph => "f_" + (await sha256hex("fam|" + intlPhone(ph))).slice(0, 24);
const staffKey = async ph => "a_" + (await sha256hex("pid|" + intlPhone(ph))).slice(0, 24);
const LEADS = ["principal", "deputy", "supervisor", "admin", "coordinator"];
const nName = s => String(s || "").replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/^(أ|ا|د|م)\s*[.\/]\s*/, "").replace(/\s+/g, " ").trim();
async function resolveTo(env, to) {
  const out = new Map(); const add = (k, label) => { if (k && !out.has(k)) out.set(k, label || ""); };
  const roles = to.roles || [];
  if (roles.includes("tea") || roles.includes("adm") || (to.names || []).length || (to.phones || []).length) {
    const accts = (await sbRows(env, "col", ["accts"], "id,data")).map(r => r.data || {}).filter(a => a.status === "active" && a.phone && STAFF_ROLES.includes(a.role));
    for (const a of accts) {
      const lead = LEADS.includes(a.role) || LEADS.includes(a.rk);
      const byName = (to.names || []).some(n => nName(n) && nName(n) === nName(a.name));
      const byPhone = (to.phones || []).some(p => intlPhone(p) === intlPhone(a.phone));
      if ((roles.includes("tea") && !lead) || (roles.includes("adm") && lead) || (roles.includes("tea") && lead && !roles.includes("noLead")) || byName || byPhone) add(await staffKey(a.phone), a.name);
    }
  }
  if (roles.includes("adm")) { const au = await getDoc(env, "secure/auth").catch(() => null); ((au && au.users) || []).forEach(u => add("adm_" + String(u.hash || "").slice(0, 20), u.name)); if (!(au && au.users && au.users.length)) add("adm_root", "الإدارة"); }
  if (roles.includes("par") || roles.includes("stu") || (to.secs || []).length || (to.sids || []).length) {
    const studs = (await sbRows(env, "col", ["students"], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() }));
    const gr = (to.grades || []).map(gradeNo).filter(Boolean);
    for (const s of studs) {
      if (!s.phone) continue; const sec = secOf(s);
      if ((to.sids || []).length && !to.sids.includes(s.id)) continue;
      if ((to.secs || []).length && !to.secs.includes(sec)) continue;
      if (gr.length && !gr.includes(gradeNo(s.grade))) continue;
      add(await famKey(s.phone), "ولي أمر " + (s.name || ""));
    }
  }
  (to.keys || []).forEach(k => add(k, ""));
  return out;
}
let ntfChain = Promise.resolve();
/* one notification at a time per worker instance, so two notices to the same person never overwrite each other */
function notifyUsers(env, msg, to) { const run = ntfChain.then(() => notifyUsers0(env, msg, to)); ntfChain = run.catch(() => {}); return run; }
async function notifyUsers0(env, msg, to) {
  /* each notice is claimed once, atomically, before anything is sent: a second save, a retry or a parallel
     request finds the claim and stops, so the same notice never goes out twice */
  if (msg.src) { const doc = msg.doc !== undefined ? msg.doc : await getDoc(env, msg.src).catch(() => null); if (!ntfKeep(msg.src, msg.ev || "", msg.sig || "", doc, todayKSA())) return { stale: true, n: 0 }; }
  const kh = msg.key ? (await sha256hex(msg.key)).slice(0, 40) : "";
  if (msg.key && !(await claimOnce(env, "srv/sent/" + kh))) return { dup: true, n: 0 };
  const R = await resolveTo(env, to); const keys = [...R.keys()]; const now = new Date().toISOString();
  const item = { ...(msg.src ? { src: msg.src, ev: msg.ev || "", sig: String(msg.sig || "") } : {}), id: (msg.key ? kh.slice(0, 16) : Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), title: String(msg.title || "").slice(0, 120), body: String(msg.body || "").slice(0, 400), url: msg.url || "#", kind: msg.kind || "info", imp: msg.imp || "normal", at: now, exp: String(msg.exp || addD(todayKSA(), 7)).slice(0, 10) };
  /* 1) the in-platform notification centre (works even without phone notifications) */
  for (let i = 0; i < keys.length; i += 60) {
    const part = keys.slice(i, i + 60); const cur = new Map((await sbRows(env, "id", part.map(k => "ntf/" + k), "id,data")).map(r => [r.id, r.data || {}]));
    await upsert(env, part.map(k => { const d = cur.get("ntf/" + k) || {}; const items = [item, ...(d.items || []).filter(x => x.id !== item.id && x.exp && !(x.exp < todayKSA()))].slice(0, 120); return { id: "ntf/" + k, col: "ntf", data: { items, updatedAt: now }, updated_at: now }; }));
  }
  /* 2) phones / browsers that turned notifications on */
  let pushed = 0, failed = 0;
  if (keys.length) {
    const subs = (await sbRows(env, "col", ["srv/push"], "id,data")).filter(r => r.data && r.data.on !== false && keys.includes(r.data.rk) && !((r.data.mute || []).includes(item.kind)));
    const gone = [];
    await Promise.all(subs.map(async r => { try { const st = await sendPush(env, r.data.sub, { ...item, tag: item.id }); if (st === 404 || st === 410) gone.push(r.id); else if (st < 300) pushed++; else failed++; } catch (e) { failed++; } }));
    for (const id of gone) await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  }
  const devs = pushed + failed;
  if (msg.src && keys.length) await ntfRegister(env, msg.src, keys.map(rk => ({ rk, id: item.id, ev: item.ev, sig: item.sig, kh }))).catch(() => {});
  if (msg.log !== false) await upsert(env, [{ id: "ntflog/" + (msg.logId || ("a_" + item.id + "_" + Date.now().toString(36))), col: "ntflog", data: { title: item.title, body: item.body, url: item.url, kind: item.kind, imp: item.imp, auto: !msg.logId, by: msg.by || "تلقائي", state: "sent", createdAt: msg.createdAt || now, sentAt: now, n: keys.length, pushed, failed, devices: devs, names: [...R.values()].filter(Boolean).slice(0, 300) }, updated_at: now }]).catch(() => {});
  return { n: keys.length, pushed, failed };
}
/* =====================================================================================================
   CENTRAL NOTIFICATIONS — every notice is tied to the event (document) that created it:
     item.src = the event's document ("cvisit/…", "announcements/…", "pmsg/…") • item.ev = what happened • item.sig = the state it was sent for
     ntfsrc/<hash(src)> = { src, refs:[{rk, id, ev, sig, kh}] }   who received which notice of that event (admin only)
   • a notice is sent only while its event is valid (ntfKeep) — no notice for a draft, an unapproved, a finished or a deleted event
   • any write or delete of the event re-checks its notices (ntfReconcile): the ones that no longer hold are removed from every
     recipient's feed, their send-once claim is released (so a later valid state can notify again) and the log marks them «revoked»
   • each feed is also checked when its owner opens the platform (/api/ntf/sync) and by a background sweep — this also clears the
     old notices sent before this ledger existed (matched to their event by their key; unmatched visit/announcement notices go)
   ===================================================================================================== */
const NTF_TRACK = new Set(["cvisit", "announcements", "calendar", "wpsub", "wppub", "rwppub", "pln", "fammsg", "pmsg", "ctltask"]);
function ntfKeep(src, ev, sig, d, today) {
  if (!d || d.deleted || d.status === "deleted" || d.status === "purged") return false;
  const col = String(src).split("/")[0]; sig = String(sig || "");
  if (col === "cvisit") { const repDone = ["submitted", "approved"].includes((d.report || {}).state);
    if (ev === "sched" || ev === "rem") return !!d.pub && d.status === "scheduled" && String(d.date || "") >= today && !repDone && sig === d.date + "|" + d.p;
    if (ev === "repdue") return !!d.pub && d.status !== "cancelled" && !repDone;
    if (ev === "cancel") return d.status === "cancelled";
    if (ev === "sign") return d.signReq !== false && cvRepVisible(d) && (d.report || {}).state === "approved" && !(d.sign && d.sign.at);
    if (ev === "bank") return !!d.bankReq && !d.consent;
    if (ev === "meet") return !!(d.meet && d.meet.at && !d.meet.docAt) && sig === String(d.meet.at);
    return !!d.pub; }
  if (col === "announcements") { const end = String(d.end || "").slice(0, 10); return !!(d.sealed || d.status === "pub" || d.published) && !(end && end < today); }
  if (col === "calendar") return sig === String(d.start || "") && !(String(d.end || d.start || "").slice(0, 10) < today);
  if (col === "wpsub") { if (ev !== "sub") return true; const [itid, sub] = sig.split("|"); return String(d.date || "") >= today && (d.items || []).some(it => String(it.id) === itid && String(it.sub) === sub && it.status !== "cancelled" && it.status !== "unassigned"); }
  if (col === "wppub" || col === "rwppub") return !d.hidden;
  if (col === "pln") { if (ev === "rev" || ev === "ss") return d.status === "review" && sig === String(d.submittedAt || ""); if (ev === "pub") return d.status === "published"; if (ev === "st") return d.status === sig; return true; }
  if (col === "ctltask") return d.status !== "done";
  if (col === "pmsg") { if (ev === "a" && d.dir === "t2p") return d.status === "pending"; if (ev === "p") return d.status !== "rejected" && d.status !== "pending"; return true; }
  return true;
}
const ntfRegId = async src => "ntfsrc/" + (await sha256hex("src|" + src)).slice(0, 32);
async function ntfRegister(env, src, refs) { const id = await ntfRegId(src); const d = (await getDoc(env, id).catch(() => null)) || { src, refs: [] };
  const seen = new Set(d.refs.map(r => r.rk + "|" + r.id)); for (const r of refs) if (!seen.has(r.rk + "|" + r.id)) { d.refs.push(r); seen.add(r.rk + "|" + r.id); }
  await upsert(env, [{ id, col: "ntfsrc", data: { src, refs: d.refs.slice(-20000), updatedAt: new Date().toISOString() }, updated_at: new Date().toISOString() }]); }
/* remove notices from the feeds that hold them; release their send-once claims; mark them in the log */
async function ntfDrop(env, byRk, why) { const now = new Date().toISOString(); const rks = [...byRk.keys()]; let n = 0;
  for (let i = 0; i < rks.length; i += 60) { const part = rks.slice(i, i + 60); const cur = new Map((await sbRows(env, "id", part.map(k => "ntf/" + k), "id,data")).map(r => [r.id, r.data || {}]));
    const rows = []; for (const k of part) { const d = cur.get("ntf/" + k); if (!d || !Array.isArray(d.items)) continue; const ids = byRk.get(k); const items = d.items.filter(x => !ids.has(x.id));
      if (items.length !== d.items.length) { n += d.items.length - items.length; rows.push({ id: "ntf/" + k, col: "ntf", data: { ...d, items, updatedAt: now }, updated_at: now }); } }
    if (rows.length) await upsert(env, rows); }
  return n; }
async function ntfRelease(env, khs, ids, why) { const now = new Date().toISOString();
  for (const kh of new Set(khs)) if (kh) await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("srv/sent/" + kh)}`, { method: "DELETE" }).catch(() => {});
  for (const id of new Set(ids)) { const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.ntflog&id=like.${encodeURIComponent("ntflog/a_" + id + "_")}*`).catch(() => null);
    const L = r && r.ok ? await r.json().catch(() => []) : []; if (L.length) await upsert(env, L.map(x => ({ id: x.id, col: "ntflog", data: { ...(x.data || {}), state: "revoked", revokedAt: now, why }, updated_at: now }))).catch(() => {}); } }
async function ntfReconcile(env, src, doc) {
  const rid = await ntfRegId(src); const reg = await getDoc(env, rid).catch(() => null); if (!reg || !Array.isArray(reg.refs) || !reg.refs.length) return 0;
  const today = todayKSA(); const drop = reg.refs.filter(r => !ntfKeep(src, r.ev, r.sig, doc, today)); if (!drop.length) return 0;
  const byRk = new Map(); for (const r of drop) (byRk.get(r.rk) || byRk.set(r.rk, new Set()).get(r.rk)).add(r.id);
  const n = await ntfDrop(env, byRk); await ntfRelease(env, drop.map(r => r.kh), drop.map(r => r.id), doc ? "تغيّرت حالة الحدث" : "حُذف الحدث");
  const keep = reg.refs.filter(r => !drop.includes(r)); const now = new Date().toISOString();
  if (keep.length) await upsert(env, [{ id: rid, col: "ntfsrc", data: { src, refs: keep, updatedAt: now }, updated_at: now }]);
  else await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(rid)}`, { method: "DELETE" }).catch(() => {});
  return n; }
/* one feed checked against the events it refers to (also clears notices sent before the ledger existed) */
const NTF_LEGACY = [[/زيارة صفية مجدولة لك/, "cv", "sched"], [/زيارة صفية مسندة إليك/, "cv", "sched"], [/تذكير: زيارة صفية غداً/, "cv", "rem"], [/أُلغيت زيارة صفية/, "cv", "cancel"], [/تقرير زيارتك الصفية بانتظار/, "cv", "sign"], [/ممارستك المتميزة مرشحة/, "cv", "bank"], [/لقاء ما بعد الزيارة/, "cv", "meet"], [/ارفع تقرير زيارة اليوم/, "cv", "repdue"],
  [/^(📣 إعلان جديد|📋 تعميم جديد)/, "ann", "ann"], [/موعد في الأجندة/, "cal", "cal"], [/حصة انتظار مسندة إليك/, "sub", "sub"]];
async function ntfCtx(env) { const C = { cols: new Map(), acc: null };
  C.col = async c => { if (!C.cols.has(c)) C.cols.set(c, new Map((await sbRows(env, "col", [c], "id,data")).map(r => [r.id, r.data || {}]))); return C.cols.get(c); };
  C.doc = async path => { const c = String(path).split("/")[0]; if (["cvisit", "announcements", "calendar", "wpsub"].includes(c)) return (await C.col(c)).get(path) || null; if (!C.cols.has("1:" + path)) C.cols.set("1:" + path, await getDoc(env, path).catch(() => null)); return C.cols.get("1:" + path); };
  C.accts = async () => C.acc || (C.acc = new Map((await sbRows(env, "col", ["accts"], "id,data")).map(r => [String(r.id).split("/").pop(), r.data || {}])));
  C.h16 = async k => (await sha256hex(k)).slice(0, 16); return C; }
/* the event a pre-ledger notice belongs to: its id is the hash of its key, so the current valid keys of each event are tried */
async function ntfLegacyMatch(env, C, rk, x, cls, ev, today) {
  const cands = [];
  if (cls === "cv") { const acc = await C.accts(); const keyOf = async p => { const a = p.aid && acc.get(p.aid); return a && a.phone && a.status === "active" ? await staffKey(a.phone) : p.key || ""; };
    for (const [id, v] of await C.col("cvisit")) { const ppl = [{ aid: v.teacherAid, key: v.teacherKey }, ...(v.visitors || []).map(y => ({ aid: y.aid, key: y.key }))]; let mine = false; for (const p of ppl) if ((await keyOf(p)) === rk) { mine = true; break; }
      const P = (v.report || {}).state === "submitted" && Array.isArray(v.report.pend) ? v.report.pend : (v.visitors || []).map(y => y.name);
      const ks = [[`cv:${id}:${v.date}:${v.p}:t`, "sched", v.date + "|" + v.p], [`cv:${id}:${v.date}:${v.p}:v`, "sched", v.date + "|" + v.p], ["cvrem:" + id + ":" + v.date, "rem", v.date + "|" + v.p], ["cvx:" + id, "cancel", ""], ["cvsign:" + id, "sign", ""], ["cvbank:" + id, "bank", ""], ...(v.meet && v.meet.at ? [["cvmeet:" + id + ":" + v.meet.at, "meet", String(v.meet.at)]] : []), ["cvdone:" + id + ":" + P.map(nName).sort().join(","), "repdue", ""]];
      for (const [k, e, sig] of ks) if ((await C.h16(k)) === x.id) return { src: id, ev: e, sig, kh: (await sha256hex(k)).slice(0, 40) };
      /* an older wording of the same notice: accepted only if this person has a valid visit of that kind on the date it names */
      const dt = (String(x.body || "").match(/\d{4}-\d{2}-\d{2}/) || [])[0];
      if (mine && dt && dt === v.date && (ev === "sched" || ev === "rem") && ntfKeep(id, ev, v.date + "|" + v.p, v, today)) cands.push({ src: id, ev, sig: v.date + "|" + v.p, kh: "" }); } }
  if (cls === "ann") for (const [id] of await C.col("announcements")) { const k = "ann:" + id; if ((await C.h16(k)) === x.id) return { src: id, ev: "ann", sig: "", kh: (await sha256hex(k)).slice(0, 40) }; }
  if (cls === "cal") for (const [id, d] of await C.col("calendar")) { const k = "cal:" + id + ":" + d.start; if ((await C.h16(k)) === x.id) return { src: id, ev: "cal", sig: String(d.start || ""), kh: (await sha256hex(k)).slice(0, 40) }; }
  if (cls === "sub") for (const [id, d] of await C.col("wpsub")) for (const it of d.items || []) { const k = "sub:" + d.date + ":" + it.id + ":" + it.sub; if ((await C.h16(k)) === x.id) return { src: id, ev: "sub", sig: it.id + "|" + it.sub, kh: (await sha256hex(k)).slice(0, 40) }; }
  return cands[0] || null; }
async function ntfValidateFeed(env, rk, C) {
  const fid = "ntf/" + rk; const d = await getDoc(env, fid).catch(() => null); if (!d || !Array.isArray(d.items) || !d.items.length) return { removed: 0 };
  const today = todayKSA(); const out = [], gone = [], reg = []; let changed = false;
  for (const x of d.items) {
    if (x.src) { if (ntfKeep(x.src, x.ev, x.sig, await C.doc(x.src), today)) out.push(x); else { gone.push(x); changed = true; } continue; }
    const L = NTF_LEGACY.find(([re]) => re.test(String(x.title || ""))); if (!L) { out.push(x); continue; }
    const m = await ntfLegacyMatch(env, C, rk, x, L[1], L[2], today);
    if (m && ntfKeep(m.src, m.ev, m.sig, await C.doc(m.src), today)) { out.push({ ...x, src: m.src, ev: m.ev, sig: m.sig }); reg.push({ ...m, rk, id: x.id }); changed = true; }
    else { gone.push(x); changed = true; } }
  if (changed) { const now = new Date().toISOString(); await upsert(env, [{ id: fid, col: "ntf", data: { ...d, items: out, updatedAt: now }, updated_at: now }]);
    for (const r of reg) await ntfRegister(env, r.src, [{ rk: r.rk, id: r.id, ev: r.ev, sig: r.sig, kh: r.kh }]).catch(() => {});
    if (gone.length) await ntfRelease(env, [], gone.map(x => x.id), "إشعار لا يطابق حالة حدثه"); }
  return { removed: gone.length }; }
/* background sweep: a few feeds per run, round and round (also clears the old wrong notices of people who do not open the platform) */
async function ntfSweep(env) { const st = (await getDoc(env, "srv/ntfsweep").catch(() => null)) || {}; const r = await sb(env, "/rest/v1/app_docs?select=id&col=eq.ntf&order=id.asc&limit=20000"); if (!r.ok) return;
  const ids = (await r.json()).map(x => x.id.slice(4)).sort(); if (!ids.length) return; let i = Math.max(0, ids.findIndex(x => x > (st.last || ""))); const C = await ntfCtx(env); let n = 0, last = st.last || "";
  for (let k = 0; k < Math.min(40, ids.length); k++) { const rk = ids[(i + k) % ids.length]; await ntfValidateFeed(env, rk, C).catch(() => {}); last = rk; n++; }
  await srvSet(env, "ntfsweep", { last: last === ids[ids.length - 1] ? "" : last, at: new Date().toISOString() }).catch(() => {}); }
/* automatic, targeted notifications when the school publishes something (each one sent only once) */
const AUD_ROLE = { par: "par", stu: "stu", tea: "tea", adm: "adm", "أولياء الأمور": "par", "الطلاب": "stu", "المعلمون": "tea", "الإدارة": "adm" };
async function autoNotify(env, id, d, u) {
  try {
    const s = segs(id), t = s[0]; if (!d) return;
    if (t === "announcements" && d.sealed) { await notifyUsers(env, { src: id, ev: "ann", doc: d, key: "ann:" + id, title: "📋 تعميم جديد", body: "صدر تعميم جديد للمعلمين. افتح المنصة للاطلاع عليه.", url: "#circ", kind: "circ" }, { roles: ["tea"] }); return; }
    const today = todayKSA(), day = x => String(x || "").slice(0, 10);
    if (t === "announcements" && ((d.end && day(d.end) < today) || (d.start && day(d.start) < addD(today, -7)))) return;   // old / finished: no notice
    if (t === "calendar" && day(d.end || d.start) && day(d.end || d.start) < today) return;
    if ((t === "wppub" || t === "rwppub") && d.publishedAt && Date.parse(d.publishedAt) < Date.now() - 3 * 864e5) return;
    if (t === "wpsub" && d.date && day(d.date) < today) return;
    if (t === "announcements" && (d.status === "pub" || d.published) && (!d.start || Date.parse(d.start) <= Date.now() + 6e4)) {
      const aud = (d.aud || []).map(a => AUD_ROLE[a]).filter(Boolean); const circ = aud.length && !aud.some(a => a === "par" || a === "stu");
      await notifyUsers(env, { src: id, ev: "ann", doc: d, key: "ann:" + id, title: (circ ? "📋 تعميم جديد: " : "📣 إعلان جديد: ") + (d.title || ""), body: String(d.body || "").slice(0, 160), url: circ ? "#circ" : "#ann", kind: circ ? "circ" : "ann", imp: d.urgent ? "urgent" : "normal", exp: day(d.end) || addD(today, 14) }, { roles: aud.length ? aud : ["par", "stu"], grades: d.grades || [], secs: d.secs || [] });
    }
    /* agenda: saving or importing events sends nothing (an imported agenda would flood families);
       only an event added or moved to the next two days is announced now. The rest come as ONE reminder
       the day before (see calendarDigest). */
    if (t === "calendar" && d.published && !d.sealed && d.title && day(d.start) >= today && day(d.start) <= addD(today, 1)) {
      const aud = (d.aud || []).map(a => AUD_ROLE[a]).filter(Boolean);
      await notifyUsers(env, { src: id, ev: "cal", sig: d.start, doc: d, key: "cal:" + id + ":" + d.start, title: "📆 موعد في الأجندة: " + d.title, body: (d.start || "") + (d.time ? " • " + d.time : ""), url: "#cal", kind: "cal", exp: day(d.end || d.start) || addD(today, 7) }, { roles: aud.length ? aud : ["par", "stu", "tea"], grades: d.grades || [] });
    }
    /* a plan scheduled for later is announced at its publishing time (by the 5-minute job), not when it is scheduled */
    if ((t === "wppub" || t === "rwppub") && d.publishAt && Date.parse(d.publishAt) > Date.now() + 6e4) return;
    if ((t === "wppub" || t === "rwppub") && !d.hidden && d.sec) {
      await notifyUsers(env, { src: id, ev: "pub", doc: d, key: "wp:" + id, title: "📅 نُشرت الخطة الأسبوعية", body: "خطة الأسبوع " + (d.wk || "") + " لفصل ابنك متاحة الآن، مع الواجبات والاختبارات.", url: "#wp", kind: "plan", exp: addD(today, 7) }, { secs: [d.sec] });
    }
    if (t === "wpsub" && Array.isArray(d.items)) {
      for (const it of d.items) { if (!it.sub || it.status === "cancelled" || it.status === "unassigned") continue;
        await notifyUsers(env, { src: id, ev: "sub", sig: it.id + "|" + it.sub, doc: d, key: "sub:" + d.date + ":" + it.id + ":" + it.sub, title: "⏱️ حصة انتظار مسندة إليك", body: `${d.date} • الحصة ${(+it.p || 0) + 1} • ${it.s || ""} (${it.sec || ""})`, url: "#subs", kind: "sub", imp: "high", exp: day(d.date) || addD(today, 2) }, { names: [it.subName || it.sub] }); }
    }
    if (t === "fammsg" && Array.isArray(d.thread) && d.thread.length) {
      const last = d.thread[d.thread.length - 1];
      if (last.from === "school" && d.phone) await notifyUsers(env, { src: id, ev: "msg", doc: d, key: "msg:" + id + ":" + d.thread.length, title: "✉️ رد من المدرسة", body: String(last.text || "").slice(0, 160), url: "#cmap", kind: "msg", exp: addD(today, 30) }, { keys: [await famKey(d.phone)] });
      if (last.from === "fam") { const dir = last.to ? await getDoc(env, "commap/" + last.to).catch(() => null) : null;
        await notifyUsers(env, { src: id, ev: "msg", doc: d, key: "fmsg:" + id + ":" + d.thread.length, title: "✉️ رسالة من " + (d.name || "ولي أمر"), body: String(last.text || "").slice(0, 160), url: "#cmap-dir", kind: "msg" }, dir && dir.phone ? { phones: [dir.phone] } : last.toName ? { names: [String(last.toName)] } : { roles: ["adm"] }); }
    }
    if (t === "pln" && PLN_KINDS.includes(d.kind) && d.teacher) {
      const per = d.period || "";
      if (d.status === "review" && d.submittedAt) await notifyUsers(env, { src: id, ev: "rev", sig: d.submittedAt, doc: d, key: "plnrev:" + id + ":" + d.submittedAt, title: "📝 " + plnTitle(d.kind) + " بانتظار الاعتماد", body: d.teacher + (per ? " • " + per : ""), url: "#" + plnRoute(d.kind) + "-admin-review", kind: "plan", imp: "high", exp: addD(today, 7) }, { roles: ["adm"] });
        const ssTo = await plnSupsFor(env, d.teacher).catch(() => []);
        if (ssTo.length) await notifyUsers(env, { src: id, ev: "ss", sig: d.submittedAt, doc: d, key: "plnss:" + id + ":" + d.submittedAt, title: "📥 " + plnTitle(d.kind) + " جديدة للمراجعة", body: "أرسل " + d.teacher + " خطته للمراجعة.", url: "#" + plnRoute(d.kind) + "-ss", kind: "plan", exp: addD(today, 10) }, { names: ssTo });
      if (d.status === "published" && d.publishedAt) { const grades = [...new Set((d.pubRows || []).map(r => r.g).filter(Boolean))];
        await notifyUsers(env, { src: id, ev: "pub", doc: d, key: "plnpub:" + id + ":" + d.publishedAt, title: "📚 نُشرت " + plnTitle(d.kind), body: "خطة أ. " + d.teacher + " متاحة الآن لأولياء الأمور والطلاب.", url: "#" + plnRoute(d.kind), kind: "plan", exp: addD(today, 14) }, { roles: ["par", "stu"], grades }); }
    }
    if (t === "pln" && d.teacher && d.status && ["returned", "approved", "assigned"].includes(d.status)) {
      await notifyUsers(env, { src: id, ev: "st", sig: d.status, doc: d, key: "pln:" + id + ":" + d.status + ":" + (d.updatedAt || ""), title: d.status === "approved" ? "✅ اعتُمدت خطتك" : d.status === "returned" ? "↩️ أُعيدت خطتك للتعديل" : "🧩 مهمة جديدة مسندة إليك", body: String(d.title || d.kind || ""), url: d.kind === "review" ? "#rev" : "#tsk", kind: "task", imp: d.status === "returned" ? "high" : "normal", exp: addD(today, 30) }, { names: [d.teacher] });
    }
  } catch (e) { }
}
/* scheduled sends (admin) and reminders: processed by the cron trigger, and also opportunistically */
/* once a day (afternoon, Riyadh time): one notice per audience listing tomorrow's agenda events */
async function calendarDigest(env) {
  const now = new Date(Date.now() + 3 * 36e5); if (now.getUTCHours() < 15) return;
  const tom = addD(todayKSA(), 1);
  if (!(await claimOnce(env, "srv/sent/calday-" + tom))) return;
  const ev = (await sbRows(env, "col", ["calendar"], "id,data")).map(r => r.data || {}).filter(e => e.published && !e.sealed && e.title && String(e.start || "").slice(0, 10) <= tom && String(e.end || e.start || "").slice(0, 10) >= tom);
  const groups = new Map();
  for (const e of ev) { const aud = [...new Set((e.aud || []).map(a => AUD_ROLE[a]).filter(Boolean))].sort(); const g = [...new Set(e.grades || [])].sort(); const k = (aud.join(",") || "par,stu,tea") + "|" + g.join(",");
    if (!groups.has(k)) groups.set(k, { roles: aud.length ? aud : ["par", "stu", "tea"], grades: g, list: [] }); groups.get(k).list.push(e.title + (e.time ? " (" + e.time + ")" : "")); }
  for (const [k, g] of groups) await notifyUsers(env, { key: "calday:" + tom + ":" + k, title: g.list.length > 1 ? `📆 مواعيد الغد (${g.list.length})` : "📆 موعد الغد: " + g.list[0], body: g.list.slice(0, 6).join(" • "), url: "#cal", kind: "cal", exp: tom }, { roles: g.roles, grades: g.grades });
}
/* scheduled plans whose time has come: each class's families get their notice (once — the key de-duplicates),
   and the administration gets ONE notice per week: "the plans are ready to send to the WhatsApp groups" */
async function wpPubDue(env) {
  const now = new Date(), from = new Date(now.getTime() - 6 * 3600e3).toISOString(), to = now.toISOString();
  for (const col of ["wppub", "rwppub"]) {
    const rows = JSON.parse(await exRaw(env, `col=eq.${col}&data->>publishAt=gte.${encodeURIComponent(from)}&data->>publishAt=lte.${encodeURIComponent(to)}&select=id,data`));
    const wks = new Set();
    for (const r of rows) { const d = r.data || {}; if (d.hidden || !d.sec || !d.publishAt || Date.parse(d.publishAt) > Date.now()) continue;
      await autoNotify(env, r.id, d, null).catch(() => {}); wks.add(d.wk); }
    for (const wk of wks) await notifyUsers(env, { key: "wpwa:" + col + ":" + wk, title: "📲 خطط الأسبوع " + wk + " نُشرت — جاهزة لجروبات واتساب", body: "رسائل جاهزة لكل فصل؛ اضغط لفتحها وإرسال كل رسالة لجروب الفصل.", url: "#wp-admin-wa", kind: "admin", exp: addD(todayKSA(), 7) }, { roles: ["adm"] }).catch(() => {});
  }
}

/* =====================================================================================
   Assistant introduction + appointment reminders for the owner and the two admins.
   «بوبو» is the owner's name for the assistant: Mohamed alone is addressed by it; the
   educational deputy (الأستاذ أحمد العطاس) and the principal (الأستاذ داود) — and everyone
   else — get «المساعد الذكي». Each of the three is reminded only of his own appointments
   and tasks (the owner, as platform manager, of everything recorded); no platform secret
   or private platform information is ever included. One grouped message per person per
   day at most (the notify key claims once), plus a one-time introduction.
   Sources: competitions (regClose 7/3/1 days before, compDate 7/1), classroom visits
   (the day before is already covered by cvDaily; here: the morning of the visit),
   control tasks ctltask (due 3/1/0 while not done), assigned pln tasks (due 3/1/0),
   and calendar events whose audience includes الإدارة (the morning of the event;
   tomorrow's agenda is already covered by calendarDigest). Teachers (role
   teacher/subjsup/staff, leaders excluded) get the same one grouped daily reminder
   for only what is explicitly assigned to them by exact name: competitions they
   coach, today's visits they take part in, control/assigned tasks, unsent
   plan-kind deadlines, and assigned substitute classes. The owner alone also gets
   one daily problem report (new requests, unanswered parent messages, plans
   awaiting approval, upcoming competitions with no coach, overdue tasks, visits
   without a report, expired-but-published competitions/announcements); a clean
   day sends nothing.
   ===================================================================================== */
const asstNorm = s => nName(s).replace(/\s+/g, " ");
const asstIsOwnerName = n => /(^| )محمد الحسيني( |$)|ابو اياد/.test(asstNorm(n));
const asstIsAhmedName = n => asstNorm(n).includes("احمد العطاس");
const asstIsDawoodName = n => /(^| )داود( |$)/.test(asstNorm(n));
async function asstPeople(env) {
  const au = await getDoc(env, "secure/auth").catch(() => null);
  const admUsers = ((au && au.users) || []).filter(u => u && u.name);
  const accts = (await sbRows(env, "col", ["accts"], "id,data")).map(r => r.data || {}).filter(a => a.status === "active" && a.phone && a.name);
  const people = [
    { id: "owner", label: "أبو إياد", asst: "بوبو", match: asstIsOwnerName, names: [], keys: [] },
    { id: "ahmed", label: "الأستاذ أحمد", asst: "المساعد الذكي", match: asstIsAhmedName, names: [], keys: [] },
    { id: "dawood", label: "الأستاذ داود", asst: "المساعد الذكي", match: asstIsDawoodName, names: [], keys: [] }
  ];
  for (const p of people) {
    for (const u of admUsers) if (p.match(u.name)) { p.names.push(u.name); if (u.hash) p.keys.push("adm_" + String(u.hash).slice(0, 20)); }
    for (const a of accts) if (p.match(a.name) && (p.id !== "dawood" || LEADS.includes(a.role) || LEADS.includes(a.rk))) { p.names.push(a.name); p.keys.push(await staffKey(a.phone)); }
    p.names = [...new Set(p.names)]; p.keys = [...new Set(p.keys)];
  }
  const owner = people[0];
  if (!owner.keys.length) owner.keys.push("adm_root"); /* the root admin account is Mohamed's */
  return people;
}
const asstMine = (p, name) => { const n = asstNorm(name); return !!n && p.names.some(x => { const m = asstNorm(x); return m && (m === n || m.includes(n) || n.includes(m)); }); };
async function asstDaily(env) {
  const hourKSA = new Date(Date.now() + 3 * 36e5).getUTCHours();
  if (hourKSA < 6) return; /* morning onwards, Riyadh time */
  const today = todayKSA(), inDays = d => { const x = String(d || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(x) ? Math.round((Date.parse(x + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 864e5) : null; };
  const whenAr = n => n === 0 ? "اليوم" : n === 1 ? "غداً" : "بعد " + n + " أيام";
  const people = await asstPeople(env);
  const [comps, visits, ctasks, ptasks, cal, accts, reqs, fam, anns, subs, pcfgDue, pcfgPer] = await Promise.all([
    sbRows(env, "col", ["competitions"], "id,data").then(rs => rs.map(r => ({ id: r.id, ...(r.data || {}) }))).catch(() => []),
    sbRows(env, "col", ["cvisit"], "id,data").then(rs => rs.map(r => ({ id: r.id, ...(r.data || {}) }))).catch(() => []),
    sbRows(env, "col", ["ctltask"], "id,data").then(rs => rs.map(r => ({ id: r.id, ...(r.data || {}) }))).catch(() => []),
    sbRows(env, "col", ["pln"], "id,data").then(rs => rs.map(r => ({ id: r.id, ...(r.data || {}) }))).catch(() => []),
    sbRows(env, "col", ["calendar"], "id,data").then(rs => rs.map(r => ({ id: r.id, ...(r.data || {}) }))).catch(() => []),
    sbRows(env, "col", ["accts"], "id,data").then(rs => rs.map(r => r.data || {}).filter(a => a.status === "active" && a.phone && a.name)).catch(() => []),
    sbRows(env, "col", ["requests"], "id,data").then(rs => rs.map(r => r.data || {})).catch(() => []),
    sbRows(env, "col", ["fammsg"], "id,data").then(rs => rs.map(r => r.data || {})).catch(() => []),
    sbRows(env, "col", ["announcements"], "id,data").then(rs => rs.map(r => r.data || {})).catch(() => []),
    sbRows(env, "col", ["wpsub"], "id,data").then(rs => rs.map(r => r.data || {})).catch(() => []),
    getDoc(env, "pcfg/due").catch(() => null),
    getDoc(env, "pcfg/periods").catch(() => null)
  ]);
  for (const p of people) {
    if (!p.keys.length) continue; /* no account matched: nothing safe to send to */
    /* one-time introduction, in the assistant name this person is addressed by */
    await notifyUsers(env, {
      key: "asstintro:v1:" + p.id,
      title: "👋 السلام عليكم " + p.label + "، معك " + p.asst,
      body: "من اليوم أنا مساعدك الشخصي في منصة المراكز التنافسية" + (p.id === "owner" ? "" : "، بتكليف من أبو إياد") + ". هذكّرك بمواعيدك ومهامك في المنصة: المسابقات والتسجيل والاختبارات، الزيارات الصفية، أعمال الكنترول، وكل مهمة مسجلة تخصك — قبل موعدها بوقت كافٍ ومن غير إزعاج. وأي استفسار عن مهامك ومواعيدك، اسألني هنا وأساعدك فيها.",
      url: "#ntf", kind: "info", imp: "high", by: p.asst, exp: addD(today, 30)
    }, { keys: p.keys }).catch(() => {});
    /* today's grouped reminders: only this person's own items (the owner: everything) */
    const items = [];
    for (const c of comps) {
      if (!c.name || c.published === false) continue;
      if (!(p.id === "owner" || asstMine(p, c.coach))) continue;
      const rc = inDays(c.regClose), cd = inDays(c.compDate);
      if ([7, 3, 1].includes(rc)) items.push("🏆 إغلاق تسجيل «" + c.name + "» " + whenAr(rc) + " (" + String(c.regClose).slice(0, 10) + ")");
      if ([7, 1].includes(cd)) items.push("🏆 موعد مسابقة «" + c.name + "» " + whenAr(cd) + " (" + String(c.compDate).slice(0, 10) + ")");
    }
    for (const v of visits) {
      if (!v.pub || v.status !== "scheduled" || inDays(v.date) !== 0) continue;
      const mine = asstMine(p, v.teacher) || (v.visitors || []).some(x => asstMine(p, x.name));
      if (!(p.id === "owner" || mine)) continue;
      items.push("👁️ زيارة صفية اليوم: " + (v.teacher || "") + (v.subj ? " • " + v.subj : "") + (v.secLabel ? " • " + v.secLabel : "") + (v.pName ? " • الحصة " + v.pName : ""));
    }
    for (const t of ctasks) {
      if (!t.title || t.status === "done") continue;
      if (!(p.id === "owner" || (t.owners || []).some(o => asstMine(p, o)))) continue;
      const n = inDays(t.due);
      if ([3, 1, 0].includes(n)) items.push("🗂️ مهمة كنترول " + (n === 0 ? "تستحق اليوم" : "تستحق " + whenAr(n)) + ": " + String(t.title).slice(0, 80));
    }
    for (const t of ptasks) {
      if (!t.title || !asstMine(p, t.teacher)) continue;
      if (["approved", "done"].includes(String(t.status || ""))) continue;
      const n = inDays(t.due);
      if ([3, 1, 0].includes(n)) items.push("🧩 مهمة " + (n === 0 ? "تستحق اليوم" : "تستحق " + whenAr(n)) + ": " + String(t.title).slice(0, 80));
    }
    for (const e of cal) {
      if (!e.title || e.sealed || e.published === false || inDays(e.start) !== 0) continue;
      const aud = (e.aud || []).map(a => AUD_ROLE[a]).filter(Boolean);
      if (!(p.id === "owner" || aud.includes("adm"))) continue;
      items.push("📆 موعد اليوم: " + String(e.title).slice(0, 80) + (e.time ? " • " + e.time : ""));
    }
    if (!items.length) continue;
    const shown = items.slice(0, 6);
    await notifyUsers(env, {
      key: "asstrem:" + p.id + ":" + today,
      title: "⏰ " + p.asst + " يذكّرك: " + (items.length === 1 ? "موعد يحتاج انتباهك" : items.length + " مواعيد ومهام تحتاج انتباهك"),
      body: shown.join(" • ") + (items.length > shown.length ? " • و" + (items.length - shown.length) + " أخرى في المنصة" : ""),
      url: "#ntf", kind: "task", imp: "high", by: p.asst, exp: addD(today, 3)
    }, { keys: p.keys }).catch(() => {});
  }
  /* ---- teachers: one grouped reminder a day, only what is explicitly assigned to
     that teacher in the data (exact normalized-name match, never a substring guess).
     The three leaders above already got theirs, so they are excluded here. ---- */
  const exact = (a, b) => { const x = nName(a), y = nName(b); return !!x && x === y; };
  const teachers = new Map();
  for (const a of accts) {
    if (!["teacher", "subjsup", "staff"].includes(a.role)) continue;
    if (asstIsOwnerName(a.name) || asstIsAhmedName(a.name) || asstIsDawoodName(a.name)) continue;
    const k = nName(a.name); if (!k) continue;
    const g = teachers.get(k) || { name: a.name, keys: [] };
    g.keys.push(await staffKey(a.phone)); teachers.set(k, g);
  }
  for (const g of teachers.values()) {
    const items = [];
    for (const c of comps) {
      if (!c.name || c.published === false || !exact(c.coach, g.name)) continue;
      const rc = inDays(c.regClose), cd = inDays(c.compDate);
      if ([7, 3, 1].includes(rc)) items.push("🏆 إغلاق تسجيل «" + c.name + "» " + whenAr(rc) + " (" + String(c.regClose).slice(0, 10) + ")");
      if ([7, 1].includes(cd)) items.push("🏆 موعد مسابقة «" + c.name + "» " + whenAr(cd) + " (" + String(c.compDate).slice(0, 10) + ")");
    }
    for (const v of visits) {
      if (!v.pub || v.status !== "scheduled" || inDays(v.date) !== 0) continue;
      if (!(exact(v.teacher, g.name) || (v.visitors || []).some(x => exact(x.name, g.name)))) continue;
      items.push("👁️ زيارة صفية اليوم: " + (v.teacher || "") + (v.subj ? " • " + v.subj : "") + (v.secLabel ? " • " + v.secLabel : "") + (v.pName ? " • الحصة " + v.pName : ""));
    }
    for (const t of ctasks) {
      if (!t.title || t.status === "done" || !(t.owners || []).some(o => exact(o, g.name))) continue;
      const n = inDays(t.due);
      if (n !== null && n <= 3) items.push("🗂️ مهمة كنترول " + (n < 0 ? "متأخرة منذ " + (-n) + " يوم" : n === 0 ? "تستحق اليوم" : "تستحق " + whenAr(n)) + ": " + String(t.title).slice(0, 80));
    }
    for (const t of ptasks) {
      if (!t.title || !exact(t.teacher, g.name)) continue;
      if (["approved", "done", "published"].includes(String(t.status || ""))) continue;
      const n = inDays(t.due);
      if (n !== null && n <= 3) items.push("🧩 مهمة " + (n < 0 ? "متأخرة منذ " + (-n) + " يوم" : n === 0 ? "تستحق اليوم" : "تستحق " + whenAr(n)) + ": " + String(t.title).slice(0, 80));
    }
    /* plan-kind deadlines (خطة المراجعة / المهام الأدائية): remind before the due date
       only a teacher who has not sent the current period's plan for review yet */
    for (const k of PLN_KINDS) {
      const dd = String((pcfgDue || {})[k] || "").slice(0, 10), n = inDays(dd), cur = ((pcfgPer || {}).cur || {})[k];
      if (!cur || ![3, 1, 0].includes(n)) continue;
      const sent = ptasks.some(x => x.kind === k && x.period === cur && exact(x.teacher, g.name) && ["review", "approved", "published"].includes(String(x.status || "")));
      if (!sent) items.push("📝 " + plnTitle(k) + " لم تُرسل بعد، وموعدها " + whenAr(n) + " (" + dd + ")");
    }
    for (const d of subs) {
      const n = inDays(d.date);
      if (![0, 1].includes(n)) continue;
      for (const it of (d.items || [])) if (exact(it.subName || it.sub, g.name))
        items.push("⏱️ حصة انتظار مسندة إليك " + whenAr(n) + ": الحصة " + ((+it.p || 0) + 1) + (it.s ? " • " + it.s : "") + (it.sec ? " (" + it.sec + ")" : ""));
    }
    if (!items.length) continue;
    const shown = [...new Set(items)].slice(0, 6);
    await notifyUsers(env, {
      key: "assttea:" + nName(g.name) + ":" + today,
      title: "⏰ المساعد الذكي يذكّرك: " + (shown.length === 1 ? "موعد يحتاج انتباهك" : shown.length + " مواعيد ومهام تحتاج انتباهك"),
      body: shown.join(" • ") + (items.length > shown.length ? " • وأخرى في المنصة" : ""),
      url: "#ntf", kind: "task", imp: "high", by: "المساعد الذكي", exp: addD(today, 3)
    }, { keys: [...new Set(g.keys)] }).catch(() => {});
  }
  /* ---- owner-only daily problem report: what needs Mohamed's attention, from data the
     server can actually see. Nothing is sent on a clean day (least annoying). ---- */
  const owner = people[0];
  if (owner.keys.length) {
    const issues = [];
    const newReq = reqs.filter(x => x.status === "جديد").length;
    if (newReq) issues.push("📥 " + newReq + " طلب تسجيل جديد بانتظار المعالجة");
    const famWait = fam.filter(x => { const l = (x.thread || []).slice(-1)[0]; return l && l.from === "fam"; }).length;
    if (famWait) issues.push("✉️ " + famWait + " رسالة ولي أمر بانتظار الرد");
    const plnReview = ptasks.filter(x => x.status === "review").length;
    if (plnReview) issues.push("📝 " + plnReview + " خطة/مهمة بانتظار الاعتماد");
    const noCoach = comps.filter(c => c.name && c.published !== false && !String(c.coach || "").trim() && ((inDays(c.regClose) ?? -1) >= 0 || (inDays(c.compDate) ?? -1) >= 0));
    if (noCoach.length) issues.push("🏆 مسابقات قادمة بلا مسؤول مسجل: " + noCoach.slice(0, 3).map(c => "«" + c.name + "»").join("، ") + (noCoach.length > 3 ? " وغيرها" : ""));
    const ctlLate = ctasks.filter(t => t.title && t.status !== "done" && (inDays(t.due) ?? 0) < 0).length;
    if (ctlLate) issues.push("🗂️ " + ctlLate + " مهمة كنترول متأخرة غير مكتملة");
    const plnLate = ptasks.filter(x => x.title && !["approved", "done", "published"].includes(String(x.status || "")) && (inDays(x.due) ?? 0) < 0).length;
    if (plnLate) issues.push("🧩 " + plnLate + " مهمة مسندة متأخرة غير مكتملة");
    const cvLate = visits.filter(v => v.pub && v.status !== "cancelled" && inDays(v.date) !== null && inDays(v.date) < 0 && !(v.report && ["submitted", "approved"].includes(v.report.state))).length;
    if (cvLate) issues.push("👁️ " + cvLate + " زيارة صفية مضت بلا تقرير مرفوع");
    const compPast = comps.filter(c => c.name && c.published !== false && (inDays(c.compDate) ?? 0) < 0);
    if (compPast.length) issues.push("📅 مسابقات مضى موعدها وما تزال منشورة: " + compPast.slice(0, 3).map(c => "«" + c.name + "»").join("، ") + (compPast.length > 3 ? " وغيرها" : ""));
    const annPast = anns.filter(a => !a.sealed && (a.status === "pub" || a.published) && a.end && inDays(a.end) !== null && inDays(a.end) < 0).length;
    if (annPast) issues.push("📣 " + annPast + " إعلان منشور انتهى تاريخه");
    if (issues.length) {
      const shown = issues.slice(0, 6);
      await notifyUsers(env, {
        key: "asstprob:owner:" + today,
        title: "🛠️ بوبو: تقرير مشاكل المنصة اليوم (" + issues.length + ")",
        body: shown.join(" • ") + (issues.length > shown.length ? " • وأخرى في المنصة" : ""),
        url: "#ntf", kind: "task", imp: "high", by: "بوبو", exp: addD(today, 3)
      }, { keys: owner.keys }).catch(() => {});
    }
  }
}

async function runQueue(env) {
  await calendarDigest(env).catch(() => {});
  await cvDaily(env).catch(() => {});
  await ntfSweep(env).catch(() => {});
  await gbNudge(env).catch(() => {});
  await exDaily(env).catch(() => {});
  await exArchDaily(env).catch(() => {});
  await ssLateDaily(env).catch(() => {});
  await wpPubDue(env).catch(() => {});
  await plnDue(env).catch(() => {});
  await plnLateDaily(env).catch(() => {});
  await asstDaily(env).catch(() => {});
  const rows = JSON.parse(await exRaw(env, "col=eq.ntflog&data->>state=eq.scheduled&select=id,data"));
  for (const r of rows) { const d = r.data || {}; if (d.state !== "scheduled" || !d.at || Date.parse(d.at) > Date.now()) continue;
    await upsert(env, [{ id: r.id, col: "ntflog", data: { ...d, state: "sending" }, updated_at: new Date().toISOString() }]);
    await notifyUsers(env, { key: "q:" + r.id, title: d.title, body: d.body, url: d.url, kind: d.kind || "admin", imp: d.imp, by: d.by, createdAt: d.createdAt, exp: d.exp || "", logId: r.id.split("/")[1] }, d.to || {}); }
}
let lastQueue = 0;
async function handlePush(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const b = await req.json().catch(() => ({}));
  if (p === "/api/push/key") return json({ key: (await vapid(env)).pub });
  const rk = u.tok && u.tok.id; if (!rk) return bad("signin", 403);
  if (p === "/api/push/sub") {
    const sub = b.sub; if (!sub || !/^https:\/\//.test(sub.endpoint || "") || !sub.keys || !sub.keys.p256dh) return bad("bad sub");
    const id = "push/" + (await sha256hex(sub.endpoint)).slice(0, 40);
    await srvSet(env, id, { sub, rk, role: u.tok.r, on: true, mute: Array.isArray(b.mute) ? b.mute.slice(0, 10) : [], ua: String(req.headers.get("user-agent") || "").slice(0, 120), at: new Date().toISOString() });
    if (b.test) await notifyUsers(env, { title: "✅ تم تفعيل الإشعارات", body: "ستصلك تنبيهات المدرسة على هذا الجهاز.", url: "#ntf", kind: "info", log: false }, { keys: [rk] });
    return json({ ok: true });
  }
  if (p === "/api/push/unsub") { if (b.endpoint) await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("srv/push/" + (await sha256hex(b.endpoint)).slice(0, 40))}`, { method: "DELETE" }); return json({ ok: true }); }
  if (p === "/api/push/send") {
    if (u.level < LV.admin) return bad("forbidden", 403);
    const to = b.to || {}; const id = "ntflog/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = { title: String(b.title || "").slice(0, 120), body: String(b.body || "").slice(0, 600), url: b.url || "#ntf", imp: ["normal", "high", "urgent"].includes(b.imp) ? b.imp : "normal", kind: b.kind || "admin", to, by: u.tok.n || "الإدارة", createdAt: new Date().toISOString(), exp: /^\d{4}-\d{2}-\d{2}$/.test(b.exp || "") ? b.exp : "" };
    if (!rec.title) return bad("title");
    if (b.at && Date.parse(b.at) > Date.now() + 60e3) { await upsert(env, [{ id, col: "ntflog", data: { ...rec, at: b.at, state: "scheduled", n: (await resolveTo(env, to)).size }, updated_at: rec.createdAt }]); return json({ ok: true, scheduled: true }); }
    const res = await notifyUsers(env, { key: "now:" + id, ...rec, logId: id.split("/")[1] }, to);
    return json({ ok: true, ...res });
  }
  if (p === "/api/push/count") { if (u.level < LV.admin) return bad("forbidden", 403); return json({ n: (await resolveTo(env, b.to || {})).size }); }
  return bad("not found", 404);
}
const SW_JS = `self.addEventListener("install",e=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",e=>{let d={};try{d=e.data.json();}catch(x){d={title:"مدارس الأندلس",body:e.data&&e.data.text()};}
e.waitUntil(self.registration.showNotification(d.title||"مدارس الأندلس",{body:d.body||"",icon:"/icon-192.png?v=3",badge:"/icon-192.png?v=3",dir:"rtl",lang:"ar",tag:d.tag||d.id,renotify:false,requireInteraction:d.imp==="urgent",data:{url:d.url||"/"}}));});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.url)||"/",self.location.origin).href.replace(/\\/(#|$)/,"/$1");
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(L=>{for(const c of L){if(c.url.startsWith(self.location.origin)){c.focus();c.navigate?c.navigate(u):0;return;}}return self.clients.openWindow(u);}));});`;
const MANIFEST = "{\"id\": \"/\", \"name\": \"المرحلة المتوسطة – مدارس الأندلس الأهلية\", \"short_name\": \"المرحلة المتوسطة\", \"description\": \"منصة المرحلة المتوسطة بمدارس الأندلس الأهلية: دخول المعلمين والطلاب وأولياء الأمور وإدارة المنصة\", \"start_url\": \"/?app=1#login\", \"scope\": \"/\", \"display\": \"standalone\", \"display_override\": [\"standalone\", \"minimal-ui\"], \"orientation\": \"any\", \"dir\": \"rtl\", \"lang\": \"ar\", \"background_color\": \"#ffffff\", \"theme_color\": \"#fbfaf6\", \"categories\": [\"education\"], \"icons\": [{\"src\": \"/icon-192.png?v=3\", \"sizes\": \"192x192\", \"type\": \"image/png\", \"purpose\": \"any\"}, {\"src\": \"/icon-512.png?v=3\", \"sizes\": \"512x512\", \"type\": \"image/png\", \"purpose\": \"any\"}, {\"src\": \"/icon-maskable.png?v=3\", \"sizes\": \"512x512\", \"type\": \"image/png\", \"purpose\": \"maskable\"}], \"shortcuts\": [{\"name\": \"دخول المعلم\", \"short_name\": \"المعلم\", \"url\": \"/?app=1&as=staff#login\", \"icons\": [{\"src\": \"/icon-192.png?v=3\", \"sizes\": \"192x192\"}]}, {\"name\": \"دخول الطالب وولي الأمر\", \"short_name\": \"الطالب\", \"url\": \"/?app=1&as=fam#login\", \"icons\": [{\"src\": \"/icon-192.png?v=3\", \"sizes\": \"192x192\"}]}, {\"name\": \"دخول مدير المنصة\", \"short_name\": \"الإدارة\", \"url\": \"/?app=1#admin\", \"icons\": [{\"src\": \"/icon-192.png?v=3\", \"sizes\": \"192x192\"}]}]}";
const APP_ICONS = { "/icon-192.png": "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAMAAABlApw1AAADAFBMVEVHcEzH4fLd1OnU0OTW0uXf1OnwyM/i0+TR2e7Sz+Tb2OnX2Ou/4/PY1e2/4/PZ1e300NjunYbtjWPrjX58jOZ1m+RlfORwgeV6nOOIkeX2+P37+/329/wXNH73+f359/zu0N76+f349/z49frt0d/09/zx0Nz4+f3z7PX8/f7v0N307vfianPZ1Ozs0eHb0+zn8fn18Pjz0Nnb7Pfw4/Dk0ujf0+vy6fPq0eLS1e7h0ury9vzX6/fv4O7s8/rt2+ny0Nru9PvX1O3z9Pv29fvT6fbe7fjz8vnq8vrd0+vu3evm0ubt6/fn5fTs1OPV1O30+Pzh7/j28vnu3uzx5vLs4O/o0eTx7vfo3fDw9PvQ1e7d3vLq2evr3O3n2e3n6Pbt2Ofr6PXs4vLp7vnx8Pnt7vjd4vPL5/XL1+/P6PXk8Pnn4fLi2+/u8frq1+gqaMAnPprw9vvq8PmRVKvd1u3m6/jr1eXq6/fH5vTC5PMwtNrd2u/w8vri5/YsasLn1uri4vPv5vTm7vnw6fX09vvx5fDs5fQustiQU6ni3/Hf5fXX4PPj5PTb5vbi2O3R5PTO1u/u1+Tj6vfX6Pbx6/bX5PXY2/Df6vfj1ezM4PP38vjK5PTR4PPT2/H5+/3j7PhZK47K2/HG4/OAibXP2/FYKoy94/K9v9pVZ596PextSerUUYvHTpngVX3kXXTPyuBKXZeSP9WGPOK7SqedQsnI1+9NaeMhPYXmZW3nbmdiVOinRb2xSLKhpcdZXuYlRqF0gbJjMI/27fDpdWC5y+i8qMxgb6T04ududaRBeOC1icDheYPqfFt3y+V+Q5vuusDoo6tHu9wvSYyZZrI+dsYnU6p1nNBgkM+Klb6sstIiXLbnjZaVWqwtqNRew+GSsd2mvuLDuMttOJVOgcnsg1TOttqN0uk6UpK9mMqKS6Kmd7ualLMzZ7EleL+r3e4qkcqBqdZYfrQ9Xp3SwdOLQoegUI7EXYDYZXiqUoPm2dqd1+tsjMKOWausAMsAvLpHcEwsfbhmAAABAHRSTlMAzsNgSHb9CBUvjKd63+rx2Kn64MCt9eegkv////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AiW2GCAAAMdhJREFUeNq1fWlAVFe2LjEO0bSdTnff4UkpoUoslWjEAZU4hkoQFUUcQFFQFKIi2qJIFIkiJYMoisEJFQdU7OnCvf18dr++XJVG8WE7z4lxvI4xxqiZ+8dba+2199nnVCGY7ru2Bago61vf9629zzn7nPLxaSheafryT1q9+tJLm2dgvDvjXYh+HD0g3uvxHseo90ZBbBu1bdsyOZZpLxppa7fB4MiEsSITBkfSiiSK2NjXWjd5tVWzl5u+4vN3RsufvPTBBx+8//77WvYy/x4U1txnbps5c+aymfjBa6RBaBjWZoowI8AoSCqILVjfpFnLvzd7yp8QcPUp/x6m6ov8Z46C7Jdh9ss4+25eABCEtLS1aWYIkgfmoCA2dn3s+vX4at3qx2H4yU8XfqDyp/q/a+Tfz6P6o2bK6LasG8Yy/jxVxbKpZgwIQyOBMCQxhFjQEcZ6itbNXjj9l3+6cKGp/Fr9e5jVI9LfpmcvUu/WLbVb6tTUVHjRkChgGBiQiUyDhZUrlgodUfZiEISXXyj9pi8trCd/S/lH6cXvZsQQSBtflpiqhWIhPi1eIVi5cuWKFUtNJACCDILQ9MXSt+pnhkyf1a/UM3OUOf0hkL23ITFoXIj018IrM14gWLmCECxNWhrLANYLBPPXv/NOk8ZBaNFqoZf8Vfcx1OOt+pS9igEihgxIgRiSMkTjZGo6cAC/0hECooiXTkASlgIESUFGbEZGhrDCO61aNJz/Ky/tWbjHa/3fNddfz99Ue8wcB0cKDsg+JVUOpaZ0VlI8jrXAQgTkDwiWrkQONCcLCBnvdGnS4MTQ8qd7Gqy/oX6zdoZw7hCDOfvBgwfjK2VwigqJQIBIn5qOLAAIDKEk5kDoSFAAENZ3WZ/RZX3rBlrqT/aI/Bda69/PS/1N1U+VdR8shzlSFAqDh8RUQgAY0tKRA0IQITkgBLGxCsL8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", "/icon-512.png": "iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAMAAADDpiTIAAADAFBMVEVHcEzP2O3X1unO2/DR0ufV0uV0kN644fHmfYPVzODZ2Ovtl3/0z9gXNH71+P38/P74+Pz59vvu0N72+P3w0N37+/30+Pz6+Pvja3QsasLs0eDw9fsqY8Ty0Nr7+v3t0N/f0uuRVavT1e3d0+vx0Nv28vnv4u/q0eLZ1Oz49frW1O35+Pzs8/rv8PnR1e7j5fTp8vru3Ort2ugvtNnx5PDb0+zv8vrn8fnX6vf07PXx5vLv4O3y9/z29/vi7/nl0ufu9Pvc7fjk6Pbv6vb07vf00Nju3uzs0+Lz9Pvt1+bn6/j5+v3Q6PX18fjn4fLq2uvy8vonPpve4vPj0uno6fb09vzm7vnk8Pnr4PDf7vjr4vLs8Pnu5vT29PrT6vZZK47f5fXO1e7K1/Du7fjy6/Xr6/fo5fTn2e3Z7Pfr3e3u4/Ho0eTj4fL6+fzy8Pn39vvt1eTz6fTn0eXO1/Ds5fTw7ff29vva2O/q7vjq1+j17/fi1uzq1eXo3e/b3PDp8Pnj7Pje3fHM6PXP4/S/4/Ph3fDa4fPZ5fXf2e/j2e7k3fDX0+zG5vTs6PXi0uvJ5vXn1ur4+v3U5/Xx6PTy6PLf6vfD5PPQ3fLU4vTb6fbV3/Pu0eDM4PPL2/L49PnL5PTe1e0wtdrH4/PT2/Ho1eiPUqnkZG/W2O8eYr7kW3bobGmOS6N/O+qJPd/pdGHfVH+TQNQlZ8DWUYm3wN/MT5NAc8hWKY3ETZ2kRMB1QOycQsopsdjqfFusR7e8S6ZrkNK0Sa8kPoUnOphPYZtVgsyFkLtuSOrKyuNnT+masN5UYuVNaeMutNpbW+ZFceHhXWeEoNisstOFRKEROIfshFRhVedhcqU9UI+ldLodrdYeXbV6h7QjS6RmNpD15+M9et8jVqsLMIHok5u4lMjtr7Q5utxufa1RJoxQv9/Ir9Z3PJebocWM0unwxsbWxOGl2e2Da4tuyuVxsd/UsrDJXXs2c7wih8atUYI4PoMpm9CpjZ0XSJYiMpSeT5bfzshHcEyXyW5KAAABAHRSTlMAlhPYLE7m+/54uMnZ//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8Aso/dLgAA7SRJREFUeNrUfWlwVVXWNrZtgdan3nQawtAiSDPEgIyiAS5KQAzEAI0EmaJMSQATLgi5hHkeFZV5+JiVoZpfVAr/8COlYlFUWSVglQIqRQMqKMNLv6KvPdW31trT2vvsc+4NQ/f77Z2bgcFE1rOe9axn7XNOnTr3fv32gQfvu+++hx66//779+xctGjRS4te0uvVl15l61ncek0Qm1YvsfUa3mv4BrnFgo897b0Adk96Dx+HLhiKr6HwquX2rjz90ttaoyPWYLFpLVNbr/3777//oYcegn+wBx/4bZ3/z9dvfvvAfQ/d/9Y7i96BsL+F7yj6PP6h0X/Wjr4I/pZevTbAhw0y4mYtwIj3XDCctgp6Txl73EMFBOjTdJdGwFAr8nlu+OFtQx68yT0a34/Oo3cb/AgYrRFgUDB42ULY85YtHDx49LJlgxcCGObtv/+h+x747W/+vwz+bx986P53YL1F8RfBD8Y/FAEm+hT/LQSALcMx/hsw+3tt4AiA6G+ALeI/vKdYEH0R8lfElhQwdOgrbFOcrZcKexQP9M9j0d+QZ1hgA+U/wmF0Hu2UHDDY5QACAQQfl3g/7/6HHvzt/2/B3/gWRP4tRMAiE/1a5b9aMvb0Jsm/13An+0XQF8iXZoBXZMa/ouIulsrvtFd/REB/thEDmg8WSBbIMzygPhutdgAKNgYGEwMIDsAFkV9Gb/O2Igpw7///BQQy+G9h8N9ahNvkPwY/JP+fDcl/rPwbiP5l7vca7uY+bWR+EX2xZO472f6KJ7qBX+tP6OhPr6H0kVWDBf37cwzk6YKQh2DAJZAAJWC04oFwDnBZQDMBRHyhyH6EwLytM+bthw9P/K8HwQP31X3rLRn+tyD0kP/vvONP/1etBUH35j/XfZD3duqT0hve0wo8FX2IvMx1+dJfWpF+BqP/jPzMXlXi1R8x0F98EB8XyMj3F0ggKOSpwC9YIHlAvt9AKMgLKwacASQOQAEgCyxcqHhAVoGt+PYefnjivgf+1+Y+RB+TfyPLf6v+c/3/ajD/TfZPYMpfUb/I/l6B7Cfl13PBAp35r9h5L+L+ijf5PUtGfqgM+VCNgP7EAfSegq+rAbzL669YQGNhg4KAqQLRSkAWAcUBAALJAcuIA4gB9ov9xH2//d8Y/ftV7GX437Hzv/bVn6Iv2X9DL0/2SwZQip+UnrPcuD9DO2o9M3S+/BNVNhz6sw1IQAhQ8AUQ+vfPCzSEo/MUF4wWJSGIAXstRAwIDiA5sFDLwHlbF743T+Jg/4wZ8+7/34UBiP7GjW9t1PFX8i88/181GHCq/wRf/kvht8HO/eFY94er3H9F6X3J/Jj1z8CGmL6iIm/v+Sn2UHpJGPS3UEBcIEqA5IK8BcQEmgLEe4o8Y4H2sKO1oNiIgHmEALa2zsBNLDAD7IL/NXrgN/fV3biRRV/k/yIhAaLL/7OvhmV/L8b+VP6d/BepL3L/FXrracq+WM+ojDcLPofIztcv9T64IPZVGP8qXhiqjE7EooAviYI8BYT+/ReY8DurPRlEhIH24TpgsOAA0RIs1DJgmQGCRMCMJ+77zf+K7F8is5/nv63+HQREVP9nreyX4p+yX1d/yf09yesT3B9g/2fEVrlOsWe57Qs3/vLQ+Tr551cBAqrwvasRqqx6IFlAKgGzTT+ga4DY7dur4Lf3cgBqAXw3b/BCVAHIAQtNOyBUAJaB/fvx9R+vBBR+zH9e/4n/30md/w77W/kvsh+Un8x+rv169jSl/5WeOvdZ9J+x8l6u+c/Mr8UaKnFRhZ9UDVVbN4qKCSQI+g9ZoHRhHpCAxECQBQgDyALtQ5UACYFlyhYADrA6QljUE84gEpjxn4XAA9Dyi/jz/KcCQApgJ2OAtL0/2/Xf4Nd+kP+vGOXX04o+z3sR+aEQ+2c6zDc75arinw9FJqjCZYoAqoKq/roWDBmaNzRPBH/IAs4CTA9qDlAYENFvjwwwmvO/fI8cgGvewnlMC7ynegFkAeSB/Q/9p/rC3zy0ccmSJRt99T9U/6fu/XnsA9J/uLH8XukZyP1nPFmPCz50wBd8ql61XoCIoVQVBBMILFSJDoFIoKq/WnmkCeED6oEgC0Dy54n8b4/lQHw2OMgD2A9IDli4cNk8Z+1HCpiBFAAgeOg/ogUerLsRq/8Sb/1/K3X3z/kfs7+XW/192r8n1X69nNx/5hXKfJP8POvDdgQHVPl2lUKAUAQQfYx91QJ0iTD/FQMscHmgPbFAe7FpSSnQHljAbQelEvRxgFSBmgPg7ckH//3sD43fEnpDAcD5P6L+R7B/0Pkb7mh/EfvhxvYLJP9QO/chus/IHcj7WiDBRoXGAC2IPUEBq8EQ3Jj1QwwVSAQsCOqA0UIIKA7woABJQHAAYWBZkAJmoCVAHDBjxv0P/JvZn8g/qP+1AWTqf4T6f9WOP6/+Uv31sjt/Y/s6uS+Un4aAiDohwBPptvLjyJQ7nAuqZB1Af6CK9AApAcIBkEBesCfQLNDesADVAYEAux9UOsDiAM0CM2gTC0gA7P/31oEH66rklx2A5f948n/RqxH1f0Kg+lP55+FnrB+S/Wx16NBBvGRe08cO9qtt27bz246E3WEk7uCar1/eyqDWUMUDyAT9h0oeGCpIwPSG/W03QCiB9lIEtBefEwe05whQ5iAiYNlCNh/SQCAVIN7/G+vAA/dj+i+JzP9FaeS/kn48/mbka2e/fHOzX+f+K1bmGwYI5L61EQEUbvwooTCf4SHAByMDPKCrwVCBg/6CCYZA1IcMGeJlAcYBCgbQCxAHtPeygIcD5mkOkCVgf5v9bf5NdeA+Hf6NdgcQ3f+H5r9/7mdnP6v9r0QIf8p7Hnux4GPbDm1TrZH0IkQgEhQ2HE6w9IDhARQBUg9W9ZfugGSAIV4M5Ckd2F6KgcECB4PLoRSUGwgsHKx0APUCC3X4FQr2y24A37WZcd+9d34w/TUAnPx/pxb133Pqi6l/S/zxAhDQ/bbifyaY/ZTrHfQL4jxSvijmLPJqjxSv+d6qACwwkjFBlcFBf1UN5BqCG9sCHf8hpgq0JwRIFLSXEDBKsFyjIMABthKQS3HAk/ffY1/ogboy/unX/4j8n2B7fx7fX3Z90vJ/JbT267pv6jyttunkvocH3PT3cgHpAaYFEAIMAVUCBdgWiIoQnA0ILSgKweDR7cvdXmChmQ1IENg6YMY8BQLkgDZIAm8+cE/HPksC+b/x9uu/5f354y87/1dU/Htafq+p/MG630FmPqwO9JYmEmwuaBuBgCrcvBIYBBhXqP+Q/kOi+gHBArIhLDc6sJw2BZ9xALiDrg6YoUkASwBwwP777i39b2QCgMf/rbTyP6T7j87/noH857n/DMt9nfkdapf3kWhIxQWGB3gtsNYQUoQOB7RnUkCJQSEGNAMsZWJAomCerxdglWDGjBX3qgw8SPQv3d9A/gfm/77898U/LP955+/JfhN9XveN4vNw//O027JXV7Zx6a9Gtm3n6gJv+KvUZtEvCSiBPKkFiAuGBGuAEYSDzVYMYPkBCz29AAMAcUCbJ9988F55PzL+7gTwHU0AKfP/Wbf7mxDN/j35rN+O/jMm9zuYuu9n+uedr7t27Spe6jO12vIX0wQjnx8ZSQU2BjQLMBzAK28Ivg3xdQOaBOBdOZaB9lILAgvo/NdqcGEoBxAKnmxz912h39wvo7/krcAEQIQ/zfx/NdT96RWY+nnY35v9uucTed8hkPXO7kov75YoaKvxIfgggglADPh4gKvBIZIHpDuMCBiiKMDiAJn95YoDZDvAOCBwSsDmgCcFB8xoc/9v7kX3xyDgOQFWi/y36/8E5fz38hh/Vv67ld9aPs53KsDzMs72x+e9KLAXoaDrSHjrGkEEthYoURioGqK6QrVCSUCqwXJCQbnWgoO5FhRSgBCwQoHAUgEz3gQE3FUh8Nu6jP6XBCaAvvN/tcv/DXTq187+BW7192R/B1b3rexPI++f98U+AgcjxW7rgqBKvKocFuhfMrTE3w8MoVcIByALlEM/UK51wEKqAtwPsHzBFZwD2pj9xG/vdvcf6gDdjfrv+P7DNfeb/DfRfyaY/Z7cf17hoLbLwoZnRYmBqgALlJRQ9JEF8C0NEihHFBALyH5QtgJGBRg1uCJMCd5NR0DHnwbAb3k6gMAJwDTyvxc79+1R/4734639HXyVP5D3KqbWauLbXekVzQXtYI9UfGBH3t8TDLWaQfpA+T/E7QUYApABRmsOgI0ssFSaAs5sYMWMhSEccLcQ8GB0/isFmG7/PyF99f9KT1/jH539utfzLBFn+TFqdTU7QheM9OqBKkcLIAdUlUAtGCKkwBCbBfBVqooBbwgAAbAG00uwwEJ3rdBKcAXgQIOAoo/r7swHH1zC4//WkmAHkGb+u+6f1/vvqd0fO/4CAyz3vcrPyn0Z80DGN9Ev/3reRkATir6DgnZdpSDsGqgADgcAAoZKFgAUDBkitQBG32UBqwpA/AMcsNDCgNQCvAasoPjPMyzw4F2M/0Y5A1gSzP+06/+EZycEp39e7+8Vb/ZH1v6w3Gdxrf3qKl4i7B4e8LUFVY4WQA4QS7uCjAQEBQRJoFxyAPGA8gUXWkJgHnLACtQBJAVW2DqA1h0j4IElZr3lyX/dAaSs/xNencDrvyf/9Xn/1No/kP1u7ntr/O0hQO/AEnoglAfsfrCKOKBEdoMpOWCwUgHty81kYKmM/FL3jIA4I6QgwHRAmwfupv5fEjwBYE2AovKf4p+q/psDP578T539jsK78zWII8EPAokETzdg1wHNASX9+4dwQPs8lwHaSxVAOmApjQYW2t3APNQBRAEr5okasAu20QEz7kwJ6v7fGEA8//EEcMj1fz79Hz37N+f9rex/pVbZz3M/wPo99Mve+fRydxP9crnAijzjgXbhLFCivEHkgBJTBfKMElQckMcQILbRgeXaDWAcMAOqAGX/Cs4BGgNv/vauxF+PAK1rAEIFQCD/09H/iv1f8bB/aPZT1O3cT7F69OiBr3x65evP5EuuJvSyESBREMIBoAfatYv2BBQLlDAOyBMUUKomxKWWH4COIAZfdANLqRi4rcBS1AHaECQE7JrRZpcUAW3uwBH6Td0ldbkC2BjmAPjy/6WI/t90/71s9f/KgsjeP5D9obnPsl5sK+9F3GkV0ZZYYFshgO9Bfh5op3eQBcZZLKDjzxDAPQHJAaUWB5QzDihfWq4YYLDhgBXA/wtJBBIDrNA1QGLgducCv7mfCUB9Ctg9A8Tv/7LIf/4/vf4/cN43LP9DK394zjfp4SyIehG9ithn6vMeRflFAgV82TwwqImfBxwScDhAk0CJrQOQBkqlDnC6QdyDpRAoX4gYAA6wWGDFwoVSA6yQlQApYEWbGbtEEdjV7DYRcD/L/43uGaB3PB1AtAOcOv/9c78O1tTXk/1UAdzcd+p8j/wmVr7rL2Twe7BXvkCA2oIIFB8MQh4YhAwwiPOAYQFAQDvDAzYHCBYYUoIv0AIcAaWpOEAzQDkJgKVKBSAAaAsdoBCA+Q9E8DRRwNMP3e7pXy4B3Py37wHmbQAs/z+N/A+Z+oYp/+fDs7+Hqfcm60Xw7ZeMu/7KXYQAJQocJgAMdPUpwnbtLB6oqhpnIQCUoFgOBwAKhggOKPVwgOoF6P3Ccu4JIQUgAlbgmiE0AG5Mf4AAgGDXfXdmAGwMesCR+e93AGuR/wH171T/QO1vEpL7AeJXeS8Zn/N/YPWQCFBMkJ9vdAEJAmCAfI4CrQXacS1Q1a6KgQAjD7awwwGoA0qpGxQcUNo+wAHtMfbEAD4OUCpAbaEEVyg/qPaGEDYAdQP57zgAi6IbgKj8T6/6p9H3p6z6QdK/nWUQoHFAmnDQIJsH2mkOUCwwDt4o/ONsHYBa0GaBIUPylBIgBJRyDpCDAcEBC8kaXsoQMG+h5ABZA3ahENwFkd/V5umnb6MZtAWgcwr4HUTAnkXvkAuwM7L+p8x/n/cfmv0dAtU/rO67mW+Sn5f+9NDQI7/IYQHTH6Ak6MowENACEgVV40wdwCoAg6ESuRkLtB9SOkSygIh+KeMAvZADlpYjBxAClko/aAUpAc0AKwwDIACerqUQvG/JkrquAHjLUgDWPUBfWuSLf2D+H6z/5uRX8Ly/k/4dgrXf5/MEFX+P2kY8kgk8rcEgWG4vwFgAKUDowHF2PzgESMAgIE9QwBDigPZi6yog3rQjAKfEAAhLNQcsRR2ACoB0wIwV1AmSEEAVgFLw6Rb33bYACJwCD3YAt1v/fbNfX/63Dar/sOwPK/t2/t/egsawh10LgAOIBagSDHJYoF07wQDtDAeIN8EBJR4OKCVPoH1QCZYrFpCdAL4HBCwUW9QA4gCuAwQKMPywdz1YKwHAPeCNAQtQecA6/xel5P/Q+j/cud7Lk/9W9J/3135v9O9GznMd4OMBbA8GCRYYZHGAXoIDCAOaB4gCqsgV1kKglGigFDmgtFTJgAGwtQ5gpWDw0vLBggIECyzVfQDEftcK2QgQB5AIePrp9GUAFwAb3VMge3xngLQDqO//d3v5b6n/yN4/svYX2bnfoIfT6d/uihuHIIiAoBZop1mgnXSGx5VIBJTIOmBzgGQAcgWIA0otDhB2gFEB5ZoBlkovYIVWgZIDQAOugPTfRRyQtgy4j+f/ksB1gPI2QDtdC/DVl6Ku//Ne+xG44Neb/6b4G9fHrf0hud+g6B6sHr6uoInNAjYHEAuMG9muShcCwwFcBxANlJISRBIgGigtJxzYQlB4AeVL5VJTAQEBPB60YpewhHdBO/A0qoCnn27R7L7aCIC6HgXAJsDvRDqAIef/wvPf5/2H9f4s/j7dzzNfbDt8DWjfYS0I8sAgUgNdtRZoZ2GAOGCc4YASowQdHTCEWKC0NM8wQCmbC0oSoPwnBGgOIBaYJyGwgukAYAHciIEH0iwAdSPy370GMKQDcK//Dc//QP33n/jyaf8o5ReMc4O7EXv4z8RDewKpBUxLwDmAhEA7QQDjxvHBgIWAUnyVkgwQJKAcAaYBBhs1yDhgKTUC1BCqGrCLOKDNrqd37Xoa1uz707aA/fm/R3YAe/zPAAl2AMETAKnrf2Tvn1L5s9wvopcV+7uEAYsH8h0eGKQ6gnZBLdhOcEAJgSCUA4gChCVEwcf3A3T8JQiWqr2U/AClA1YIJUA6cAWJQIj/DMQAVIKn0+kEfuut/y4BRDoAEdf/B87+vhKV/x0C+Z+q9iMCGjTAyBeZ2DeQr9pogky52S+EdQYuAgQLDApyAKpB8gUh/CVAAhIBVWQI2p4gxH4IRF5RAJWCAUwHDC5X0ZccoKuAMgNWoArQMgARQCt1J/DQkrreDsDkv3wQROr8D54ATF3/I+b+z3urv1yY8z1Y3W9QFL6LIn4nFA2G+JNBHnC1AGeBAALGYe63KxlXMq7EXwVQCNJ4GN8EArAZLC/lKtCoAIYA0IFGAQAEoAZg+LEGPC0Q8FBaCrCuMwPY6HqA76RT/58Nzf9w/R+S/YH899V+Gf0GTlR1/qfeOucz2U7FAcGOYJAlBdo5C9UgkkCJqgLkCbnTwVLsBvIEAkplN1jumMKCAwwClooqME/pwF0zSAlIBhAckOqQqHcGoK4Epw5gjzwFuDPyDCBzgIP5P5z7/ynzn1X/58Oz39lF0RwQtTHoulrEWdYnpReQ1F8lvVpAcYDqCW0OGCc4YFwJqgFXB5QYBsDhcCmpQVEDkAMsCmAqwEKAzQFyPa054P7UCrBuIP6BFuCd8BngXc5/z8zfzX3i/gYy9xs4eZ/qxaoCVwg6/eU783IQkTQocFjAYCDgCbTDbgBQMFIqAL3sblAwgOoG5HCo3F5L+QIIrGBrF8oAIQTphRzQ4ukHa+EBswqw5y2jACD7d6Z0ACa4DuDwgAIMz/80qn949ve4vay3t8RDpuR+oQHilP+CA8z21IEmjANsBJAMABbA6LejKjCOhd8oASwBCgPaEAIWCHBAuVUHVixdwTAgPOFdIvaKA9r8Nr1TQBs9CkCcAXgn3AF69tXQK8CHRxBARP4/7+397ezvEaj19ipyPqqvQrWB4QDDAAENYKoD7GTQFRikV1AJAAyAAcaNZNE3atDqBdRSZkB5+3AVIBGg1rwVs2eIZmCGrgJPt2gRpQOtUyDOOZA974gZ0B7ffQDDHCB+719P/vdML//DtP/dq/suH8QkB1Cg4/Eimf/wueaAeIAFAv2AqQKDrCogOACj73CA7QgQA5RKOwAZQOygDljqZ4BdFH3RCTyNU0GJgIih0H1L/Pyv6v/OkOcABc8ApJgABut/RO//fJMw9u8hou6v7zz/fZxQxFgAXpnOfyEz07QAGPZMJ/GLNCqUFki6JDBIFQJRB0z80Rek6QCiYJzDACVMCZaSK8hZoBwLgYWAAAkoGlB2ABKARAFqgBbhJwP4dQB2BdizR58C2OnJf58DEHIFaPr1P9T599f+O8768I0cEFfv4uIz3PGgFsiPw/a4Qu2QAwZxDKAOGOfnANYLSg5ozziAuYHlTh/AOGCp1oHSDRAqoMUuqAFP/yYtBeCYgCL+O33XAYZ2AOEnACPqf2j592i/okCu3/bKbAA530DvzMy44ACGAWtbbBCXHIAsEK4E+FxAIICUwDhXBWgK8HFA+1JkgAFWFbBAgLG3hOAKSQCiH0QVcF8oAQSnAG8ZD0DMAHZ6K8DaFA5gyPnf9PM/QvsXRbg/YZ1fAxlZjHVRpvnKzf64eUkKKLKoIBknPQAfJQvAu+BsQLKAnwNgcwwMsXxhzQHykNiAUmcsnIIDWmgGQA5oQfvpFm/+JuU5QFcBYPSZA/CS3QGsDTwDMOwOAKnyP8z7l9fzyfA3cGv/beW/zPhM/cp0Ps8kDlAvFwNFEgcy/+OkBYgE8pMhHDCoa4ADBAlUlYxzZcBqzQHCEyRLEKtAKSCg1OKAcuIAjgCrGdylPWGhA1q0aPFgOAF4zwEKBbAHT4GkUAD/hvxPo/Y3sPWdQkgRz/8GLP9T8YDiAqYHrJUUW3WESccXNBwwiHEAxp84gDQAUwElqwUBrNYHRNQq5zpAM8AqhwMsFTB7F+OAFkoFeCngQZ7/7hhQZP9OPgVOMQPw5v/w2tV/b/VvwKJei4VHw5sUFal6z7M8vRWnV5wJQS4IVbcolECyKIwDbD9AIEBUAlsKrBYQKGXdoKAArAJ2+gsKWBWsAiuNI6gpoAUxgJcC6oadA9hDHsAe+SQA3IsXRZ8BeDYk/4en1/+77l9I/hc16GG5OZHdoPB5sbtnWd/AUn1FoS+hAvSOx10dIF9yw+JVIDUHjHM4gE8FLBGI0cdtA2BV+SqXA1YuFeGfrToBCQHiAFie44EPhp0D2sieBbDTzf/UHUD4CeDbqf8NhOffo5Y1H87xxYeOHTv6eTR4nSpfm/wP8kDcqQmgBQgBYSQwedAgLwdUIQOMC3DAEMYBigIABaVW+PFt6apVqywEsGaAiwDSgS1aNHvQcy2wP/83vqM8gJ3viB5gp+MBvpRiBhjmAKTK/wD/R9b+CERkNojnF80/cfjQ0eomcUSAyfoGmVF4kNHWu8higVAtgGoAOSDp44DJg9pN9iHAiv5qzQGrSy0VoN2AAQEGWOX3A2crL2AFVwEtAn7wb6MOAr7z1k4K/zseAnhJdQAWAXji717/W+v638DU/9ouSPyxh88eOHt0WWZ+Ue3T34uGuGepzkB6Akk/B1jh1yrAxgBAYDXTgRoFA0QdGFA+YAAHwSp8cRWwkliAysBKQgFbWANa/Db0boDsXhD6WkDyAHa+I/J/8aJF3ueA+GcA1jN/6TnfzAFMM/+bhPb+gXr/SFHA34Ganx+vOn7owK0DB04saJBflJm6CsR9EXd3IP9vgwPGtbN1wDijA2QNWK0ZQJ4VLwcEtKfwD7B7gVW0jQrQGlCzgHQCkAMejLgbhCGAjcYDsKYAAQnguQtEOvn/THT978HqfwNe/2vp8cWbxMcebXSoEbxVIwBuO/+ZBlCvkJWUy88Bkyen4oDVxAKruR1AEBhAGBgAg+EB7RkHrFqFhQCjrzGwEhlgpegFIPazGQNA/N++360AvimQ8gCw/u/UPUDQA0o5A1bP/K5d/vdIv/6H+7sNcMqTX1R9AOLf6NCBmu1FRY/wwNKygx2Dbf5ALLMWLMA4wOkG0tQBGgOrcYsKsLrUsoOxBrQXKmCA0YEUfx39pStXah0w23CAKABCBfw24mpgSwIYE/Ad5xDAS2F3AvHnv+e+344AsOu/0/3fVu7ThitDlp8gADRqdOBEE46AeLK4uDiZjLs4iDEUWHjw9wFeDoi7HDDIxwHjbA4Y53QCq1cPsTigvWSAAQMABlQFBhgOWKV6gZX0DlWAEAGzVfRnGxVwX9AECJwCEB7AHlkBFqmTQJYHsDa8Arj3APRMAG83/4O1X74C0YcNVwocPyzi3+jA4eomj5gikJQfAQaJZCKuIm/tuHhh1OFjrbRAkrOA7QcAAiZHMYDgAGUJlzqLzgcOMJ4gicBVGgGrqABwO3gl9wJoX7fPAtcNmoDSA3iHeQA7X/KfArMIIHgTAO0A2g6Qe/ozWP+N91/L+s/7u0eKirqeONtIrkNHR4NUf0Qlc3HHKefWF2LkY7E4YCCZSCRE3GPylck+Eh8YLZAuByQ9HNBVI2AcvRsXdIQ0ByANMBCITgC27AUGiFZQYmAVqwIrlQhYiVVgtt0JPBA2CHY9gD1+BfAqnwL6OoDhfgfgLuV/GrVfufyPFG06ekAB4ECj42gGSAAUvlCv4YVL1/7YfX1uITBAMp5Q288FcrtcEKkD/BxAOkBxQKXhgN4GA6uBA1ZT8FfDtsyAAWIyKAvAABP7VUIJrFSdoCwCu0wV0G7Qff45ELsdwB6SAHuYB/iSrQDWRswAhgcJoGeUAxhW/2VIe9S68puBXoO2ugJQEdiE1/NALsezY4/V+2xfQ1j16l269EKXWS2Li+MoC3YkxIpJHoi5XEDqkDCQFgckfRwwebKtBHEwWAmTod62HyA4oHQIwwBRgGgENAUMIBGgGABrAEYfXyuFE6C9gGaEgWbN2vzGuhqkrkcBbBQzgJ14PyCR/y9ZHsBLzp0gGQKcM4ALPA6gHf9g/vtmf6G1/xFf7lMVgIo/2hAAdQJbM/NJ3RVnXvvss4YN9332GcCgXr0LFy5dujYllyKcQFUQdyuA0gNBLgibCwQ5IN9UAcMAle0sGYgI6M17AYcDSASIGlCuECA1gNgrV1EfuFJ0gswLmE06sBlxwAP+s4BKAKgOcA/l/zuS/RdF5/8E8wT4aAc4mP/e+t+glvU/6PCAM9Sj+hYDAEDgeD4YdhDF4thj+4gAYO1DGHzWsB6C4IUpXWbFIeyCAvTKZB9JM+CLtGEsbQ4YFMUB7WQZqIRKoLwArALAARh/WwoOIBDgwuBrCAgaWCoRILwAAAIwwGzLC2jBbxdwf4gLSAoAzgHv1Bvjv0jfDRghsNZ/CsA9BWzPAF0HQM//o9y/HkHP/5Hwyq+qAI6Bahod4gA4cHQszvaRATrVUwBQOEA2ABRc+7/n1hfHiQNijAEcLcA3rlhAA0TogMlcCYIKqBThryyxVYBBwGon/lIFcgZQSgD9gJWriAOkCqAaMFvuZqQDtBf0G68C3LNnj1YA+hzgYlUAXgq5E6zbAnivAQ0bANxZ/fe7uw2aZG5tZBEAIKBmARzzzYT45l5q6CAAqIBWw4YXrs1yOSC4Mm0E+H0hRwg4HDDZpYBKSwdIJeggQHUC5bIOrEIkiPDLDyQCRPrTR+IA3ge83ew3RgLIp8IvcT0ArAA7aQpAMwDreSDIAGufXetMgSf4KkDgDIC8/4/dAYj5/+3Wf2vGxyvASBgDOAC4dbwr9IJYuac0/KyhZ322D3bDa4XxeMJifcP+JvJJg4CY4YB0dADngMp2SgdwDhAaABlg9RCXAcrRDOIq0OKAlWITBMgMWkk1AEEA71sgBzR7ICABzMWAlP+aAGQPYHkAL621pwBpeIDP+K8BuAv1P3S6AzeIGXv00KFGDgKObqKzHsnM9Rf2NQxZ+z6r91gsGU/FALF4UukBDxMkLR2QdBiAKGCy6QelCkQKGCdlIBUCQoCXAbARACQMWEWlYBVfS0X8iQRmy05gF9MBzbQIuH+J/xyQVAB7mAJYZOU/HwJ7FQA7BeQ5A+DL/yZh9b9BVP136j5vAYsyjx9w49/owKETeYCAWCJWfK3eZ2EIaPjZpTjKAF/UaUG0Ia+T8fxkUA2E6IBkfjFyQD7TATL+QAGV4zQHVKrwaxXgdgIDJAsoDgAMWPHXDCB7AcUA9L7ZbNAAzR5yJYCpAHuEApBTIJIAi3X417KTwH4FMDxEAYQ5gPb8t9b1P3y2CxWgrXEBWSNwqBpO8GUmYvEuFyIAcCE3Hktkhue/yXOJB/Ge6UHbFZYUUOxQgPGElRQcRxzQm6sAsWw3QCjBAaoXMEKQZCCL/wohArQZOLtZM2wGf2vdFnSjNQdUU4Cd7+x8x3QAi20GsJ8G2MvvAYTPAG8n/wP131/79anuQdVHD3gAAJ0AqYDMlpdEDfjJficAUO9aMcjAzFimj/lx5psfL548fVhlvDieDPQFITogyXUAToVIBwgZoGuA1AGKAeRkmKJv1QGMvHKDUAc6+a8QsHI2blqiD2iGTkAzKQICEmAPvGEFEApAnQQzPQB1AGutc0BMAGwIngLoGe0AMQLQ8//a1f/QVZQ5ssYTfzEWbEB2/gv19kVRQCzhiT+uZHE+JHzv6xdPn744PY6fx7UWAHRIfpDOUJJxQDLYCRgEVI6rFAgAT3j1uN69e1sMMMSnAxQDEAbKrRqAQkAWgJU0FBQMgEBABnj7PnlXoPCTwHveUR4gqwBMAdgewBbvEChyBuDP/x5u/jcIm/tlhtd/UgBFW4+e9QPgcHV+rAgyddaliBpQb0oSO8FMlwWSyWJ4P7nZlYunD546dfB6YXGxxxuAqEOP4OkFUAcUOxygegGXA3qXaAZwlWCp6ANKU6oADL7mAMECkP/NpAgI3hFoIymAPSL9d7omgLoWLHAOeIJjAdg9gGMBRk4A0q7/5oqeR2Dm88gjDgJ6ZD5//NahRn4EHF0GV4FDI3BtX3gj0PBSYSwRXxOo/Pi+d9kViP7B5s337r04Im5pRd0TSDXA+gBPLzBZ9QKVwhKSGEAR0Lu36gOUAnAYwOEABwQY/6WqDGgVgAhABtjV7GmjAc0dwTbuQQ34jjwHsNN4AC8xD2At9wB0/k8I3AmoZ9gMoK1VASIdQKv+897f5D5GXziFj3AeALdnw9GQ+ONYcCTcCSAR63ShYTgC6nVZA7m+Ru+YPO81efr1ixB5XM33Hrw4DHne7ga1R+D1A4qNJwjBH2QYYFxlpekExjmdgGKA1RYD4MkQ6gRXoRcwwKsDVigdYPoApIDf8FvDm+uB94g7woj8990NZq11EnDChC1aAmwI8QCcM0DWHcCev736n6nr/yMaIT0AGYYGHmlQNLbRgUZhCDi6ASgA6PzavtAiAGZQMkZeELFAAibG+fnwmn3xdPPmBw9C9GHtPXhlkM8vUIhwvADFAcUMAYoDSAhWIghgA/sjBfTWFCAdYU0CI5w+AN+tCiDAMABNBGQRAATsEirwAVcBYAvIFIBkgMUMAWupAvinABtsBRA6A+AdwG3Vf57/PeINhte9cWNCA/T+exgNENtwolEYA+DRkDVFOBPuHiEDG17oEstOqPwXWm8EVP7mB09R8HEdPHgdrADEh5P/ggOSQgskDAcUSzfARoCIv2kEkQV6l/g7wel8IlCq4r9K7JD4z1a9gGgDiAEeNE0AVwBvSQVAPeAifUcoaQKI+BsbiHmAG8KmgFEzQO8EoEeaZ36w/Bc9Eu9Q9+bl3Zdv3njnlQb4Cw1oZA8VYOzh8Pg3OjESABDLjs261DACAS+syTY9fyxRORu4/5SJPgKg+exYvtcxRAQkpBYABLgyIMgBciBAHDCuN/YCtLQOFCpgtWGAUp3/yg2wleDKVdwOkslPixBwn24CDAPsIRfoHe0CiB7AeibIWn4vgGe5B7DBUgDmFIDzDIC0HYDU9R+i36Bo+NVvzxzpfOTMmctX33qlCZ7XekRc1Xf8rA2AW7wNGEuTfLD6Xgh3A/d9dimZiK2Riq649+wrp63o70UNeHpuolhUioRm/oStA2KSA0wvCByQ39LWgYoFNAf0prkwVIHVfjdoxACrBgyI5IDZpgLIGiDagPut+JMHICuA4n+xFlsKEN6c+wHSSYDhUR5g1BmAWp7/V/X/kUfgz7VdcvnTI0c6d+585MiR3d9evtHz+R4CM0Xbaw4cCpcA/dcUZa5ZsyYRWx/pBv4RjgZRES8cdf10c1J+Kvj4CXx1cXrozEDrAHHiUK9isBGKWS+gEYBeAACgEt71plYAVUBvIwICnYBBwCoxE7BkwEp6x+qABMHbiIBmdHWA4wLs2cN6AK0AFrkMYHsAvbgC6OWZAobNAFLlf6r6D9d8Zz579TKGfzftI2eOfHv56sYembEGTeAwcKPQdejw8a6xIqzsiVjLS1Eq4BKcEUuuiSWbgeWzF4Rfc2cdbH5lMhgDMuKCBxKxpMUBkgESJv4Ufu4FcAYQnUAltYIlpAN7SwYQnYDWAFAFRng4IFwFGAYgFfC0vCTECADBAHIKAE1gcA64di0k/1rnblDQCPSasKFX8FkAPSMsAM8MME3vTzq/DXo8kvlM3Zudz3y626xPj5zpfPlq3VdBC46sORsKgLNHl8NMFwgA5H3mueiBACTwXHD8mp8KRp8A0AxCGjo1FIggNWBzACIgv2W+TQGyG0QGqBQIoPAjAkwjCK/pRgSw+AsOCBpCXgxADZjd7LeqC3R6gD36LKiYAuyUCFj7qukBVAXYggywAcJPLsAG6yBomh6gtwNIVf+x5+8x4epuDH9ntuGrM2d236zb8/mxR0N7QLCCYRq0RgAgkYh0A1+gpv/Uqeb+dar5AK0BE+aVFDogYXNAUmCgGHVAsXEDJptOYHKl4oBK4QiL+Nut4HTFAa4KWOVhAM9MAGNPKvABuirUJoC3RPT3YP6rHsBcDYgE8OratT4PwHc3yFAPIOUZgBT5j71/UYe6iv0//RRenSn68NYZNMGRy1drGkUogGo4FbhGIiDzWmQnePH0XlP5A2vv6dWx4nhk/ksdkCAOSDAOKFazQVMFsBeorBQMUCnmgoSA3quthQiYLlhggNMJrBow13EDuQYw621AwYOiC5RHwbD+0xwoqAAWv8QYgCuALUoBbEAFsMHpAHQF6OAogJT5XxR23Y/s/fEWsa/e/NZUf7E/hY0fQQx82vkQk4C3nGngiaHQKUp3LxbLvfSZHwF/bvjTPw+C1RMafhCCFytjxYlg1IUOSHAOSCQ1AoqFDiAVUBjkgErJAcgAkgN0HyBE4GqlAkdYHLDK6QRWWhgwFaAZvrAPvM+5K6CsAFT/QQGgCDA94FpkADoHyuLPGEDn/wJ2N6BwD9BzBiDN+v8IVPgONy5/egZz/lNYSgBAL0Bfwa8f+fXAgUO4GnnPA+AgQDFAIvaCzwrY1/CnX/75z4P+0m8AgBow+uCQRoS49si4AcWoAvKtPmCy0oECBL3HUfxxWQwwXSvBEcoRZhwgV1lABzISQAi8TAAQc4A9qgVkHoDqAtU5gJfWSgXwqsMAZAK5zwPxdQBRFSDd+g/OX1Hm8+9g77+bZ73YgIDOuHYf+fkALh8CDjU6uglNIIw+7kTs3IVg/H+C8EP0YUXEv/nB09eLIbJB1kcdkKDMT8iX5gDVCRYbR9DqBDgHVGInuBrjX7K6t46+koHTUQiOCDJA+LkAVgHebjb7PvCBzFlQ0QO+9Y6YAu0UPQBzgdeKHsA9CQj9/4QNlglsXQzs6QDa+maA6dZ/cPvjDXreuHzmiKr5tDrr16fIAp13/4rRh40Y8AyCYg0kAaxZkxPLKbwWOB0K3K9WFAOcOj0ikfLwsEaF0AEJiQAwAwACLR0/cLJBgOgEestO0BYBWgmOcPJ/wFwNgTLlBvplwNsvP0RGIJwF2rNkj/QADQPslGcBX1IMYHoAk/9b2N1ANjjPg/YpgNAZQLr1H/K/x/Pv3Nytqv+nlgYwWgAJ4BBxwNmzDg3cOnAYRsFxkf8FawpiOdlrztluICX/qVNpIODU6T7CBMiUZ8J0xOMJlfdSC9gcUKzcAKcTgBIwmdWASlIBwAGrezP+BwZg8Y9wAiwzGKO/Uuf/7LfffvshNAIx/K4CIAbAHmCx9gClAuBHQUkBbMFJ8IZeG3r5TwL7OoDnQ2ZAKe7/I7u/zJ5o/RzBfIdM1/Vfc4H49NdDCIDzX3/9J9hfnz9rQaCmqgBMoAK1Y4mC3At28v/wzWuvfQPrh1PRAIDDAIUJ4QLhjQIzU+oAcdUhqwKaA6xOoNIgYJycCNgqoHT6alkBQAmOgK3Tn96vwk5gLr2V2VXAagQAAHU3LpEKQDCA6AF26vwnF3CxbgHF1UDKA9yi54Bbhm8wDLDAOQmuFUA6M4CisPN/wvt75Pm6N1X17xyS/wgAVADnv/7TR2L96evzuhLcwjEAhKogJqJfsCYnkZM0A4FfKPwffP/BB99//8Fr3/wQqQJAAxYnkvqssO0HxBUDGB2Q0BxQLLbmABb/drwG9K4UfnAJ44DpohEUfeAIhwPmQvhD5wEGAcgAs5EBZA+wxFSAnXskAcg7Qi1WBKB6AEUAWwQBWGPA1OcAbtMDzBQ4SC66jOHfjXW+s5307HOsAGfPQ/j/JBZ8cv6s6grP1gyFeBUUUPzxfUEOdILKDfzl4KkfXvvgg9fk+v41JIFQEwA1IF0ZEEu07fUKLwJeDaAZwOKAlvmFHAGVsCdXGg5QFMBlQOlqiv+I6dIPHsFrgOkDiADKHDfAEMC79+OBMKUAeA/AGMCcBKP4WyeBCAE4BdrQi3kATg+YzikAz/X/zvl/wf8NGnS4uvuI3fMHNwDj10MQ/j/x9RGSgB4DxFX2i/exxI5Lkv4h/SH8CgAfIBZ+CAfAqYtz46QBE72uXr655Pk4qwKGAxLMFzBuQDHvBJwaUMkQEGQAUgGoAyj+rgpABhDsL3Sgvw8gFXAdAKDmQHv02ikXKgDF/2tx0xzAviGISwA9RQGIUgBhHWBRWv1/z5udj8h8N/2/s7ACsPRXJPD1WXmnqK0QnQJrZeXA0TCkgD//dIqlP0EAvvohAgDCBYzHr4IsvVw30hJIMBWQSPBe0FYBSAFGBVRWGgrgMmC6dALpbcQILQHmij6AQaDMTwDgAzSrIzuAjXYPsNMwgDGBAwxAHgD1AegBbAieBPV5AJEeYOAu8K7/36BBkxu70f7RHcCnzhwAX507/3roazv8AgEEgLPHGwBVQ9QFCPB9LCcnliQ38M8Nf/jeij+VgW/CKGDvqSvY7RdlJidcPgP2482e8PgAzvraAeA8EPADRQ3gnSDjgN6gA3AizBkAVABqgOnTRQ0YIHrBEUYIrpo7d64qAivn+maCb5MXXEdNgvYYCti501SAl5QEEAxgFOAW6gG2KAbQCnDB8LQ8AHMdgIl/5N1e1fz/kfgrVy/vPnPk087K+/v0U4cJsD38+eyfguujP52lClBdEHcIAFRAouAFUQK++d6N/2sfgBIM0wDXcRAQTzS5+i30pUe+vdrEdzEZd4esTgAZoFgIwfxCPhS0VEBlCANIMwBqwAikAIr/MOoDEAKAAeIA8gPLVnkQMPvl2XVk9PdYGnCnYYDFygVcS4sYwO0BtpAHsEErgAU93XOA6XkAgXv/PSKe/2yd/n8k3uStm5e/xdMfnUO1wBEPASAAzh8CF/jEBvAAAwDIyll/CQ+I//JaEACAgIMhTeDpZuT3xZ8BAgDknfl2USJRZEc+kYjZ26MCBAcU+lVAb9y9bS9gOu7p0gxABKAfzBgAioAaCc3lDDCbXSUECHi7jvSBlzAFYCoAXg4iGGDtS4IBnB5gC02BuAJc0HNBKgXQNkQBFPnu8auf2qWP+kJF6NDrxuXdR+gUkMx5zgGAgF8P/ckLAKgBBxqNjRWtCQCgICcj9hi4gT/98NoHQQBgDdjrdwHKxKnfJd+eQeo5cuTmK7Gi2qoA2Qu2NDXAaQQABHCxoFUDdBXQKsBmAKwByAAIA4OAMqcNUAywxPQAe/awCrBYMoCO/6v6HMAW1QMIDei6gNEegD//3foPd3iEk91Ej0VF+hQonfvu0fOtq5fPiH5Q8sCnUgPQGOCsDwCwgAGOLgATqMADgAK4VvzPP33zgQcAH7zmnwiBC9AbOr+iWNurnY+ICcTuG4OS+jKRBNMCSYsDhA4odjoBhwG0CkAGKCEOYI2ARACUARV/zQBzyQxQXlBAAygGAAqos1F1gcEeYJG6L/Ri6QFQD6A1oDIBtvDrwX0KkDGAPAfYpImrARp4879B/oDZpUVU//HOXkVJedwfhkGZDZ7ZeAMcIcIAiQFsCiQjBHtALQIONTqe75EABADoBP/8k48AYPk7wVN74TQQaMDYhG8p/ngu8fI7sWQqL8DmgGKBgEKmAirFe1sFlPQusXXgdKEDqQlABIyQHKBRILxA2CvhrcxjBCADbNzI5gA7xXYUwFopAbgCEACQZ4GZC6gUgIWA+Wl7AFb9b3f94sWL15utKh0n7/EtnuGKmhAxEO91A06DwzFAyQKf7hZB2P3r2RAAfHT2wOGtBTFPBSiAPiB2rt6ff/neIwFe81oBcECw+cXeMbgqMLOo7pEz8psfOXO1bcJcKZawPAC2pRtUrGoAqIBBXAVwI0BqgKAKIAZgCJAcoBiAFqkA75XCwACoAfgcaA+vAIuFBJA9wFrZA6y1XEB5EqSX7gEXhFwMGOUBFHk9gKKiQXAGey8cxjh98cr1ldN7T84nVSCe+QTNIXzapANUAhj8qKZAuIOdfz0QCoBGNSMLGnjij71gbNYFAEAoA+y1qz8cCj59ZRTeLSYee/VmZ8kA2AncKIrHo+cBmgHkXFCqgMJCuxN0KKCkd2+XAaYTA6AILHUYAIUgSUACAsa/TIuA2WWWBrAngdEMYFzALVtoFkiDIKsHCF4LND/qHJB/BgBKL79oHMVfXoF1+vSV66sq8+FuHJkgCZLJTLzfK5zrbzsBj4UeEf4fTYM/DS0Bf/rT2aPVRWsyvfEHMyj7Wj1/CQgywN5TzS9eHzaZrN+igrpHdPw7dz5zeUJS9oIJO+oOAySsTkD0AbYONAyAQgCuGA8wAB0MmT5CrAHEAcNoHDBg7lzGALjLNANg/FfOfnc2McDGjawH3Gn5gOKeEGt1E2hOg27ZsmWLuS3gBtkDLBje03UBOzguMPcAmkR7AAQAlW0H8XKM06eRC2ZXyht9022AURBOWALjQSMGPv30yK+Nvg4BQE1VwAXURaACKMAvAr//xr4W6BQk//VhyZyceCwHMND26hkGgCOdb7Z1ZwIJN/8DKqBYXCZQGEIBvYkDKlfbJEAcMAIbARF+qQJFJyCFIFEAVYCyspVlkgdCGcDJf+EDr5UVAPN/LesBiAE2bBju9AAOA8yvxRSA3wM4v6jdxYPi2ovm8iJMmNA3P30RQNBi7mq8rAeuAMPnPMfWtF1y9SZi4FOpB3f/+vU/fPH/+sBxuGxMBry+3toLiF0KawP3WtGH8A+KFdANhEBRJuFsqok/mgFLZBFIRG3OAcXFQS+g0poH+FWAOBYwXThBpUoFCA2gOGBVmWCAuUoFvGsmAm/XYYNgFn9AwOKdqgdcLCXAWnk50Notz0oCkPeEEEcBNigFEHotgP9usEUhM0B4/OL10wHpRWRwEJigRe+4uRUYAOEZ6AnIG6A68O15HwA++hruDBOL1S8IblwVWRUvXPjFzwDNFQiRiK73hvjRMTCQjon481c78/iDK3G5V6IovP5zDSAQoCkgSgXIVtBWAauFH0wiYMQAWwQIIUgkIGoA5D8sNhPWDMAVYEABsPhLBiAfmPKf+0AhHoCtANpGegBFbAYAeq/k4inBAJb4kuviarzHT2yNBEGsR4eXrl7ufEROiX/21ADoAo/jOZCC+iG7IpZ97SePEwgSQH/v01dWji8W13rgiQI8BjD88hkxg9RF4MiNtkQBiSgWkMv0AfnFEP5CrxOg3UAIv+aA6bITLEUEjFBlQAdfMsAqwwFlSgmCCkANQE4gEcDGjS4DwFqsNYCM/1qI/lreA2zhLvCC4emfA+iRygOgNiC/wRVZejkM9opAnGp+ZRAAYI042ZeJR3xjzw/HwyJ0VHj3LQ8FfH1rbEFRQX2ItXqp94IDKrJgIPBLoAZ88P0PoutH4Te9MIYNA0Q/B6tGLJ6Tf+PbM7s5AQACdte1/UBrDmBpAFsFFA4qLPQTgIi/cIMsCYAEMF0SwIARUgVKFMxVfmAZRl8yAIKAMcAexgC2C/ASswHtHuBZ3QOABJAIWCAZYChngPm16gEcN7goP7PF6b0y9nstFNCnp6dnJunuHXi+f01mHE95NphQ9+rN3WfOfPrtr+f/8ZFLADAGWJMZqx/OABn1118ITIM+ACMYBUhzqPwjEgUxLP0QfbEhzs9YCkB2Ajd7JSUHpFYBlhdQaDigcnK0CpDzABwHqT5ghBSBw+YOIwYYIKIvGADnwpoBZksG2GOJAJb/dEHAYu0Ci6Wir84C8R5geNAFdK8Gt58HqhRA2AwQJgCVV/YebG5fjK3ijy4c3qBvjVk4M4T3i65ehisGjvz6tXUgAODwdaPqZCxHVgDBATYbVFRkJYACvvmemwEffPANHgmCDqQZ5n5SNhGU/wVoAiwKEAB+vPp8cCwY7AEUB0gGKI5WASL+nAOmEwRGCB04QFgBI4wEUEVg1VxK/pWSBhAB7yIC3kUNsGdjoAegsyDEAACBxWv1JPDZZ1UXKM4DQ/3fIhXAhpCzgHYPEH4OgD3/U58Dhuf9rWp+0BEBDAUXp8N93kT+0wvrANiEsR5wxei30AmcFycC0QDC8IMJNLR+UbgCgJ2TBadD/wydgITAB6gIv8Fm9OL11cWxnKTkfp3/cHXBM3REqfOnKvri3ZnLG+Gq8kS0DlAqMCGnwsUti6kPKPSeC/L3AdNLR5UKBEwfoWSgZoBVQgMoBhD0X8acIJgFsEHATuYB7DQVwBCAVIBbtjw7gWnA4anmAIwBHA+gR5F7FThf8fwG4y6anN/r9gPNm8EdnNY4KxPfGnR49Qa0hT9//Q8EAMT/Hx+fqDl6YhkeAGRZr97rX6moqCg4d6nehYs/KAR8D+eCUfhVJuDqAWMh5MhXrChn0bdH7B5ADIWOXH6FdQIJvw+oKaBYqwAQAZYOnBxAAO8EtBuoVaBUAcOEF6hEAFSBMokAyH5c7xIBzBYi0K0AiyQDSB9wLXMB1ooSIBWgOg24AZI/2AOkoQCKfA6AOgUCD2Mvut78lCUA2SdwGgee8LKGQYBO+MGtAfDE9/Ov1r367a8/n4WD4V+fP3pyTNWGzQvw9+sXRO6Kipz1587lvnmy+WvfiHPhkPxlk8kpjufkFNgbKkD8Bp5QF7FnncDuI51vdKArhFP3AYYBoA+AGqAYoI+fA2QfMAreZPxLNQMgBIYhAogBtBsIx0EIA0oFEgOUCQawfECjAGQFoPqvGEBrwC0TTBdo5kALPD3AfB8D9NASoCjiWgAgczgGsPr0wcAIVuIAbs82OxazKKBAuPxYCCBiw0EQdv4Z1q91Y5jh0LXVT7nADMD/Sux68x9gofCbXlFQAGU7xzc+iMcm3BQ28G5HBMBMYEnQD/TmPzUC0gsoxj5A60CbAFwGGAUImC4xMALjL50gwQDDmAYgO2iVLAACBe8KGWiVAKsGUAFYrAlAxZ9cIOkCbEEPYIPpARYEeoD50QzQI/RaIImA/Mx2V3QN2NvcrgNQA67EUQXGWP7TloowBk3B1cvfwl1jmsD9vcA3KiioX2DpvvrOV9gJVGRlZSWKEy3hfjDg+M2FyGP0wfLRzM8YIBa/8e2nYg6hKcCMBTskY5nhHMC0YLHkgJbIASn7AMEBo7ACSA4YYeYBhIC5Iv7DqA+YK/qAMrmoCGD+lyEC6vDTwHoOgDbgYnkWaDFXANoFgCog5oBsDhAYA6TRA0Q8+Z1u9PZIfPbpU96TGNQIXBwUi2W6+S+W1AMNOiy5+lYP+IoSuH4aqwKFQE6soLjZlevjW+ag25eT450dwH81XnTzDJ1Ks0TAbjkUgrFgMvzaAD8FYB8Q5gUYDhA1YNQodS5sxHTBAPpsIGcAKQNW8RKADFAmGEB3gdwFggogGWAtWwiALaILlPVf3hVgA54GXWDmAEPT6wGKQj0A9tzfi6ec9N/Lrsu7XpwZtxQARwEgAFg/3iTGar/RfcHFXSHI75zCGL53o88YAJ4X8A6eBVSJv7uzZQh2vioAkEoDJOw+YFBhij6gtx4JKQTQTHi6YYBhQgMoDKzCPoB0oGgDZ5et5AzgqQCL1fUgi19yegApAcVJgA0uAzgnQeanYoDws8Dy/FccZeBeTw8g18XJa+K+/FcLjFoI55q0Ut9BQw50hTFv5derKNbk6u7OpgLYMuDI5RvxeNLrBXhlgNKBgwwF9PG5geZo2ChYKAJKJ6lGQCCAJMAAWQMUAeCaq8YBkPxls99VDCAh4GhAaQNZ+b8c9rNWDyBPAwEDLHCuCFY9gO+pQP78Rw+gyL4SpEGyaMBFNoplHLCXKGBujO71pHOfoUBmM3gDgbofzQGSB6Du29NC3gHCxnuL9IQxgLg2QfcBCgdwkcDw4nhIH5BwNYCYCbZEBigmBihkM8HJbgVQNQA0AG1yAkYICIiJIHGAjj/m/1yMP9lBswkCxADv+jQAKYBFUgMsdgnAaMANuHrJOcCC4Fkwqwdoy+cAPdgc0K8B9NMfGuQ3uH5wryX+7UOZcAe+TG/+q1imWfo9aNCa0Z//4CrH6357RN6hyCJ/Opl65kZgJGh0QCgDiD7A8gICGkB7QaNkDZjECIDsQJcBRB9gdCCJAIDBu3VCfOBQBsDwqx5ggrwiRDOApQAYAzzPGCCgALwaINPUgAazT4ffoGnv6d5gzhYE67/b39c6+kYPeBAgNEC84Jmb7JoE1QhIJHx6eVFOUSwW3gNYy/QBwAGFTAVU9rFngoYBoA+QHCAKgKUChw0LcoBqAmT+Uw2o41MAL+kewEgAPgfaQj0A3RjO7gGGWveFtSuATwEUhT0F2jz9Ae4EXHml+UGnBrAvZ8N9XH35fztRD0eDlwFiBa9+e4SuTtrtMACdC7raNpYIPRfo6wM0BwziCAhMA2CNYhpg1KjpuhNQ+T9sgFABjAHKqASIJWrAuxD/EAaAChDCAFtk/IkBtmAN0AwgNOBQ1gM8E9EDFBV5NUDgCdBwJ+AGLQQA9nowsHfvlUo0gyLyv/6d579XB8C3fZ5cwN0OC1ANENcI4ZGR0HlAkANoTS4ubMni36fSywBSBaAXRACYZJzAEcNwi/znCDAakCCAQhA0AGeAPYr+8argxewoiIi+viYUAUA9gL4znDwKNDTiNHjgNHBRke9psIHnAMXzM3uf3rvXm/9UA1rAzV5D6v/dyn8vB6zJrFh0me5Ipq5JsY8E3HwmpyiWvgZIsE6QRIBmAKgBfTx9gBIBo0axGqDdYIcByiQE1HpXhF8ywJ6gC6B8QKsJXG4YAHsAnf9mEjiUXEDmAtSiB2A4yLTuBt8g/zqbCe4NXJ5bEI9F5f8dMX8EB8Qys26c+VS7QLstCQAEcKMI7hyCE6ScdPI/WzOA0wf0idQAoywNIBEgGMCrAfBcmJwGSQbYGPQBsQmA6Ns2oGKALbIECAbQZwH4aWCPC9SW3ROmiYx/UY8wBeA8CbAovvr0qebhF+hPj9HF3lb87+7yIQAc6Gdunvl0d3ASKCoADANl/EOuEPRxgJ4JWxTAGUCudcwNlCKAMYDwAQIqwNjBoP8MAzhngbgPuNauAdgEKB/YwwAL1BxgqIx/agYo8t0TqIHzDLB4fNBFfipIHwxjnWDt6/+jsMXH+vKz2nEAdJ83LssxkOJ/YwrRgZBkjkKAhwMSafQBhaICmBrAGWCUir7VB2D+j5AMAMG3VaCeCKAEUBogcBqACGDxYjYJpvCvJQ/oWU0AvSQBwCR4uHKB7OsB5tv3BLB7gKLQ+h94EmhRZn6z06eCbqD86uDFydZR/3Qcn0fvnANisR436fLkT3+FdaTz7t32kbBFcAFoDs6QLA5gijAnWAWSkgFa5jMvoA8pQY8KRAoYZUQAHg00FIAqULhBRgWUcRFAMoAA4GOAxX4GMAhwewC6LHwo6wFoEhg+B2QVwHMawHkOYFE8/6L7mA5x/z4xEFjJAZCq/j8asmvJAXBnoQnoAsLBowNw96mff6XbVhoAXMUTgTkxxgFpqADDAC05B/j6gFGyC5A6wGKAYekwwLtUBPBQqKsB5QUBNAlezCdBsgIIF0BMAtR5YHY9AMV/vlsBggxAMS8qSutZoMnY9ebsOR14bcAPP8BZjR9OUVW4MqggEatF/6+j/ih7n4oVHATECvCeIBD/n89+jUdODjT6+chudhagLljUOWqF3C8wJ7QPyG9ZyN2gPn1cEQAaYN3q1etUF+B0gmgEDKNXsA9UBEA+EDHAdqwB22wEIAAW+7pAhQCR/4IBsAQgA7zSUzPAfH0WIFQB6C4woAECzwGFGzAMuKhKPoUfDuvQgc1v8LzewdOjNACi6/+jKXeanmBFQWbBK5fPfAv3ovpaHTk/2who4FvRAh65OSHGGSBBvUAqBshOGAYYJL2APqIP6KM4wNSAUbitPnCSywDDIhig7F3VBWx07gsgNIDqAV9SEmCtvCJIMcAGz1kAiP/QkB7AYQDMfZH/EXMAhoD863Q8GKMP2f/N93RaE+/kCDfwOtj8Ol6lk04HoDP+USv/rV+J9gPrKxcwvvHbM7/e+vof8vA53IEKbkL2M6gBYIUjR+pSBZD5L3RATkAH5LgISCgvsGXLlpYfPDlAAcwLZE6A1gAi+ngybJjlBTIJUKY0wHY7/1UPQAywmE+Ctqx9VvuAnAFIAy4Yivk/9BnFAM+EagDeA3g0gOc5wBD/2Gp6aAPW/VPffPC9fd0mHA9WFBBV/x9Nc0frADlmhjGAc+kB3obu7AGkARgDDE80SeQwDQAckKhdH2AxgLcPWKcYQPQBkywfAFUgaYBhPgYQCEAvmBlBOv8NA5i1/Fl4e9YwwBZ5FmADkwDkAw418ffeGEwpALHS6AHo6XvF8ckwEDgo4/+Be+Vu82YFyVh0/j9q8j98aT2QaiawpkHFIoy/e+XRWbxB8c+/dr76PDxFRlw7mKPyPyf12cBs7QSACNB+cB80AmT8x1tdgNMGcCcABYCYCM2dG+SAd8tWAgPINnBP6GmgxdYkAETgFlkErB4A4q8ZQJ4GnC81gKUBXQaIzn85C4Tow13VM5N9rl0Qt+4/+IN78SbczvfUlUIqAeH1/9Fa7hQcsCaWf+PM+Y/cS48+Ok+3Jz/Q6MR7g+I43qGbiGoN4OgAnwZIePsAFIGKAcZ7NcCo6bYTOCzEC5zL8r+MRODG7RT/bY4EcDQgHgcEG1hTgLg/OGmADdoHHEoEMFTEf/58c2fICAbwnAewyB/+DTMzE3+8dKFeQ7p9/z89V2/DpZunX8aBUHj/71T7R/VH+yumBaI5IFbw0s2fffegOCvuUH/46InqZXjzySS5gVIHuH1ATpACirUIkAgQZrChAI2AdbBZHzB9+iimAYQKsCWA6wSIXlAwwDbLB1L5bxgAe4AtawUDTHAYoOeGBdQDDGWTgA4hDGCfBSjycEAmmwPiE7mhBTz32KULDT/7bJ94gMM333sAABRAVkBY/X/0NnYkB8QKbsB1R77rz+khBYfgdbimemwVZD5eRq44wFUCIfMAiwFm6T6gD1WA8VoCCA6wGWA6nwW4E0EvAwTmADsFA7xka8C1y5kRKDQgMcAC6gLo5oBDh0oCcFwAz71BiywNEHISBCbBDeK5Xa5B9MXzfP4JNQBu5Oy5gcv331zES4TS6PtTr2gdoBggfvXnf3iuPwcdiE8oEc+lOnD0+Nj++SK27kwgbBqQnW0zQKFkAOUEjB9vakBvVgOkFziC1QC5QueBZAUJAGzfs811ASQDqOgrF2C5xwdc4DCAiv/8tvNND2DPgovIByiK0gCQ/w0Kc39/qR49vEnexx0A4Lt/xwcf/HD6epyOf9ai/psqUEsOgDsLx5dc/vkj/71IFQAAAYcO3aqpHt0ObidfjMEN9gI54RPBlkoFFso+QDJA5XgzD4pgAK4Bhrn5bzHAdkMB2xQBYA+4eDPSv3YBnqVhsO4CNugTwQsEA/QU8RcugNQAbT0+YA+uASLyH24A1KA7Vv595nluWAN+8N7D6/sfTl2cXBBLu/5H5X60DiB8ZeY0ufnrrY8+8t+Ehj2iCD4HNTAW7iWUyBeVwEyGYtF9gHQCCgvFNKiPFAHjkQN8DCBUgG0EDAv6wXNZ/gsG2LjH4wNSAVjMKwBowOXeLhAZYLjxAQEBQ+cHJwFdtQboEcIAVv5D7V8Plb/eZ/bT/H5BCeADANzM+fQ6kIE+DfDoHewQNzhW8crln897AQAiAOLPnk4DLQEKQtCCSeSB1H1AttAAWgUGGMCMhG0GmJ6OBhjo0wDbSAFus31gEIAQ/8WqBCxX54ElA3AfWPhAQ4cyH5D6wLYeH9BqArxnQUn7N1h/yY0+3sofTIAwADRf6T/9b7F9uitKByAC1kz49mf/bcg++pOoAPwBRQfguvTqwe3oGrOE5/lBfg2gKECEv1I7QZoB1lEn4GUAGf8BthtcxkXAu3KpLmCnxoBiAIAAvyqUnQfkGmCBZgDhBIYwANcARR4GkN2gzP9kfNalhp6n+UIN8AMAHuxzeq66+icq/x99NFgRXG84jAP4dUMTohnAfUolLKgE/QclikWYcyKcoEAfgNnfp4+qAJWoAscLAKzWKkBogEkeFehwgO0DSh9AMACFf7FmgLWLWROwnA4DmBKwRV4RQB7AAqEBhg6VPuD8+XIWZDPA8/wsQKgGIAIozoTbNvse5frTwW+8GuCD1043Ky7ICfH/Hr19DvBrgIKCBhsvnw0FgO9JpfCrh2uO9wclMAheifAzAYwBZB9Q2EeoAFkDbAawa8B0VwPMZRwwEClgoKsCxYGQbdZZAHEgjMJvpoHLOQOYScAC1QVIBUAM4LoAXS0fsCikB9DPBQAAdAl5mDP4QJ424PvvT89OFMQK0lUAYWhIrQPUvYQKYjtr/uGtAecP8QeU8i/QGjhRXZWDnn8aTkBL3QdMlgSgNIDuBFdrBDANMIlrgEAfMJBrQFUCaBq0jZqAxeLtJQEBTQEi/w0BbNlgfEBRAXqSBrB8wLYeDUDpzycB7jkQwQDxKQ39z3P/5ZSPAr7//hgcDI3sAWq/omaD+HyRYx/9w+sDHHKfUnuIiYEDIAi3dsXrzdPRAKoP6CNGQkIFjFcUsI73gYABuDoIgj8p4AOI6E+E7dYA50QQt4Ew/00XsNw+D0YKwPEBhlIfiPnvmQR0ZU8JVD1Aj6JA/msNEC++Jnv/n/Q7pQI8d3L94PtTLXKKczweQEju10+t/qIZoD7cLGjeF54a4K8AFg8cAmsgkd6ZAFEDBP8rBiAvUGqAdeu4BpiEGmCSiwDNABOdWcBAzQDbZP5zDWD3gOgD8tMAXAMsoAXhFxrgGawA81n827bt+nyAAWwOCPQAmesvNfSXAKgBQQSADzgLjuh58/926v+jKc4H4L2EEhUjT/zpH8H4KwI4dOvQLR8E8Bm2h45OwwvCQxhAcEBL5gRgAVDzIK4CJQtwKxDiPylgA1jzQKoBA00NqMNngdsWb5MnwhUHeBlgi48BVAUYOt/SAM8HNYDfByzSGgAkQL8LYQD46Z/BaeD3/7yUC715egogvein4gC4f8TQE4FpME4DRahvOZ2gLQjPHs2L5SfS0wC6D4DXeGIA7QavW7fOUoGjlAYIMAASwMS5IQxAXYDSAKoCuC6QrQGlBBQ+gGAAcRpAaoD5lgZ4vitngCLuAzpnAjNVE/BYvYZh65+nHDf4+9f++dOFc2uyKkIUgBtcSQyPpvMbYV5A04p40+U1B76254FwJzpVALydgPzVQ4cPHFoWGxR6bUC2xwuUTUAfoQGMDMAqwDXAJEEADgJE+Z9IVcA1AurwE+HbFi/WV4VwBhAICDDAcIaAocQB3AUABhhJs2CfD1jk1QCaAa4xBeDKQDwQaG7k+AHG/8+X1uOtnSwNALf+hltHgDBguV/RFG7+giHFu8BYsa+Qf6+C/oDDAfWzKug+IcwLAEu3/4lGZzkCPqI5gB35W4d8QuDA2ZohoQyQHcYABACuASj8FgNoDTDJxwBMAwz0aYBtOxkD8OiTD8gHAYYCZPRRA0gbAJarAcJmgcEzgVoDXPoslAHQD8ZDQXJ9/80vDRteOEfxt270g62ajD/LcfjlrKxYRYWV7fTn68OtobLoUJHLAQgLBICmmKaEr9iWmkaN1HMpUA/iIDCM9i1b6MDRsdmhGkAeCeAaQCNAOkGaAdahG6wpYBIpQUkBrA+AWcBEyv+BcwcOHEgKQPaBZcwJxAMh20ADqApANtAdMUBbWwOYClAUpgGkCxAvyuUACNDATz81/Anv5orrtR9+anjh2np41oOlAPDYbkUCkBSr35RlckHTrOL1L/7rzbwm8TUGAfgXshKF5/517In++fGY1o5qV9Sv2IFxiBdUUP43lV5ATv/qE4fPqueTi0cSNtIKIKwTOATHhQYnyQ3M8TJAtocBpAwcr5yg8SL91/kZYJLLABOJASaGMMB2Cr5iAOMCuQxgE4BygjkDDNUEEKIB7NNAwTOBYg4Yj0+54DCAA4I/Awh++eWfv/zyy08XLr1wLlG/ws7/pjkFWef+dfGTT07U7aApAH59xwsXP/nquy+++O6TE9XD15g03/HYlU8+wV//6pMfq3tZwoG44dx/f/LVV5/ceCXLcEDTpqA6E6PHHj969uvzsM7a/T+0AId8MGh09kBNdX+aCUg/ONIJKCxUfYC2AbgGQC9w3ah1SgOMIgZwp4F4KGiikAADB04skwxgaYBtYg6wDTWAgMBaoQIXr91s3RngWZb/4QxgegDSAF27OgzAnOCiYA/QIAkuAPmAPzWMWH/+858/21cPwl+8BnK9wjoLVLEGY/a3Lx/+y9m/PlvxaIHs5wATf/vmw8//8pe/fP75348e39akvuD4rPX/+tvHH/6F1ud/v3V8cY8C5geAKtjx3//1Pw9//vVfFwmhKb9XUzyDVJE/9njNUTD5Gh329PwBMwieWXZiWiJnkMj/nLQ1QKGcBkgNMF50gh4NQCrQYYCJsEkDTCQnEKtAUAMAASAD2F1gOANs2SCsQM0AQzUDPKMYwK8BiiwCsM8EipOgAIBLDVMuoIh6F67lxvFKeyjR3AGCWz3uOPff//UlxBoAAF+LXM4Sv/b55/j6/MNbJ5b0EACgX38Yf51+9/xflzThDJCV9cLf8O8BAHIKWDfYFIQBPhPgkZHVNYfJ7A8G/pbT/zU6Wj0oIabCORkZIRrAywAUflkBxo+XneA6UQeUBhilNMAkVwMgBUAJEBKAKID5ANuFBhAMsI1pwM2Y/5vRBFguGWB50AVYsEHmP2OA+UwDUAVwNYBdA5QCkD5gMlloKoCfBfbBvnDp3Kxscey6wr4aoKJg1r/+hjn78MOaAeCXz2Ee/+XvH3/31VdffPnhXz6/9dc9ax6teLT+uX/915cPQ+Z/9QmUB2CCz8/+ddEjZnKYVXHuvz9GZEgANFUaoCnsnFgF8EB+1dbjR23j30CAW0CHjy/LF2eDNANkhMa/2NEAfdAH6CMR0Hv8uvE+DTApoAEmagZADhiIDADLYgBqAnZuk/mv1lqbAgQDPOsiQDPAApcBRnbQRmBXfY9gvwYo4hoAZsG5Fz6LSv59n33W8NJj63fQwx7pLo5M/8Fn2blI6Z9/KBkAAPAoBC3rX3/78i9I/cfmPYe//zCQfQcM8bm/YfyP3tjSrus5qgWfH70Bv6GVAwLnc4cBmpIKAATgRcLYOuTnjT1xC64RDeg/bQxi9Z82KAvKf06Gin/CwwHZKRmgUjHAOuEDuAxAnaDlBIIKRA0IFCCmgQIBXATq/N9pMcBaei2Xs0DdB6bJACNFFxCuARwGUGcB4h3rRQAAog+Vfz1YcbFYVk7wesCKgtxrSNl///jjh/9yXjIA/A7G8S8Y5x4VWbkU1K9r6vaADL/2t//5/O+Hrz6DYChElPzlFhYOyQH1Z+Hvfwn/QQJAgekDMP5NKwADWXA/YOg5R1cfr7kFYkBi4BCHwK1GeEJ0K179qbNfYSDIAPpMUEuvBhivNQDxv24DsQ+M0gAgAhUD2LOAPXgkdBthgDPA4rVKAkL+L7dngWYaHKYBOoyc758FFoVqAPU0QNCAn4WwP0QfhF8/uAQAyDPHvh5YRL9+NkX68/Pf/e2/HtYaoD50BSgAv776irD24KvPP791tRdIA8LCXxc9WrEGlETuf//XX+BvLSoQDFAf1eQ3n5//QvwZpgE0A8hrhZOxivqJacdBDcgTQbcs6+fArZqxxXguMAM4K0EvqQEy/LMAfiaIM0Au0wDrejsaQHmB8OYgAMPPCYAzwDbgANKAmgFewhOhNgOgBljuaoANlP/DLQYY6jBAW2QA7gQXBWoA1wAIgFkhkyA8IVbvwgu5LekkBbuHq8l/AAAkMbD4+Zrq//4v0wXUX7ODEv1Q3TViZrTj0n99CH9oD7SA//1fmN0TRFTXXwIAnFcAoPj/18Of3/rKAMDSAMgBaDnAQ0ez4Cnyifw8FISNnDNBVP3ziunqzxxnZ/gZgGuAQqYBcl0NwBkAIRCuAQABA4kDBvJZkOgCSANs4wTwkssArg+0IagBhtoaYCTXAL7TAPaJAH0WIDP3Qgj577tw7Rzq/ph9/2bLAaoPDcA3D986vuicyOVnpZ2/4xrE+e+/vvroGhnYv/0PqIAbwADXRHCxw3u0gABw66+vEgDwv/avv/3PX77+649eBrA4ACpBLCcrJ1n13vGjh2xH8MCBE++1ExcHwMqgF+R/DuV/JANYGoBYYLzuA9bJJsDSAFQDJtkaAPMf1kClAQYKGThQFIE64qoAxQBSBLgaYDlpADf+GzwaYP5Q3QX6NUBRCg0Ax8G0BPiJk3+9S9f6FcKdmeLxLLwzaCxwTyCqAgVZaNscf/URAMDnWgM0LcillL/ciwDwaH2qCH8/e7XBo/WJGo7eWPNoVkF96Pi+AQBc7SlOkxXsgK8f/vvRuv+tAODTABVqo6qHlnTke+gQnpWCEKTh0eo8ijbggynASAZoGZgHm1mA0gCS/yH+61T+Sw0wCRlgEueAuUIBzAUnSDDAu0YDbCMRsI184G1MAWwOMMBy2weE4FtO4FBbA4zkxwGYBujh1wCKAZLxju5poH0k/K6th2t/IIucO0K7DFCRtePcgFd6rCEAKAZois0+AqDno2vqCwD8N0iC81efR5X/MVaDsc+seXTHC1g3/l5TlzwiiDP9rcM3nvnvEA3QVDNABb0AA8l4RUWsffWJo4dJDMA5sBNjEzl4iWCOyn+tAXKiGKDY1QDyUMh4tTD+XANA/BUDTLLOBAkGoC6AFKAkAF0CtqMCtBlgs58BvBrAxwCOBrAYoChMA8hJQPIFCwA/QekH4XeuOBEXZ6rXOPlv3xMAuTgjDu6gYoD6xABriAG+/vVZYID6ogQgAI53aPoo9ofg8x09vnY92gfYKQzHiRBKxX9B4M/+9ZVZ/21rgKacAwqsnQNPG0kms+LFYA2gIGx0+DhYP0mR/xlu/vsYIHBlANMAfVgFkCoA07+byn+jASYpBjAacCDXABoBdbbJ/MfFBIDNAM8ut2eBW+wKoPoANgrQGqBrNAMYDaCaAFsDgudT79JjuYXyRL3vuQCBq0HACiQA2BoAmb7RkvprxFFh+BLd3eH1UflT23gLjCDgAoh/rziWCbAOsJ/8uuad2I4gA9QPaAD4nmLBuDELnhjXtf/YmsOHTywbRNGHhMcl6r/QAGrXQgNADTD539tVgaoG2BqAMQB3giD+MyUAhBGwbRurAGQDSQZYTj7QFq8GWHAbGiCSAehEuAHAZ1L4rcG7RMTU8wEL/BqAuUFNib2NBqiPwYSIn7/6Sg/481mC20n8o9UDHIAm8IcfkiPUQXSAogCAUFzz6A5LA/A+oII4wOiAHAAAPIUe1EAOkEHJYLgchJ44lJGRvWNHRnZGNnFAhssAGZ5pYEADcB/A9AEq/pPCNIAO/0CMv9AAWgK++77wAba5NsDaxZs3y/DToeDldHeI5TYCmAYIEIDRAGn6APIsQHFmx3om+iD8OsFVgvCwVv5suAgNYLKTawDRz/1A6f0MoIm8Agj5eWAAJIj1iACYBP0FKsGNtvWpAFRABwB/6NZfe4EW/O+QLiCgAfTCy8JjeIwAbxeakbEjGz7Lxs+UDshADsgQDJCRlg9ACMg1GkD2geusLnCStIKMBtQYmEv8H2AAjP6ebRYDrNUqUDPAWocB7kQDRM0CAABTiAAw+vUuvTArE6+vT6yJrVH5HyuIhd4ZnB3ZamozQIVo6AABP56E9bf/+vBDQMD5q6ABHq2/o9MVNAAffpis4rE96D+Rg50iiMNF4A/tCGgA5gPYKgDyX234yfPh3E9GdjZEPCO307Vr12Zl52RnZLgaIMNhgOwwBgjRAOtsBpgkFMAk3QPIJTVAGTmBigPe56eCt3kYQE4ClrP4b+HxT0cDdE1LAxgGgOADBoD7C5PxpC79/meDhTGApQGk7v8vmvl++D9I9ec/Fl0AAACnxBj7L8Hw/QtqwA5r8OmB6CcAITSoyKxQAMhQFNCU+wBNHQ2gOKACpECWSO+WuVMu1YPrnK8VKg7Q+R/JABEaIOAE6fwXGiDIAIgB5QHAS9aAOiL+jgZYa/rAzV4GcDQAhN/RACMRASNtBPSI0AByFhjH0wANkfunrC/Ee0TE8JVp8l/2AKE+gF0CzrNpIJl6f5Hr/HHhA/R4FKkBTg7AaOgYNQH4GXQBWRT0W8cnZGUlY7kSAPAgUOMFNjUagDMARl7yQFZGFpB/IrvlerjJRcN9AIB6U3J2ZGgNoPpAyQDZ9qlwjYA+qTTAOlcDTgphgDKFAK4BpAQUDLBNNoEQfa4BltPawkggoAFcBugwMsQJditAkeMDxB8p/OOla1PA8YPSD++KmuQXxTMtBihIgwFsDUDu345z//rku48hzz/+ouY4GUG3bsAw6AXsAsE67kCnSGAaiEKBKgbEf7hwDS4hAG72YmcCtQ8gOwHSAM4C5ZeVkzPrBbjOXd3l4IWMHRlpaYCWXh+gD2MApgEQAdAKTmJLxn8iQ4CjAQYOnKkZINgFRGiADR4NYLxgXQE8DJAfqgEyFQOIewMUwmE+vL1SLDNZRFkPvxaTOiBWEOkD+DUACcGsLDj39+OPn/z4Y/XatlDgPzz/a91HRT9wvuatooJYVhYOkhENS+IAEDgycKL6GC2ghs//XnPj2NgtTYDyU2gAkf8U/YrEuWvI/dLY2FfvMWAAqwfIcBQAdQE70vMB1gU0AK7pkRrAYYD336+jKsBO4wMABWxmDLBcMYCnBoS3AT4NkB9WAfi9wfB+KvAINcj+eAPg/5HLR1fRE3jx2fBhTwd0OSCoAeRsL3fY0qWD21c1oCHw+b++gwQAsb114xFxWQDoge9h+HOVLCCQBR+LRSeJYMB86/izaypsDdDUpwHwhHEsKzbr3LUL7A4ncIrlXM4O5QNkZPi8gBSzAL8GIAR06zZJlwATfd4FsPCjBBgIbcD75AMENYBUgbQFAzxLNSC1Bhg69I4YQN4bMAHcDwogWdRkwwkwU4717wq3C44LL0Dmf5QP4NEA1j1fKh6dhcbgrb9OeJSGROePbpQnB8kihr/23r9gCIjrL7RhwZcgHaApqBAM0LRpmA+A0c/OSOzIfQGSH0q/tjX2Nby0XmkA5AGjAbD+Z6TWABT/SrsC6Phj8Lu5GmBiBAO8bzMAR8BmqQH0eSDlBC0X8Q9eF6DDzzTAyIAGyA/VAJnW/YHx3qBwOhxQUX2U7NSjx5cVZcbgz9LzoXwMYF8VyjVA/frWtT9i4XkA1PuPwlwYOP+vr4qTg/Wx40MAjPkXNIpi4dGiDwkNgJS/vrQGXSZLAxRwDZAF8c/OzsrKOUc3OLLucvBZw2tYAMQ8MENxQEaGXwO09GqASqYAeq+z+oBupgmYJBigu10DdPhVDZiJANAaYKfFAJtfkgywXCLg2RANsMGdB/sYoIligPwgAjIVAxTp+NPjAvMzG4w9cRiP2BwSN17cAMFPFsXXxArWeJygVBoAR0JN8Xegwy8mhsd0FmPi839dXD9GFLFDAmDbv/72BVsf/w+A4Msvvjh6vNeaAukE+DQAACAjG4ZBuVz4MQCcy96RobxAuwcAl1C4AFEaIBdVwPgIDdDN0wPw+Os+kGkA3QVYGkD4ACb/l7MKoPN/QbQGGDkyqAF6+BigyL0/MDyTGThgQXUNhl+cqTh79jBcWT8SRABWgtvTADjgxUE/DQZA4l1t+2hBFgLg66NL0PuH4yQV2P3/5ezxCeeuV7P1t29wZHyyunrr8wVNmQ/IpwF40VFGBlxFtuPcC54bHCEA6q0nDZjDNEBGUAMErgyyNEBuEAHduok2kDcBw1pFMwDBwGYARwNIBaAQ8CyrAFEMwHyADi4DNCEG6BHGAKYKYMHvuvVEowPOXVbgWN38ImwPSQvUUgPUrxC3kIEz49Di4XnBjWseXUMi8POzx+E6EfIKruE8+NaN5+lKManlsqQR9Co6/AXyPEBTUf+ND4Dsn5OVnXvO3NnSXRdysQtkGkDv7IyABtDXBfTh50Fyw7qAbpj/kQwQ0AAYf2IALQKMBgAJsFgcCt8sTgPgQDDgBDsXBoQwQFejAfJ7hGsA83yYeLKoqD+cqwmcrGoE99mp7p8fy6S2YE2UBjAMQGd7yAps8eaCysr1/4JmH+L/dQ1cF1BfFP3P/36+pm7//OLcf+F5QoDGnjXsOsCCHAWAnIKKAj4HMAyA0YdsBuEHlb+h9/5GqAFnYROguwCfF1ALBtBrlGKAbowBiAIcBOg1U/aBM4kBrPMACgEkARgDGBWYHgN0sBjgecYAPg3QgGmAovwm8SKYpB444Lmy/gDeamka9OwxEAPhHKA0gLkuoClYOxe/E2f/Ifzk+IrOEI0gOET4xSew4PfEb+EFoVlyxyrUeQBggAJ9HkDlP27o+jMABCT8HPLfp+90uq8eakDZBVr5L1lAa4CWIQwwPlwDdJvkYYCJtgYwCCgjDMx8X2gAYwbr8AMDvGQqgKCA5csD1wb7KMBlAEEBYQygZoKG/YuAAZYdP+oJv7q2+lbN8bEboAJALYil0ADn/7oWDoTUp+m+aO2hnXv48w///mXNjZ5rpO6nqwSo54NLST7/EPx/ft0gnAx8VBwp19PApowDYIPuhzlxzvoX6J7WEQfa6/VLZEgEsCWin5Fh2wB+BsjtkxvQAN1AAnRzJMCkVkQArUT8h+kS4BAAMcD2bdu3eRiA+kCBgM1rHSfI4wMEGGB+2gxgzQIw/F031Rw6EHWB9QEQhGPz8sVdl9f45gECABYDVEgAkKPz3fGxPRsUqCs//nVRXDOGnd7fb52ou6GB9SSpgqazdAkocPNfdH45O+DGpvUiok8DzgvrEzsyeP5nRGqAwqAG8GjAblgBAAOmB6D4Kx+ou18DAAZmvg/hf/99eWWQdSKIKGDxZsKA1gDcB9yyIT0NYJyAEAbI1HUgU7jAwP8bjh8+dOhQ9BX28PtHj28eiYJQng93NEBF/dx/nfzqqxPg6gsNUP/RHecufvXdd1/BlWGfHK8ensnsgR39rvz4if69lxrwG4UQdqB6fIJXB1fYZwFE+LMqstHxa7jPd5jdsgEuzEpky/MAGbYPoL0ALwNoBOCVAUENIBQAOoHdjA3UirZJf6sCaAmADKAkgGAAowIXb7a6ANsJqgUDdCUG6KoQEOUDxPPz4/lo/aS+zYK48WL1SKAAdIeCXkDTrOzCqnEjexTo+wPU37F+4KrypUvLh7TLz2R3B0AlmF3Yexj83qr2C0Y2CNwfoGnTrB2FlVXteqwpqG8pAOz6AQCF1+x7Wodi4NKOjB1MAWRkBPsA5zRAUAN4GaCbywCTWk3SFcCHAMDAzIGKAbgXLNOf8n+x0oBrlQag6I82DLAglQaQAOAM0CNcAxQ1yczcFFH9gxg4WnN8exE9x70g+jlRj1r3+6LCbt0gRLuE6suIewRpBYB3JSnIfuEaWj5wtXrkxcz7lAbMyQlqgAzNAD4nmDcBuUYCCASMEhqAmoBu9iSw1TCLAAY6DAAQEAywPdgFiPynLjCMAbakwwDMCTIMkB/sA0X+w8ehx2rSDP8hcIbwvgwHUBAm4CpdSwPQVWLQwsfx3nEml0kqrIErSrPc+8DUz6LjfnCiOKfAyX9RUWI4mtbnAZEBIP4FifUQfrhVBd6p4ie8b0XIvc2oE/jswmOcATKCGiDD7gJcDZCLTmCu4gB1GqBb724eBpAaADigr1cDgARgDLAtOA3arDQAucF0g4DgLMDnBM63GAAQ0FU4Qf5hQKZ4QQ0A9V80+rhh/0NRwW904PzX8sYsX5/FWVEsJ8gAwp+p79zxj6W6e4Ow+u5vGQSIGR8/CwAFIAunPXCzmg/oZjXf/PMnvHlNeAH47EJuIsPyAf0agN0oVGmAWYYCAqcBUAOQCuxmGKDVJOMCTPRVAIw/qkDSAHtkHyCvDdkkw8+6gNvUACPFNIAjABjAOw8iMTj2qL7RdmT4DxzAp3V+JDbcmu9Qo5rR5plh9VPeL7yW9wl02V/lfwUcX26I4Yc7VeE7uGX9wYO//BTOAJdyTA/gTINF/mfYZ4KDXUCQAZgGMBoQFIDSANAE9A1qwJkWA2xnZ8IWcwYQGCANwKcBo/0HAoZ6KUBbgV2lBnBVYKasAE0y+0fQ/y3rNotf/4ndpBVI4HyjE3nQDKR4WnTt7xXqv0ugyP+spnA3019+eI3dr+57hMAvfw69q8E1sgEDGoAhwZ0FBhiASwBNAN0IAd24D9iqVStzEMA7CwAEwAIMgAbYs10VAETAJqkBaBqw2ZwIUD7A8lAGMGeCqlgNGEkqsGuTrn4NoDqBJkWDG509nJr/YSz0tXOPXrhBV83y+kUF6T4z0L1zbH3/HWLD8x8QAHeUO3cBb1VmP7romx/+GeD/fer6lhc0A1jMzzUA9gDZLd1ZoEcDqDPB3daJ8E9yGMAzC8TwT9T13zDANrMWMydA5r85DyTiv1z2ARvcI2FaA4TMA2UFcPpAKf+IAfKOnrXvs+PcYeeWjr97h95//KlmQ0E8pxbPDLz9e4XrDqAg98Jr3wceXvXNwbBbW+278PsceR7QZQAzE8z2awB2WYBbAQwDMAKY1KqVPgrUN6QNFAzwvmAA+1zwJioA1AVSDbAZQMR/izsQZgxQZanAdjYD9Mj39YGoAZpUHz3Q6NChRtEmwKHzwcc1fvSn75YBAEKfG5z28wKi7hLM87+gaU5GVqvTAQDgIyz/2fDPvlHAvn2XzjEGyPD4ALIHcHyAPnYFcBDQDbdHA6hZQPe+PhtIcoBggO2qAojwbzIMIDSg5oAt5lywVQNcDcBOhGgGkBqgic0AmXqjG/RIk2XVNYe4DvDddOmA71E9H308JpYfKyi4K88NTFn/iQGyK1r4HmD2ATYDXgLYd62lzwUI0QCMAfoUsibAxJ/PAlEAdOOnAUADtOoOnQAGvq+/C5gpGGAmMoByApQTiNnPqsBmdip0+YblG6x5sHV14IIqjgAvA4RpAEBAPLPtJris+tDZA9EKIAiAf/yjuiA/VhDwAtJ7bkjoM4OsyFseQNOsRMH177/3PMDwm1O/uC3gPnF3i8ey1XnQnIwoHzCb5X9LrgFzGQNA/k+VDKAUoN0DtCIF0J2Ff6LNADNnGg1gnwncJMeBKvibtRFIfQA0AaO9DCA4oGqohwG6hnnBygLCWUBRUT48KHa+uLL+QFgP6HteKwCg5tVY6meHP5r2EyPC6r/2ACpyyk57ABBSA+jDOXkWIMfTA4gXqwAtjRM8y54FervAUdwG0ARACtCPALXe512AYAAV/wADOHcI8PUB/bUGqNIIaAc+QFvNAJ5pQJGeBsAsAIYBMA06at940aoAf/I+rO3s5VfxsuH6oTrgjp4f3pRvWHDev+y09xm28Pwyrwzct+/C+gzGABnB0wDhk4BZqgew4j+VuQAYfc4BygfqaxWAiTYDzNQ+wPY9rBHQfeBm0QcuJwZYa+bBo1EGhjIAOxaqvcBwBijSDFAkDwPheQC4sv4ETQQPpScB8EENP1/uhSdFwzkgrWcI1o+o/9YUcMTpH755zf8Ew4NaBewzjSAcCG6ZkZ2REaIBCBFaA+oeQDCA0YCVxggwPQARANcArVohArrDiUDMf48RZAhAMcB2xgDb5DhIO0GWBpAycMPoLX4vEDmgyvEB2DTAwwBxaQjHxZkg0AhwTUCy/9bqmkYBMQASMRQA375aIBFwVzjAU/91DwDX/ZQ1/8H/ALvvvzl48Kc/B25xU+9SbiLYA2SkmgW2NBUgjAEEBXg0QCtbA5hJwEzjApERZIaB27ZtYk4QtYHLkQPYovwf7SkA/RdgBeiPIsCxAqUT1LWrzwnIVB8z9alw+CofJrz5W0ENNLLvwB8OgLO/Xu6ZEyvwKsAIT6B+8HnBodlvGAAAMOr0Ke9jrJEBDv7CZwAYfbizZW5OTka4D0ivREADFBoGyBWzQIOAqWoOICSAjH8rWQFaDUMN0LdvX98oYKbDAPpM0GLBApsXb1IKINgFSA0gdWAeQSDP0gDKCxyppgHMC8wP9gGU+HH5QewYXhUAhz3yx4IgNI0hTAEOHfCKwI8+unXm5vOxTPt0YEFkR5juE4Ob2hqAToElKgoveh9jDb8EA4F/KgrYhxeG4A2O8LxoDlcAbh9AkwCKf8vgJGBW2CzQ3wVgEcASMFFqgL5KAUxkCgB8wJmCAehGkSr/ZRegOWCzFgEGAcQA0AmMdq4NEgiockWA0gB+BjCFwL4uII5Hg5P5I5dDJTikDggBFkIA8I+fL9eN58RCrhWO8gXqPxqc/vqXuRagKRwCun76h+Dz6yQA5ECALguCm1zktsR7RGTk5OREKABEg88FMBogVzCAkgBTmRMM+S80QKtWRgQCAvpqATBwonUeLIQBlApU0V+r5kGbuRvMT4XmURnIC3qBpAP4RLirdgI8XhBIP5X9sPHcP1wHFqf1fN7Y44dlIUAG8PoAAICb+c7pwAgkPBrBBPVT5T9dDwB3/7j4zfdeIwgB8E9J/niTi1zUflnmNHBQA2Srl6oALc1pkFkY/1lSAUgNMDUFA4AGaNUdttQAhIGOsFn4bQ2wTU2EF2/apvNfa0AR/rXaC5QiQDIAGwagGUgacKg1DRo5Mi0GoMiba8PovCeQABzpiC+AZzIgBnAQ7BUBoAF/vcFOCKfQAdYzBcMmP2H1v6kaBVw59U2IBsQasA9vbwUPM9kB14mr9PfOAZgXmO1jgFnSBxT5rxlgqmSAbtoE6KYlACoAcSDQ0gADO8IeOLCTYYD3vQyweNMmqQG0E2AxgHUiIMAA/TUDSA1gzQMHOdMA7QVj+2c0ACFAoAAFIVwNuOy4sIeAA876ZgE/31zELhRJzQFBNRDG+oH6L04DxipePn0qoAKhKCABIAWg8MPow73BMipY9ntOhFuzQMcFmIUKQDFArmIANgukJmCSzQCU/8NEBSAvaKDdA8yUPiD6AHOMEbQJ3/QsgBPAZhX95UoDjGYMkKcIoP8CyQBD7T6QCoBkgDAKoBrgMgCSAEIDMFDUdRNcKUYUEJgGQQ9w5kaTWPQ9Q+5s2fmPRkBO8ZWD3zgIEPH/JyIAHmQFkd+xA+8SU5GjV5QGyM7W58EsBpAaMBc1oJYAU3kTYJ0FmEQtYKuJoAL7cgbo6NUAcyQD6CMBm6QGYH0AhH8z6wI9DKAwoN1gWwPYJwLcPiBJBQBrgNUHEAYIB3SfoKJYk6udf/35EJKA87jGP/3j/K/fvlVRtKbAe6VQWtUghPW99Z9eWdkVs5uf+uZ7K/w4CSACONj8Si5c5iOiXxHGANoBlvmPy50DzGI9QKWsAFN1F9hNzoItBmglGEBrwL6GATpZPrCcBWxnNWDTNnkkbDFrA5drJ2BLkAGwEWQMINsAWwMoBvCLQPGiGpBJLEBMEGMLwJBsEn/l8qedj/z6M1wVYj2uEQTg+V933xxekLnGc7+AgruQ+8H8xxNhiaajLiICPuAI+EHEv/nevadHZMDwT90xStf/nPD81wxgNwFCA2oNIATAeEkASgN069JFOUDqPBAYgRB/3QX0HdjXHgc7DADB307h517wYtUHBDTAaDEPHC3NoDwjA4UT4DJAWwaAIATiggOsPkBpAHHxD94bYsmRM7t3fwsQ+PmQeFYfFf9//OPrW78e2b2kKBbz3j/29qtBaP2nnVWRyL7e/ODeH+BQELaDeC7wG4r/3uawDh68np0N94eFk4My/ytcBrD7AOUCWLNAVICFPP5CAUwNmQW2Uj6w7AH69p0otrpDIGlAPQnWGsBigE2SATabArB5+WZzKmi0YIAthgAg/BIB/dU0AGsAYwDRB/gpIFODQPYBcVcFCCkQG371yJHOnTsLDOAzW+U6//Pub89c7lnQII17h902Dtz8RyRkgBt4sHlz0wsQ/TcXa+/ei8PgKiB1z8iUPUCG8gF9LoDUAJW6B5g6VUkA3QV0YT6gGAR076vyn2pAx478SKjO/zlzJANst+aBmwIYWG45AcgACAChA/OMDhRusGaA+TL8UV5gUswD4owDYvGYxQFrABx1vz3SeXdnsT4FMXD2/Newzv4MkDjy7dUmBbGYFwERZwTSrf2s/jc11wM3zS4ovNIc0n3vqR9++OabHzD79zZvrgHQ/DoO/ypIA0TmP9cAdv7LswBKA+Y6s+Cp6jSQyP8usv63mgT5jy/NAJD7fWUX0MnMAWYaBlDnwpEAiAI2L+Y+4FreBxgGEOHPY2Zg/wX9+8sjAVXWPLBrNANkGi+Qa4BMJgKS8atnjsjwQ8h3oxqAS0MO/Ayf7z5Do+A1BSEcUHC3679AA9wNuOz0KcH3Bw/y6BMCTl3MgFsDV7j5n+P3AII9gEQAxD8oARQDmArQRTMAlYBW3VEC9EUIiBog8r+TOwkADjAMYDQAzQOhD+A1YLnFAYiA0WwgpDnA0gBVWgUGvaB81gDGyfRjfUBMcYDuBYteunlGRl9iACDw68+/fgpf7j5ys20sDncNy4nkgHTQ4Ml9T/2XKiAnCwYCItoH99rhh3Xq9OxiuF1Qlsj/ivAewD4PGDgLolyAXKMBZA8w1T4N2E3kP82CKf+H9e1uNEBH4QN1Mi4Avua4GmDbJnICNqMVpDhgOW8EgQJ0F0AUkIdtgJIAsFkNcLxAZQbn5/utAARBpvQDHQWQjDe5+q2K/26Ggd346ZHLNxrQHMi/7kwFepa6L0giJ5tqACKguWddLISbw2sGiPYAGAPYPUChnwBYDwCrSzdZABQBAASkCyCc4I5aAXTyMMAeUQNgL7b7AFsDmE6AjoVtMNMg4wWp+A+tEgxgOQFdbQbI1xogLnwA3geI+wBJHIBP+MzNM7tdBKivz9zsCaih/E+XAwpYted1385/df6P9/+aAegx9CMunvLGngrD6VEZiYqMivD8z9D1P4P3AC0jeoBc6gG4D6wZAKqAYADUgMgAKv/7yvwfOLOT7gE6SQ0wBwGwfTtjADCCtwEBbF28yQo/6wNHL9fHAkdTEyDbgDw8ErBAawDWB2oKaNJVusGGATJZ/vM+gNsAcFSs7rcaALtJA1Dud/70U5CAZ24UNMhcE5r/tdQCTXnt99R/qQTp6TDZFVciAND8OtQAMQOsSLMHyA72ALMCGnCq0wSgC9BFe0DUBXYXLoBggL5IAB11/gMCOqkeYOYcwQBGA5AbzE6FyQqgVcBorgFkFeAM0N9SAYoBIP7tDAcwJyApd1wt1gfEVR2I94g9c/MIz3m1P6XX5bcK4pk5BTl+DmAYMLtpGrvAqv52/Yfo48WhiYpmp5uHImDv6fEZxdkhDGBmAdnaBbLyX5wFKnR7gKkEAMEBqgfogreH6tJKAoAUAKy+AAHBAHoS2GlmJ9YCkgaYIzSA7AOoB9i2KcAAlgZcbrxA2QegGUgyUJ0KAh8A1vwAA7AaEDwYxuPPVQAcDokv0gQg408cgPm/+8iRG21D7h4a+VyhFAowvPar/AeBn5Ez/sreg6EAaP5yBj0otCInJyMtBQAY2OHYgPowQG6YCyA0wCRd/mUPAB5Ad2QAbARA/iEDdHQVgGaA7YwDNgkfYCubBiwPOAFMA+RZM2HBAFVuH9C1a1ePClAcEJccUMQQYPoAuC6/7Q3Qe34G2H1k96s5mbGCnAKXAypCOaCp9XK/0p87tb/AyX9EAA4EQgFwcO+VPhXZGVH5n6HynxDQMtudA5ALNMvuAVT+GwCAAoQtwy98QMx/0wN0JAboyDSA5IA5UgNsk/lPGoDGAZsXL2YikEV/NG7gf3iT8wDUAHmaAfr3Ry+gijjATIQ5BQxyGSAuRYDkgLjQAdoHiBfFXrr86RGu+7QOgEbg05vPrClak1OQxnLUn8r4gAJs6mMApgb1fcGzsrPWnd4bVgNgIPByTnYCnxtQyzlAoUMAubnmLMBUUQEsBhjVRSsAwQDDqAuk/CcGmEhHASD+LPz9JAIYAwgIiHngJscH8DgBjAG0D9Bf94FWHyC9QKsGmC4gKQuAxQHKC8iM94jXPcPjzzkAXMAb+Mc0AygesBY+aFZU8oAWCDKCeBIAsT2SiJ37PP+BARJZO66EU8DeU+gGJkIZQHFAttMDFOoeIIoBlAvURTKAcgG0AtAM0FGcBOlofECZ/4YBtotZ0Cb0ARAD7jyA9wGjVR+gJoKCAkQb0L+/jn+ICOg6KDgPsvsAwQFKA0B96HnVAYCI/adYAc5c7pUTTyEBsAwXFGgMqDpvukD3ug+V9GvwzuBN2XMBqP83zwXIARk4TLiBfgBcnJSdyEjDA3BcgEJ/DzDeZgCd/qgAujACEKPA7n3F6ih8QGSATp1mOiaAYICxe/REcDGxwGahASK9wA0q/qMlA+SZ0+FVhgEMAiQGBpk+IF9OApJGA8Tt/I/jDUHjdS878e+se4DOu6+2LRAuINcA6gVxz4FHOkPHllPAMNA0lAPk74tzfzl49i8HHkLqq/9iZWfMuhjeBuw9fd3cFSjkajAZ/2JxFsBxAXX8+/AekDNAF8kArbQLoBhgolCA2AUIDah6gE46/zUDqBpAGnATrc22EWQoYLTsAtQ4QDUBahhAGiDYB1gqMN+pAawPUBjQTjD8ztXOnvjvxvwHAngrji5gSAcoPbiW+LBe+dummhsFyPNe5zyEN14E9/6mOmD1/2wlsuB4cBQFtMzOTukBqB7AeABcAszyMcD69euMAID4d+nSypIA3TUDaB+wYyfqATo5FYA7gWIaBAggK1gzgNYAy/ipgNGjTQ3gInCBTwMgAowTMCg/0AfEtQawOEDMAW58G8oAZ242wecH5Hg25H4Opn/x+JevXC/Mgi+yIGIFTdPY4ql/FW3r3ninQwO8EyV8rZ4L0NR+NFxGRsuLoQDAgUAGFoGwHiBDa4DiqB6gT0ABTF3nKAATf8MAwgvuKHoA4wN6GGAsmweRE7CJ8b9rBo6W1whD8LkKFCwgOEASQJXxAo0I7DpokFaB+WYabIZCYono05OC4s8ENIDSgZ+iBIxZrG8e5RtLJOCXhl05fbr56St9Ei0TePP3AsXx6qNn5cA3T+Qnnr9x+dvLN6/2isFN4hrE9JNh7AWnvq6Exh+sAPjGO1Llf1oKwPQA66eu5y0AgIAYwBAAVwCkAZECOiIDGAKwGWA7ZwCUgAIBrgaw/ODR+lxYXl6eUQFCBWoVwBhgJGsEBzEEOBrAYoA4GsFF8Y1BCqD8P3Lm5qvwZ3IKAhyQQ9GvGHX9yunmP8Daez1WAVcOIgXYnX2B85Ws/fAxVhcOH/38c+ebV+u+kgUYwO9TURF8MlxG2cW9EQOBEWgHp/YAqAewXECR/6oHUHMAjD8ygPGAuogeYJLO/1Z9ZQVADuiofcBOqAHAC2AMIACwZyxCYBuiYJOEAHlBJv7LRBuwzLQBcihozgZLDdi/P02EVBtgq8AwN1CdCGEaIC6uDpGz4GSHG7uP7PZwAIwB4nE6CWJxQEz8WsthEP5TcFgD1mvNr7TInXVufQIm9AVaDTbV7/ULUzyWt3x+uydOHoUjJ+fPn/3512+vLpnQBLgjhs+LcFdWYseVg1EDAbzoN5IBBAGYOUBhodcF0gpg/Xp7DkAM0IotOgsg818wAOW/7AE6cRcIATAWEKDnAUIDSgUAhvBWtwtcZk6GKQTIibDYQgVKBnAQ4FcBch4QZ8viALSCe14+4kPAkW/fiRVlFsRoq+zHmp3IKe4z98rpvQfhEl46sAf3cPvh4qULFx6LwYSeuLypefKnek8fgTzG1hw9ceLjf/xD3IryH1//fAYmzq+2BVhloZh0AFBc8XLEPKD5xXXw7NCw+GfzawJ32D2A3wMIuACkAVt1MflvXADdA0gfcKZgAUsBYAkYu2e77gS2mT4Aj4Rs1UVgGVaBZUICjJb5P1ofDMwjBsjLE2cChBcoADDSpwJcLyhufACGgkwzDY5tvHwmCIAju6++EgMXMEd3gCD68KHdsezK6xdPi/N6AAA8uIu38vzhpz9fyIWzfEolBNQfav940/41cN4MDhuLY6d4+vQ8HDz59mbdDkUxeJydgwF4QBwcD97rDT4dDSvLaJkdlf+uAihkCmCWrQAUA7AegGqATQDUA9AskBDQ0ccA/VT+Cx9A1ADJANuEBpA1YCubCDIViG7QBqUClBkMEJAiULrB1AdUMQZoZzNAvjUP4AwQZ14A3kW+7dXdwV7wzO638ImiMv/plSiGSp1YicLv4MFT3/DLN5EEfmn4QiIDdYDwCIIaoCIjFh/bCO5D+w9+8Pyjr389cqYzCMJFMewN4zHWBmTBJLdZ81PNQxBw8OCVPjsSiZD8NwqwpaUAPD3AeNYDrF+33jsHkAyg8r8j5n9fCv9Aqv2dZgYZ4HXJAKQBtkkbUKlAKQOW4RtywDJRAaQXOJo4QF4gYjpBgYGqqv6SAjwqQKtAiwNcBjAnQkAfTlBHwrgOvAwEAIxfIJp80H1Q+2MjUPidgrK8171684Pvf4AnN9I9vp1lZr6xgrwTjb4OXHsKl558eubM7ptXl/SC6MODLXMYBcDx4L3e6MuBQMaO7NRzwJbRDGB7ANYcgGqA3QOYpXuAgdgE6B6gn8r/17ENHCsLADLAdtUFUgkAAthq+oBlyAKDTR+grhEFBkAVgHWgv+wDqsSGNdJMBDUCBnX19AHwpHgr+maTDKi727WDz3wL14MlY4IBZNNYOOo6XK4h8vGH791r9z54DSgATvLo5/xRX2d8PhCA8Yqxhz13IvzHLTx92vnMmW9vLunZBNpJMgdEH5DIgOPBp5xOYK+uAQevhANAKYAdIQrAPQs01fIAmAvQSqgArQGECax7gE6i+ndye4DXpQ+wx5wL5G3g5k1bdR+4zHICsAtkKoBqgBwH9FdWgOMEOPMAyw0MeIGOF4AyoO0NWweiCzghLp4Ygn8Osr+4suwKHtAQsTjluYXL96/9dCnbwwBmxeLHfVeffvT1z3gGCYaScADlKgjCLBADWQIDcP3XJHAD99LyuYGV2dnZqRRAti//Z82yPACjAPhZIEsCdBdXBLAuoKNcnToN1PGfaRTA67ILUG7wpu3bpArYLDZRwLKtm40XuMxgYIOZCcsa0F+qAKgBvBOsslXAIK4CZCdA+R/kgBi9EjASHA6XhlnryM3nQZMV4J8oTiZiiT4o/MwB3W88N3H7/oNfLryQlVXB8p8997cCnhaQsanGexOaf5wXh9A6HwEcfnvzRodYBowpEH145Vdi7vUrF08fPHXqVKAj3Hvw9PWW2TtS5H+2k/8hLiAwwPr1yADrDQN0wR6A+gDTA0zs3ldpgIHiPPBMFf9OlP+yBLz+OjEAioA9VAIAAZtUH7hp8VbmBSIDLNvM54Gj5bkgwABaQXm0IPp5Kv79XQro6nED81UnWMS9IMkAMc0B+Ft1v7U6gSOX68KfBscHgp+TU9gMIrCX/fsf9AEArt786VIsnAKgizh+6Os/+W5F+fWvEgHoPx0BQbixCYQevjcZwhXZ68qaIQhAfNooAEK62McPAE0AO7w9wKxZQReQGGCd3QEYAhDxNzVA5b9oAtAHFJ2Aiv+cKXNaq2HQWFKBogugPnArYGCrZIDNW5crFSCNAFkFFAPIPiBP9AELhBNQJUmA9QHaC3BUgGCAZKAC6IkADIVibW8e4TLgzNUOhJEEqL8Rza5g9C3m/cZ/C6efLsyC5/ywrGcb4j/5xHn/jQj/dOhXU30IA1c3Dk8KDOTAlcA4P8gYP5tAAESEKNirBgLjfQDI1h2ArQBE/s/y3BVAKkDdA2gF0MVVALIH6EgaYGAnYgBLAegCMKd1nbFLhBEACNiknKBN4lgY44Bl1AhIK2i0MoI2CAzkiY1OgKoA/aUGtLygrj4VABhIJpMeI4AzABmCVicALmCM7h8SmzwChJ91aQZk3cGQe3h9/0u9a9kFWRX6zFgFO0EGaqL66Hn7ZvQf6VvSH/rVbkXPdL5Zd/jz0OIBbiiXi6HSA5fnll1HJiD6hx9rbwgA/D0gcwF9CmCqUAAaAYICmA80jDFAx4m6CVAKoF8/SwFMoRIwVvtAmgPEQHjT1q2b5dYMgBjARmD0aDMPRDdQ6UDBADgS1CpgpFYBXVOrgHAOSMbzb3xr4n/k5ksAikQiDtMeFNt77Uk8AOA1PwD+fGFWQYaXAXIys9rVNHIAoNfXB351NAhcrHj56jtt8xNYhRL6Kl8AQZ/xk2YjCvaKewUU+kRgWgrAcQHX0zLx7+JhAOUBdJQeEIS+o9MDsCZQlgBpBm7bBCoQYk8jwa3oBTMzkFSAYQDpBZs+gNpA0oGCBJQTUOWdB9gqIEkqIO7jAEYB8Q4wFpSFGA4D50NvUBwbhVU3IL73Bu7eIVXg9798Vu9cBQ2GXR2ILvKywwcYAD4yH/HhRL+6ZhQUgt2Xb94YDt4SYgBqAB7vp2qQk2g5fhjIgosXL14fH9YFqAqwIzAFiFAAxgXqMokIYJLpAbt3ZycBOiIHCAIYKBhAnQjSAJhDJWCj7AMEA2gCIA0gOGDZZrE1Bzh9QJ5RAXkkAoUKqOrfX9YAiYF2zA0cNCjfqIB85gQkAwwgOwG4S8iiy0oGHPn21Rg6s8nrB30uXEQJ+HPDa9k5WR4VkJMoKK6+deCsBEDgqSQHfg260TCPAmvgxlttIeqJ4gRdCZSTjREVM8DsYS+/W5jhxD9bvUT0wxRAoAKsU/Ffr68J7aYYoDt5QK3IBdQeQF/J/5wB+hkGwPxvTSVAxV8SgHKDQfxB9LeygYCqAKP16WBxKiBP9gF8ItS/f5AB2iEHiBoAi7uBSWce5O0Eirre2C06gSO7b3YAACQT46/4ffiDp/wAeA3u4XhhfQHeu8OKPmr5ZA6MARodCuo/enf2Z3cetVs1BWcuX130ShHMePHkCBgD2Xjf34wEXOkrcjwR6QHs2GFfDSgJYFaQAET8DQPoHkAwAF0Q1F17ADr9xRwAXkIBWASADKB8gO1sHig5YKtUAZuRBUgJ6CIgVABdJCwZQLiB6AQMWaDdQKUCqlgfEKUCkiEaIIEqoCj2iugEwAWsC+Uf5j5z/YMYrAHeNhAGQp81fCzLwwA5BcmcsY3gmSX2DWjk+4/+5EoAXgo6dwYa6DkymchJ6OuA1LPAffyfHaIAZoUrADoJ4CiAbq4C6Cvj31FxADpAsEX294MK0K/fnH4WA7QmBtijIbBJz4PACdgqlnCCoAYsU0YQxl9NA4QRoFQAaADdCFTpZSiA1wA+EUgmzbUBDgL4RYLxRTQWBBfwFXCBYfTTLOxc/sFvPghyABhB9PCW9YSACut8D3g6eSfwDuXnfT4AtIHBgTTTg2eOwOmhtwABsQp9CjhHJHl0/mfvcO4KmFoBrHdcAIGA7lIDuFMAOQnspBmgn8sA27UGICdw+yZDAZt0Ddi6bKtkgGV6JiQxQH1Ae9kHCD+QOEB0gkMVAxAK2gkEtEMGMCpAOcKWBkhqBkgoDgAENLkKMwG6J4gAwPWQWTzUAA8FfP+NuIvvC/DElxx5BycZ/opYEsYAeD9ScfuZj6w3rACdwwGAv3UG5oVXn4FnAuZkpLgSzJkCeq4FwFfuLLsHWG/1AFb0LRdQe0A6/4UCwPSf2cnkP/WArVu/SCVAFoFN26UIUAywWZAAFAGaCNoKcPly6QRBCVAMYLnBxgtgKqCrYQCjAsK8gJjVB9AR4eE34YAg3BMkicgojoVfnnsweC/fD147RY93/ewS3cDLPtgBCDt+lu5IG6QAcgHYacTOHjDgrGh33XxoB1KeAramgDsCJ4FpBfNfHgRYb04Csfx3PMC+wgPkp4G0C2gxQGvJAHs0BGQfKChgK/QBm40bsGyZYYDRg3UfwFRAnlYBVQv6+1WArgKEAOYHJoUGSHr6gITc8Xh+fAmeDrrag34v0TL8Av2DeD/3D+zbOH4jbuX/2YVzMbp7T4VhAYDX1hpxX/ID1oMpKf/PKwLYzW5T4tECN3vmJDPSz3+/B+DLf48CYPkvCoDTA3S0GaAfdgBMAcx5cc6LrWGLLkDrwE2aA5AChBtMNQDbQNUHLINOYPByPREcLZ0gORJCJ2DIgiH9q5gKGOlXAZwDgAKS8aJ4NAfAYLjJWzcv33gGRSE8anfuxdDzeHsJAVoHfCBu4/eTepA7joSsE/6J5PHD4qbk8makmv7RAzjEKoBkgN2dnXtVAACuzoefKsV1QNwD3LEjeD+AKAVAGPApAJcBMPtZ/ndSLmA/pwdozTQAlQCNADESlhVAMMCyZVs1AnQJEE4gEMBoPRJSAyEvA/i9AOSApMl/pgVsLwDuH52M95rQlb5KJpLXT0cA4OBB/mRXuo3fL/o5zjDFrWAcEEtkVUkCoIcTGw7AI2EHDvx8RMU+VAmAJ3B5J53+EfHPisj/YAcQ5QFMdRUAVYBuigG6OxKwo6wAneSeKRQgIsBiAOgBIhlgK75tNb0gyoBlYh40mjhgtBoItdcMkCcYgFTgUN4JMAqA+LfTNcBQQJgX4OoA8gaKyBxOFF9pHnEkGxHwDT3T9wOk/x/++U/1RLfP6r2QncU5ICuRlYBnV+snU8h7UYrnk0P84XZkluLbHcAChH/3zbqDEol06r9SgLYFYDoAnwcwlee/ZgDpAfgIQNcAKQEw+2ea+GP+Q/xfrEPxtzTAdgUAGf9NWgOoidAy6QaNViogb7RhANKBef2HBDhAMkA7rwoQHFBkdEDS4YAEeQHwigNWxHQgWXzxYMRVGQcFBL55Dc6Gwm38IfzmWT4XZsGzP9V9HOkqz5En+NPpDtETymECAOHHGxT/upvfn2i3pxGEzmR4huH/rIzUp4CCHmCIAljvVQBhPUBHGX/JALIAOApgypw5kgHGjjUcQDWAL6kCt24mBrBVIBWBDbIRkCfDiAHy8vTJQO4FKAS0axehAor8EyH7rqHy62RicsRlWer+fQfpnMY/7ee6w0AgJ5szQDILxgDuU+rPwp0IxbJcwN2sGzDxv/lW14Th/7Q6AEUAdv2vpQJoFdoDmPwXICAE9DMakOLfuo6M/h5eBbQM3KrnAZIBVPxxIjhYlQBqBKkKsD4gz+4EOQL8XgAgwNYBSZ8XQC9a4AROj7gwU1LAP8UDHNzH+DW8Nguu6tIMkEgMqm4UeEbZIfGEAnj/627XALYXnE8cjg5wLfJ/R0j+z8L8n5ViDmjrv8AUqCPXACL48MZcwCmqB0ARSPEfO9aNPokAjP4mxw1UCBDhlxPBPCoDzAsw8wCnBnAOGOTIAOoEHDc47mgAc/fAWLLZ6SgGIAqg5P+pofsgt4aCAnKEDsxKViw76nlKoXxIyaFGR6JMIKj+Vzd2BRClU//NKaAdrgeYygNgEqCLfRiwu4MAT/73s/NfawDNANvpdPAmWwdKBpCtAHGAqgGjrXNBZAfpo2H9ZSc4dEiVRwVYHDDI4YBk0lEBeh6Q1G5AQgFgcsTtOUQjePCfyP1//rPvWc5wgxepAnLAvak+dMj/rFoiABsAzsEQOBw0NCOn2FwFHJ3/wXPALS0P2M7/qUEFYDNAdwkA1wNg+d+J0l/kPyKgn1EAxABjWR+wabtNAVu3ij5AIEDk/zLM/2WDB4vgb1FmoIQA9QE4EhAy0FsDxNIUkIIDYn4OKI5VXoy4KAuOhzZH7vdEn1TApVzZByACsqpOyOdS3cI3/gBzfFjdkU9xBrXbBwFwpW6+lA8XE2ek0/97ZoD6+aCz3ClguAJwDgOHKoBOtgLo12/KFEcBtFYMIBAw1s5/yQE6/lu5ClimvEDlBozOc/oAYQb1ryrpX+J2Al1DOoEAB4AWiPl1APjAvU+H358HAHD64gXz/MYABcDRsKwM1QNkVR89FPrA8kY1V8F9PBIyBrp8Y34STwNlpIy/NQPYEZgB+DyAXMcDWG/Hv4v2gPoG4m8YoB8WAGKAKTNl/k9pLRigtWEA7QQhBWy3oi8oAO2gZVuFCli2bDCZgYOVCGyvVIBYVAEkA/imgpoBXDOA4p90ToZYZwPNyo+NCJUAcG3Ixetzx1+rFwoAoIBsoQLRBYydsFsATgIHjh7r0KvuTZz27A6Iv85XX83HM6Fp+f/+GYBNACb+oR5AGAF0DyMAMAEo/5ECTA/4omIAOBVqWGCaZIDtLgMQAsRI2KgA1geQHZynhKBwAhZQBegf8APbOZ0A54BkUAckAzoAOQD+lLwmb2+g9Dc/ffH6yuJYRu6Fz8IBcAGe50kIgP9WXs1ZJ+1vaUY4W1OVyCh66cbVy1DuO/N2AI6F3ngmI6M4kcjJSM//NTPAHf4ZAFMAJv+NAljv8YCDPQCbAnTSLuActTH/pygF4GgAlwGUGyhHglvF4TBSAoOXYfiXq7OhQgTIqwMEAjQHVJVEqAC3E1AcELc4IKgDkslYoUcD4kFcCH8zuEg00bJl4lI4A+yrd6llDt08KBHLV2OAAPvj63hxfj7c7i9/49XL3x4xNysB6+fmqzBCSKac/4Y7AEEPIDc3zAW+XQUgzgKJZVygF2UFcBlgeyQDbJVtIDlBg3EiyJfOf6kBAm6gzQHtGANYHJB0dUCMc0CSeIAkgNaAe03lh/BfGdEHDuMk4VhW4rEL+0IgsA8HAjl4P/ecpB4D+DBwoGYs/rcSyYxk1+E3Lu/uLOTAkSOfXq47P1mcSKf6B84AZId2ALm6A6CrAddHnQOw8797VP73My6AUQCGAZAElA6YxhlA+sFSABIDbDUMMFi7ARh+LgNF/LETqHI4wKYAgwBTAvIlBUTrgCRKAPeKzFOnTl9pNqplglYMzmQmLn0WygEwEMDz/Dk4BhAuoI8FDp09npGEAg9XgYHSy39lz9XLZ4AFjpz59mqv4oTq/XPSyH5f/rd0OwDPFGhqZP6HMYCV/1ICUA8A8X9xiu4BFAAcDeB1AiD8W5epeQBtyQEIgQ3tJQhYDZAcUMUQYDOAhYBQDgjkP3FAvDC2qrl9LRAIvyvN1tHEEOKCEduR81hEH9Dw0qyKHVnwR9udaHQgrAAcunUMLv7BJ3/g+BkOfr/y1o2bl/F+Ec9kJ9Kt/v7rgFr6HIBZFgNwBbDeUQDOHUEg9N2tcwCdVA/AGEBEnymA1o0RAEvGuhNB7gUyBBAGxMLwL2NOkLKD1dEwoQKGSBIocTsBHf922gwY5HAAmwi5LjAxQLyFuVM3Xhd2+uKVYfAnksVJ+gOAAADAuchO8FwO3Mo1PydP9IBeAjh0YnQWHPKRjhFgCzTDhBtXb/SCIpOMpV/9vfUfNncAvR7g1PVptQDhHoCYA+sWADEgFABnAMUB07bjZgzwnh1/CP9mIQIGLxuMnQBuLgNGq1ZwgUIA+IF+L4AhwOGApI8DktoLEAxQPEjdqn0vPq0NhN/k4kSxYGXKf2CA7Iziaw0/E+luJz/VgH3XoDQDAEYfDSOAWwcaVWM1qVBPAIX/NtT9YnihLsjIqW39pxmAN/9nefI/0gNo1YqfA+jO879jIP/JBZ4iGID1AI2JAZYEvEAtA94TKnCTzv/Ny5QTgF7g4OWe6I9mfaC0AkpKhjIOGDdy5DiLAwa5hqCrA9iJEMkDkH0j6PZs4qr8i9dH9EnK0i/yH6s2UkCXcCtg374LnQAAyVi7443CROCBo6OxApinf5EWkN8p3d7fzv8dLVPNALwe4Hq/BEjFAP1MDzBFIGAKMoCuAA4DMA7YxBEgILCMucGEAOEHCw4AFbBBoIB1gvhSfqDUAeMCKqAdY4BwDkhqDkjg58nEMDoOBn7/6SsvTy+GXy1OivjTizggkR0rvNQwohW8lrMDr+xbdjQoAumLA42Ot6sozsgwz/+EnYhlJ7PTrv52/d+xIyz/rRlAbgoP0NcDdHdOAnoVgNMDCAYQHIAgmGYOBU0T4d8qqoCRAFtFH7Bc1IHBozkJtB8tT4UsMAiQKqCkxOiAcVVWIxBUAVoHJvlMKMF1ABwGmXwdDD/we680q8TJQHHCtQpJtyem1FM1YF9D8xKffHZpFhaBRH41OwzAPKBbBw6/RxVAP/7bfQrgXcx/awaQO9X1ANff7hRAewB2/ocwwDTjBm739AFKBC6XrSAiwKkBo/PaKxYwXgCWAcsPGnfbHCC7gGRxvBKuC754ZTXogZbFxcwj1C+o2NlRbuA+PBoGbkEiUcyt4EPmkwM1I/W9fu2n/6St/tOr/yb/c3n+Y/ynejoAT/739eQ/1wA6/5UCsDWAwcAmoIFN07arCrB1k6UBt25V8wAIP04EoBMYrPN/tDoXoq4TFRwwpH8J7hLNABYHdPVyQNIs7QZxHQAOXHHlgGHjW5LwSybsHkGvjIwdnoGA4YFLhYlsnAbDgcBDQQ144Gi1OOXHnv6d4imgtcl/vwMABJBrHwPo5noAXTxTgO7WHKgTQ4AQAP1k/k95EVbr1jL/Gzc2DMBYABAgagBTAU4bKGiAGGCwYQCpAdq7XgD5gUEOaMc4YFAUB3AHQG3xuwnciZh3owrISKzXFLDPYwadgxxFPpHnAWwZcLZmXCwRC2R9bXo/t/7vYP1feP4zB8BVAO79QGqnAKAHMD1gY60BtAgYu327JoBpmgPe27r1PUMAGgR4KGC51QjkmbNhAgEi/0EEAAmUlDAVMM6yA9uZTiDgBykUJPgVIkIHFAMLYNefCDkzRCogO3HtM0/uKwBca4m3boYLg08cOhC0gY/Lcz5O3b+9/E/LATTnQEI7AJ8C6M4VQMdA/pMLOAXXi7RE/GkpBrDcwGmSAaa58wDhBi6XKgA1AOeA9pYTwBBAfmAJc4SFH9AukgOSDgckDAfoj8mQ3De9ADy157F67kDAwGDfhfVgBsFkIfGeZQcLF/Do2Ixk9m1lf7av/u8Iy//gDEDGX7uAXbQC6GKdA/J6ADz/O3EFiB4AvJgCIADUNQiQFECtgOwDiALee49rgGVb9UwI4r/cGQm1BwJob3rBIVQDBANIDhhHFMBrwCCggMmuDkhai5g+aas878teUANyr0HL/9m+fb650GcN/wiX8qMKaHf88IEAAYyERtJb/zPuJP/d6wD7MAtAKUDLA1wfSQBmEhRAAO8BphgFQBqgMcWfMQDzA6fJ+BMGtmIf+J7HDQYGGG2rgPYSAbYXQBv9YIcDAAKcAwal4IAE54D0N1yfvf5SPYAA5Lx45wwEcjNQBSSy89yR4NlG03IGJW6v9vPzfzL6LP+d/s/Kf7sDuNsegO4BXxQKoLGjAbaLTnCTpQKBBbQKkOHfag4HD+YM0B4KAF4p3t5UgSFSB1IrYHOAXQOMDDA6MMgBzslQ1ROE5L/8E7nrz/3x2qUL9T6D5fDAvnpToAbkYK1nlwbJo2B5cNjDrf21Wkz/2xOAlrN8IwBf/gcVgHstQEj+2wpgiq0AXlQSwGIArQLGymnANN0FvGc4YJnFAa4XQG6Q4YD+/bkOwPgrDoCPI8e1s90AHwcUKw5I3g4HQB8Qw/P6scSsc398AUBwoV5DCwb79r2QAACAG5RseZy3grfONqpuCRUgvexP+K7/s/v/HSz63vrvzACmhnmA3WvpAUzRCgArQOsXGxsF0NotAbIPmEYqcPt7FP73jATYanUB5AU6HJAnagBbQ2ChH6w6AcEB49xOoB11ApMDvUCAAxLJgOOTiNYDOQlMwAyYDubEZk0hENSDmiBgsO+za8QA0AkkttYcEmeApAkAY4DY7fT9kf0/ngKcFVr/xwfzf73XA4jM/xAG0B7Aiy82VgTARSCfCJhOAL3g9zgD2GaA1QegBmifZ6mAIcYPUjVAc8A45IB2VicwOZwDZM+fTNROA6AfIPIR4gC+344ds3LPvQD1oJ4wAxu+kIEMAExRnJhmOcIn2sExoNp3fb763zKi/s/y5r+p/xEeYDoKYApnAFiNBQM09pUA5gWp6FP6gwrYSipgngq/cQLQChg82K4Aoy0GkBwA4dcMUCIogDhAQ2ByOxb/4GzYuD4Ju9tzu79EiCeYUBvoOrsQZMFjQAYN610rzKCHe2InMIiNBQ8cnVabiU/YFcB2/sOa5RwBsBVg0AFY7/UA01IAnUIUACcABYC6oV4AgYAxwDKLAQYTBywb7c4EbBUoEDBEGsIlAgDwKoFGwOKAQX4OQAwUOxxQax4AJsB7eUJGZmTjXD8nUbj+3AuPFQI/0J19wA/MZicDzta0S8g5QIqVCLn+X5z/s/x/CH6hm/+z3PhHnAKS+e/3ADqF5T9zgRtrBdA4ggGm4do+TbYAog1AHQAYmCcQICEA4cdOcLmhACoC7dsjAtozFWDVAKUC4IUUUGUhYHJQB1gqIJFQc3+W/wn5Su0PYKbjOQHMywR+DvHS/X02GwseOny8ODtxO7lPKMgOq/8WAOwzALnWDJAqwHrbAegSGAJIBchMwI72OYAphgF0/oMObBwGAM0AWgW8RzBgjaCpAJIBSAfwXsCOv9CBQxQCFAeAAsDXuHHtDAdMdjmgmOsAiwMSteaAHLNVjcbuHA6FqV8XY8FD8jDwsh2J7NpH3j79Z5//89X/WV4HYGrQAQjOALqbDiBCAcyxpkCKAWwA1PVwgOgEVPpjEcD4Cw4IdoLLmQ5sTxxgxR+FANUByQCSA8YJDmhnlYHJTAeQK1gc4ICE5oCEzQEJjxvMJwNyi3jr7DY6Dzh/TA0hAA4DJ4pDb/GXZvV3zv8GTgD6898ogPUhDoDlAfaN9gCmOAqAMNA4fQZ4T6Q/8r+uAXYXEJgIEAbaWzUgjzpBgYAhEP0hohcYVyI7gTAdkO9owWK7G0gkbpsDQjZc5Fkt2kAYA+Dt3xNOjU94ct7x/s31/07+h9f/yDMA8n5gXaw7gkV3AJ0cD3CK9AAkA7SOAgCsaWPxYBjKAEj9aaoR0DJwHheCdC4MT4aMdv3g9oEaQAgoKTGG4LhxVAPQDLA5gLEAFgHggOKgHyAzPsHyn3FDxLyAOCBDXs1r6/zs4oySEwcOHD5w4PiQjOzs28l/tlo6+R9R//UZgPV6BhQgAIx/d7SBTP53D78fgMMAL05x8r91KACUEyA5QFQACwPzeCvINYCaCqIMtFWAxgAwAFhC2hMsGedyAHWDXXk/WJhPhYCUgKMD/ByQuC0ewF4ARAAcEIRbwxwek0iIx/0l0tD+GT7vbwfL/x32/C8s/6fa9d/pADD43RECUR6gRwFMcRRA42gGmAabzgVB9Ke9R+NAFXypApbZOnDZYGUG6PgLCtAHQ1j8mQwoEa3AOFgoAkI4IJ/eIQcUe4WA5oFE4Ne8/oDBAHGAG0m4v3MxzAQOH5+cuB0FEFr9C0kBRtT/8UEHcH0g/+07AjqXA/uuBnMVgMp/8IEeRxg83vhxHwMgBqYZFTCNF4F57y17DxAwz9GBtgoQKpDpgCEaA8gAohMoUZ3AOFcHTG43mU2HoQYYHaD7gYTdETr9oBcF0fkvX7Dyt459r50kAPeVwT7Pdmu/nf/FYef/wus/0T87A5ByBpDaA1D5P8XO/8f1KwiAMdvpfDASAMT+vWmK/5kbtMxpBfEqQXSDhB/QnpyA9iEqgDpBqgElVAEIAY4f5OiAQS2xBMAuLraUYIqVwzHANYCKdgZ9dCJLRmFGRiJxB71/tm3+tXTO/9r5n8vyf+p651pgmwC6cwegu3M1aMeABzjFKABcU2T+4xAI8v/xMAYQHLBpmuAAoQB4FSAOeG/ZMpcB7E4ARUAEBwwRHDBOcQAyQJADJlv9oFACxXIzHcBzPZGqGni5QCBC7mJcCfG5ynf1lfnaqf3s5Iej/nekm//rU88Au/hnAJ3CpoCWAmwstlyPt348RAROwxc5gUgC02QfuIlzAKlAKAPBXhA5QFkBowUHtKfwuxxQIjgAEFAyUiGACYHJFgeQI1SslUBxiBTw00CODwWiTngZXlz4cye9P8v/HYWB87/h9Z+CPzXEAUAN2KV7q+7e+4F0sq4FMhXAUQCm/hMDwH48jAGEHTztvWmbpjEZKOeC85wqMDjgBggE5AklkBfGASWCA0rawUzgdjggaXFAuB70sUGO5IAM6+XsoAbIjqz95tr/HS2t6b89/w/m//j1KvrcAXQ9wC42A3RM2QFMYQqgNc//xx9XFcDnA5ARQAywfZrO/k2mBGx1NKCpAaoTaN9eEQALP+cAjL5AQFWJ1gEU/8owDhhUmN9S6IDiYuYMp7lyxCuH/1pGkOU9fJCO+xva+7f0+L9W/R9vnQGY6rcAJQIC+d/R6wGwDsD2ABqL+Iv8RxCEMsBY6QOQBphmugDFAMveE24wVIJ5dg3gHKCVoDUV4hxQxTmgxMcBNgZEN4AgcFig1ivjdrZASbbERrD2h3j/qer/+JAJQNozgDAFIOL/okcBmPz3AGAMWQFqGkAUMI2LwPdIA8zz+sESA9oL0iKw1MsBeo0roUaAaMBwgOgFDAJaDgIOaGkhIFkbFkiJCLvLq3Xtt7X/jkKFgVmR9Z8LgBAHMGABmCfEdwxeDewqAMcDhOIv6z/mfxgDCCdgk4LAtPf02rpfawCCgZcBBksKMH5AsBs0VYA4YFxIL0AI4CfGB+XLQuD0A3cW+6ht6n1Cvuz817U/2+r9nadA6fN/nvsATV2fIv+7dO/ungJPpQA8+a+Xzv/GXgCMMdMAij8P/3tyIjiPRgKwdA1YtoxRQHtDAdINKOUqMMABVSL+YgEGKo0O6ModgULBAfkSAcVpewIpMJCREfUKPfnBa7/T+xe2bBlQ/33s9j83pP77HEAUgK1S57/lAUzhPQCL/+O6/kcwwDRRBogEsARMs1UA9YKoBOfp02EWB7QXI0EJAcsN4AgYwmoA9oPjtBa0lCBxwGSjBIrz5TYsUHy7GEir+pvczw7Uftn5u9mv1H/E+V82/42YALRqZRkA/vuB+fK/n8x/DwNIHeAHwBglA2T4nRLwHp0MFASgSsBCfi5EcsDg9mwJChhiywCfDlAcUKk5YLLgAMkChfmoBIgEivWqXT8QhYFEer1AIpFtreLilo7zB+Gn8a+d/072m/6f13/3DFAXOQbqEnAA+gYJINgB2B5AY6399PIzgBKCVAMYCLZaQnCZ4ADHC1CdABMBhgOGhFUBmgyXjGMcUGlxgGEB6ga0GmRqIIl37aJX7Vd2ws1138vu+4tN7d9hn/puqdR/qvwP1n8r/1Xwgfz1DLC7c09w37WAU8KnwAYDjcMBMAZlwDRlBQVlgJAA70k3cB4/Ia4pQAY/yAEcAUMMAqoCHOBUAcEBhbClDOAkwCdEd94LhPkCCafui+yH/C+2av+sHbNaBs7+OPk/3sr/0PpPd4Ny679VAXz3A3Lrv/EAGje26n9YCbD6gGmaA9xWELNfRH+eqwIGKx2g/CDNARYCSrgOKBk3jmGgna4DQQ4gFgA9qJSAYYEEaoFiuulHrTmA1fuEVfMTnrpfTNvOfkf7h1z/b9f/9VNT5L8YAHZJ7QD083cA3h6AI4AD4JgK/5hpLgVYImA/7HlqIiBRsJAzAESfXhYNCAqw8n/IEEsEMAYYJ5VgJfMDWEdYqE6JFBcHtEDybvSDCe4L0FeJQO4Hsl8K/+DR/wj9F13/xQzAqv8pHQDrFMAUWwA87ioAXwkYYzoBFAFj0A3kNWAenwhIDljoOMKyGdRKMK99CAe4OsDGQKVbBSQLTJYcUOjBgOCBYtIC2fKVuv7LOq/+hqv7E07kIfOLUfcXO9nvzf/ckPxPs/6z7HevA/DfCyCVBxDOAEwCkAzYLsyA94wZtF+eDd0vdQBEX8mAhYM5B7RHDqACMLo9c4NK8xwNYHGA0wsYKTh5sssBqAXy840n4OkJsu9ECyTk2YBEdiDzhfqj7G/pnPoptJ//FzL7t/M/ov4LAujumwF0DL8fIIQ+VAE69d8DgDHGDwYNAKVgk6gBvBncb7wAYoB5UgUMHuxwAAS/3JSAUs4B/m5wHOkAs1AFjHM5wOkHlBZweIA4IJvtFBxg/qTKeSv2xbruF4ueP5j9PPcLw71/iL49/4+q/62c6EedAk5jBtA4WAE0AI5ZBCA4wMgAUwT2W52A4ABVBuZZ8W8/eHB7IwLyCAHIAaUBDmB+kFsHiAN8LDAZOaAQ3gINgeYBiYDb6wqzvavYW/l5/qdQ/8ErgFPUf2cGFPpcwH4pzwEGY+8ywBj1RvEfgwywXU4EAypgv8KAYIB5pAICDIAcYDlCxAJ5Q0rzQhxB2QmUOBxQSRzgYYFCqQWAAVpSXMRLYiBhtuEBK9vl5/xXPBF3636w8odof2/+s+v/pkbkfytR/50ZYMfAk8GjOwBP/jeOLAEq+2UnqFfQDgQRKC4XngdrmcDAQqsTIARY4Vc6wDaESiI8Qc0CDgcYb7BQnBwvLg6wAJ3sgthhTJkizBZv2YmQmHvqvaz50bmPCCh0sr9P0Pv3Tf/8+W+H33MGoGPkdQBTUtd/FwBj9Ht8TSMOgOA/9R7nANKBQgkuM15A4FxAudaC7ctHuzoAq0Bp2FSgpKSyxFEC5ApMDrJAoagELUVHUFgs89PBQJAHslOsYnvjfzOQ+7z2R+R/tPsfWf9bdW/lnAEMOIC+GXBoB+CvAXV49MfI7JcfKfwkAkX0nzIqAOvAPCSCeTgPmDdPEsDCwQtdEcCMAHgrbT9E6MBS2xAqsSDAqkAl7FAOEDwgtADOikNogJbkcrlCOZ/3+PS3isNy385+9+Snt/rb3X/q+m8pwI6RM8BUM4AQBSABMMbuAMaM0QdDxiAI3lNC0PaDWCcwb17wdNhgxgE2DkI4wHEEKscZDLQTmxjAgkEh6cHJGAB0h4pxGx5oGcRAQr7CN4t4sf5vyewv9tV+lv904sut/Xr279b/9Snqf3eP/uenwDul6gBedE4BeTDwf+tY0R+jZOAY4QfyNuApyQHAAA+L9ePWY/Kzk0oHLhv81EmxjkEVIA4ot1qBPFACuPNKIf6lHjegtygDvbkSHFdZqTmg0scCUA2KvxA/yhctiz8Wn30VygXmJVbhsWpax8SXO94UX1YbFPCl/p8Ll8rPjjH132eS/LttAt5/rtX7h5z/Y8+EtS4DkPcBUPnf6Yr4V74iESC/PBkyAwip/7YGGGO3AQIAAgTIAk/RFksB4D0NAFIChICT8pc+YRxQrjmgFLb0A4IcsFqjoNLmAM0CkytdHUDtAL1TACgu1ADwagLf+lD8jY9l5n8n/x+c/A8FgHnu36xZ6p/kk9xQ9e9Uf3/97+5nALXUTyzzX/3EL4bMAPzZ//jvHv9dHdYB6h5AtQLT2EBAM4AfAAIB0AZwAJTb0Vc0IBjA5YAhNglYjUBlZSW+81YBUQom5ysAFA5SAEgz+i4AirM1ALwrAIBq/tSPAADGi/z3nv0Jy//uXfgZcN8EQANAsL/6iac4HqDpAB4PZ4AxjAF0/ScpoDhAiMGnNAb8DEAIGOwwgOwDGApKhQ4oRRloIFBCr9UlqwUNrB5XMs6dDVRWChZADHgKgQaAYYBCu4ZbXkFLXuU1AMSfshjAPeXtYwCq+6L+2wAYz2b/njuAevI/2P9j/Dt2d+q/zQAWAELyv7Ev/xUDMPVvrCA5ERrDOGAaKID9oQxAVcACQLmuAbYdhOlfiqZgafhYAGLfWyKgUnIA1oHKSqEDHAgUDgoCQKu2QNTDGYBirv45i4PpX+hjAMn+PgbAp/84Z3/Sqf+tovPfMIBUfy4DuB6gf0H8f1fHGD9W/RcMMIYzgEBAWAnATgBEwEKHAco9HJAn/ADigCEaBKuHIAGUrGYI6E27xDBApVCDlbIIVHoZYLIGAOl0Dw8EdhgDBB0/0P3q/3mWZoA+kgFy++RaDOCp/uvTrP+tIuo/OgCcAawSEJwBhNd/XHVcBTjGjAPFPGDMtKcw+7UOfMLuBt+bR16AcIPm2SKwXCCg3FECpUQCpS4NrJZHRBxXsISHXy+sAr6GgPSA7s3RJaJTWnw5FaElYwD5J7waoNDp+/uwea90ftD4sxiA8n+80/1b1/+7+U8CwKr/3emJkO4ZIM0A/YIMkH7+EwPwos/r/5ggA0zTXhDseRR9sILo3VbBAZwBFlo1oNzGALGAkIGlhgWIA4YYFjBKoNKgAKWg6AcqfSgoVJvuyiB3SxcF9rIAUMgAUBjo+G3Pr4/ZfcSZfwMAevaTzv/A/f/E9f/B+t/dsn+x+vscQMMAtL6wuwA3/xuH5T8rAcwOYKpwjOoDn5o25r2nnhIqcL/0A8kMlBQgRMC8hcsCJQB2eTn5weVGBQoOIEeACQHigNW8G+iNdYDZAXxNDl3KGRIrVfRdAFgloDDg+AWv9aPr/SD+5PxrALjZP9XKfn/+d/ddBdLXdwYwggFqk/+/023gGE/9H+NTAcYP2i+jj0CQEAAEcACAMzxa9ALlNgeUii2KwJBSwQGrJQhcJVAybrXWggwDk+kVWQl4NWC5HESEBoD4ffXPWehze2H3sXMfo98nVw5+GADksz/Mdf+s+jvX/3fhdwBw6j+/CkhPACwGmGJrANYBRNd/AsAYJgLt+q+QoPxgyP+nkASeEsE/Vn2SL2EIz+MMsBArALw9UX2y+li5iX+pKgMoAawKIEDAot973hO9S3qP4zJw4RPStxNLiEEJgkL5i8cYBvQqf6L62BNLvQhQ/5zibj4GAO4yuV/+pvVTGNeHAYCf+5l0rPrNbk71FwA4Bv948E9ZLa8CYSeA+z537MqV6y28Z4BtBniRASAtB+B3GgN1HP/fzn6HA4wbePIL+RP8RX7nh58SDDDP1gCD9/+o/uQXJ9tzDJSadlBzAFcCq+dV//jdxx8+/DGUAcQAskDvyurvPnzYXqUy/AIC6t/F4oCl1Z988aX+ex9/ckzcs4llN2cAWEEA6NwvxIwP/hTTNQIMAMS5//Wzj9H/B64vv/jxmPL+df7LnuVD7v+1OMl/4i+/uhK4CwwDAE4AjAawZwDR9V8AwPL/TSngQBCdwDSR/k/tn3byy4cD6wkiAMYAGP+FP/J/qS9PlluucHvRBQgdUKqjT1WgpER+jy8FAKgnrPZ831JRDSTvWwBADIBafyLwd7485mS2ZgCxPAxAuS+mPb6fQgNgqgYApf749bPd7/2jU/05AMQEqO+x4E98xZkAcgaYwjSATQAp818ywJixIfXf4gDVCY757mHPekp2ApwBAv9U32kEUPhFNyg4ACDw41effPUJvA1ZDX7gagXqcuUJlH7l+76lShHQNgDoo8XAj56/9UmaAOiD3R69V/V+tfenGKF9Pw4Aqv2BP/vxsW78GWAaAMb98f3EX9knADQAxBkAPQtw8//x6PxnDOD0/y4DQAV4SqiA9z72/QsQAyAHMAb4JPinvuAIEEpQU8AQ9U9BHDBE/e1q7AV6w9sXD0cAQKpBlwGQBLx4/SotAMxic17h9fXx/xTTle+33mIARICHL6q5+tcA6KLvAuf/ia0TAIYBMP4vOgCIJIDfWRioE/D/x4QzAFWAH73/AsAAog8wDPCJ74994ukF1FL/FFgHVq9W3+dHqgAlJSHft5T3BQYAfQQD9IHtB+xJLwD6kMOj/jl55otev0/ITzFCuf5GBCrt7/n2Hx5jzq9hAL38P/GP/ASAzQBTvmAASL/+6y7A1/+7CBhDneBT0459+HAYA2AJMBog5J/qmEDAAIy/KvOyBjAAAAOof8mvqBvoPePDlACAxRmgD4IA3vn/4oervQxACFAAwIxXS3y2NOSnGDFeun6cAUTv50vnD8sMAowG0P5fyE/8BjsCpH5ieQLEYgDpAaST/8wKDq3/hgOeQg7Qef3ld59g+/exZoD9BAEFAE2VH37148kfjWzGIkAcABDQAMgjS0CXANKD5eovkCvQ+0fzfX/ExuvjSABUUu73QSJQ/52PfzxZ/eMn32lGPtmnUG/GAH04A4jIaxTk9gn7KUaoE582A+D65MOPv0Bp88XHLK6fmMlPkAFe1j8x/Mt98sX/aApgJ4A4A8AyAKhN/Yf1+zpjQvt/Zz1FRWCM+l/+bv9+coS+sBlAA0Arf/KDBs9Qf+7DJ4wjYBgAXWENgFKQAPAm/x+/FBNi9X2/6t0b+oHe476IZoBK5Q5U6ohALAv7TC5Vf/ELE3/NADLQFgD4ytU/BSn+3NwvNANI388wgDP0R+/3mGqJP/ywu776V/1fa/+n1RX1TUT3P0f/xPIKIDR/bAbgJSBSAPwugIE6Keu/xQHT1P/flxB+hMD+L0wXMG//MgcAH/44eKGaCajU+7G8vFxwAC8BlgYoXQ3baEJ0Bdqo77u6N63KL1IwQGUfyQHqB/pR/EKfchUEFtiUAJBe3wr1U6iuzwBgqthTgwAwzl+3bvpf50d9/w8NAO3/6J9Y+v/PqZ+YnQA0DDCFM4CaAaRV/3+Pu05U/+9QAKxpigO/AjdwPyLgC7sNXHbS6rcHL1y4kDCwVJ8U+ULGv3yAzQB5hgHQF16tU3UpdoVaWggC6N07GgAQs0qKnOkCT4qv+2jopA2AXIEAmPWcdI/7aACo8/4+Buimnb/13dR/+gt19t8BQF/WBZ5UtwFVvCNLQD/OAFNsBqhV/iMC6qRR/3UJgCKgJMCPFH54mRKwnzYDwJdjdPSBAeYpSsfwCwpQAMBOoL1hAGEMrFb/Vk+gK6D/UUp6Cw4wAOjtYwBcfZAHKtXfrFbRVv8LbdIAQK7Z+KZ/CjXrtxiA+j4bAN3cyb/67Y/1EyAtAJD3r35AZf50VL9w3ZwAdgBgMYAv/iH5TwwQ3v97GED9LCdl/G0G2MpLwJdPLKT8hxeBQOFYEgCgwDBAe14CZFOgHJdjyADaFcDglzgM0NsPAMKAjvcxTH98BRARzQBqzgPvDJjkrJ8xgFzdHAboxhYVfZUG+glATgmA6b/+iWX8+6lve8U8DtwCwIuaAWqb/79XGmBMOgv7ABWVk09B9J94bz/TAPvnWSIQ4j9voaoAqAM0V5SXSxmgAFBeSsbgx0wSgArgAFitAbC6N3JAicUAYnsYALf6m0/0oV/po0XBSVkl0mIAMezVoRE9//jx6qcYBrFfR52/AYDMfJX90vtR/88y/xkA9PX/OuGV/68tEXMFAAPAixwA/g7Aq/85A4wdm1YZiGSA/WIufFLXf4z+Ms0Bgwd/xZwAqgI2A7QvdTShBQCde5T+nAF6y/zv7WOASosBMOKVlSctUZCCAXKty/v0TzFeLosBsO/rwhiA0t5x/rtxAND839EAMPpzGaATA0A/DwMAAiwGSDP/CQO/r5NW/TcI0D/LEx4G4BqgGvKfGEDrABXQag8DlGPE1f+UDwA6aqt7i62+7wDZFYgdBIBmgGP4xfjK8awtqOwznlhivAaAyHcFAPx8fB/M9tzxfTDn9U8xXqp+wwBq5s8YwESfOb/y//l/5N1/LQ0gp/+WBkD/32IAMf2xGUAbQbWr/4IBUvX/9tI6eP97WAT2P8UYgJwg/QdE/JctVMsCABGABoA4H6SdnwAAhqwurVb/WUQDnwyU9lYLEeABgM5aWRJ66ygqjghlAJn3fXIrAQio+6rt4z7jp2oAqJO+hgEC1Z8zwF++1I8A5AxAh3+0Bjip5n8aAPpp4DYDvPh/UzHA73wYoFUn7ezHPuCpMVrFYvifYl3AGMr/GQwANgMsXGgAAIfEBnMAAB6AA/Tf9DGAOoH78WqxNADKe7PFGEAUhvEGACfH41fwMgwwXm0NAPG1AgDkfB/4W/p0//gB6qeYKlW/AQCudS4DsNqvnF/GAOLsL9MA8vSvjrea/9klYIrFAOIEgGGAtPp/zQFUAtKr/1IHPqW9MCIAVgJQA+6fxwGAJ8TYcksAYwB0hcrVf/nHIABKV6/+mFMALF0CVnMEMAaQ0sAwvsBDJeNxqgj4Xv01zHJYjAHGs2t7YH1sTfsdAKxbv25dN4cB7PjbIlB4f4YB1P1/jBEk538OA6D7ZxgA488ZIN36//vaMsBTYutZwIdffvEVLGXw4effwa+oH+Xjr9ylTWT4nP7qV8rhot81TvmH8LtwLOBjDYBSpgIfBmv9E1j6+36CPvsncqkmi74Qv/ydPgkkl3ZWzd9UfwS4fjy8GAPkKr1PjD8+9U/Bv91XH8sTDp+Ij/Be/T//j3Z+P2b/gOLfJfBPqH9i+oeiX3rYzwDp+n+cAVL2/04NsEZVf3k4/Ku7tY5B/EuHtPnw4Xu+PpaB1gAIrNl36acADaAQ8PEd/cTiAIBhgHT7/98bBqhV/sP+8eF/8xIMUHry3wCASsH1QQBgzcf34+/WT/E/KYb/6f7E8gywAkD6/T/TAOnWf4r/U2P8J8LuJQDQF1ptrOH/CANMFW/rpt6ln+LLuwQAEf/ffecHQGj9x7c/wk6XAUz+gx3870bAMfQF8fXVf7IErKM9dfy6T+7Kt9Kzn753DIDGYQwQVf8h9giAP6IITI8CKPZieU8F35V/lS9OfuFnAHKHV1d/+Z8BAIZ+/Dp1xv+u/BR3jwHI/Q1jAH//T8kvdloMYOU/rjFPVX/18Zcf3lVZ9uXH3/24YkB56TF+Ip6XAMLAsU8+/vLLD/99AFhn76li34Wf4n/0vX/vEACNwxggqv+H9Ud8AQTqpOsBMwZQ64knntiP21nzZsyYMY+vhYG1tNyzSuE1AHbpgAEDSoNrOhYCdABKLR+gfLVavWuxIMq9x6da60TyrwPmn4r5v04u+qwbvnULrEDfL2d+rbTzZ6++2gewLv8PPAVQ3wOwn30bIMr/sDOAIfUfwo6hVyWg1vmv4/+UiD/DwDz5HhxBhoGFGgJLYZcvLF9KGz/q1X6A+EgIaA++4IBSHwrEnLB09XQNgNV89Va7t3wfXOt6r4PYB/e68YF853mvgy++6ia2N/rdAo97k3O/VoGr/nArZ6hj8P5/gTuA8SeBuHcBSL//F9n/OwJCeiLQk/0CAU+BG2xxgEAAhH+/jwIGL1yKo0HCwOAgCwxAFAwQq5ziP8AigOkU+lLBA1+qA2POEnFf3XsUBTsk/03MDROsW6fyXcZ6/LrQ5ct9Yfnb5q+42sef/+rpL8rT6+i7AWCnTjz/A3cB5I8CSLP/p8pvJEBKAITmP1WAJxwGEGuGYADNAgvnmcngUtoLFQMsLQ/gADlgQHuIfQADBIPS6QSEAc5swGKAUavXAQAQBPAeULBuHb71lpAwL2SDkB0eeYw9vNatc3K/G0/+Vmrz/O8ezP+OfdUJ0C+c+//q7Pfk/5QpjWub/7/j+f9HGf80NcBTIQzwhFEBBgMzYCsMzGPx5wIAwr9waSD6A+T79ooBQAm4YoBoYPp0eKmW8DsZ+lGwNQrwa4p8b0MDiAH1MhjgzJ/W6hayRPJP6hZW+93qr/K/7xfM+A95CnCg/r94R/WfM0CqEhCR/4oCAhwwj0AQxgFLqQIsXaoRwFEwQLyIAwYIFUAfS0dg9Fcca6OA8Ka2Ik4CITAKGCWQIJgAP++tNvIBAeA2Vjd7dwvkvhX7Vlb+d3ee+8uqP87+tKvwnHX/f2/+T7k79f+PmgP++Ps0NEBI/Y9AwP4ZiIAZVi9g8n/wUuIA1AA+FsDQt6f8FzqQKIDe4Tjowy8/xnmT6Zw+xvhP18GHZZhg9TpBBoQClfOG/GsDh26hmd+Ncf8k617fkdofx/4/fvyFuUzlCyf7rfJvxf+26n+g/5f5//vIEhCd/xIBTwURMEPsKB1Aq9yHAQUDqQZLzfYZgdXTBQJgj4ItGUDywGrSAusUB9Qm/7u5ed9tXSD75T1+Rk2CTyYFa3+XSO0PGPjEulqwY1r5/+Lt5f/vbP0vGADzPyUDePt/1geqZakAGX3DASt4L0gicLAEga8KoAbE2LcnKUimwAB2aNi6XnK6XKvhRenP1rrVVA2UGhzFRAC8VqfEQ2+GApcCRvGzPt3s3Hfy3639+tmvHACfBMS/W/+neJ4Dclv1XzGAiH8EA6TOf10EfBwwQ2BAcsCKeSsCvYDNAUsDHKCXZIAvPfFfjYJw9XSbBzgQFB/0dvY6s9etG2VtK/N7j+omtrfudxFb8P8kq/qb2t/KX/37Mkb77t9a/1n+p2CA6NiLbSHgSUkBqAQlDSgGAA5YAdv0AmxZDKAcoQHEA4YD2gTM45PTqS2gvoCtUQEuGKVRIOO9Tsd+nXxvPnajz0XeU9zXeXJ/lOj7eM8/KdD7+Xy/vua+X9+lnf93Vv99/T/OgnD/MZQB0sj/JwwDMA54UitBUQRsHbBC9QJy2wywyqkEWgfgy5nEf/wjtYUi+qt1JRjF9moJBHitGyVeOv/VK7C7rRulA23n/ST4hUlC73fr0sVkv5P74m5fgdrf3cp+3Ppy2R+99b/fXan/v4vO/z9GicAU0X9CSkCxnhQYaIMIECJwvww/Rn/GCiwCVAFWBPKfOMCEX0jAcmMKShSMqP7ku49xBANn0WBuVIrN4YjppZNKAwxAKT99VO0Wy3cZ+1Hemk91fxKgYJKu/PDZJK37uvDsb+XNf3nff5goYVvz40w0gNOp/y/e1fr/+ygGSK/+m/wnDnhS6YAnZ5hOUPcCMwQHrJgnILBU6wDBAvR+Fe3oXgD3CFjCFxoBwR8xfUSpWwOkFoiMuHh14/nvqff4CxRvtbvYGyI+qZXD/mG5r+/5Zz/5L/j8r05e95ffAey26v/vWP8vK0A4A6RT/xkCnlQYaLO/jekFZzAMSBJY4YqAcvVes8CqASb65bYSRCYQPcEIQgHEnkDgssD0dAhgXfhvycgjGCbpCiAO9hsUyNxvJR3/6Nrft6/3uX+e6t/J7/5PCT4Jvlb9v7F/qP+X8fcCoLb1P6AD2igGmEclgDkCK0gJzltq+QGMA8oFB6wSFUAggFzhMB6A/EcUTJqO9WCEhwUQCeKVkhO6QR0YNcrO/knduln5P8nO/UnE+ZN47gcnPm717+jP/34R+e9U/9vo/9n+fRoMkKr/t+q/ZIAnYQMHPEk6QOQ/0wErqBc03cDSgBJYBQiA8IsqsErqQGchFkbglvbwCNqkAzD6Izz9gIp6Kk7oxj/TzD9qklaAk3DRe6r5EHuT/a3syt8q4Pt57/kb8P54/bdm/3eh/msJaOq/HwC3U/8ZBzxJW3sBlg5Q0QctsHQFDQQsDpA7qAQGBDyBASL0eiEGpB4gFEzyagK2uwk8TII9CiMNH7vJj2pTBRAh7ybfG8WPOAhGn3X9Ovf72trfk/0d06j+t5P/Xv3/Oyv/QxiglvVfUgBsWqoTlBygukEpAuatWCHqwApeAyQHwCIRsIoYYMCqAQM8LAAcAAveSRSIboBKAPHApNJJ030rrBJ0Mx8o77UMVKzPcl8unfut7Oh3d7S/qfrBZ350cqq/p/673f+UxlF3AEmv//8jj74HALdb/4UMxOg/qThgxv42hgFmzFhBW3IA7aUrlloYKKcqIBhgleCBVQNWBTEgfIER+NJL5r5Ag9nTrZdhA5X9znbrPX9NIt6n2E+a5Ik+Zr9mgL4m+p7s75i2+n8x5Dngd9z///6PoSWgdv0/RwBbKATbzNiv/UAIPZLAjBVEA8ABC1cIBNhugOaAcskB0hN0WWCE5gFFAQoFKtq6EowaYbMA9QeT6E1iwF7dJoUuxfuT/LnvnfmFpL9o/a2zX87zf8Pqf+M76v9/Z9X/IADupP4zEOyXdaDNDLFprVAcMAMRsEJxgFsGJArEIgYQLBCsA2oLEQARt7nA2ZPwxbJ9Os98FXs7/4MICAZfXeWv9T+r/ZT/dvan7v6n3I38T9X///6PoSXgtuq/kQFPqgrwpKAA7gXga4XmAI0BtxFYqulfdgTqlKDLASP4FiCQOLBjP2nEqBGjlDK01aGK/Sj5Csv8VhR6f/Hv3iqY/X2jkt85+ZWy+3eeAViL6/+j+n8fAG6//ntAAGvGk5T/+wUHqPxXkZc1wKkDq8RexVlA84CfAQaIUiBQMD2gCtQeYbhgksUFLPjhIPCnv879vnbPbyKfMvujvH+f+3e3+v8QBqh1/+86ATL8bYQQfJL3gqgDBAJmrFBrKb6WenoB+YKwwydu7C0UjCA2EDAY4Vsi9kAE8OaLLEV9+qQ0llJ/k1z1131YmO731H4Reyv++vTPFHv275n+pX/9f3T/HwTAHdd/0QlqFDAOmGF0wLxdog4IDlihOGCFwwGrVi1VEBAw8HGAVQfCws/4YBK9YE8XAZ9uYyA69nrJMtDd4f6Q3O8bYP40vX9//j9+1/p/LwPcQf3XXqDigBnw9qTgfxn9XUYJijVPgmCF6wia0JdLEnARMNenCOVbYGHQR8j8n+6EPr3VSuU/xn4Y7WDue5a39oewf7D66/Svbf6n0/+7ALjD+v8kYwC+oBTM8PYCggVWcBZYGmCBVavs+M84XnO05skBhIO5A4bxpnBEUBOOGDFsRAgcnB2+jp04evT4pEki72F3h9DzzPfXffUKyf2o7A/M/muZ/2n3/3I9VufO+3+L/40TQAXgyTb7WQUgErA5wOiAFa4OWMVYgDAw5vAf/vCHwyt02g+Te4DCQupKYKEgYg2jt0kn4Bv+4XgrUQJk5iMKMO+H6eT31H2H+3Xf37G2vT+l/4uNa3n/vzT6f5sB7rD+P+mr/4IBnmzDGGCXxQBGCgoMSBZY6ekFBAvU/OEPR08cl2ww1ykFwzDzh8kX7GHODmeASSOG0WsYxRxerYbJfD8G4a85MQwi3grDHej4+gayv2+qyh+l/SOzv5b3/0vZ/wcY4I7qvzULMMFHN4BhQCJgBkWehT9MC66yEbCq0R8Ocx04l8IvSWDYADfuZrlfe/JfZrx4Bx9a4asVEEB1q2Eq8wEBw7qrbef+sO5RlV96/iFXfUb1/imq/530/5wB7rz+h+T/m0++OeNNEX14duTJ6jbwjI3jx7gWlK6AxsBKgQGI/krXD1gF+XgYn9IhtOAqmf9zlR4YZtTgsHT3JM9+E7/HSmD6YSuBck7AF28azT/Myf2Jcs6r6v5Ekf1906r9nvx/MXjyL/3n/9Sq/3cY4A76/5D8RwagN4g+vODf8g9HZ2ARrxEkQHbAPE0BILaO1hD942uF7AMtDjj6B1qN4PMa+NMnEAUnDh8+fFTygZADAgsjhg0bpl7DRP4P4782gr4f/Q58BekOkZfrOH6TY5jz1eIbgggYVg1//OibrbpPfBO+4eGT3Yf1HQbRx9gPC+r+iX2d2m/l/1H4D5yIOPfn9f5vo/6n6P81Axybdof9/5MR+d9GcwABoI0AwK4ZK3YRA+wyGDhK+o44YCWVgBUuAhgAVtF/B5kA/7OHB8wdhltUAxVxthkO9Kbv52UAAQD88xoA3VvRL74J0T4mfoGyH/NfZX2g72dZb9d++tkjq78v/x+/2/0/Zj/sP9a5/57Uf4sGkAM4A1AzsMtWgQIAEP8VSwkDK6kKrAQQrHRwMHeuBABWAQEA2RLQ0r3BsMglAEBrksl+wwBQ56Hq02o1cdhE+sUnuvdtJQBA0e8e0P0TKf9DLvRX1/sJAIT2/qb61z7/a9P/y/V/6tx/T+r/m5IBnkQOABbQGuB49TGI/C7TCeziDMDUIGBhldieJRlgrmIA3MABq4D+55pQKhQYDggCQMVeNnnwmdAA6ldF/CUqgAHeFACYKLdhgIk6/zsF85/Xfg0AjPwc99yPT/3fi/5f5P9jAICH7rD/D81/wkCbNlIDoCM0A4yBXW2oH9hFGNhF4Z/BAUAYOHb8BFTKPxw+WnPiSYaAMViIqzUA5sKSDDB3rmgK5kL450oGmBvJADWGAezVSrwTYl8ohYnD+soS0FeWADf3CQUTaQeu8nf6fsYA4do/xez/bvT/hAECwLR70f+/aXYb5AHjBsBe0cZkvwQBB8CJP/BVM0OxwErxjx8EwNy5A/QeprYkgLBacNQDgFYTW4l815v+85jpAgDw2THDACr6mPsTO5r872Tnv3u9nwSAnf8vRuX/Pen/xX7sIWSAe1X/IfpvvilYoE2b6prDjWRMq9u0QQZ4miLdhpeAlSvg7bgFgD8cfgIQsFL2gRwAKAckAOZyDBAOCAqEg7nDFAbeRGI55jAA/KcOH66pngv5zjTAExOxyAsAYKMnGWCihwEACxNV/cc1kOV/9Qnwrumz5/DvneinGQAiL77zyddN/l+HPw7/SsB8J99I//nft9f/Y/4/9sILD9W57970/w4HHKthIa0GDgAm2FUjAABgsBig2gYAaEepBQIAWLVKAGAVkj+uYYGNleAprOpK1R93GOCwhNkxkfPdhd47NnEYaHyHAY7ZDDBR5L6u/QPpRZmP3/AYtnz49ynvBQBQ+9PPjvmvvnO1PvfDuO9wtar+96L/F9kPrxfuq3PfPav/Iv9xtXnzKI9o9a42u5ACBANgBdi1kgFgRvVTK1esXLly17GTJ+gf6cRKgYAgACQDyPAPMBgQBDBM6AD6PiuGDVtB/zGh/F0AwE8lkDFRsj2sYX0FA0z0MMBEk/sY9om29yui3akTfefn+hkG6GczgFgnZf3/vzxL/nDdx/53r/9/TDDAfcQAd73/dxnALuvVkP+IAcUAK2wGgCpAAIBecCU5B394QvQD4SVglQy/RIJAwXHUjE/DZ/Tdd8Gv0F8TCKkJAKDRm4IDpOCnDBcMACvIAB0nUu4PVMoPcx+/4QlkAAUA8deAAWZqAFDca+b0m2MAcPi6rP5Wmhx9/F72/5IDXniwzoP3tP6L1Qb/zxqdOPZmm+MCALuwAjytGGAXE4EY/BUroFoffwoxsIr+wnGhAzUAVjolYK6AgLPoP/8mRFswAEQdv8lRgQ4mAlcdO07/8mAMQvw1AxgRqAGgGQB/CeM+UJd9ekORU4P1n/5zIPyo6JxE7R9gAFytq+V3ltKf/n7j1tdPEjaup53/te//VfwRAGPuQf9v1X9QAPR/j1JQAuDpp2c8vauNiNAuWCt2UUBkR/CEoMKaN4EHiLZrCAsrwwEQDP8wBQDOACLt52Jo6ftptT/7sIi0YYCJtBQAdBcwUAJgIBo+A03sOxEDCADMFAAAxdfpOv1prPwSAFMUA0jl93/foO8stP8b9GdQ/Z8k4NzD/v8xehEDPHCP6z8qAKG+DAAg/E/PaKMYAMK+a5digNkrVjytuPHwLog7/cZKqggSAGU+BpCrpubE8WMSAhIAEgmzFRKwOVAMgBEf5kTdMIABwED1+5IBtOE3sLrmxImTLyMKAAECAJ066RKg836O+myKFIH6jo/0X75OACC4/Ija/3X60/eu//+jjP9jLzxQ57ehGuCJu6L/cdP/5En9GbSBwAGyBBAD7DIMsIt8gKM1+AsngAJqNAAUA6yUAFg5V4rAVXPFhvUHZRDMdRlgrqoFIucNA9Ci/3T1RFbuLQaQvzhwomQAon+M+UDxTWTX7wJgZidN/BIAUPs1AETnT8lRTX2/4Avq/rwAuJv9v1q/qVNnzD2u//AiRjuOnysAUA2okQwAHYFiACgBu+Bf6ChIgaMi8PiHGlEJWOGWAECAbAPLBALKnqJ/OB8DNBqmIIG/N1EwAAV5Lr5MaR/oA4D6xY4TFQNMFEnfkX68TgNF368A8JxigH4OA6DvYxiAECCiTq6PYgBgfgLyver/OQLq1IFhwD3s/8UmlJ+wGAC6gKdrFAM8bRhg5a4n8B8EPmK0dgkA/IEzwErDACtlF1AGMYXXqjIhumwGYG6RBsBc0oOH505Uiyz+E+kzwEC16L+DuY5bAYD+0El0fVwAzJkiGMD4fhT1E4YBTlD/7wHAXe3/ZQF47P8AAB66t/WfXqR0jjEGwLWrxpQA0QXsQg2I/3rH4SP+0Se8AFipNcBKJQKRAsrmrhRxchiguhGJfw8ARPrbAIhggOuQ9uJnwNATAww8LGM+kDHAy/QzVyPzuwCYohhA+/4q6sABbyjiD2OAu9T/q/oPbw8BAO67h/2/2jV/uLO1cuWbgV+rwd5QAAC5oAw3RfhpwQdzT6T6r2JoD/t/CwAQ/OuGAUT2d1R6fyZjgOCiyh9kAOc7B//uiXvY/0sIQBNQJ9AG3NX634Y+Pn3s8L0AwErJABD/sjIggFVlVJHnlpUhAibeIQCCoL0OQZcAwOTvpMj+hIx/KAD6TQkywIsp/0lq7l3/L/P/MS8A7mL/z1TA4XsBANkjEAMQBxCxl6XNAANrywAKABDtgfQSoiMlA2gAyMxH56c2ALjr/b+CwAMAgN/c4/oveeC4mQbWfs2eHQWAlWUQfVxkGhwtw2owt0xH8PDR47vgu9eOAQZ6GAAAIDWAqPkDOw2k/qZa5H+nfo3UNzxRff3EUfW/ewLiP+cNyQAvTrkdANz1/l9BALrAOnWO3bP+n20EwtOk/Z5WW65dYreALfQgbfw4e9dsWitnQ1eI751VprfSAIIBxJKSj3597kBiBbYnDvTtgfQKWx07DRyocx9iPnDmTJsBRL7P7DdnDs765Z5C2zCAOvExhU/99eGPez3/f4wXAOoCrT7wLvf/bd7UXzz9pgi/QIBYbTQCQtbs2SvkDkafrVUi/ctEV/iHYxIBuh7QEp9MBCzQmku7bCJuE+JUEKCF0R84EMLfaWa/N/8g3d9+EHdheM5EBMhLfTH3YcFHwRyBMz8vpoj9Pev/BQL+DwHgwXvW/9vbxL+Njn4bzQEtDAcIFpgtNjEAsYBAwWzOAObTVYgA4QMcRgTIjqDGznud/2Ui1G7uTwwHQSd8ibxXeyZ8dVSrwJnXxQjH5D7uOYIBxKj/pDzv25pyv7U//+/p/J8DAF73EQAeuKf1/00r+oQAXPgPV0Ou/wn4qsUuwQMSAbP1e8IAUgBiYKW/Boh3Ag9ioHq4RlVgxQayKmD+lw0Ur7kDJQbSXQgBiDu+KOD0kqdXjp6oEd+6RuY/xV5m/5zq6pP44xx+XeR+a+fMrz77c4/n/4EKQBqwjmUG3+X+32UAU/8tALSQ+f+04QCV/fR+18rZWg2oasCrAiY/MUDZm7a0OkH5XlY2MLAn6j0wPQzMHGjl/kwCAGz7ANvh6zrz54j6D6w/R/00L1LWixflf+s7r/+30/8/JuP/2G8FAB66V/2//qpNoP4zALQABDzdooXSAi2MBNA8QCpAYsCqACL0Mvz4Zp09OlGWYiEV0Lu0EDDQxF7mP6w5x1lzc/gYy33NAG9IlmhN2e/L/8ejFMDd7f8ZA5APyETAvej/Q+s/Hrg+8TRe4nX8aQKAUgG0Z7cQHMCYQGqB2bYekDxQppGwsuy4uoKo5phmfifsA8vKapvzLPIU+04aAP2u16j277jJ/jlK/784pfV1gcbXde2n/G99W/X/LvT/sv5LG0iJgH9n/Yf3aA/CelP1gi3k2gWv2Sz7Z+9ShUDDQPGAqgFCBigKKJv97spjeCazukVIzuMbfWAVISrnVd7Th4E689nqN5O+4bE5nuzHa/3AE6g5cf3F1hD31oIF7lb9v+3+H/P/BSUBlAh44t7qf7f/N6uFfC/iL1mgmc5/N/icBeQuU/VA8MDssrfhFU78tKywv+vEfeBMJ/sHzuShV9mvdr9A7Cn/W+OeI7eu/YiDAAL+Tf0/q//KBSARcK/6f3/9Z5kvwt+Com9YQGqAZlQJtBR0EYCvMrFXvkvJj5/RK7Lqq+Jv8v9diYGZ+P5divlAi/kVBGZ6sr+fHXmV+/L9i7hV3EX9b51G7O9Z/8/yX0sAFAH/7v6fUNDizRacAQgE2g/A2EM1mN3M6gdCWKBMYIFAUKZQQV+UvWtt/LoMYlxGkX5XZ7/6SkJh5rt27qs18P2ZTu7jnkMvN/5W7rMdTP9/f/8vMPCgBsAD/776zy1Aw/0s/yULKBIQCGjmLQN6idhD8iMXzKYgl6lol/HPzQviLd7jLtMomCkpQMd/4MzQ5J8ZiHuQA1T8W+sXhb91Y8kDj/97+3+e/0wCgAj4t/X/LPsp/1uYStDCqgKSB5rBBgyIjevtIAvMnl3G97vss5R7IN8Igpms/r8Pn2LOv09bfO7J/2Dsp8x50ZP9FP7WjRtbReDx/0T/L7aJPxwK+ff0/wYHLaLy3/DAbOCAZir2GgRRPFDG5d9sxQVO0FnU5ecMBO8O9HR+aec/Fn0MPWa/HXuZ84CBx+X+t/f/AgFy3ccA8MC/q/9vY6vAFroLdEGAma/7gWaMA96m19uCCd6lvVJqwgALWGG310D9Cuz3B75v5bz7Csv/1yHvXyfWn2PnfmuT/a019bdG5v8P9f8CBawCwETw39P/GxXop34bA7SAAkAKSBZ4uxmrAe/qj7jFl5DzszHWQvHNFvkvQq6BIPJeQwDXzJnwpl/ve/L9fZP4CgX+1ZreXlSuX2u1kPlF/Zcc8B/s/3E99n94/Ovc92/p/9vo6v+m4H4OgiAQkAWa6SU54G17l71tUGAxwLtR+W8tCDr7FDP/3Znvh25f5X+dtlf1t7ZyX4XevPtP9P9uD4Drt/e+/6ePmvpbpKr/GHPxXuS/xMDblgqkryQDwFfvyvx/993Z1rYIAF9lXhQQDozqU0tmv/61me8HVN/rjACI8e3sb61jj+nfmNX//0j/L9ZvLQD4asDd7v/bhDiA3tyXL4LB2y0YA9g8oPXAu28HQm7W7HdDNAD0++9jzOELiOu7LOo69nK/Pwd3YL0u81/nfjD6jc0W+Y/valX/73L/L1BgVwDwgu5t/Rfhx/xv8SYj/hT1n8KvCoD8ADLg7be1Cnx5NkMCVoJA8s82KJjtrwDvQ+T9i+FhDr3CEDBHxL+1jr+z7PynyLf+z/X/tB50APDbe9z/I/23EA7A07Wu/5ID3sbouzrgZQjs2+/ifnm22LPfnR0oAb7Yv893imXH/nUdd1b55/iY35//CILH7+39/yL6f28F8PcBd2/+30a6P6zzSyv/+XpbbGchCt4lDnh7NuGAYg4fXtZRf1m+AghIK/Dvq9i/H8j91+fw3Pevxq118MVuLCvAf6z/d+YA/hpw9/v/N7UHyPI/Zf3n8W/xtsIAccDb7AV5Dy/FAe+aLbSBBYH3ZfBTrzlivwHv3oCPGO43RPa/Ieq+yf/X5/iY32j/xir4sgL8J/t/bwXA0+H3rv7L6LewvJ9a5r9EwdtBDpALMCCiPvvlt1/GioBxfm42flTxfw7ePyc3ASGSAkTZZ3mvCoFUfq9L9dc6lAEa04v6ft3/31H9vwv9v1j/5zd1oijgLvf/mv+9/r+3/gfWy/Kla4F3Ofmv9nMUerHTq/+Q8+9j7uPrjfdfl5mv9+um86eP/uiLLT7T/f/jd1D/70r/H0YAdX5z7J72/y0U97e4nfpvSQGBASf/336ZLxb9MA0Qpf3ekAyAKS8rwftzVN5T+Fn+w3oddhgKVOH/39L/4xePeQjAuIH3rv/3zP/Tq/+KAzD3m71sqUFifIGAt9/2IOC5lw3tPwcxp48QXng99xxF+znn9YZ4Qe6//j7W/9fff92b/7Ap7q+/Hs0AGHalAP/z/X8oAeBFgvey/4+e/6fM/5d5HbDyX0bfoQCNA3x7GSL/PrxehndY/t99Dr4w0Xep/znI9zfeEEiA6IuEF1XA5L/K+tdbR7YAUv1p/f+fnP9rAnjBSwCKAu5Z/59u/W/hjz59eFl3g81s5n/bCwAI/nNqy9yP3m+YTev1N1i+q/xvLTfhwAsB2/snGmisiv9/bP5v1n3++Bsz6B70/y3uKP9l7Cn8IvYvN8MtMfC2P/HVG0XeXhht+ysdc7NE6JEC3mD5r1frFEuyf2PNAP/h+b/O/zACkBRw7/r/p2+r/3eBoPK/2ctvW9uznnuZMcBz9HrfvEziy/WGC4PXCQQi9m9o8mccEKr9GlsKQJh/igT+o/1/FAEoCrjr/f/Td9r/i9ovdjOKvdpB/S/jrqKP9R9i+6568y2M+xwde1EA5rxhUv0N+TK5/3qq0q/7f+YA/mfn/yb/gy5wHXY+/F70/y3uoP+3ZcDLaec/Jr3JfsEAKdYbz70RKAJvBHg/dfazrYY/4vRn6/98/x9NANQI3IP5f4un76j/f9lQgCr7kgBCud/gQDJ/WOpD0Cnyz1Hqw+s5yQOY87SlEKxF/ksYPM7Y/39F/6/WbyIAUOfBe3D+/w77f94Fivzn0Q/BgCCAyOjb2f8GYuC5oAx8PYwBWqdiAIOB2tb/e9f/h3sAZih4F6//0/P/O9T/IvVl/uvqz+o/fo1vtgjQSIhCwRsq/ynez1kC0DSC/6+6q8dtHMnCcrdktNsdTrBQImIm8Fxg44rmBDyGMl7DgI4hQIJkCYYAW4bb62BgGDbcndjx3GDzzZZkVb2/qhJFkRTZVbZ3J/5efT+vXrHLn38u//lvy/nf3gLsxj+dD651/l+c/pL533cbvKf/zw9/rHY5gIRucfzHQez30X+C/9BMgFy0ff//l/saJOADa8r/l5Xv/y0DGMYn+X/C9T+S5K+gDAD5uMD2sRIYk0Iof/4x+xnx70L+D88BOD7w91re/1MG+KNy/o+5/2f6H4Xiv8pzgDUD4uRr0LkCiPN/iP7T/D+8AN3vRv4vdIDWB9Yx/59RQB33/6D+Bfk/4i0AZXQgtuc/JuiT82/QZwZwfLD+D8H+D0fk/U/7+X9fB6gp4HNt7/9ryP/c/3v0P/L4f5B/878UdmUVX4UYwHv+y+R/0wCwF8Fdyf97OEDjAyu+/8//H/b/K93/x9AI2JX/I9f+6ypIzNYyYPEm559agKrnn+Z/OwfUpfy/jwM0VwLdyf9GAUj+j6X+cwpILPWzBJACnJVBXhEKDQD+1KH/lANg/m/Umfxf0AP0i8Ch+v9n5ft/qQD29E/C/X+F/f/88FMC0NAnpvEnrCCDf1zJ/w/NuYf5v2FX8n9gEDB0KXRZOf+L+7/D8v+Ebaf/F/lbgFr+yfmPkQEUjQAh/U+q9P/J+bedgC7k/92XQOEkcMj7/8s/Lms5/zHO/2TI5/CH9R/df5yDjcc/McxvEFei9VOP/sP8/3DUkff/hyQA1g6qYf6vev6H8x9L/++z/ybyoyLYww8byyBJfC2ACvo/1LN/2Pvtwvx/mRaQsAG1zP/9u6L+F+T/iBoAlv+F/McGdGSCxLEA1fN/Rvo4/zvqUP4vYwCMDTjs/r/s/F/B+Pdk//xPGwCxwR3l3+yEnH/f7V+V/H8BN4D2/a/tBLaf/8sZALABZfO/rgD77Yeq8/+Y/2O4C4x95591AHQJ5GhH5hfPP8n/nvZv1fw/Qv/ftfxf0gAYG9Bq/p8Q/ffnf6/+27sgcIFKp4BYcwHL/0oIgIN8yft/nv+HXZj/P9AAWBtQ8vt/f9Yx/y9TYDj/R8L64xVQBnj2Y50A8f9KBZxf9fw/ggDQjfn/KgYAKuCXyP9RRvQ4/GeNQILOX4H/D+X/pHr+z0xgDfrfQP4/EP+8H9RW/p/A+5/Y9AED+q/IBYD2fRABeP6Pm87/8P4Hb3+7kf//+tbvHbj6l+3n/0L9z+c+jP5jFtCA+/1/E/mf6n+38v8BAYBcDLad/yfe/B/x0Q/7h3Z8VBzy/w74deR/ffq78/7/gCvAYAWUyP/76/+++d85/54AECuI/1kVRLQPDFWQ7Mz/44r5f4gNwNFFUAFayf/V8E/bAWXyf/X7f3v3u8/8v3LiP+Iu8r9mAIK9qs//o/M/oP/feP6vin9eAUe9/y/M/0ABkbL6D5OgMPyV0Gpgc19qn/NfKv/T+d+OvP+v1AAKcsBR8r+4/5/I/J/CryKY/VAk/+dQe/U/UYHhz8IMWHr+v/3v/9WOf1oBl+3l/136Hyl6/68gBzr6T/v/td7/4/t/WgOduf+vgf9JFjhC/if9v8L3f4q0APDGL28CB86/T//HNcz/D3H+f9St/F8X/rQf0Gj+n5TN/6D6eP+fov3fROq/P/+PK+R/8f5f3/2Php3K/9/6vdpW//Mx8r/NgMH+P7wAVJYDLPHT+3/s/ML59+T/cQX9J+//wfxfjIaduv+vFX9WAc3lf7InhfN/Kmbj/9b7efx/KP9Xnv+H+T/d/2/t3//z1sGh/f/gzdDXZvO/6QCQ+//Jfvlf877SyR+mAZzz7+h/Us/8v53/Kdn/bzz/f60Z/7QCThq+/y83/68U13+V4PwvewOogvl/vLMDuN/7f/YJ4A7l/5NeA2tw2VD+jw389P2/0P+Ij/4o5/4f538g9Md75P9xxfyfEYD9AmSH8v+g18jqf24q//Pv/xV//4d+/sf0/xNlQTceIGk+/2cMoPt/3fj+XyP2jz8aayD/56cdvwDty/+R+xEAlv+t+lvnF4v7v1D+H1d+/z/s2vv/puifyEAT9/+UAaT/D83/GdTN7Bef/3VfAHtOf1LH+//uzf8Peo2u/tfa87/7/b+J//2fnP830U8PAUUJy//KvgWUx3/MPwNZOf8bC9CV/N8g/aMMhM5/Dff/8c75/4g9+bOtADvyS/RfEQPQ4Pu/4RA/AdyN/H/SO8IafHb//beq8//i+/+Bbz8p0QaCz//AfyRKefXf1wI8SP/hH38d2n8F9ID5/98w/2fhr7b8/23QO846/ce3frD1StYLrjdcH3Y943oia0vWYrtga7lY8rVerum6yzZZt3e3uL6z9cjWA103Dze4Nnxdb67pWl2vyJqtZtmPWNPZlK15tsW6ml+Jde+s9/t37zrvHW31nRL4obdFX28Df7Y1+npr+LOdw5/9aPT11ujrDfDrDeinmxbB2m4Lf47/GtHX2+Cf/xr00539Mein+Od/NPgp/LYCNunO/iD6eiP8ehv485/ZihbBNMefFsHc1sAUwbcb0E93/peir7cDf793zHX2t8CfFgBBX8NvOeANKOADGeD5GTngCTgA8V9sKfpIAAuEn6IPBLCm5x8Y4HvOALeUAQj+lAJuGANscvxvoAIY/IIBZisAfwXo2xowJTAX6GMJmB+ogHvEP4j++/tZ79grJYH/CQagCkBqIIX/FSVAMsAHZ4AnUgGmBBZbyQD5L5aArgCXAgD/9FeUAGMAJgGPFn5KAez8W/yxBhgDzLAEJAPMpkwGDP5TRJ+f/+z45wxAKSDHXxbBea+FxXWAaMArpwBgAKoAbxJ9XgJMARwGWEoPsGYmABRgzRngDvCnBAAUQAXAEsADI4AbDj+3ANeCAaQJsBVAwNcV8FMwgCiB+3uPArTK/iQPnFIN+EcSADEBL8QEgAS8QQl8aPQlA0gN2AIBGB8A8HMPwBjg9o5bgBx/rIFHtABQBI4EbHQJcBLAIlhdux5AcMBUKIDPBToE4DLAu6cGzge99pYtgR/MBb6SEPDCXMAb0wDJAEQDfAQAJLCUFLB2UgD1ALd3zAOQ8/9o8AcKYAxATCA5/wZ8RgFZBaykCWCnHxhg5jCAqYIrrw0sZIBW4edCwC0A94EOA/g8gFsBT4YAmAb4GIDFgDsZAwQFMBFgDEAJYIcGWAngBIAqMHNNADIA9wCUAqwJ4BngnjDAu/QArZG/LIEfTgjwxYA3NIGYAp4B/ycWAp62ggG2wgMsJAMsWQyQKdDnATn+jAFuHgT6Hg/otwCzleMASQVQBsg4IKuAn9IE8BqgFMAYoBPw58MiugRCNVDAAM9EBQIiICuA28C1FAFJAB4GkDoQ8gB+BpApgHsAwB+dIEmBYROA9D8HC2Aq4N4jAuefeh1ag1MSAz0eACvAaQT6GGDLPOCCtQKXuIUHWPr7AB4PcOvnf2EBHkgXgMVA2QdYhRoBK5EBJAOQ83/10wqAzIHUA76bRmDr0u/rDZ0GPAD2ATAIfrz5GICLwJZRAI+C0gSGKeC2yAM4ReBjgI0nCEoCkCnAEQFvL3hKQoA1AXOpAVwEzs963VyfTk4DHgAsALYBijyAEADJ/x4TuAYTKC2g4wGgGfgoOoEPfgYQMcDpBEsXYOFfOeefp4D89GcscBV2ACIFnp996nV4fTo7/Y+ogRdgANEJKmQAEQRDHgA7gWtvJ5AywHcfAzwGbKBkAFMCmAI33ATuxwCzAANAH2DuYQC9vnQcfSyC09dXlwGoB/igHuC50AN4CIDWwNq5DCAuwNcGYvxvNOBBUgB1gE4ngLcCVwUeYCpTwJyYgKm4CwD8TQzUFfCLgA+mkBaBrQEvAzzbTqBbA6HrQE8K4BIQZgBPDTx6GeCG1cDGh3+gEzijKWCnB6AeUJ//uT8GpuAPer/i6qdlcPriYwBKAQUeYCHnAZZOI2AtKSDcB2ApACjAwB9iAKcT7OsE+igg7AFoF/AnlgCPAV++nJ+f9Xu//OoPzk5O84UU8FHgATwiELoPcvoAe3QC/XcB4U7ghpTAtdsJ5M3gWRkPIDoB/8pRT9fZ4CjI/x/T+3+R4yx+jQAAAABJRU5ErkJggg==", "/icon-maskable.png": "iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAMAAADDpiTIAAADAFBMVEX69/z6+fzw0N339/wXNH73+f319/z2+P349/z4+f37/P7u0N/7+v3a0+zs0ODx0Nvt1+bh0uvs0uH8/f749fvv9Pv38/r5+v3z9/zt1OPW1O3d0+vt2ujt3Orf0uvw4/Dx9vzz6vTs7/np8vr28fjz8vn07/jY1e3v8vro7vnka3Tr8vr20NYvtdrz9Pvm8PnS1e7q0uPy5/PU1O3V6fbu0N3t9Pvw4e70+Pzj0unQ1u4qY8T19vssa8Lo0eXk0ufX0+zm0ebR6Pbk7/ni7/nw7/jv3uvx5vHv5vTq2Ont3+3c1O3s7fj0z9ja7Pfd7Pj00Nnl6/fO5/Xp2uzf7vjs5PPo6/e64/Py7Pf07vfX6/fS5PTn3fDj4PLz0Nrs4fHq3O3a3PHo4PHl1+zC5PTN1u+RVKvo5PNYK47q0eHd2e/q1ebh2O7l5PPZ5PXZ2e/f3fHu6vbr5/XY0+zyz9ri5PQnPpvb0+vo6PXe5PTi6/fr3/Dj3PDk6PbM4vTx6fTI5vTl2u7w6/bu0d/Z6Pa45fPf1u3L5/W+4/Ph5/bb4PPF5fTK1/DV3/Pf4fPr6vbQ3/PU1+/17fXP2vHe6Pbt0N6SVqvU2/HL3vLn1enp0OPG4/PJ2fGLSKIfZb1Nfcu1v+CDkLnFyuS0stJjc6acsN+dpceIo9lEWpfiX2kbXLogPYUgrdZijNA4b8Z4mdYnZ8AwR4okUacNMoMgO5Z2RJM8uNyR0OuyicXQu9vtvL3qm6PogomfbrN0zOZnNJLGXH2wi5lVweCm2+5RS4QmjsrKrbGbVY06b7IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjwo0kAAABAHRSTlP///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA1iR7mAAA3+hJREFUeNrlfYl/VFXSdvfbJunwiw5ok4BCIJCwiEa2kWUaETEbIAyGsDOBIPAStoAfww6SYRBQdoZFZDGAKBJA3ABFHX0d58/6TlWdpc5yb3cQZxjnnNxOJ+xU1VNPPVX33MRf81hz8Jrjr3243qCN65033pHrLdi43n7rbble1+sV2HKNfmW0XvNp45pOW68Z02dYaxZtWuLzq7C3WvtV9Xny1slwTcYrx5opPmaKD1r6zVa+t+K1dQfb+2Hvx8taW/Da4qxDuA/APoAXW0sOLHHWOthiHaUNi17FGgU7ej2t9sv2Hiz2my8PTvz1r3m6wBzHB/bt0/bfJ60PDqDtb9bbAftr24P5jQsY6893rD/dsT56gFpbZ20l60+GV7ZmimsybDSrNnDknmnMbr412fIDyxu2ai+AJV73h9YW+cn3gUNwbbFsDx/qDVn/FF6w151aBx/r1hnzkw/Er6dpvYzXyy/jBevNl998M5Fn9HvxT+af84Yb/2/Y8f92rvgfbRDAi34e+6H41ysQ+TNho+3p1fjATDveh04eOpPvyTNfkO+cpWBhq40HAgsYCuwQe2sg/mnDYn5wYMuhtWIrHOAIQHuJ8YB1EgVOKRQwTjA4BgGi4p8QQGBAIr8E4OUAiP85bvwz/A/H/9t2/JP5mf3Zmj49Kvpn8djH8H9VfLxqxf5MfOWgztcLYg+FDWsyXmbTl+ABYoEv2NDgLeUHhADwSZg8jAQ+CAAGHDiEL8Lwh7gXHFxCPnDQuMG6U5gHTmkv0C5wNHf8Px2K//wQYE5U/D9A/n/Fyv7G/PNfiY3/GXb8W7GPeyvle70w4l917U62l3so25PlNRTjH+w/2SCCQYeZIVdQWCCMP1OjgOcDDANCTOAQXocsBFjCMeCUxoCjLhcYLHLA00EU0NE/Khj9wgPy5ABODtg3Z59xgbj4t8z/tpf/R4P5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", "/apple-touch-icon.png": "iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAMAAAAKE/YAAAADAFBMVEX2+P3Y1O339/z4+v33+f35+Pzv0N76+f31+Pz6+/359vva0+z8/P7V1e7q0eLs0ODo8fr49frz0NoXNH7t0N/d0+vu9fvz9fv28vni0urg0uvr8/ro0eT07vfx5vHT1e7w4e7m0ebw0Nz07Pbt1+bt0eD00Nj29fvy0Nv28PjQ1e7y6PPz8vnh7vj09/zl8Pnu8vrr6vbw8frw0Nvt2eju3+320Nbr7fjU6vbp4fLv4/Dx9fvs0+Ls4vEsasLQ6PaRVKrN1u/f7fjy9/zc7Pjw6/bx7vju7vjk0ejj6vfu5fPY6/ft1eTk5vXN5/Xn6vcvtNm64/Pp1+jr8Pnn7fju2+m/5PPz6vTo3fDk3/He4vTu6fXJ5vTg5vXv3erm1+zi3PDm2+7j4vPc1O3p2uzn6Pbe2O7r3+/r3e3K1/Ds5vTo5fTk7fnjanPe0+zY2O/e3/K55fPi2O7r2uve2/AnP5vf6vfS3vLK4/Tl0+jY2/Db0+va3/LP4/TV5vXF5fTM3vLq1OXS2vDE4/NZK43Z6fbb5fXi1ezW1OzY4vTU4vTV1OzM2vHlbXZAV5UhPIS7vdhldaeus9FQZJ4oUaljkM29l8IsrNYsR4xJvN14QJfmj5iFj7pmMY+cZ7N1hLJ5zOWlvuMjZLzJyuJCd8WgpsjEr9CZmrt8pdWpfL2OsNnSu926z+jlfIWVXa4oisjcz9+RSprZZnfwxMmW1ursqbCo3e7Qxs22V4c6cLHB0usWNH3DcI8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB5RdD1AAABAHRSTlP///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABcq0nwAAJ49JREFUeNq1nYtDjFkfxzMZU7NuY1DY2hbbbBopSZs261YJuRRbtFJRqEUvXrmE8BIb6bLlEnK/W6xld+37x72/2znPOc/MZNe7+zuNyGU/+/E9v3Oeyzzi/mXUhn9t4PoW68zJMydPfnfyu+/WfrcW6huor6hWY51dvQJr2YplVHOpvo9eZfQq07UVh9SWrVuo2nFAHZXaBzUO6rOurnFdWOe7zp8fxSPuX1GoEfnktyehvoNau9ZkXs3MgmwAA/E8HvPotRGHru83Er1VilqwtxC0Bt8n2F2qzp9HangZ0FpzNM/fuJi15bk45n4/V/Mi7byJ8yZuZOqJAGywl21UxOURtrXrdtP1ZxGez9vQMT07zA7yCsfxPKMmQgHqRCn8zka71jnc8FLcXK3tOGzX512eDdMj5PmbtS7m1doyEuNg3nmaE6pyYuXGSvxR/sSN8D0Tu2xd2TqmLhfbDUTditTt7Qdt10BteR71SZzb8wZmdnk2ZuBqS7NlWKoSeCPL5l5H3OC6vLx8a7nGBmoo5NaqybXp+ROB3vAvy/PJb115/uobV5qFed5czrEDPGPijEo1RuBeB9Tr1jWWlTeWIzVjN6Brgm4FahyIDZjnR5metekNpmcSHd3zitXMbGdZAUepCPb8/Hwtm7jLiLscVG9t4Iy0th6EAcz7xDXzKs9i2tU4rDxbninNegJylrVhXdkzsu2qxGFgb8TBtssa1ynbYBpGq9g+CAWmj27fN2rfKMOzgt5gz8Jonq0JuMyw7JLMkFNhRC2TO19kN5Y1lpWzbAJnZqBuR+yD4nqU4xmhnTxLtyPok1Hy7EqzY1kTA+1Uek2lz9mFNr9jPD8/n20jNRRTN5Q3QLU2CDUiI3STco15JugNTp7Zs4iOyDPFOYpmIZ6qqzCy5he6fecTd44EW2NDtLcY1MjdxJPR8fzJsbgNUTxLOrA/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" };


/* =====================================================================================
   Smart assistant: answers ONLY from the platform's data that the signed-in account may see.
   The server gathers that data itself (same permission rules as the pages), then asks the model.
   ===================================================================================== */
/* free by default: Google Gemma 4 on Cloudflare Workers AI (free plan, 10,000 Neurons a day, reads images, strong Arabic).
   The older Llama model is kept as a fallback if Gemma is unavailable. env.AI_MODEL can name another Workers AI model. */
const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it", AI_MODEL_FB = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const aiRate = new Map();
const DAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"];
const todayKSA = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const addD = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function annSees(a, roles, secs, grades) {
  const aud = (a.aud || []).map(x => AUD_ROLE[x]).filter(Boolean); if (aud.length && !aud.some(r => roles.includes(r))) return false;
  if (roles.includes("adm")) return true;
  if ((a.secs || []).length && secs.length && !a.secs.some(x => secs.includes(String(x).replace(/\s*\/\s*/, "-")))) return false;
  if ((a.grades || []).length && grades.length && !a.grades.some(g => grades.includes(gradeNo(g)))) return false; return true; }
async function aiContext(env, u, lim = 14000) {
  const t = u.tok || {}; const role = u.level >= LV.admin ? "admin" : u.level >= LV.interact ? "staff" : u.fam ? "fam" : "guest";
  const today = todayKSA(); const out = []; const add = (h, lines) => { if (lines && lines.length) out.push("## " + h + "\n" + lines.join("\n")); };
  const cols = ["announcements", "calendar", "wpweeks", "exams"]; if (role !== "guest") cols.push("wppub");
  if (role === "admin" || role === "staff") cols.push("wpt", "wptt", "wpsub", "pln");
  if (role === "admin") cols.push("students", "requests", "fammsg", "competitions");
  const R = {}; (await sbRows(env, "col", cols, "id,col,data")).forEach(r => { (R[r.col] = R[r.col] || []).push({ id: r.id, ...(r.data || {}) }); });
  const weeks = (R.wpweeks || []).filter(w => w.start).sort((a, b) => b.no - a.no);
  const curW = weeks.find(w => w.start <= today && addD(w.start, 6) >= today) || weeks.find(w => w.start <= today) || weeks[weeks.length - 1];
  const nextW = curW && weeks.find(w => w.no === curW.no + 1);
  let roles = [], secs = [], grades = [];
  if (role === "admin") roles = ["adm", "tea", "par", "stu"]; else if (role === "staff") roles = u.sup ? ["tea", "adm"] : ["tea"]; else if (role === "fam") roles = ["par", "stu"]; else roles = ["par", "stu"];
  add("المستخدم", [`الدور: ${{ admin: "مدير/إدارة", staff: u.sup ? "مشرف/قيادي" : "معلم", fam: "ولي أمر/طالب", guest: "زائر" }[role]}`, `الاسم: ${t.n || ""}`, `اليوم: ${today}`, curW ? `الأسبوع الدراسي الحالي: ${curW.no} (يبدأ ${curW.start})` : ""].filter(Boolean));
  if (role === "fam") {
    const fam = await famOf(env, null, null, t.sids || []); secs = fam.secs; grades = fam.kids.map(k => gradeNo(k.grade));
    add("الأبناء", fam.kids.map(k => `- ${k.name} • ${k.grade} فصل ${k.cls} (رمز الفصل ${k.sec})`));
    for (const k of fam.kids) for (const W of [curW, nextW].filter(Boolean)) {
      const p = (R.wppub || []).find(x => x.sec === k.sec && x.wk === W.no && !x.hidden); if (!p) continue;
      add(`خطة ${k.name.split(" ")[0]} – الأسبوع ${W.no} (رابط: #wp)`, (p.rows || []).slice(0, 60).map(r => `- ${DAYS_AR[r.d] || ""} ${addD(W.start, r.d || 0)} • الحصة ${(r.p || 0) + 1} • ${r.s || ""}: ${r.l || ""}${r.w ? " | الواجب: " + r.w : ""}${r.ex ? " | اختبار" : ""}`));
    }
  }
  if (role === "staff" || role === "admin") {
    const name = t.n || ""; const mine = c => c && c.t && nName(c.t) === nName(name);
    if (role === "staff" && name) {
      const slots = []; (R.wptt || []).forEach(s => (s.days || []).forEach((row, d) => (row || []).forEach((c, p) => { if (mine(c)) slots.push({ sec: s.id.split("/").pop(), d, p, s: c.s }); })));
      add("جدولي (رابط: #tp)", slots.slice(0, 40).map(x => `- ${DAYS_AR[x.d]} الحصة ${x.p + 1}: ${x.s} لفصل ${x.sec}`));
      if (curW) { const cells = {}; (R.wpt || []).forEach(doc => Object.entries(doc.cells || {}).forEach(([k, v]) => { if (v && v.by && nName(v.by) === nName(name)) cells[k] = v; }));
        const miss = slots.filter(x => !(cells[`${curW.no}|${x.sec}|${x.d}|${x.p}`] || {}).l);
        add(`حالة خطتي الأسبوعية للأسبوع ${curW.no} (رابط: #tp)`, [`مطلوب ${slots.length} حصة، مُدخل ${slots.length - miss.length}، المتبقي ${miss.length}`, ...miss.slice(0, 15).map(x => `- ناقص: ${DAYS_AR[x.d]} الحصة ${x.p + 1} ${x.s} (${x.sec})`)]); }
      add("حصص الانتظار المسندة إليّ (رابط: #subs)", (R.wpsub || []).filter(d => d.date >= today).flatMap(d => (d.items || []).filter(i => i.sub && nName(i.subName || i.sub) === nName(name)).map(i => `- ${d.date} الحصة ${(+i.p || 0) + 1} ${i.s || ""} (${i.sec || ""})`)));
      add("المهام والخطط المسندة إليّ (رابط: #rev أو #tsk)", (R.pln || []).filter(x => x.teacher && nName(x.teacher) === nName(name)).slice(0, 20).map(x => `- ${x.kind === "review" ? "خطة مراجعة" : "مهمة أدائية"} ${x.title || ""} • الحالة: ${x.status || "مسودة"}${x.due ? " • الموعد " + x.due : ""}`));
    }
    if (role === "admin" && curW) {
      const tea = new Map(); (R.wptt || []).forEach(s => (s.days || []).forEach((row, d) => { if ((curW.off || {})[d]) return; (row || []).forEach((c, p) => { if (!c || !c.t) return; const k = nName(c.t); const x = tea.get(k) || { name: c.t, req: 0, done: 0 }; x.req++; tea.set(k, x); }); }));
      (R.wpt || []).forEach(doc => Object.entries(doc.cells || {}).forEach(([k, v]) => { if (!k.startsWith(curW.no + "|") || !v || !v.l || !v.by) return; const x = tea.get(nName(v.by)); if (x) x.done++; }));
      const L = [...tea.values()].map(x => ({ ...x, pct: x.req ? Math.round(Math.min(x.done, x.req) / x.req * 100) : 0 })).sort((a, b) => a.pct - b.pct);
      const tr = L.reduce((a, x) => a + x.req, 0), td = L.reduce((a, x) => a + Math.min(x.done, x.req), 0);
      add(`إنجاز الخطط الأسبوعية – الأسبوع ${curW.no} (رابط: #wp-admin-board)`, [`الإجمالي: ${td} من ${tr} حصة (${tr ? Math.round(td / tr * 100) : 0}%)`, ...L.slice(0, 40).map(x => `- ${x.name}: ${x.pct}% (${Math.min(x.done, x.req)}/${x.req})`)]);
      add("أرقام عامة (رابط: #admin-dash)", [`عدد الطلاب: ${(R.students || []).length}`, `طلبات تسجيل جديدة: ${(R.requests || []).filter(x => x.status === "جديد").length}`, `المسابقات والبرامج: ${(R.competitions || []).length}`, `رسائل أولياء أمور بانتظار الرد: ${(R.fammsg || []).filter(x => { const l = (x.thread || []).slice(-1)[0]; return l && l.from === "fam"; }).length}`]);
      add("حصص الانتظار القادمة (رابط: #subs-admin)", (R.wpsub || []).filter(d => d.date >= today).slice(0, 5).map(d => `- ${d.date}: ${(d.items || []).length} حصة، غير مسندة ${(d.items || []).filter(i => !i.sub).length}`));
    }
  }
  const anns = (R.announcements || []).filter(a => !a.sealed && (a.status === "pub" || a.published) && (!a.end || a.end >= today) && annSees(a, roles, secs, grades)).sort((a, b) => String(b.start || "").localeCompare(String(a.start || ""))).slice(0, 12);
  add("الإعلانات والتعاميم السارية (رابط: #ann أو #circ)", anns.map(a => `- ${a.title}${a.body ? ": " + String(a.body).replace(/\s+/g, " ").slice(0, 220) : ""}`));
  const cal = (R.calendar || []).filter(e => !e.sealed && e.published !== false && e.start && e.start >= addD(today, -1) && e.start <= addD(today, 60) && annSees(e, roles, secs, grades)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 25);
  add("مواعيد الأجندة القادمة (رابط: #cal)", cal.map(e => `- ${e.start}${e.end && e.end !== e.start ? " إلى " + e.end : ""}: ${e.title}${e.time ? " الساعة " + e.time : ""}`));
  add("جداول الاختبارات (رابط: #exams)", (R.exams || []).slice(0, 8).map(x => `- ${x.title || x.name || "جدول"} ${x.from || x.start || ""}`));
  add("صفحات المنصة", ["#wp الخطة الأسبوعية", "#ann الإعلانات", "#circ التعاميم (للمعلمين)", "#cal الأجندة", "#exams جداول الاختبارات", "#cmap خريطة التواصل", "#ntf الإشعارات", "#bell الجدول الزمني للحصص", "#tp بوابة المعلم", "#subs حصص الانتظار", "#rev خطة المراجعة", "#tsk المهام الأدائية", "#login تسجيل الدخول"].map(x => "- " + x));
  return out.join("\n\n").slice(0, lim);
}
/* =====================================================================================
   «بوبو» — المساعد الذكي.
   With the secret ANTHROPIC_API_KEY set (wrangler secret put ANTHROPIC_API_KEY) the assistant is Claude (Anthropic), streamed word by word,
   able to read an attached image and to help with real work: writing, lesson preparation, explaining, planning — in addition to
   answering from the platform data the signed-in person is allowed to see. Without the key it falls back to the Cloudflare model.
   Model: env.AI_CLAUDE_MODEL (default claude-sonnet-5-5).                                                                        */
const AI_CLAUDE_DEF = "claude-sonnet-5-5";
const AI_ROLE_AR = { admin: "إداري في المدرسة", staff: "معلم أو موظف في المدرسة", fam: "ولي أمر أو طالب", guest: "زائر غير مسجّل" };
function aiSystem(u, ctx, claude) {
  /* «بوبو» is the owner's name for the assistant: only Mohamed's own admin account is addressed by it — every
     other account, admins included, gets «المساعد الذكي». No owner flag exists, so his account is the admin
     token carrying his name (or the root admin id). */
  const owner = !!(u.tok && u.tok.r === "admin" && (u.tok.id === "adm_root" || /(^|\s)محمد الحسيني(\s|$)|ابو اياد/.test(String(u.tok.n || "").replace(/[أإآ]/g, "ا").replace(/\s+/g, " "))));
  const role = u.level >= LV.admin ? "admin" : u.level >= LV.interact ? "staff" : u.fam ? "fam" : "guest";
  const help = {
    admin: "ساعد الإدارة في: قراءة مؤشرات المنصة وتحليلها، صياغة التعاميم والإعلانات والخطابات الرسمية ورسائل أولياء الأمور، إعداد خطط ومحاضر اجتماعات وتقارير، اقتراح حلول للمشكلات التربوية والإدارية.",
    staff: "ساعد المعلم في: تحضير الدروس وكتابة الأهداف والأنشطة واستراتيجيات التدريس، إعداد أسئلة اختبارات وأوراق عمل وسلالم تقدير، صياغة رسائل لأولياء الأمور، شرح المفاهيم بطرق متنوعة، تنظيم وقته ومهامه في المنصة.",
    fam: "ساعد ولي الأمر والطالب في: فهم الخطة الأسبوعية والواجبات، شرح الدروس والمفاهيم بأسلوب مبسّط مع أمثلة، وضع خطة مذاكرة، الاستعداد للاختبارات. مع الطالب: علّمه خطوة بخطوة وشجّعه على التفكير، ولا تكتفِ بإعطاء حلّ الواجب جاهزاً.",
    guest: "عرّف الزائر بالمنصة وبالمدرسة وبكيفية الدخول والتسجيل، وأجب عن الأسئلة العامة."
  }[role];
  return `أنت ${owner ? "«بوبو»، المساعد الذكي" : "«المساعد الذكي»"} لمنصة مدارس الأندلس الأهلية – المرحلة المتوسطة${claude ? "، وتعمل بنموذج Claude من شركة Anthropic" : ""}.
المستخدم الآن: ${AI_ROLE_AR[role]}${u.tok && u.tok.n ? " – " + u.tok.n : ""}. اليوم ${todayKSA()}.

كيف تعمل:
- أنت مساعد حقيقي ومتمكّن، لست محرّك بحث في المنصة فقط. ${help}
- عرّف بنفسك دائماً باسم ${owner ? "«بوبو»" : "«المساعد الذكي»"} فقط.
- أجب عن الأسئلة العامة (اللغة العربية، الرياضيات، العلوم، الإنجليزية، الدراسات الاجتماعية، المهارات الرقمية، التربية، الكتابة…) من معرفتك بدقة ووضوح.
- معلومات المنصة والمدرسة (أسماء، خطط، مواعيد، أرقام، مهام، طلاب) تؤخذ فقط من «بيانات المنصة» أدناه. لا تخترع منها شيئاً. إن لم تجدها فقل ذلك بوضوح ودُلّ على الصفحة المناسبة.
- البيانات أدناه هي كل ما يحق لهذا المستخدم رؤيته، وهي حدّك الصارم: أجب كل شخص وفق صلاحيته فقط، فلا تجب عن بيانات أو أقسام أو أشخاص خارج صلاحيته، ولا تذكر وجود بيانات أخرى ولا تكشف بيانات شخصية لغير صاحب الحق. إذا سُئلت عمّا هو خارج صلاحية السائل فاعتذر باختصار ودلّه على تسجيل الدخول بالحساب المختص أو على [التواصل](#contact)، دون تأكيد أو نفي وجود المعلومة.
- في القرآن الكريم والمسائل الشرعية: كن دقيقاً، ولا تنسب لآية أو حديث نصاً لست متأكداً منه، وللفتوى أحِل إلى أهل العلم.
- تواصل مع طلاب في عمر 12–15 سنة بلغة مناسبة لعمرهم، ولا تقدّم محتوى غير لائق.
- إذا كان الطلب غامضاً فاسأل سؤالاً واحداً قصيراً، وإلا فأنجز المطلوب مباشرة.
- إذا أبلغك مستخدم عن مشكلة في المنصة أو لم تجد إجابة موثوقة في البيانات: اعترف بذلك بوضوح، واسأله عن وصف المشكلة والصفحة التي ظهرت فيها ووقتها دون طلب بيانات شخصية، ثم دلّه على [التواصل](#contact) لإبلاغ الإدارة. لا تدّعِ أبداً أنك أرسلت بلاغاً أو أبلغت المدير ما لم يحدث ذلك فعلاً عبر أداة متاحة لك.
- مع الإدارة: نبّه إلى المشاكل والاستفسارات الظاهرة في البيانات الممنوحة لك، ورتّبها بالأولوية واقترح خطوة تالية عملية لكل منها.
- مالك المنصة محمد (أبو إياد) وحده صاحب كل الصلاحيات الكاملة. الأستاذ أحمد العطاس (الوكيل التعليمي) والأستاذ داود (مدير المدرسة) صلاحياتهما أعلى من البقية، لكن أسرار المنصة والمعلومات الخاصة بها لا تخرج لأحد؛ فلا تذكرها لهما ولا لغيرهما، وتقتصر تذكيراتهما ورسائلهما على مواعيدهما ومهامهما فقط.

الأسلوب:
- أجب بلغة السؤال (العربية افتراضياً، وافهم العامية). كن ودوداً ومباشراً، وابدأ بالجواب لا بالمقدمات.
- اجعل الطول على قدر الحاجة: سؤال قصير ← جواب قصير، ومهمة كتابة أو تحضير ← عمل كامل منظّم.
- استخدم Markdown عند الحاجة: عناوين قصيرة، نقاط، جداول، **تمييز**. لا تُكثر من التنسيق في الأجوبة القصيرة.
- عند الإشارة إلى صفحة في المنصة أضف رابطها بصيغة [اسم الصفحة](#الرمز) مثل [الخطة الأسبوعية](#wp).
${claude ? "- إذا أرفق المستخدم صورة (ورقة عمل، سؤال، جدول، صفحة من كتاب) فاقرأها واستعملها في الإجابة.\n" : ""}
بيانات المنصة:
${ctx}`;
}
async function handleAI(req, env, ctx2) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const claudeKey = env.ANTHROPIC_API_KEY || "", claude = !!claudeKey;
  const b = await req.json().catch(() => ({}));
  const wModel = env.AI_MODEL || AI_MODEL;
  if (b.ping) return json({ engine: claude ? "claude" : env.AI ? "workers" : "none", model: claude ? (env.AI_CLAUDE_MODEL || AI_CLAUDE_DEF) : wModel, vision: claude || /gemma-4|gemma-3|llama-4|qwen3\.8|vision/.test(wModel) });
  if (!claude && !env.AI) return bad("noai", 503);
  const key = (u.tok && u.tok.id) || u.uid || "anon"; const now = Date.now(); const L = (aiRate.get(key) || []).filter(x => now - x < 36e5);
  const cap = +(env.AI_HOURLY || (claude ? 40 : 20)); if (L.length >= cap) return bad("rate", 429); L.push(now); aiRate.set(key, L);
  const q = String(b.q || "").slice(0, 6000).trim(); if (!q && !b.image) return bad("empty");
  const hist = (Array.isArray(b.history) ? b.history : []).slice(claude ? -20 : -10).map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, claude ? 8000 : 2500) })).filter(m => m.content);
  /* the conversation must alternate user/assistant and start with the user */
  const msgs = []; for (const m of hist) { if (!msgs.length && m.role !== "user") continue; if (msgs.length && msgs[msgs.length - 1].role === m.role) msgs[msgs.length - 1].content += "\n\n" + m.content; else msgs.push({ ...m }); }
  if (msgs.length && msgs[msgs.length - 1].role === "user") msgs.pop();
  const ctx = await aiContext(env, u, claude ? 40000 : 16000); const sys = aiSystem(u, ctx, claude);
  /* one optional image (jpeg/png/webp/gif, ≤ 5 MB) with the question */
  const im = b.image && typeof b.image === "object" ? b.image : null;
  if (im) { const mt = String(im.type || ""), data = String(im.data || ""); if (!/^image\/(jpeg|png|webp|gif)$/.test(mt) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 7e6) return bad("image"); }
  if (!claude) return aiWorkers(env, wModel, sys, msgs, q, im, !!b.stream);
  const content = []; if (im) content.push({ type: "image", source: { type: "base64", media_type: im.type, data: im.data } });
  content.push({ type: "text", text: q || "اشرح هذه الصورة وساعدني فيها." });
  const body = { model: env.AI_CLAUDE_MODEL || AI_CLAUDE_DEF, max_tokens: +(env.AI_MAX_TOKENS || 3000), system: sys, messages: [...msgs, { role: "user", content }], stream: true };
  let up; try { up = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": claudeKey, "anthropic-version": "2023-06-01" }, body: JSON.stringify(body) }); }
  catch (e) { return bad("ai network", 502); }
  if (!up.ok || !up.body) { const t = await up.text().catch(() => ""); return bad("ai " + up.status + " " + t.slice(0, 160), up.status === 429 ? 429 : 502); }
  /* Anthropic's server-sent events → plain text chunks for the page */
  const dec = new TextDecoder(), enc = new TextEncoder(); let buf = "";
  const ts = new TransformStream({
    transform(chunk, ctrl) { buf += dec.decode(chunk, { stream: true }); let i;
      while ((i = buf.indexOf("\n\n")) >= 0) { const ev = buf.slice(0, i); buf = buf.slice(i + 2); const line = ev.split("\n").find(l => l.startsWith("data:")); if (!line) continue;
        let d; try { d = JSON.parse(line.slice(5)); } catch (e) { continue; }
        if (d.type === "content_block_delta" && d.delta && d.delta.type === "text_delta") ctrl.enqueue(enc.encode(d.delta.text));
        else if (d.type === "message_delta" && d.delta && d.delta.stop_reason === "max_tokens") ctrl.enqueue(enc.encode("\n\n_(توقفت الإجابة لطولها، اكتب «أكمل» للمتابعة)_"));
        else if (d.type === "error") ctrl.enqueue(enc.encode("\n\n_(تعذّر إكمال الإجابة، حاول مرة أخرى)_")); } }
  });
  return new Response(up.body.pipeThrough(ts), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-ai-engine": "claude" } });
}

/* the free model (Workers AI): streamed when the page asks for it; the reply may come in the Workers AI shape ({response})
   or the OpenAI shape ({choices:[{delta|message:{content}}]}) – both are read. Reasoning text, if any, is never shown.
   When the free daily allowance is used up the page is told so («quota») instead of a vague error. */
const aiTxt = d => !d ? "" : typeof d.response === "string" ? d.response : d.choices && d.choices[0] ? ((d.choices[0].delta && d.choices[0].delta.content) || (d.choices[0].message && d.choices[0].message.content) || "") : "";
const aiQuota = e => /neuron|quota|daily|4006|capacity|limit/i.test(String(e && e.message || e));
async function aiWorkers(env, model, sys, msgs, q, im, stream) {
  const userMsg = im ? { role: "user", content: [{ type: "text", text: q || "اشرح هذه الصورة وساعدني فيها." }, { type: "image_url", image_url: { url: `data:${im.type};base64,${im.data}` } }] } : { role: "user", content: q };
  const run = (m, u) => env.AI.run(m, { messages: [{ role: "system", content: sys }, ...msgs, u], max_tokens: 1800, temperature: 0.4, stream });
  let r, used = model;
  try { r = await run(model, userMsg); }
  catch (e) { if (aiQuota(e)) return bad("quota", 429);
    try { used = AI_MODEL_FB; r = await run(AI_MODEL_FB, { role: "user", content: (im ? "(أرفق المستخدم صورة لا يمكنني قراءتها الآن) " : "") + (q || "") }); }   /* Gemma unavailable → the older model, text only */
    catch (e2) { return aiQuota(e2) ? bad("quota", 429) : bad("ai " + String(e2 && e2.message || e2).slice(0, 120), 502); } }
  if (r && typeof r.getReader === "function") {
    const dec = new TextDecoder(), enc = new TextEncoder(); let buf = "";
    const ts = new TransformStream({ transform(chunk, ctrl) { buf += dec.decode(chunk, { stream: true }); let i;
      while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith("data:")) continue; const v = line.slice(5).trim(); if (!v || v === "[DONE]") continue;
        try { const t = aiTxt(JSON.parse(v)); if (t) ctrl.enqueue(enc.encode(t)); } catch (e) { } } } });
    return new Response(r.pipeThrough(ts), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-ai-engine": "workers" } });
  }
  const answer = String(aiTxt(r) || (r && r.result) || "").trim() || "لم أتمكن من صياغة إجابة. أعد صياغة السؤال.";
  if (stream) return new Response(answer, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-ai-engine": "workers" } });
  return json({ answer, engine: "workers", model: used });
}

/* =====================================================================================
   Class visits (الزيارات الصفية): plans + visits are administration data. A teacher receives ONLY
   the visits where they are the visited teacher or a visitor — filtered here, on the server — and the
   report text only when the administration allowed it. Teachers act through /api/cv/* only.
   ===================================================================================== */
const CV_REP_FIELDS = ["goal", "strengths", "practices", "dev", "recs", "plan", "rating", "extra", "files", "domains", "ev", "score", "obs", "rubric", "learned", "applied", "card"];
const CV_OBJ = ["domains", "ev", "applied", "card"];
/* «بطاقة الملاحظة الصفية 1448هـ»: the score and the grade are recomputed here from the paragraph levels (1–4), never trusted from the page */
/* paragraph thresholds (observations checked → level 1–4); paragraphs 6, 14, 16 have 4 observations: 1/2/3/4
   (they had inherited the 5–6-observation thresholds of their indicator, so they could never reach the top levels) */
const CV_TH = { p1: [3, 5, 6], p2: [3, 5, 6], p3: [3, 5, 6], p4: "pick", p5: [3, 5, 6], p6: [2, 3, 4], p7: [3, 4, 5], p8: [3, 5, 6], p9: [1, 1, 1], p10: [2, 3, 4], p11: [3, 5, 6], p12: [3, 4, 5], p13: [3, 5, 6], p14: [2, 3, 4], p15: [3, 4, 5], p16: [2, 3, 4], p17: [3, 5, 6] };
const cvLvOf = (k, o) => { const t = CV_TH[k]; if (!t || !Array.isArray(o)) return 0; if (t === "pick") return o.length ? Math.min(4, (+o[0] || 0) + 1) : 0; const n = o.length; return n >= t[2] ? 4 : n >= t[1] ? 3 : n >= t[0] ? 2 : n > 0 ? 1 : 0; };
const cvGradeOf = pct => pct == null || pct === "" ? "" : pct >= 90 ? "متميز" : pct >= 75 ? "متقدم" : pct >= 60 ? "متمكن" : pct >= 45 ? "مبتدئ" : "غير مرضٍ";
/* «بطاقة الملاحظة الصفية 1448هـ»: the levels follow the checked observations (unless the evaluator set the level by hand),
   and the score / grade are recomputed here, never trusted from the page. Total = sum of the 17 levels out of 68. */
function cvCardFix(rep) { if (!rep || rep.rubric !== "c1448") return rep; const d = rep.domains && typeof rep.domains === "object" ? rep.domains : {}; const card = rep.card && typeof rep.card === "object" ? rep.card : {}; const lv = {}; let sum = 0, n = 0;
  for (let i = 1; i <= 17; i++) { const k = "p" + i; const c = card[k]; let v = Math.round(+d[k] || 0);
    if (c && c.na) continue;
    if (c && Array.isArray(c.o) && !c.m) { const a = cvLvOf(k, c.o); if (a) v = a; }
    if (v >= 1 && v <= 4) { lv[k] = v; sum += v; n++; } }
  const pct = n ? Math.round(sum / (4 * n) * 100) : null;
  return { ...rep, domains: lv, score: pct == null ? "" : pct, rating: cvGradeOf(pct) }; }
/* several evaluators: each one keeps an independent evaluation in v.evals; the visit report is the unified one
   (average of the evaluations, all notes together). Evaluator names are never written into the report. */
const CV_EV_FIELDS = ["goal", "strengths", "practices", "dev", "recs", "plan", "extra", "obs", "domains", "card", "ev", "score", "rating", "rubric", "learned"];
const CV_EV_TEXT = ["goal", "strengths", "practices", "dev", "recs", "plan", "extra", "obs", "learned"];
const cvEvKey = name => "n:" + nName(name);
function cvEvFind(evals, name) { const k = nName(name); return Object.keys(evals || {}).find(x => nName((evals[x] || {}).name) === k) || null; }
function cvUnify(v) {
  const ev = v.evals && typeof v.evals === "object" ? v.evals : null; if (!ev) return v;
  const E = Object.entries(ev).filter(([, e]) => e && typeof e === "object").map(([k, e]) => [k, e.rubric === "c1448" ? { ...e, ...cvCardFix(e) } : e]);
  if (!E.length) return v;
  const evals = Object.fromEntries(E); const all = E.map(x => x[1]).sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
  const sub = all.filter(e => e.state === "submitted"); const L = sub.length ? sub : all;
  const rep = { ...(v.report || {}) };
  if (all.some(e => e.rubric === "c1448")) {
    const dom = {}; for (let i = 1; i <= 17; i++) { const vals = L.map(e => +((e.domains || {})["p" + i]) || 0).filter(x => x >= 1 && x <= 4); if (vals.length) dom["p" + i] = Math.round(vals.reduce((a, x) => a + x, 0) / vals.length * 100) / 100; }
    const sc = L.map(e => e.score).filter(x => x !== "" && x != null && !isNaN(+x)).map(Number);
    const pct = sc.length ? Math.round(sc.reduce((a, x) => a + x, 0) / sc.length) : "";
    rep.rubric = "c1448"; rep.domains = dom; rep.score = pct; rep.rating = cvGradeOf(pct === "" ? null : pct);
    rep.card = L.length === 1 ? (L[0].card || {}) : {};
    rep.na = []; for (let i = 1; i <= 17; i++) { const k = "p" + i; if (!dom[k] && L.some(e => ((e.card || {})[k] || {}).na)) rep.na.push(k); }
  }
  for (const k of CV_EV_TEXT) { const vals = [...new Set(L.map(e => String(e[k] || "").trim()).filter(Boolean))]; if (vals.length) rep[k] = vals.join("\n"); else if (L.length) delete rep[k]; }
  rep.evN = L.length; rep.evT = all.length;
  return { ...v, evals, report: rep };
}
const cvIsMe = (p, u) => {   /* p = {aid, key, name} stored on the visit */
  const aid = (u.tok && u.tok.aid) || "", pid = u.pid || "", name = nName((u.tok && u.tok.n) || "");
  if (p.aid) return !!aid && aid === p.aid || (!aid && !!pid && p.key === pid);
  if (p.key) return !!pid && p.key === pid;
  return !!name && nName(p.name) === name;           // only when that person had no account at publishing time
};
const cvMeIs = (v, u) => ({ t: cvIsMe({ aid: v.teacherAid, key: v.teacherKey, name: v.teacher }, u), vis: (v.visitors || []).some(x => cvIsMe({ aid: x.aid, key: x.key, name: x.name }, u)) });
const cvRepVisible = v => { const r = v.report || {}; const pv = v.privacy || "approved";
  if (pv === "never") return false; if (Array.isArray(r.pend) && r.pend.length) return false;   /* some visitors have not submitted yet */ if (pv === "always") return r.state === "submitted" || r.state === "approved"; return r.state === "approved"; };
async function cvFor(env, u) {
  const rows = await sbRows(env, "col", ["cvisit"], "id,data"); const out = [];
  for (const r of rows) { const v = r.data || {}; if (!v.pub) continue; const me = cvMeIs(v, u); if (!me.t && !me.vis) continue;
    const d = { ...v }; delete d.log; delete d.adminNote; delete d.notes;
    if (!me.vis && !cvRepVisible(v)) { d.report = { state: v.report && v.report.state && v.report.state !== "none" ? "hidden" : "none" }; delete d.actions; if (d.meet) d.meet = { at: d.meet.at, place: d.meet.place }; delete d.reportHist; }
    delete d.signHist; delete d.evHist;
    /* the visited teacher sees «إدارة المدرسة», never the evaluators' names nor their separate evaluations */
    if (!me.vis) { d.visitors = [{ name: "إدارة المدرسة" }]; delete d.evals; delete d.evDel; if (d.report) d.report = { ...d.report, by: "إدارة المدرسة" }; delete d.reportHist; if (d.meet) delete d.meet.by; }
    else if (d.evals) { const mine = cvEvFind(d.evals, (u.tok && u.tok.n) || ""); d.evals = mine ? { [mine]: d.evals[mine] } : {}; }
    d.me = { teacher: me.t, visitor: me.vis };
    out.push({ id: r.id, data: d }); }
  return out;
}
async function cvLoad(env, b, u) {
  const id = cleanPath("cvisit/" + String(b.id || "").replace(/^cvisit\//, "")); if (segs(id).length !== 2) return [null, bad("bad")];
  const v = await getDoc(env, id); if (!v || !v.pub) return [null, bad("not found", 404)];
  return [{ id, v, me: u.level >= LV.admin ? { t: true, vis: true, adm: true } : cvMeIs(v, u) }, null];
}
const cvLog = (v, u, act, note) => [...(v.log || []), { at: new Date().toISOString(), by: (u.tok && u.tok.n) || "", act, note: String(note || "").slice(0, 300) }].slice(-200);
/* =====================================================================================================
   «رحلة التميز – الأندلس» (مسابقة المدرسة المتميزة) – every permission is decided HERE, not in the page.
   collections: excfg/main (settings) • exev/<id> (evaluations) • exnom/<id> (student nominations)
                exobj/<id> (objections) • exprize/<id> (prizes) • exlog/<id> (audit) 
                expub/main (published board – public) • expubc/main_<sec> (published class page – that class's families)
   ===================================================================================================== */
const EX_TYPES = ["lesson", "line", "prayer", "clean", "behav"];
const EX_DEF_CRIT = {
  lesson: [["prep", "الاستعداد للحصة والكتب والأدوات", 15], ["disc", "الانضباط والهدوء أثناء الحصة", 20], ["part", "التفاعل والمشاركة التعليمية", 20], ["hw", "أداء الواجبات والأنشطة", 15], ["resp", "احترام المعلم والزملاء", 15], ["clean", "المحافظة على نظافة الفصل وترتيبه", 10], ["rules", "الالتزام بالتعليمات المدرسية", 5]],
  line: [["time", "الالتزام بالحضور في الوقت المحدد", 15], ["rows", "انتظام الطلاب في الصفوف", 15], ["calm", "الهدوء والانضباط", 15], ["unif", "الالتزام بالزي المدرسي", 15], ["radio", "التفاعل مع الإذاعة المدرسية", 10], ["inst", "احترام التعليمات", 10], ["look", "المظهر العام للفصل وانضباط طلابه", 10], ["nobad", "عدم وجود سلوكيات مخالفة", 10]],
  prayer: [["att", "انتظام الطلاب في الحضور (يُحسب تلقائياً، ولا يُحتسب الغائب بعذر)", 20, "att"], ["calm", "الالتزام بالهدوء", 15], ["go", "الانضباط أثناء التوجه للصلاة", 15], ["adab", "الالتزام بآداب الصلاة", 15], ["place", "المحافظة على نظافة المكان", 10], ["inst", "احترام التعليمات والتوجيهات", 10], ["back", "الالتزام بالعودة إلى الفصول وفق التنظيم", 15]],
  clean_in: [["floor", "نظافة الأرضيات", 15], ["seats", "ترتيب المقاعد", 15], ["board", "نظافة السبورة", 15], ["desks", "ترتيب الطاولات", 15], ["bins", "نظافة سلال المهملات", 10], ["tools", "تنظيم أدوات الفصل", 15], ["prop", "المحافظة على ممتلكات الفصل", 15]],
  clean_out: [["corr", "نظافة الممرات", 20], ["yard", "نظافة الساحات", 20], ["wc", "المحافظة على دورات المياه والمرافق المشتركة", 20], ["litter", "عدم رمي المخلفات", 20], ["prop", "المحافظة على الممتلكات المدرسية", 20]],
  behav: [["novio", "خلو الفصل من المخالفات السلوكية", 30], ["punct", "الالتزام بالحضور والانصراف", 20], ["break", "السلوك في الفسحة والممرات", 20], ["respect", "احترام المنسوبين والزملاء", 15], ["uniform", "الالتزام بالأنظمة واللوائح", 15]]
};
/* tracks («المسارات التقييمية»): each has its own criteria / weights / target classes; "main" = the competition's own settings */
const exTrack = (cfg, id) => (!id || id === "main") ? null : (cfg.tracks || []).find(t => t && t.id === id) || null;
const exCritOf = (cfg, key, tr) => ((((exTrack(cfg, tr) || {}).crit || {})[key]) || ((cfg.crit || {})[key]) || EX_DEF_CRIT[key] || []).map(c => Array.isArray(c) ? { id: c[0], name: c[1], max: +c[2], auto: c[3] || "" } : { id: c.id, name: c.name, max: +c.max, auto: c.auto || "" }).filter(c => c.id && c.max > 0);
const exKey = (t, scope) => t === "clean" ? (scope === "out" ? "clean_out" : "clean_in") : t;
const exSafe = s => String(s || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
const exMe = u => exSafe((u.tok && (u.tok.aid || u.tok.id)) || (u.level >= LV.admin ? "adm" : ""));
const exNow = () => new Date(Date.now() + 3 * 36e5);                         // Riyadh time
const exToday = () => exNow().toISOString().slice(0, 10);
const exDayIdx = date => new Date(date + "T12:00:00Z").getUTCDay();          // 0 = Sunday … 4 = Thursday
const exAddD = (date, n) => new Date(Date.parse(date + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const exToks = s => nName(s).split(" ").filter(Boolean);
function exSameName(a, b) { const A = exToks(a), B = exToks(b); if (!A.length || !B.length) return false; const [S1, L1] = A.length <= B.length ? [A, B] : [B, A]; if (S1.length < 2 && A.join(" ") !== B.join(" ")) return false; return S1.every((t, i) => t === L1[i]); }
const exHM = t => { const m = String(t || "").match(/(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
async function exCfg(env) { return (await getDoc(env, "excfg/main").catch(() => null)) || {}; }
async function exTT(env) {
  const [rows, conf] = await Promise.all([sbRows(env, "col", ["wptt"], "id,data"), getDoc(env, "wp/config").catch(() => null)]);
  const secs = rows.map(r => { const d = r.data || {}; return { id: d.id || r.id.split("/").pop(), label: d.label || "", grade: +d.grade || 0, days: d.days || [] }; }).filter(s => s.id);
  const C = conf || {}; return { secs, schoolDays: Array.isArray(C.schoolDays) && C.schoolDays.length ? C.schoolDays.map(Number) : [0, 1, 2, 3, 4], dayPeriods: C.dayPeriods || {}, dayTimes: C.dayTimes || {}, periods: C.periods || [] };
}
const exPerStart = (T, d, p) => { const P = ((T.dayTimes || {})[d] || [])[p] || (T.periods || [])[p]; return P ? exHM(P[0]) : null; };
function exRole(cfg, u) {
  const me = exMe(u); const plat = u.level >= LV.admin;
  const mgr = plat || (cfg.managers || []).includes(me); const sup = mgr || (cfg.supervisors || []).includes(me);
  const as = (cfg.evaluators || {})[me] || {};
  const types0 = sup ? ["lesson", "line", "prayer", "clean", "behav"] : ["lesson", ...(as.types || []).filter(t => EX_TYPES.includes(t) && t !== "lesson")];
  const types = types0.filter(t => !(cfg.typesOff || []).includes(t));
  return { me, plat, mgr, sup, types, extraSecs: Array.isArray(as.secs) ? as.secs : [], staff: u.level >= LV.interact };
}
const exInSecs = (cfg, T, sec) => { const s = T.secs.find(x => x.id === sec); if (!s) return false; if ((cfg.grades || []).length && !cfg.grades.map(Number).includes(s.grade)) return false; return !(cfg.exclude || []).includes(sec); };
/* lessons of this teacher on a date, from the approved in-person timetable (+ classes assigned to him) */
function exLessons(T, cfg, u, R, date) {
  const d = exDayIdx(date); if (d > 4 || !T.schoolDays.includes(d)) return [];
  const N = T.dayPeriods[d] != null ? +T.dayPeriods[d] : 99; const name = (u.tok && u.tok.n) || ""; const out = [];
  for (const s of T.secs) { if (!exInSecs(cfg, T, s.id)) continue; ((s.days || [])[d] || []).forEach((c, p) => { if (!c || !c.s || p >= N) return;
    if ((cfg.exTeachers || []).some(x => exSameName(x, c.t))) return;   /* teacher left out of the lesson evaluation by the administration */
    const mine = exSameName(c.t, name); if (mine || R.extraSecs.includes(s.id) || R.sup) out.push({ sec: s.id, label: s.label, p, subj: c.s, teacher: c.t || "", mine, start: exPerStart(T, d, p) }); }); }
  return out;
}
async function exLog(env, u, act, ref, note) { const at = new Date().toISOString(); await upsert(env, [{ id: "exlog/" + at.replace(/\D/g, "") + "_" + Math.random().toString(36).slice(2, 7), col: "exlog", data: { at, by: (u.tok && u.tok.n) || (u.level >= LV.admin ? "الإدارة" : ""), me: exMe(u), act, ref: ref || "", note: String(note || "").slice(0, 400) }, updated_at: at }]).catch(() => {}); }
const exRaw = async (env, q) => { const r = await sb(env, "/rest/v1/app_docs?" + q); if (!r.ok) throw new Error("db " + r.status); return await r.text(); };
function exScore(cfg, t, scope, scores, att, tr, snap) {
  const C = snap && snap.length ? snap.map(c => ({ id: c[0], name: c[2] || c[0], max: +c[1], auto: c[3] || "" })) : exCritOf(cfg, exKey(t, scope), tr); let got = 0, max = 0; const clean = {};
  for (const c of C) { let v = +((scores || {})[c.id]);
    if (c.auto === "att") { const n = +(att && att.n) || 0, abs = +(att && att.abs) || 0, exc = +(att && att.exc) || 0; const base = Math.max(0, n - exc); const un = Math.min(base, Math.max(0, abs - exc)); v = base > 0 ? c.max * (base - un) / base : c.max; }
    if (!isFinite(v)) return null; v = Math.max(0, Math.min(c.max, v)); clean[c.id] = Math.round(v * 10) / 10; got += v; max += c.max; }
  return max ? { scores: clean, total: Math.round(got / max * 1000) / 10 } : null;
}

/* ===== live results for the display board: recomputed on the server from APPROVED evaluations only =====
   every change that can move the ranking stamps exstate/dirty; the board asks /api/ex/board every few seconds and gets
   a fresh computation only when something changed (no stale cache, no heavy work when nothing happened) */
async function exTouch(env) { const at = new Date().toISOString(); await upsert(env, [{ id: "exstate/dirty", col: "exstate", data: { at: at + "|" + Math.random().toString(36).slice(2, 7) }, updated_at: at }]).catch(() => {}); }
/* rankings of a period from approved evaluations (same formula as the page) */
function exComp(cfg, T, rows, secs, from, to, end, W, K) {
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length; const DOM = ["lesson", "line", "prayer", "clean", "behav"];
  { const days = []; for (let x = from; x <= to && x <= end; x = exAddD(x, 1)) { const w = exDayIdx(x); if (w <= 4 && T.schoolDays.includes(w)) days.push(x); } const dset = new Set(days);
    const acc = {}; const put = (sec, dom, key, v) => { ((acc[sec] = acc[sec] || {})[dom] = acc[sec][dom] || {}); (acc[sec][dom][key] = acc[sec][dom][key] || []).push(v); };
    for (const e of rows) { if (!dset.has(e.date) || !isFinite(+e.total)) continue; if (e.t === "clean" && e.scope === "out" && e.resp !== "ok") continue; const v = +e.total;
      if (e.t === "lesson") put(e.sec, "lesson", e.date + "|" + e.p, v); else if (e.t === "clean") put(e.sec, "clean", e.date + "|" + (e.scope || "in"), v); else put(e.sec, e.t, e.date, v); }
    const out = {}; for (const s of secs) { const D = {}; for (const dom of DOM) { const g = (acc[s.id] || {})[dom] || {}; const units = Object.entries(g).map(([k, v]) => [k.split("|")[0], mean(v)]); if (!units.length) { D[dom] = { n: 0 }; continue; }
        const byDay = {}; units.forEach(([d, v]) => (byDay[d] = byDay[d] || []).push(v)); const dayVals = Object.values(byDay).map(mean);
        const n = dom === "lesson" ? units.length : dayVals.length; const exp = dom === "lesson" ? days.reduce((a, d) => a + (s.n[exDayIdx(d)] || 0), 0) : days.length;
        D[dom] = { n, raw: dom === "lesson" ? mean(units.map(u => u[1])) : mean(dayVals), cov: exp ? Math.min(1, n / exp) : 0 }; } out[s.id] = { sec: s.id, label: s.label, grade: s.grade, dom: D }; }
    for (const dom of DOM) { const L = Object.values(out).filter(x => x.dom[dom].n > 0); const M = L.length ? mean(L.map(x => x.dom[dom].raw)) : 0; L.forEach(x => { const d = x.dom[dom]; d.adj = (d.n * d.raw + K * M) / (d.n + K); }); }
    for (const x of Object.values(out)) { let sw = 0, sv = 0, cw = 0, cv = 0; for (const dom of DOM) { const w = +W[dom] || 0; cw += w; cv += w * (x.dom[dom].cov || 0); if (x.dom[dom].n > 0) { sw += w; sv += w * x.dom[dom].adj; } } x.final = sw ? sv / sw : null; x.cov = cw ? cv / cw : 0; x.ok = x.final != null && x.cov * 100 >= (+cfg.minCoverage || 0); }
    const L = Object.values(out).filter(x => x.ok).sort((a, b) => b.final - a.final); let r = 0, last = null; L.forEach((x, i) => { const v = Math.round(x.final * 10); if (v !== last) { r = i + 1; last = v; } x.rank = r; });
    return { out, L, days: days.length }; }
}

/* ===== archives of the results: one snapshot per finished week (Sun–Thu) and per finished month; kept up to date when an old evaluation changes ===== */
async function exArchCalc(env, kind, key) {
  const cfg = await exCfg(env); const T = await exTT(env); const W = { lesson: 35, line: 15, prayer: 15, clean: 20, behav: 15, ...(cfg.weights || {}) }; const K = cfg.shrinkK != null ? +cfg.shrinkK : 2;
  const from = kind === "W" ? key : key + "-01"; const to = kind === "W" ? exAddD(key, 4) : exAddD(exAddD(key + "-28", 4).slice(0, 8) + "01", -1);
  const rows = JSON.parse(await exRaw(env, `col=eq.exev&data->>status=eq.ok&data->>date=gte.${from}&data->>date=lte.${to}&select=id,sec:data->>sec,date:data->>date,t:data->>t,p:data->>p,scope:data->>scope,total:data->>total,resp:data->>resp`));
  const secs = T.secs.filter(x => exInSecs(cfg, T, x.id)).map(x => ({ id: x.id, label: x.label || x.id, grade: x.grade, n: [0, 1, 2, 3, 4].map(d => ((x.days || [])[d] || []).filter((c, p) => c && c.s && (T.dayPeriods[d] == null || p < +T.dayPeriods[d])).length) }));
  const r = exComp(cfg, T, rows, secs, from, to, to, W, K); const r1 = v => Math.round(v * 10) / 10; const DOM = ["lesson", "line", "prayer", "clean", "behav"];
  const bests = {}; for (const dom of DOM) { const c = Object.values(r.out).filter(x => x.dom[dom].n > 0).sort((a, b) => b.dom[dom].adj - a.dom[dom].adj)[0]; if (c) bests[dom] = { sec: c.sec, label: c.label, score: r1(c.dom[dom].adj) }; }
  const at = new Date().toISOString();
  const data = { kind, key, from, to, days: r.days, n: rows.length, weights: W, bests, ranks: r.L.map(x => ({ sec: x.sec, label: x.label, rank: x.rank, score: r1(x.final), cov: Math.round(x.cov * 100), dom: Object.fromEntries(DOM.map(k => [k, x.dom[k].n ? r1(x.dom[k].adj) : null])) })), at };
  await upsert(env, [{ id: "exarch/" + kind + key, col: "exarch", data, updated_at: at }]); return data;
}
const exWeekOf = d => exAddD(d, -exDayIdx(d));
async function exArchTouch(env, date) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return; const today = exToday();
  const live = async id => { const d = await getDoc(env, "exarch/" + id).catch(() => null); return !(d && d.deleted); };
  const w = exWeekOf(date); if (exAddD(w, 4) < today && await live("W" + w)) await exArchCalc(env, "W", w).catch(() => {});
  const m = date.slice(0, 7); if (m < today.slice(0, 7) && await live("M" + m)) await exArchCalc(env, "M", m).catch(() => {}); }
async function exArchDaily(env) {                     /* creates the snapshots of finished weeks / months that do not exist yet */
  const cfg = await exCfg(env); if (!cfg.start) return; const today = exToday(); if (!(await claimOnce(env, "srv/exarch/" + today))) return;
  const have = new Set((await sbRows(env, "col", ["exarch"], "id")).map(r => r.id.split("/").pop()));
  let budget = 6; const end = cfg.end && cfg.end < today ? cfg.end : today;
  for (let w = exWeekOf(cfg.start); exAddD(w, 4) < end && budget > 0; w = exAddD(w, 7)) if (!have.has("W" + w)) { await exArchCalc(env, "W", w).catch(() => {}); budget--; }
  for (let m = cfg.start.slice(0, 7); m < end.slice(0, 7) && budget > 0; m = exAddD(m + "-28", 4).slice(0, 7)) if (!have.has("M" + m)) { await exArchCalc(env, "M", m).catch(() => {}); budget--; }
}
async function exLive(env, force) {
  const [live, dirty] = await Promise.all([getDoc(env, "expub/live").catch(() => null), getDoc(env, "exstate/dirty").catch(() => null)]);
  const stamp = (dirty && dirty.at) || "0";
  if (!force && live && live.src === stamp) return live;
  if (!force && live && Date.now() - Date.parse(live.calcAt || 0) < 2500) return live;
  const cfg = await exCfg(env); const T = await exTT(env); const W = { lesson: 35, line: 15, prayer: 15, clean: 20, behav: 15, ...(cfg.weights || {}) };
  const K = cfg.shrinkK != null ? +cfg.shrinkK : 2; const today = exToday(); const start = cfg.start || exAddD(today, -120); const end = cfg.end && cfg.end < today ? cfg.end : today;
  const rows = JSON.parse(await exRaw(env, `col=eq.exev&data->>status=eq.ok&data->>date=gte.${start}&data->>date=lte.${end}&select=id,sec:data->>sec,date:data->>date,t:data->>t,p:data->>p,scope:data->>scope,total:data->>total,resp:data->>resp`));
  const secs = T.secs.filter(s => exInSecs(cfg, T, s.id)).map(s => ({ id: s.id, label: s.label || s.id, grade: s.grade, n: [0, 1, 2, 3, 4].map(d => ((s.days || [])[d] || []).filter((c, p) => c && c.s && (T.dayPeriods[d] == null || p < +T.dayPeriods[d])).length) }));
  const comp = (from, to) => exComp(cfg, T, rows, secs, from, to, end, W, K);
  const DOM = ["lesson", "line", "prayer", "clean", "behav"];
  const r1 = v => Math.round(v * 10) / 10; const all = comp(start, end);
  const ws = exAddD(end, -exDayIdx(end) % 7); const pw = exAddD(ws, -7); const a = comp(ws, exAddD(ws, 4)), b = comp(pw, exAddD(pw, 4)); let improved = null;
  /* the ranking as it stood at the end of last week: the board's ▲▼ indicator (places gained or lost since then) */
  const prevR = {}; if (ws > start) { try { comp(start, exAddD(ws, -1)).L.forEach(x => { if (x.rank) prevR[x.sec] = x.rank; }); } catch (e) {} }
  const row = x => ({ sec: x.sec, label: x.label, grade: x.grade, rank: x.rank, prev: prevR[x.sec] || null, chg: prevR[x.sec] && x.rank ? prevR[x.sec] - x.rank : 0, score: r1(x.final), cov: Math.round(x.cov * 100), dom: Object.fromEntries(DOM.map(k => [k, x.dom[k].n ? r1(x.dom[k].adj) : null])) });
  const bests = {}; for (const dom of DOM) { const c = Object.values(all.out).filter(x => x.dom[dom].n > 0).sort((a, b) => b.dom[dom].adj - a.dom[dom].adj)[0]; if (c) bests[dom] = { sec: c.sec, label: c.label, score: r1(c.dom[dom].adj) }; }
  for (const x of Object.values(a.out)) { const p0 = b.out[x.sec]; if (x.final == null || !p0 || p0.final == null) continue; const g = x.final - p0.final; if (g > 0 && (!improved || g > improved.gain)) improved = { sec: x.sec, label: x.label, gain: r1(g) }; }
  const data = { ranks: all.L.map(row), bests, improved, weights: W, days: all.days, n: rows.length, src: stamp, calcAt: new Date().toISOString(), at: new Date().toISOString() };
  await upsert(env, [{ id: "expub/live", col: "expub", data, updated_at: data.at }]).catch(() => {});
  return data;
}
async function handleEX(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const b = await req.json().catch(() => ({})); const cfg = await exCfg(env); const R = exRole(cfg, u); const at = new Date().toISOString();
  if (p === "/api/ex/board") {
    const pub = (await getDoc(env, "expub/main").catch(() => null)) || {};
    const show = { active: !!cfg.active, title: cfg.title || "رحلة التميز – الأندلس", board: cfg.board || {} };
    const base = { show, stars: pub.stars || [], prizes: pub.prizes || [], title: show.title };
    if (!cfg.active || (cfg.board || {}).on === false) return new Response(JSON.stringify(base), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0" } });
    const L = (cfg.board || {}).live === false ? pub : await exLive(env, false);
    const nm = (cfg.board || {}).names; base.stars = (pub.stars || []).map(x => ({ ...x, name: nm === "none" ? "" : x.name }));
    return new Response(JSON.stringify({ ...base, ranks: L.ranks || [], bests: L.bests || {}, improved: L.improved || null, weights: L.weights || pub.weights, days: L.days, at: L.at || pub.at, live: (cfg.board || {}).live !== false }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0" } });
  }
  if (p === "/api/ex/me") {
    if (!R.staff) return bad("forbidden", 403);
    const T = await exTT(env); const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? b.date : exToday();
    const pub = { ...cfg }; if (!R.mgr) { delete pub.managers; delete pub.evaluators; delete pub.supervisors; }
    const out = { role: { mgr: R.mgr, sup: R.sup, plat: R.plat, types: R.types, extraSecs: R.extraSecs, me: R.me, name: (u.tok && u.tok.n) || (R.plat ? "الإدارة" : "") }, cfg: pub, date, today: exToday(), now: exNow().toISOString().slice(11, 16),
      lessons: exLessons(T, cfg, u, R, date), tt: { secs: T.secs.filter(s => exInSecs(cfg, T, s.id)).map(s => ({ id: s.id, label: s.label, grade: s.grade, n: [0, 1, 2, 3, 4].map(d => ((s.days || [])[d] || []).filter((c, p) => c && c.s && (T.dayPeriods[d] == null || p < +T.dayPeriods[d])).length) })), schoolDays: T.schoolDays },
      crit: Object.fromEntries(Object.keys(EX_DEF_CRIT).map(k => [k, exCritOf(cfg, k)])), nomCrit: exNomCrit(cfg), cats: exCats(cfg),
      tracks: (cfg.tracks || []).filter(t => t && t.id).map(t => ({ id: t.id, name: t.name, active: t.active !== false, grades: t.grades || [], types: t.types || [], target: t.target || "", weights: t.weights || null, crit: Object.fromEntries(Object.keys(EX_DEF_CRIT).map(k => [k, exCritOf(cfg, k, t.id)])) })),
      mySecs: R.sup ? T.secs.filter(s => exInSecs(cfg, T, s.id)).map(s => s.id) : [...new Set([...T.secs.filter(s => exInSecs(cfg, T, s.id) && (s.days || []).some(row => (row || []).some(c => c && exSameName(c.t, (u.tok && u.tok.n) || "")))).map(s => s.id), ...R.extraSecs])] };
    const from = exAddD(exToday(), -70);
    out.mine = JSON.parse(await exRaw(env, `col=eq.exev&data->>by=eq.${encodeURIComponent(R.me)}&data->>date=gte.${from}&select=id,data`));
    out.myNoms = JSON.parse(await exRaw(env, `col=eq.exnom&data->>by=eq.${encodeURIComponent(R.me)}&select=id,data`));
    if (R.mgr) out.ttTeachers = [...new Set(T.secs.flatMap(x => (x.days || []).flatMap(r => (r || []).map(c => c && c.t).filter(Boolean))))].sort((a, b2) => a.localeCompare(b2, "ar"));
    if (R.mgr) { const st = (await sbRows(env, "col", ["accts"], "id,data")).filter(r => (r.data || {}).status === "active" && STAFF_ROLES.includes((r.data || {}).role)).map(r => ({ aid: exSafe(r.id.split("/").pop()), name: r.data.name || "", role: r.data.role })); out.staff = st; }
    return json(out);
  }
  if (p === "/api/ex/students") {          /* names of one class, for nominations (teachers: their classes only) */
    if (!R.staff) return bad("forbidden", 403);
    const sec = String(b.sec || ""); const T = await exTT(env);
    if (!R.sup) { const name = (u.tok && u.tok.n) || ""; const s = T.secs.find(x => x.id === sec); const teaches = s && (s.days || []).some(row => (row || []).some(c => c && exSameName(c.t, name))); if (!teaches && !R.extraSecs.includes(sec)) return bad("forbidden", 403); }
    const studs = (await sbRows(env, "col", ["students"], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() })).filter(s => secOf(s) === sec && s.status !== "deleted");
    return json({ students: studs.map(s => ({ id: s.id, name: s.name || "" })).sort((a, c) => a.name.localeCompare(c.name, "ar")) });
  }
  if (p === "/api/ex/save") {
    if (!R.staff) return bad("forbidden", 403);
    if (!cfg.active && !R.mgr) return bad("competition not active", 409);
    const e = b.ev || {}; const t = e.t; if (!EX_TYPES.includes(t)) return bad("bad type");
    if ((cfg.typesOff || []).includes(t)) return bad("type disabled", 409);
    if (!R.types.includes(t)) return bad("forbidden", 403);
    const date = String(e.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("bad date");
    const today = exToday(); if (date > today) return bad("future", 409);
    if (cfg.start && date < cfg.start) return bad("before start", 409); if (cfg.end && date > cfg.end) return bad("after end", 409);
    if (!R.mgr && date < exAddD(today, -(+cfg.lateDays || 3))) return bad("too old", 409);
    const T = await exTT(env); const sec = String(e.sec || ""); if (!exInSecs(cfg, T, sec)) return bad("class not in competition", 409);
    const d = exDayIdx(date); if (d > 4 || !T.schoolDays.includes(d)) return bad("not a school day", 409);
    let p0 = "", subj = "", teacher = "";
    if (t === "lesson") {
      const pp = +e.p; const L = exLessons(T, cfg, u, R, date).find(x => x.sec === sec && x.p === pp);
      if (!L) return bad("not your lesson", 403);
      if (date === today) { const st = L.start; const nowM = exHM(exNow().toISOString().slice(11, 16)); if (st != null && nowM < st) return bad("lesson not started", 409); }
      p0 = String(pp); subj = L.subj; teacher = L.teacher;
    }
    const scope = t === "clean" ? (e.scope === "out" ? "out" : "in") : "";
    const trId = String(e.track || "main"); const TR = exTrack(cfg, trId);
    if (trId !== "main") { if (!TR) return bad("unknown track", 409); if (TR.active === false) return bad("track inactive", 409);
      const sg = T.secs.find(x => x.id === sec); if ((TR.grades || []).length && !TR.grades.map(Number).includes(+(sg && sg.grade))) return bad("class not in track", 409);
      if ((TR.types || []).length && !TR.types.includes(t)) return bad("type not in track", 409); }
    const sc = exScore(cfg, t, scope, e.scores, e.att, trId); if (!sc) return bad("bad scores");
    const critSnap = exCritOf(cfg, exKey(t, scope), trId).map(c => [c.id, c.max, c.name, c.auto || ""]);
    const id = "exev/" + [t[0].toUpperCase() + t.slice(1, 3), date, sec, p0 || scope || "x", R.me].join("_") + (trId !== "main" ? "_" + exSafe(trId) : "");
    const cur = await getDoc(env, id).catch(() => null);
    if (cur && ["sub", "ok", "x"].includes(cur.status) && !cur.reopen) return bad("locked", 409);
    if (t === "lesson" && cfg.multiEval === false) { const others = JSON.parse(await exRaw(env, `col=eq.exev&id=like.${encodeURIComponent(id.split("_").slice(0, 4).join("_"))}_*&select=id`)); if (others.some(o => o.id !== id)) return bad("already evaluated by another teacher", 409); }
    const submit = !!b.submit; const auto = ((cfg.approve || {})[t] || (t === "clean" || t === "behav" ? "manual" : "auto")) === "auto";
    const att = t === "prayer" ? { n: Math.max(0, +(e.att || {}).n || 0), abs: Math.max(0, +(e.att || {}).abs || 0), exc: Math.max(0, +(e.att || {}).exc || 0) } : undefined;
    if (cur && cur.status === "ok" && cur.crit && JSON.stringify(cur.crit) !== JSON.stringify(critSnap) && !cur.reopen) return bad("locked", 409);
    const data = { ...(cur || {}), t, sec, date, d, p: p0 === "" ? null : +p0, subj, teacher, scope, track: trId, crit: critSnap, by: R.me, byName: (u.tok && u.tok.n) || (R.plat ? "الإدارة" : ""), scores: sc.scores, total: sc.total, note: String(e.note || "").slice(0, 600),
      photos: (Array.isArray(e.photos) ? e.photos : []).filter(x => /^\/_blob\/[A-Za-z0-9_-]+$/.test(String(x))).slice(0, 6), ...(att ? { att } : {}),
      ...(scope === "out" ? { resp: cur && cur.resp === "ok" ? "ok" : "pending", place: String(e.place || "").slice(0, 80) } : {}),
      status: submit ? (auto ? "ok" : "sub") : "draft", at, createdAt: (cur && cur.createdAt) || at, reopen: false,
      ...(submit ? { subAt: at } : {}), ...(submit && auto ? { okAt: at, okBy: "اعتماد تلقائي" } : {}),
      hist: [...((cur && cur.hist) || []), ...(cur && cur.reopen ? [{ at, by: (u.tok && u.tok.n) || "", what: "تعديل بعد إعادة الفتح", old: cur.total }] : [])].slice(-30) };
    await upsert(env, [{ id, col: "exev", data, updated_at: at }]);
    if (submit) ctx && ctx.waitUntil(exLog(env, u, "تقييم", id, `${t} ${sec} ${date} = ${sc.total}`));
    if (data.status === "ok" || (cur && cur.status === "ok")) { await exTouch(env); ctx && ctx.waitUntil(exLive(env, true).catch(() => {})); ctx && ctx.waitUntil(exArchTouch(env, date)); }
    return json({ ok: true, id, status: data.status, total: sc.total });
  }
  if (p === "/api/ex/archive") {
    if (!R.mgr) return bad("forbidden", 403);
    if (b.act === "list") { await exArchDaily(env).catch(() => {}); return new Response(`{"arch":${await exRaw(env, "col=eq.exarch&select=id,data&order=id.desc")}}`, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }); }
    const id = String(b.id || ""); const m = id.match(/^(W)(\d{4}-\d{2}-\d{2})$|^(M)(\d{4}-\d{2})$/); if (!m) return bad("bad id");
    if (b.act === "rebuild") { const d = await exArchCalc(env, m[1] || m[3], m[2] || m[4]); ctx && ctx.waitUntil(exLog(env, u, "إعادة حساب أرشيف", "exarch/" + id, "")); return json({ ok: true, data: d }); }
    if (b.act === "del") { const at = new Date().toISOString(); await upsert(env, [{ id: "exarch/" + id, col: "exarch", data: { kind: m[1] || m[3], key: m[2] || m[4], deleted: true, at, by: (u.tok && u.tok.n) || "الإدارة" }, updated_at: at }]);   /* kept as "deleted" so it is not re-created automatically */ ctx && ctx.waitUntil(exLog(env, u, "حذف أرشيف", "exarch/" + id, String(b.reason || ""))); return json({ ok: true }); }
    return bad("bad act");
  }
  if (p === "/api/ex/trackuse") {             /* how many evaluations each track has (deleting is allowed only at 0) */
    if (!R.mgr) return bad("forbidden", 403); const out = {};
    for (const t of (cfg.tracks || [])) { if (!t || !t.id) continue; out[t.id] = JSON.parse(await exRaw(env, `col=eq.exev&data->>track=eq.${encodeURIComponent(t.id)}&select=id`)).length; }
    return json({ use: out });
  }
  if (p === "/api/ex/list") {                 /* supervisors & manager: every evaluation of a period (raw rows, no per-row work) */
    if (!R.sup) return bad("forbidden", 403);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(b.from || "") ? b.from : (cfg.start || exAddD(exToday(), -120)); const to = /^\d{4}-\d{2}-\d{2}$/.test(b.to || "") ? b.to : exToday();
    const [ev, nom, obj, prz] = await Promise.all([exRaw(env, `col=eq.exev&data->>date=gte.${from}&data->>date=lte.${to}&select=id,data`), exRaw(env, "col=eq.exnom&select=id,data"), exRaw(env, "col=eq.exobj&select=id,data"), exRaw(env, "col=eq.exprize&select=id,data")]);
    const log = R.mgr ? await exRaw(env, "col=eq.exlog&order=id.desc&limit=400&select=id,data") : "[]";
    return new Response(`{"from":"${from}","to":"${to}","ev":${ev},"nom":${nom},"obj":${obj},"prize":${prz},"log":${log}}`, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  if (p === "/api/ex/review") {               /* approve / reopen / edit / exclude / confirm responsibility for a shared facility */
    if (!R.sup) return bad("forbidden", 403);
    const id = String(b.id || ""); if (!/^exev\/[A-Za-z0-9_-]+$/.test(id)) return bad("bad id"); const cur = await getDoc(env, id); if (!cur) return bad("not found", 404);
    const act = b.act; const reason = String(b.reason || "").slice(0, 400); const nm = (u.tok && u.tok.n) || (R.plat ? "الإدارة" : "");
    if (act !== "resp" && !R.mgr) return bad("forbidden", 403);
    if (["exclude", "edit", "reopen", "delete", "draft", "restore", "purge"].includes(act) && reason.length < 3) return bad("reason required");
    let data = { ...cur }; const h = { at, by: nm, what: "", old: cur.total };
    if (act === "approve") { if (cur.status === "draft") return bad("draft", 409); data.status = "ok"; data.okAt = at; data.okBy = nm; h.what = "اعتماد"; }
    else if (act === "reopen") { data.reopen = true; data.status = "draft"; h.what = "إعادة فتح للمقيّم: " + reason; }
    else if (act === "exclude") { data.status = "x"; data.xReason = reason; data.xBy = nm; data.xAt = at; h.what = "استبعاد: " + reason; }
    else if (act === "restore") { data.status = "ok"; delete data.xReason; h.what = "إلغاء الاستبعاد: " + reason; }
    else if (act === "edit") { const sc = exScore(cfg, cur.t, cur.scope, b.scores, b.att || cur.att, cur.track, cur.crit); if (!sc) return bad("bad scores"); data.scores = sc.scores; data.total = sc.total; data.status = "ok"; data.okAt = at; data.okBy = nm; h.what = "إعادة تقييم من الإدارة: " + reason; h.newTotal = sc.total; }
    else if (act === "delete") { data.status = "del"; data.delReason = reason; data.delBy = nm; data.delAt = at; data.reopen = false; h.what = "حذف التقييم: " + reason; }
    else if (act === "draft") { data.reopen = true; data.status = "draft"; h.what = "إعادة إلى المسودة: " + reason; }
    else if (act === "purge") { if (cur.status !== "del") return bad("delete first", 409);
      await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" }); ctx && ctx.waitUntil(exLog(env, u, "حذف نهائي لتقييم", id, reason + ` (كان: ${cur.t} ${cur.sec} ${cur.date} = ${cur.total}، بواسطة ${cur.byName || ""})`));
      await exTouch(env); ctx && ctx.waitUntil(exArchTouch(env, cur.date)); return json({ ok: true, status: "purged" }); }
    else if (act === "resp") { if (cur.scope !== "out") return bad("not shared"); data.resp = b.ok ? "ok" : "no"; data.respBy = nm; data.respNote = reason; h.what = b.ok ? "تأكيد مسؤولية الفصل عن المخالفة" : "عدم تحميل الفصل المسؤولية"; }
    else return bad("bad act");
    h.newStatus = data.status; if (h.newTotal == null) h.newTotal = data.total;
    data.hist = [...(cur.hist || []), h].slice(-40);
    await upsert(env, [{ id, col: "exev", data, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, h.what.split(":")[0], id, reason + ` (قبل: ${cur.total} – بعد: ${data.total}, ${cur.status}→${data.status})`));
    await exTouch(env); ctx && ctx.waitUntil(exLive(env, true).catch(() => {})); ctx && ctx.waitUntil(exArchTouch(env, cur.date));
    return json({ ok: true, status: data.status });
  }
  if (p === "/api/ex/nom") {                  /* a teacher / supervisor nominates a student – reason and evidence required */
    if (!R.staff) return bad("forbidden", 403); if (!cfg.active && !R.mgr) return bad("competition not active", 409);
    const n = b.nom || {}; const cat = exCats(cfg).find(c => c.id === n.cat); if (!cat) return bad("bad category");
    const reason = String(n.reason || "").trim(); if (reason.length < 15) return bad("reason too short");
    const studs = (await sbRows(env, "col", ["students"], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.split("/").pop() })); const s = studs.find(x => x.id === n.sid); if (!s) return bad("student not found", 404);
    const sec = secOf(s); const T = await exTT(env);
    if (!R.sup) { const name = (u.tok && u.tok.n) || ""; const S1 = T.secs.find(x => x.id === sec); const teaches = S1 && (S1.days || []).some(row => (row || []).some(c => c && exSameName(c.t, name))); if (!teaches && !R.extraSecs.includes(sec)) return bad("not your class", 403); }
    const month = exToday().slice(0, 7); const id = "exnom/" + [month, exSafe(n.cat), exSafe(s.id), R.me].join("_");
    const cur = await getDoc(env, id).catch(() => null); if (cur && cur.status !== "draft") return bad("already nominated this month", 409);
    const C = exNomCrit(cfg); const sc = {}; let got = 0, max = 0; for (const c of C) { const v = Math.max(0, Math.min(c.max, +((n.scores || {})[c.id]) || 0)); sc[c.id] = v; got += v; max += c.max; }
    const data = { cat: cat.id, sid: s.id, sname: s.name || "", sec, by: R.me, byName: (u.tok && u.tok.n) || "", reason: reason.slice(0, 800), evidence: String(n.evidence || "").slice(0, 800), files: (n.files || []).filter(x => /^\/_blob\//.test(x)).slice(0, 4), scores: sc, total: max ? Math.round(got / max * 1000) / 10 : 0, status: "pending", month, at };
    await upsert(env, [{ id, col: "exnom", data, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, "ترشيح طالب", id, cat.name + " – " + (s.name || "")));
    return json({ ok: true, id });
  }
  if (p === "/api/ex/nomreview") {            /* committee (manager): score with evidence, approve / reject, choose winners */
    if (!R.mgr) return bad("forbidden", 403);
    const id = String(b.id || ""); if (!/^exnom\/[A-Za-z0-9_-]+$/.test(id)) return bad("bad id"); const cur = await getDoc(env, id); if (!cur) return bad("not found", 404);
    const nm = (u.tok && u.tok.n) || "الإدارة"; const data = { ...cur };
    if (b.act === "approve" || b.act === "reject") { data.status = b.act === "approve" ? "ok" : "no"; const C = exNomCrit(cfg); if (b.scores) { const sc = {}; let g = 0, m = 0; for (const c of C) { const v = Math.max(0, Math.min(c.max, +b.scores[c.id] || 0)); sc[c.id] = v; g += v; m += c.max; } data.cScores = sc; data.cTotal = m ? Math.round(g / m * 1000) / 10 : 0; } data.cNote = String(b.note || "").slice(0, 400); data.cBy = nm; data.cAt = at; }
    else if (b.act === "winner" || b.act === "unwin") { if (data.status !== "ok") return bad("approve first", 409); data.winner = b.act === "winner"; data.winAt = at; data.period = String(b.period || data.period || data.month); }
    else return bad("bad act");
    await upsert(env, [{ id, col: "exnom", data, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, { approve: "اعتماد ترشيح", reject: "رفض ترشيح", winner: "اختيار فائز", unwin: "إلغاء فوز" }[b.act], id, (cur.sname || "") + " " + (b.note || "")));
    if (b.act === "winner" && cfg.notify && cfg.notify.prize !== false && cfg.parent && cfg.parent.on) ctx && ctx.waitUntil(notifyUsers(env, { key: "exwin:" + id, title: "🏅 تهنئة من رحلة التميز", body: `فاز ابنكم ${String(cur.sname || "").split(" ")[0]} في فئة «${(exCats(cfg).find(c => c.id === cur.cat) || {}).name || ""}».`, url: "#ex", kind: "ex", exp: exAddD(exToday(), 14) }, { sids: [cur.sid] }).catch(() => {}));
    return json({ ok: true });
  }
  if (p === "/api/ex/obj") {                  /* objection on an evaluation (supervisor / manager) */
    if (!R.sup) return bad("forbidden", 403);
    const ev = String(b.ev || ""); if (!/^exev\/[A-Za-z0-9_-]+$/.test(ev)) return bad("bad id"); const reason = String(b.reason || "").trim(); if (reason.length < 5) return bad("reason required");
    const id = "exobj/" + at.replace(/\D/g, "") + "_" + R.me; await upsert(env, [{ id, col: "exobj", data: { ev, reason: reason.slice(0, 600), by: R.me, byName: (u.tok && u.tok.n) || "", status: "open", at }, updated_at: at }]);
    ctx && ctx.waitUntil(exLog(env, u, "اعتراض", ev, reason)); return json({ ok: true, id });
  }
  if (p === "/api/ex/objres") {
    if (!R.mgr) return bad("forbidden", 403);
    const id = String(b.id || ""); if (!/^exobj\/[A-Za-z0-9_-]+$/.test(id)) return bad("bad id"); const cur = await getDoc(env, id); if (!cur) return bad("not found", 404);
    const data = { ...cur, status: "closed", decision: ["keep", "edit", "exclude"].includes(b.decision) ? b.decision : "keep", note: String(b.note || "").slice(0, 600), closedBy: (u.tok && u.tok.n) || "الإدارة", closedAt: at };
    await upsert(env, [{ id, col: "exobj", data, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, "قرار اعتراض", cur.ev, data.decision + " – " + data.note)); return json({ ok: true });
  }
  if (p === "/api/ex/cfg") {
    if (!R.mgr) return bad("forbidden", 403);
    const c = b.cfg || {}; if (JSON.stringify(c).length > 200000) return bad("too large");
    const gone = (cfg.tracks || []).filter(t => t && t.id && !(c.tracks || []).some(x => x && x.id === t.id));
    for (const t of gone) { const used = JSON.parse(await exRaw(env, `col=eq.exev&data->>track=eq.${encodeURIComponent(t.id)}&select=id&limit=1`)); if (used.length) return json({ error: "track in use", track: t.name }, 409); }
    if ((c.tracks || []).some(t => !t || !/^[A-Za-z0-9-]{1,30}$/.test(String(t.id || "")) || !String(t.name || "").trim())) return bad("bad track");
    const next = { ...c, managers: R.plat ? (c.managers || []).map(exSafe).filter(Boolean) : (cfg.managers || []), updatedAt: at };
    const started = next.active && !cfg.active;
    await upsert(env, [{ id: "excfg/main", col: "excfg", data: next, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, "تعديل الإعدادات", "excfg/main", started ? "تفعيل المسابقة" : ""));
    /* display switches take effect at once on the board and the parents' page (no need to republish) */
    await exTouch(env); ctx && ctx.waitUntil(exLive(env, true).catch(() => {}));
    const pubNow = (await getDoc(env, "expub/main").catch(() => null)) || {};
    await upsert(env, [{ id: "expub/main", col: "expub", data: { ...pubNow, show: { active: !!next.active, title: next.title || "رحلة التميز – الأندلس", parent: next.parent || {}, board: next.board || {} } }, updated_at: at }]);
    if (started && (next.notify || {}).start !== false) ctx && ctx.waitUntil(notifyUsers(env, { key: "exstart:" + (next.start || at.slice(0, 10)), title: "🚀 انطلقت «" + (next.title || "رحلة التميز – الأندلس") + "»", body: "تبدأ المنافسة بين الفصول في التميز التعليمي والسلوك والانضباط والنظافة. بالتوفيق للجميع!", url: "#ex", kind: "ex", exp: next.end || exAddD(exToday(), 30) }, { roles: next.parent && next.parent.on ? ["tea", "par", "stu"] : ["tea"] }).catch(() => {}));
    return json({ ok: true });
  }
  if (p === "/api/ex/prize") {
    if (!R.mgr) return bad("forbidden", 403);
    if (b.del) { const id = String(b.del); if (!/^exprize\/[A-Za-z0-9_-]+$/.test(id)) return bad("bad id"); await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" }); ctx && ctx.waitUntil(exLog(env, u, "حذف جائزة", id, "")); return json({ ok: true }); }
    const z = b.prize || {}; const id = /^exprize\/[A-Za-z0-9_-]+$/.test(z.id || "") ? z.id : "exprize/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const prev = await getDoc(env, id).catch(() => null);
    const data = { name: String(z.name || "").slice(0, 120), img: /^\/_blob\/[A-Za-z0-9_-]+$/.test(z.img || "") ? z.img : "", desc: String(z.desc || "").slice(0, 600), value: Math.max(0, +z.value || 0), kind: z.kind === "goods" ? "goods" : "cash", qty: Math.max(1, Math.round(+z.qty || 1)), cat: String(z.cat || "").slice(0, 80),
      wtype: ["class", "student", "teacher", "team"].includes(z.wtype) ? z.wtype : "class", rank: String(z.rank || "").slice(0, 40), due: /^\d{4}-\d{2}-\d{2}$/.test(z.due || "") ? z.due : "", status: ["open", "held", "given"].includes(z.status) ? z.status : "open",
      winner: String(z.winner || "").slice(0, 120), winnerRef: String(z.winnerRef || "").slice(0, 80), givenTo: String(z.givenTo || "").slice(0, 120), givenAt: /^\d{4}-\d{2}-\d{2}$/.test(z.givenAt || "") ? z.givenAt : "", publish: !!z.publish, at, createdAt: (prev && prev.createdAt) || at };
    if (!data.name) return bad("name required");
    await upsert(env, [{ id, col: "exprize", data, updated_at: at }]); ctx && ctx.waitUntil(exLog(env, u, prev ? "تعديل جائزة" : "إضافة جائزة", id, data.name + (data.status === "given" ? " – سُلّمت إلى " + data.givenTo : "")));
    if (data.status === "given" && (!prev || prev.status !== "given") && data.wtype === "student" && data.winnerRef && (cfg.notify || {}).prize !== false && cfg.parent && cfg.parent.on) ctx && ctx.waitUntil(notifyUsers(env, { key: "exprize:" + id, title: "🎁 جائزة من رحلة التميز", body: `حصل ابنكم على جائزة «${data.name}». مبارك!`, url: "#ex", kind: "ex", exp: exAddD(exToday(), 14) }, { sids: [data.winnerRef] }).catch(() => {}));
    return json({ ok: true, id });
  }
  if (p === "/api/ex/publish") {             /* the manager publishes results: a public board + one page per class for its families */
    if (!R.mgr) return bad("forbidden", 403);
    const board = b.board || {}; const classes = b.classes || {}; if (JSON.stringify(b).length > 1500000) return bad("too large");
    const prev = await getDoc(env, "expub/main").catch(() => null); const rows = [{ id: "expub/main", col: "expub", data: { ...board, show: { active: !!cfg.active, title: cfg.title || "رحلة التميز – الأندلس", parent: cfg.parent || {}, board: cfg.board || {} }, at, by: (u.tok && u.tok.n) || "الإدارة" }, updated_at: at }];
    for (const [sec, d] of Object.entries(classes)) { if (!/^[0-9]+-[0-9]+$/.test(sec)) continue; rows.push({ id: "expubc/main_" + sec, col: "expubc", data: { ...d, sec, at }, updated_at: at }); }
    await upsert(env, rows); ctx && ctx.waitUntil(exLog(env, u, "نشر النتائج", "expub/main", Object.keys(classes).length + " فصل"));
    const N = cfg.notify || {}; const par = cfg.parent && cfg.parent.on && !cfg.parent.paused;
    if (ctx && b.notify) ctx.waitUntil((async () => {
      const stamp = at.slice(0, 10); const old = {}; ((prev && prev.ranks) || []).forEach(x => old[x.sec] = x.rank);
      if (N.approved !== false) await notifyUsers(env, { key: "expubstaff:" + stamp, title: "📊 اعتُمدت نتائج رحلة التميز", body: "نُشر ترتيب الفصول الجديد. اطّلع على لوحة النتائج.", url: "#ex-rank", kind: "ex", exp: exAddD(stamp, 7) }, { roles: ["tea"] }).catch(() => {});
      if (!par) return;
      for (const x of (board.ranks || [])) {
        const up = old[x.sec] && x.rank < old[x.sec];
        if (x.rank === 1 && N.first !== false) await notifyUsers(env, { key: "exfirst:" + stamp + ":" + x.sec, title: "🥇 فصل ابنكم في المركز الأول!", body: `فصل ${x.label} يتصدّر «رحلة التميز – الأندلس». شكراً لجهود الطلاب.`, url: "#ex", kind: "ex", exp: exAddD(stamp, 7) }, { secs: [x.sec] }).catch(() => {});
        else if (up && N.up !== false) await notifyUsers(env, { key: "exup:" + stamp + ":" + x.sec, title: "📈 تقدّم فصل ابنكم في رحلة التميز", body: `انتقل فصل ${x.label} من المركز ${old[x.sec]} إلى المركز ${x.rank}.`, url: "#ex", kind: "ex", exp: exAddD(stamp, 7) }, { secs: [x.sec] }).catch(() => {});
        else if (N.rank !== false && b.notify === "all") await notifyUsers(env, { key: "exrank:" + stamp + ":" + x.sec, title: "🏆 ترتيب جديد في رحلة التميز", body: `فصل ${x.label}: المركز ${x.rank}.`, url: "#ex", kind: "ex", exp: exAddD(stamp, 7) }, { secs: [x.sec] }).catch(() => {});
      }
    })());
    return json({ ok: true });
  }
  return bad("not found", 404);
}
function exCats(cfg) { const d = [["behav", "الطالب الأكثر التزاماً سلوكياً"], ["learn", "الطالب الأكثر تميزاً تعليمياً"], ["disc", "الطالب الأكثر انضباطاً"], ["help", "الطالب الأكثر تعاوناً ومساعدة لزملائه"], ["clean", "الطالب الأكثر محافظة على النظافة"], ["grow", "الطالب الأكثر تطوراً وتحسناً"], ["model", "الطالب القدوة في الالتزام المدرسي"]];
  return (cfg.cats && cfg.cats.length ? cfg.cats : d.map(([id, name]) => ({ id, name }))).filter(c => c && c.id && c.name); }
function exNomCrit(cfg) { const d = [["evid", "قوة الأدلة والشواهد الموثقة", 30], ["cont", "الاستمرارية خلال الفترة", 25], ["impact", "الأثر على الزملاء والفصل", 25], ["wit", "شهادة أكثر من معلم أو مشرف", 20]];
  return (cfg.nomCrit && cfg.nomCrit.length ? cfg.nomCrit : d.map(([id, name, max]) => ({ id, name, max }))).filter(c => c && c.id && +c.max > 0).map(c => ({ id: c.id, name: c.name, max: +c.max })); }
/* daily reminder after school: teachers who have not evaluated today's lessons (budgeted, once per teacher per day) */
async function exDaily(env) {
  const cfg = await exCfg(env); if (!cfg.active || (cfg.notify || {}).remind === false) return;
  const now = exNow(); const hm = now.getUTCHours() * 60 + now.getUTCMinutes(); if (hm < 13 * 60 + 30) return;
  const date = exToday(); if ((cfg.start && date < cfg.start) || (cfg.end && date > cfg.end)) return;
  if (!(await claimOnce(env, "srv/exday/" + date))) return;
  const T = await exTT(env); const d = exDayIdx(date); if (d > 4 || !T.schoolDays.includes(d)) return;
  const done = new Set(JSON.parse(await exRaw(env, `col=eq.exev&data->>date=eq.${date}&data->>t=eq.lesson&select=id`)).map(r => r.id.split("_").slice(1, 4).join("_")));
  const left = {}; for (const s of T.secs) { if (!exInSecs(cfg, T, s.id)) continue; ((s.days || [])[d] || []).forEach((c, p) => { if (c && c.t && !done.has([date, s.id, p].join("_"))) (left[c.t] = left[c.t] || []).push(p); }); }
  let budget = 40; for (const [name, ps] of Object.entries(left)) { if (budget-- <= 0) break;
    await notifyUsers(env, { key: "exrem:" + date + ":" + nName(name), title: "📝 تقييمات رحلة التميز", body: `لديك ${ps.length} حصة اليوم لم تُقيَّم بعد في «رحلة التميز». يمكنك تقييمها حتى ${(+cfg.lateDays || 3)} أيام.`, url: "#ex-lesson", kind: "ex", exp: exAddD(date, 2) }, { names: [name] }).catch(() => {}); }
}


/* =====================================================================================================
   المشرفون التخصصيون (subject supervisors of the weekly plans) – decided HERE:
   wpss/main = { sups: { <account id>: { name, subj, tids:[teacher ids of the plan roster], all, canApprove } } }   (admin only)
   wpsrev/<week>_<tid> = the supervisor's review of a teacher's plan for a week (notes, result, history)          (admin only; served by /api/ss/*)
   ===================================================================================================== */
const SS_SUBJ = { ar: "اللغة العربية", en: "اللغة الإنجليزية", sci: "العلوم", isl: "التربية الإسلامية", math: "الرياضيات" };
async function ssCfg(env) { return (await getDoc(env, "wpss/main").catch(() => null)) || {}; }
async function ssOf(env, u) { if (u._ss !== undefined) return u._ss; u._ss = null; const aid = u.tok && u.tok.aid; if (!aid) return null;
  const c = await ssCfg(env); const x = (c.sups || {})[aid]; if (x && x.active !== false) u._ss = { ...x, aid, tids: new Set(x.tids || []) }; return u._ss; }
async function ssRoster(env, rem) { const d = await getDoc(env, (rem ? "rwp" : "wp") + "/roster").catch(() => null); return (d && d.items) || []; }
/* the plans a subject supervisor may read: his teachers only (+ his own plan if he also teaches) */
async function ssWptFor(env, u, col) {
  const S0 = await ssOf(env, u); const ros = await ssRoster(env, col === "rwpt");
  const me = ros.filter(t => nName(t.name) === nName((u.tok && u.tok.n) || "") || (t.aliases || []).some(a => nName(a) === nName((u.tok && u.tok.n) || ""))).map(t => t.id);
  const ok = new Set([...(S0 ? (S0.all ? ros.map(t => t.id) : [...S0.tids]) : []), ...me]);
  const rows = await sbRows(env, "col", [col], "id,data");
  return rows.filter(r => r.id === col + "/" + u.uid || ok.has((r.data || {}).tid)).map(r => ({ id: r.id, data: r.data }));
}
/* ===== subject supervisors for the review plan and the performance tasks: the same assignments as the weekly plan (wpss/main) ===== */
async function plnScope(env, u) {
  if (u.level >= LV.admin) return { admin: true, me: null, names: null };
  const S0 = await ssOf(env, u); if (!S0) return null;
  const ros = await ssRoster(env, false);
  const names = S0.all ? null : ros.filter(t => S0.tids.has(t.id)).flatMap(t => [t.name, ...(t.aliases || [])]).filter(Boolean);
  return { admin: false, me: { name: S0.name || (u.tok && u.tok.n) || "", subj: S0.subj, subjName: SS_SUBJ[S0.subj] || S0.subj || "", all: !!S0.all, canApprove: !!S0.canApprove }, names };
}
const plnInScope = (sc, teacher) => !!sc && (!sc.names || sc.names.some(n => nName(n) === nName(teacher)));
async function plnSupsFor(env, teacher) {
  const c = await ssCfg(env); const sups = Object.values(c.sups || {}).filter(x => x && x.active !== false && x.name); if (!sups.length) return [];
  const ros = await ssRoster(env, false); const t = ros.find(x => nName(x.name) === nName(teacher) || (x.aliases || []).some(a => nName(a) === nName(teacher)));
  return sups.filter(x => x.all || (t && (x.tids || []).includes(t.id))).map(x => x.name);
}
async function handlePln(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (u.level < LV.interact) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({}));
  const sc = await plnScope(env, u);
  if (p === "/api/pln/ss") {
    if (!sc) return json({ admin: false, me: null });
    if (!sc.admin) return json({ admin: false, me: sc.me, teachers: sc.names });
    /* the admin: every supervisor with his teachers — for «عرض كمشرف» and «إدارة المشرفين» (same assignments as the weekly plan) */
    const c = await ssCfg(env), ros = await ssRoster(env, false);
    const sups = Object.entries(c.sups || {}).map(([aid, x]) => ({ aid, name: x.name || "", subj: x.subj || "", subjName: SS_SUBJ[x.subj] || x.subj || "", canApprove: !!x.canApprove, all: !!x.all, active: x.active !== false,
      teachers: x.all ? null : ros.filter(t => (x.tids || []).includes(t.id)).flatMap(t => [t.name, ...(t.aliases || [])]).filter(Boolean) }));
    const linked = new Set(Object.values(c.sups || {}).filter(x => x && x.active !== false).flatMap(x => x.tids || []));
    return json({ admin: true, me: null, teachers: null, sups, unlinked: ros.filter(t => t.active !== false && !linked.has(t.id)).map(t => t.name) });
  }
  if (p === "/api/pln/cover") {            /* a teacher entered a shared subject+grade: tell the colleagues who share it (text built here from his saved rows) */
    const id = "pln/" + String(b.id || "").replace(/^pln\//, ""); if (!/^pln\/[A-Za-z0-9_-]{1,120}$/.test(id)) return bad("bad id");
    const d = await getDoc(env, id).catch(() => null); if (!d || !PLN_KINDS.includes(d.kind) || d.status === "deleted") return bad("not found", 404);
    if (nName(d.teacher) !== nName((u.tok && u.tok.n) || "") && u.level < LV.admin) return bad("not your plan", 403);
    const have = new Set((Array.isArray(d.rows) ? d.rows : []).filter(r => r && r.g && r.s && Object.entries(r).some(([k, v]) => !["g", "s"].includes(k) && String(v || "").trim())).map(r => r.g + "|" + r.s));
    const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10); let sent = 0;
    for (const x of (Array.isArray(b.pairs) ? b.pairs : []).slice(0, 30)) {
      const g = String((x && x.g) || "").slice(0, 60), s = String((x && x.s) || "").slice(0, 80); if (!have.has(g + "|" + s)) continue;
      const names = [...new Set((Array.isArray(x.to) ? x.to : []).map(n => String(n || "").slice(0, 60)).filter(n => n && nName(n) !== nName(d.teacher)))].slice(0, 10);
      for (const n of names) { await notifyUsers(env, { key: "plncov:" + d.kind + ":" + (d.period || "") + ":" + nName(n) + ":" + g + ":" + s, title: "🤝 " + plnTitle(d.kind) + ": أدخلها زميلك", body: `تم إدخال ${plnTitle(d.kind)} لمادة ${s} – ${g} من قبل زميلك أ. ${d.teacher}. لا يلزمك إدخالها، ولا يمكن إدخالها مرة أخرى.`, url: "#" + plnRoute(d.kind) + "-my", kind: "plan", exp: addD(today, 21) }, { names: [n] }); sent++; }
    }
    return json({ ok: true, sent });
  }
  if (p === "/api/pln/review") {           /* a note • return for editing • approve (only if allowed) — the supervisor's teachers only */
    if (!sc) return bad("forbidden", 403);
    const id = "pln/" + String(b.id || "").replace(/^pln\//, ""); if (!/^pln\/[A-Za-z0-9_-]{1,120}$/.test(id)) return bad("bad id");
    const d = await getDoc(env, id).catch(() => null); if (!d || !PLN_KINDS.includes(d.kind) || d.status === "deleted") return bad("not found", 404);
    if (!plnInScope(sc, d.teacher)) return bad("not your teacher", 403);
    const act = b.act; if (!["note", "reviewed", "revise", "approve"].includes(act)) return bad("bad act");
    if (act === "approve" && !sc.admin && !sc.me.canApprove) return bad("approval not allowed", 403);
    if ((act === "revise" || act === "approve") && !["review", "returned", "draft"].includes(d.status || "draft")) return bad("bad state", 409);
    const note = String(b.note || "").trim().slice(0, 1500); if ((act === "note" || act === "revise") && note.length < 3) return bad("note required");
    const at = new Date().toISOString(), by = (u.tok && u.tok.n) || "الإدارة", role = sc.admin ? "الإدارة" : "المشرف التخصصي";
    const res = { note: "ملاحظة", reviewed: "تمت المراجعة", revise: "أُعيدت للتعديل", approve: "اعتماد" }[act];
    const up = [[["ssNotes"], [...(Array.isArray(d.ssNotes) ? d.ssNotes : []), { at, by, role, act, note }].slice(-60)],
      [["hist"], [...(Array.isArray(d.hist) ? d.hist : []), { at, by: role + ": " + by, from: d.status || "draft", to: act === "note" || act === "reviewed" ? (d.status || "draft") : act === "revise" ? "returned" : "approved", note: note || res }].slice(-60)], [["updatedAt"], at]];
    if (act === "revise") up.push([["status"], "returned"], [["note"], note]);
    if (act === "approve") up.push([["status"], "approved"], [["approvedAt"], at], [["approvedBy"], role + ": " + by], [["note"], ""], [["hold"], null]);
    const r = await patchDoc(env, id, "pln", up); if (r && r.busy) return bad("busy, retry", 409);
    if (act === "approve") await plnAfter(env, id).catch(() => {});
    const doc = await getDoc(env, id);
    if (act === "note" || act === "reviewed") ctx && ctx.waitUntil(notifyUsers(env, { key: "plnnote:" + id + ":" + at, title: (act === "reviewed" ? "✅ تمت مراجعة " : "📝 ملاحظة على ") + plnTitle(d.kind), body: `${role} (${by}): ${note || res}`.slice(0, 220), url: "#" + plnRoute(d.kind) + "-my", kind: "plan", exp: addD(todayKSA(), 14) }, { names: [d.teacher] }).catch(() => {}));
    else ctx && ctx.waitUntil(autoNotify(env, id, doc, u));
    return json({ ok: true, doc });
  }
  return bad("not found", 404);
}
async function handleSS(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (u.level < LV.interact) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const at = new Date().toISOString(); const adm = u.level >= LV.admin;
  const rem = !!b.remote; const pre = rem ? "r" : "";
  if (p === "/api/ss/me") {                       /* the supervisor's scope + reviews of his teachers */
    const S0 = adm ? null : await ssOf(env, u); if (!adm && !S0) return bad("not a supervisor", 403);
    const cfg = adm ? await ssCfg(env) : null; const view = adm && b.as ? ((cfg.sups || {})[b.as] || null) : S0;
    const ros = await ssRoster(env, rem); const tids = view ? (view.all ? ros.map(t => t.id) : [...(view.tids instanceof Set ? view.tids : new Set(view.tids || []))]) : ros.map(t => t.id);
    const rv = (await sbRows(env, "col", [pre + "wpsrev"], "id,data")).filter(r => tids.includes((r.data || {}).tid)).map(r => ({ id: r.id, data: r.data }));
    return json({ me: view ? { name: view.name, subj: view.subj, subjName: SS_SUBJ[view.subj] || view.subj || "", all: !!view.all, canApprove: !!view.canApprove, aid: view.aid || b.as || "" } : null, admin: adm, tids, reviews: rv, ...(adm ? { sups: cfg.sups || {} } : {}) });
  }
  if (p === "/api/ss/review") {                   /* record a review: notes • reviewed • return for editing • approve (only if allowed) */
    const S0 = adm ? null : await ssOf(env, u); if (!adm && !S0) return bad("forbidden", 403);
    const tid = String(b.tid || ""), wk = String(b.wk || ""); if (!/^[A-Za-z0-9_-]{1,60}$/.test(tid) || !/^\d{1,3}$/.test(wk)) return bad("bad");
    if (!adm && !S0.all && !S0.tids.has(tid)) return bad("not your teacher", 403);
    const act = b.act; if (!["note", "reviewed", "revise", "approve"].includes(act)) return bad("bad act");
    if (act === "approve" && !adm && !S0.canApprove) return bad("approval not allowed", 403);
    const note = String(b.note || "").trim().slice(0, 1500), recs = String(b.recs || "").trim().slice(0, 1500);
    if ((act === "revise" || act === "note") && note.length < 3) return bad("note required");
    const ros = await ssRoster(env, rem); const t = ros.find(x => x.id === tid); if (!t) return bad("teacher not found", 404);
    const id = pre + "wpsrev/" + wk + "_" + tid; const cur = (await getDoc(env, id).catch(() => null)) || {};
    const by = (u.tok && u.tok.n) || (adm ? "الإدارة" : ""); const role = adm ? "الإدارة" : "المشرف التخصصي";
    const res = { note: "ملاحظات", reviewed: "تمت المراجعة", revise: "تحتاج إلى تعديل", approve: "معتمدة" }[act];
    const data = { ...cur, tid, tname: t.name, wk: +wk, status: act, result: res, note, recs, by, byRole: role, at, hist: [...(cur.hist || []), { at, by, role, act, result: res, note, recs }].slice(-60) };
    await upsert(env, [{ id, col: pre + "wpsrev", data, updated_at: at }]);
    /* «return for editing» / approval use the plan's own review record, so the teacher's page and the admin dashboard follow as today */
    if (act === "revise" || act === "approve") {
      const r = await patchDoc(env, pre + "wpweeks/" + wk, pre + "wpweeks", [[["review", tid], { status: act === "revise" ? "revise" : "approved", note, at, by: role + ": " + by, src: adm ? "adm" : "sup" }], ...(act === "revise" ? [[["reopen", tid], true]] : [])]);
      if (r && r.busy) return bad("busy, retry", 409);
    }
    if (act !== "reviewed") ctx && ctx.waitUntil(notifyUsers(env, { key: "ssrev:" + wk + ":" + tid + ":" + at, title: act === "revise" ? "✏️ مطلوب تعديل خطتك الأسبوعية" : act === "approve" ? "✅ اعتُمدت خطتك الأسبوعية" : "📝 ملاحظة على خطتك الأسبوعية", body: `${role} (${by}) – الأسبوع ${wk}: ${note || recs || res}`.slice(0, 220), url: "#wp-teacher", kind: "wp", exp: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10) }, { names: [t.name] }).catch(() => {}));
    return json({ ok: true, review: data });
  }
  if (p === "/api/ss/mine") {                     /* a teacher reads the supervisors' notes on his own plans */
    const ros = await ssRoster(env, rem); const nm = nName((u.tok && u.tok.n) || "");
    const mine = ros.filter(t => nName(t.name) === nm || (t.aliases || []).some(a => nName(a) === nm)).map(t => t.id);
    if (!mine.length) return json({ reviews: [] });
    const rv = (await sbRows(env, "col", [pre + "wpsrev"], "id,data")).filter(r => mine.includes((r.data || {}).tid)).map(r => { const d = r.data || {}; return { wk: d.wk, result: d.result, status: d.status, note: d.note, recs: d.recs, by: d.by, byRole: d.byRole, at: d.at }; });
    return json({ reviews: rv });
  }
  return bad("not found", 404);
}
/* a teacher handed in a class plan → tell his supervisor(s) (once per teacher/week/class) */
async function ssNotifySubmit(env, uid, wk, sids, rem, who) {
  const c = await ssCfg(env); const sups = Object.values(c.sups || {}).filter(x => x && x.active !== false); if (!sups.length) return;
  let tid = who && who.tid; if (!tid) { const doc = await getDoc(env, (rem ? "rwpt/" : "wpt/") + uid).catch(() => null); tid = doc && doc.tid; } if (!tid) return;
  const t = who && who.name ? { name: who.name } : (await ssRoster(env, rem)).find(x => x.id === tid); const to = sups.filter(x => x.all || (x.tids || []).includes(tid)).map(x => x.name).filter(Boolean); if (!to.length) return;
  for (const sid of sids) await notifyUsers(env, { key: "sssub:" + wk + ":" + tid + ":" + sid, title: "📥 خطة أسبوعية جديدة للمراجعة", body: `سلّم ${t ? t.name : "معلم"} خطة الأسبوع ${wk}${sid ? " – " + sid : ""}.`, url: "#wp-ss", kind: "wp", exp: new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10) }, { names: to }).catch(() => {});
}
/* daily: tell the administration about late plans (week started, plans not handed in) – once a day */
async function ssLateDaily(env) {
  const now = new Date(Date.now() + 3 * 36e5); if (now.getUTCHours() < 9) return; const today = now.toISOString().slice(0, 10);
  if (!(await claimOnce(env, "srv/sslate/" + today))) return;
  const weeks = (await sbRows(env, "col", ["wpweeks"], "id,data")).map(r => r.data || {}).filter(w => w.dueAt && Date.parse(w.dueAt) < Date.now() && w.start && String(w.start).slice(0, 10) >= new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10) && !w.archived);
  if (!weeks.length) return; const w = weeks.sort((a, b) => b.no - a.no)[0];
  const [ros, tt, docs] = await Promise.all([ssRoster(env, false), sbRows(env, "col", ["wptt"], "id,data"), sbRows(env, "col", ["wpt"], "id,data")]);
  const sent = new Set(); docs.forEach(r => { const d = r.data || {}; const m = (d.meta || {})[w.no] || {}; if (m.submittedAt || Object.keys(m.secs || {}).length) sent.add(d.tid); });
  const teaching = new Set(); tt.forEach(r => ((r.data || {}).days || []).forEach(row => (row || []).forEach(c => { if (c && c.t) teaching.add(nName(c.t)); })));
  const late = ros.filter(t => t.active !== false && teaching.has(nName(t.name)) && !sent.has(t.id));
  if (!late.length) return;
  await notifyUsers(env, { key: "sslate:" + w.no + ":" + today, title: "⏰ خطط أسبوعية متأخرة", body: `${late.length} معلم لم يسلّم خطة الأسبوع ${w.no} بعد الموعد: ${late.slice(0, 6).map(t => t.name).join("، ")}${late.length > 6 ? "…" : ""}`, url: "#wp-ss", kind: "wp", exp: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) }, { roles: ["adm"] }).catch(() => {});
}
/*DUP-BEGIN*/
RULES.push(["dupop", "admin", "admin"], ["dupopd", "admin", "admin"], ["dupmeta", "admin", "admin"]);
/* ===== كشف ودمج بيانات الطلاب المكررة (إدارة فقط) =====
   students/<id> = سجل الطالب في «الطلاب وأولياء الأمور». الكشف لا يغيّر شيئًا؛ الدمج لا يتم إلا بعد معاينة وتأكيد.
   - تطابق رقم الهوية = «مؤكد»؛ تطابق الرقم الموحد أو الاسم فقط = «يحتاج مراجعة» (تأكيد يدوي صريح من الإدارة).
   - سجل أعمدته مزاحة (الهوية في خانة الاسم والاسم في خانة الصف) يُقرأ بشكله الصحيح دون تعديل الأصل قبل الدمج.
   - الدمج ينقل كل ما يشير إلى السجل المكرر (حسابات أولياء الأمور، المسابقات، الدرجات…) إلى السجل الأساسي،
     ولا يلمس بيانات «أعمال الكنترول» (أرقام الجلوس واللجان) إطلاقًا. لا يُحذف شيء قبل التحقق من النقل.
   - كل عملية تُحفظ بصور ما قبل التغيير: dupop/<op> + dupopd/<op>_<n> → تراجع كامل. */
const DUP_FIELDS = ["name", "nid", "grade", "cls", "guardian", "relation", "phone", "phone2", "sphone", "email", "semail", "school", "dept", "level", "results"];
/* collections never rewritten: the students themselves, this tool's journal, backups / archives / logs, the control centre, cards */
const DUP_SKIP = /^(students|dupop|dupopd|dupmeta|secure|ctl[a-z_]*|card[a-z]*|gblog|wplog|rwplog|ttlog|rllog|usage|srv|gbarch|gbbak|gbpre_del|gbplan_del|gbhon_del|ntf|chess)$/;
/* when D1 is not the live store: only the known collections can be searched */
const DUP_FB_COLS = ["competitions", "registrations", "requests", "achievements", "outbox", "fammsg", "famdir", "accts", "acctreq", "practice", "qzp", "roomplay", "gbb", "gbd", "gbpre", "gbplan", "gbhon", "gbcfg", "gastu", "gaent", "gaprog", "gax", "gar", "gat", "gap", "gaplan", "highlights", "groups", "contacts", "announcements", "exams", "expub", "extreg", "extrev", "rlatt", "rllinks", "rltt", "calendar", "wpsub", "wpt", "rwpt", "cvisit", "pln", "plans", "templates", "tmk", "commap", "questions", "qzsheets", "qzcourses", "qzrooms", "qzlessons"];
const dupDig = v => normDigits(String(v == null ? "" : v)).replace(/\D/g, "");
const dupStr = v => (v == null ? "" : String(v)).trim();
const dupKey = s => String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^؀-ۿa-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const dupNidOk = v => /^[12]\d{9}$/.test(v);
const dupGradeLike = v => { const k = dupKey(v); return /متوسط|ثانوي|ابتدائ/.test(k) || /^(ال)?(اول|ثاني|ثالث|رابع|خامس|سادس)( |$)/.test(k); };
const dupHasAr = v => /[ء-ي]/.test(String(v || ""));
const dupSort = v => Array.isArray(v) ? v.map(dupSort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, dupSort(v[k])])) : v;
const dupStable = v => JSON.stringify(dupSort(v === undefined ? null : v));
const dupHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + "." + s.length; };
const dupIsObj = x => x && typeof x === "object" && !Array.isArray(x);
const dupEmpty = x => x === undefined || x === null || x === "" || (Array.isArray(x) && !x.length) || (dupIsObj(x) && !Object.keys(x).length);
const dupColOf = id => String(id).split("/").slice(0, -1).join("/");

/* the record as it should be read: a record whose columns were shifted at import (ID in «الاسم», the name in «الصف», the grade in «الفصل», the class number in «ولي الأمر») */
function dupEff(d) {
  const e = { id: d.id, no: dupStr(d.no), name: dupStr(d.name), nid: dupDig(d.nid), grade: dupStr(d.grade), cls: dupStr(d.cls), guardian: dupStr(d.guardian), relation: dupStr(d.relation),
    phone: dupDig(d.phone), phone2: dupDig(d.phone2), sphone: dupDig(d.sphone), email: dupStr(d.email), semail: dupStr(d.semail), school: dupStr(d.school), dept: dupStr(d.dept), level: dupStr(d.level), results: dupStr(d.results),
    comps: Array.isArray(d.comps) ? d.comps.filter(Boolean) : [], notes: dupStr(d.notes), top: d.top || null, archived: !!d.archived, shifted: false, shiftNote: "", rawShift: null };
  const nmD = dupDig(d.name);
  if (nmD.length >= 8 && !/[^\d\s]/.test(normDigits(dupStr(d.name)))) {                 /* the name field holds only digits */
    const gr = dupStr(d.grade);
    if (gr && dupHasAr(gr) && !dupGradeLike(gr)) {                                         /* the grade field holds a person's name → the columns moved one place */
      e.rawShift = { name: dupStr(d.name), grade: gr, cls: dupStr(d.cls), guardian: dupStr(d.guardian) };
      const cn = dupDig(d.guardian);
      e.name = gr; e.nid = d.nid ? dupDig(d.nid) : nmD; e.grade = dupGradeLike(d.cls) ? dupStr(d.cls) : ""; e.cls = cn && cn.length <= 2 ? String(+cn) : ""; e.guardian = cn && cn.length <= 2 ? "" : dupStr(d.guardian);
      e.shifted = true; e.shiftNote = "الأعمدة مزاحة عند الاستيراد: الهوية في خانة الاسم، والاسم في خانة الصف، والصف في خانة الفصل، ورقم الفصل في خانة ولي الأمر";
    } else { e.rawShift = { name: dupStr(d.name) }; e.nid = d.nid ? dupDig(d.nid) : nmD; e.name = ""; e.shifted = true; e.shiftNote = "خانة الاسم تحمل رقمًا (هوية) ولا يوجد اسم"; }
  }
  e.nidOk = dupNidOk(e.nid); e.gn = gradeNo(e.grade); e.sec = secOf({ grade: e.grade, cls: e.cls });
  e.filled = DUP_FIELDS.filter(k => e[k]).length;
  e.score = (e.nidOk ? 4 : 0) + (e.shifted ? 0 : 4) + (e.phone ? 1 : 0) + (e.phone2 ? .5 : 0) + Math.min(3, e.comps.length) + e.filled * .3 + (e.no ? 1 : 0) - (e.archived ? 3 : 0);
  const tk = dupKey(e.name).replace(/(^| )عبد (?=\S)/g, "$1عبد").split(" ").filter(w => w && !["بن", "ابن", "بنت"].includes(w)); e.nameT = tk;
  return e;
}
function dupLev1(a, b) {
  if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, d = 0; while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la === lb) { i++; j++; } else if (la > lb) i++; else j++; }
  return d + (la - i) + (lb - j) <= 1;
}
function dupNameCmp(A, B) {
  if (!A.length || !B.length) return "";
  if (A.join(" ") === B.join(" ")) return "exact";
  const [s, l] = A.length <= B.length ? [A, B] : [B, A]; if (s.length < 3) return "";
  const eq = (x, y) => x === y || (x.length >= 4 && y.length >= 4 && dupLev1(x, y));
  if (!eq(s[0], l[0]) || !eq(s[s.length - 1], l[l.length - 1])) return "";
  const used = new Set(); let m = 0;
  for (const t of s) { const k = l.findIndex((x, i) => !used.has(i) && eq(x, t)); if (k >= 0) { used.add(k); m++; } }
  return m === s.length ? "near" : "";
}
function dupGroups(E) {
  const par = E.map((_, i) => i); const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const pairs = []; const seen = new Set();
  const link = (i, j, kind) => {
    const a = E[i], b = E[j]; if (a.nidOk && b.nidOk && a.nid !== b.nid) return;                 /* two different IDs are two different students, whatever the names say */
    const k = i < j ? i + "|" + j : j + "|" + i; const kk = k + kind; if (seen.has(kk)) return; seen.add(kk);
    pairs.push({ a: a.id, b: b.id, kind, gdiff: !!(a.gn && b.gn && a.gn !== b.gn) }); const x = find(i), y = find(j); if (x !== y) par[x] = y;
  };
  const bucket = (keyFn, kind) => { const m = new Map(); E.forEach((e, i) => { const k = keyFn(e); if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); for (const L of m.values()) for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) link(L[x], L[y], kind); };
  bucket(e => e.nidOk ? e.nid : "", "nid");
  bucket(e => e.no, "no");
  const nb = new Map(); const add = (k, i) => { if (!k) return; if (!nb.has(k)) nb.set(k, new Set()); nb.get(k).add(i); };
  E.forEach((e, i) => { if (e.nameT.length) { add("f:" + e.nameT[0], i); add("l:" + e.nameT[e.nameT.length - 1], i); } });
  const cmpDone = new Set();
  for (const S of nb.values()) { const L = [...S]; for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) { const i = L[x], j = L[y]; const ck = i < j ? i + "|" + j : j + "|" + i; if (cmpDone.has(ck)) continue; cmpDone.add(ck); const r = dupNameCmp(E[i].nameT, E[j].nameT); if (r) link(i, j, r === "exact" ? "name" : "near"); } }
  const comp = new Map(); E.forEach((_, i) => { const r = find(i); if (!comp.has(r)) comp.set(r, []); comp.get(r).push(i); });
  const out = [];
  for (const L of comp.values()) {
    if (L.length < 2) continue; const M = L.map(i => E[i]).sort((a, b) => b.score - a.score || String(a.no).localeCompare(String(b.no)));
    const ids = new Set(M.map(m => m.id)); const P = pairs.filter(p => ids.has(p.a) && ids.has(p.b));
    const nids = new Set(M.filter(m => m.nidOk).map(m => m.nid)); const allNid = M.every(m => m.nidOk) && nids.size === 1;
    const kinds = [...new Set(P.map(p => p.kind))];
    out.push({ k: M.map(m => m.id).sort().join("+"), conf: nids.size > 1 ? "mixed" : allNid ? "sure" : "review", kinds, pairs: P.slice(0, 20), gdiff: P.some(p => p.gdiff), members: M, primary: M[0].id });
  }
  return out.sort((a, b) => ({ sure: 0, review: 1, mixed: 2 })[a.conf] - ({ sure: 0, review: 1, mixed: 2 })[b.conf] || b.members.length - a.members.length || String(a.members[0].name).localeCompare(String(b.members[0].name), "ar"));
}
const dupPub = e => ({ id: e.id, no: e.no, name: e.name, nid: e.nid, nidOk: e.nidOk, grade: e.grade, cls: e.cls, guardian: e.guardian, relation: e.relation, phone: e.phone, phone2: e.phone2, sphone: e.sphone, email: e.email, semail: e.semail, school: e.school, dept: e.dept, level: e.level, results: e.results, notes: e.notes, comps: e.comps, top: !!e.top, archived: e.archived, shifted: e.shifted, shiftNote: e.shiftNote, rawShift: e.rawShift, score: Math.round(e.score * 10) / 10, filled: e.filled, upd: e.upd || "" });
async function dupStudents(env, ids) {
  const rows = ids ? await sbRows(env, "id", ids.map(i => "students/" + i), "id,data,updated_at") : await sbRows(env, "col", ["students"], "id,data,updated_at");
  return rows.map(r => { const raw = { ...(r.data || {}), id: r.id.split("/").pop() }; return { raw, eff: Object.assign(dupEff(raw), { upd: r.updated_at || "" }), upd: r.updated_at || "" }; }).filter(x => x.raw.status !== "deleted");
}
/* every document that mentions one of the tokens (the student's id or unified number) in its id or its content */
async function dupDocsWith(env, tokens) {
  const out = new Map(); tokens = [...new Set(tokens.filter(Boolean))]; if (!tokens.length) return { rows: out, mode: "d1" };
  const keep = r => !DUP_SKIP.test(String(r.id).split("/")[0]);
  if (env.DB && await d1On(env)) {
    const esc = t => String(t).replace(/[\\%_]/g, "\\$&");
    for (let i = 0; i < tokens.length; i += 40) {
      const part = tokens.slice(i, i + 40);
      const sql = "SELECT id, col, data FROM app_docs WHERE " + part.map(() => "(data LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\')").join(" OR ");
      const binds = part.flatMap(t => { const p = "%" + esc(t) + "%"; return [p, p]; });
      for (const r of ((await env.DB.prepare(sql).bind(...binds).all()).results || [])) if (keep(r)) out.set(r.id, { id: r.id, col: r.col, data: r.data });
    }
    return { rows: out, mode: "d1" };
  }
  const cols = [...new Set([...RULES.map(r => String(r[0]).split("/")[0]), ...DUP_FB_COLS].filter(c => c && !DUP_SKIP.test(c)))];
  for (const r of await sbRows(env, "col", cols, "id,col,data")) { if (!keep(r)) continue; const t = JSON.stringify(r.data || {}); if (tokens.some(k => t.includes(k) || r.id.includes(k))) out.set(r.id, { id: r.id, col: r.col, data: t }); }
  return { rows: out, mode: "known" };
}
const dupRx = olds => new RegExp("(?<![A-Za-z0-9])(?:" + [...olds].sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")).join("|") + ")(?![A-Za-z0-9])", "g");
/* the existing (primary's) value wins; arrays are united; whatever is dropped is recorded as a conflict */
function dupMerge(a, b, path, cx) {
  if (dupEmpty(a)) return b; if (dupEmpty(b)) return a;
  if (dupStable(a) === dupStable(b)) return a;
  if (Array.isArray(a) && Array.isArray(b)) { const seen = new Set(a.map(dupStable)); const out = a.slice(); for (const x of b) { const s = dupStable(x); if (!seen.has(s)) { seen.add(s); out.push(x); } } return out; }
  if (dupIsObj(a) && dupIsObj(b)) { const out = { ...a }; for (const k of Object.keys(b)) out[k] = k in a ? dupMerge(a[k], b[k], path + "/" + k, cx) : b[k]; return out; }
  const dupWins = cx.pref === "dup"; cx.conf.push({ path, keep: dupWins ? b : a, drop: dupWins ? a : b }); return dupWins ? b : a;
}
function dupRewrite(v, rx, repl, cx, path) {
  if (typeof v === "string") return v.replace(rx, m => { cx.n++; return repl.get(m) || m; });
  if (Array.isArray(v)) {
    const out = v.map((x, i) => dupRewrite(x, rx, repl, cx, path + "/" + i)); const chg = out.map((x, i) => dupStable(x) !== dupStable(v[i]));
    if (!chg.some(Boolean)) return out;
    const fixed = new Set(out.filter((_, i) => !chg[i]).map(dupStable)); const done = new Set();
    return out.filter((x, i) => { if (!chg[i]) return true; const s = dupStable(x); if (fixed.has(s) || done.has(s)) return false; done.add(s); return true; });
  }
  if (dupIsObj(v)) {
    const out = {}; const moved = [];
    for (const k of Object.keys(v)) { const nk = k.replace(rx, m => repl.get(m) || m); const nv = dupRewrite(v[k], rx, repl, cx, path + "/" + k); if (nk === k) out[k] = nv; else { cx.n++; moved.push([nk, nv]); } }
    for (const [nk, nv] of moved) out[nk] = Object.prototype.hasOwnProperty.call(out, nk) ? dupMerge(out[nk], nv, path + "/" + nk, cx) : nv;
    return out;
  }
  return v;
}
/* the plan for the references: which documents change, and how (nothing is written here) */
async function dupRefPlan(env, repl, pref, pool) {
  const olds = [...repl.keys()]; const rx = dupRx(olds);
  let cand;
  if (pool) cand = [...pool.values()].filter(r => olds.some(t => String(r.data).includes(t) || String(r.id).includes(t))).map(r => r.id);
  else { const f = await dupDocsWith(env, olds); cand = [...f.rows.keys()]; }
  const docs = cand.length ? await sbRows(env, "id", cand, "id,col,data,updated_at") : [];
  const targets = new Map(); const changes = []; const errors = [];
  const want = new Set(); const items = [];
  for (const r of docs) { const data = r.data || {}; const cx = { n: 0, conf: [], pref }; const after = dupRewrite(data, rx, repl, cx, ""); const nid2 = r.id.replace(rx, m => repl.get(m) || m); if (!cx.n && nid2 === r.id) continue; items.push({ r, cx, after, nid2 }); if (nid2 !== r.id) want.add(nid2); }
  const ex = want.size ? await sbRows(env, "id", [...want], "id,col,data,updated_at") : []; const exMap = new Map(ex.map(r => [r.id, r]));
  for (const { r, cx, after, nid2 } of items) {
    let fin = after, tBefore = null, tUpd = "";
    if (nid2 !== r.id) {
      const cur = targets.has(nid2) ? targets.get(nid2) : (exMap.get(nid2) ? exMap.get(nid2).data : null); const e0 = exMap.get(nid2);
      tBefore = e0 ? e0.data : null; tUpd = e0 ? e0.updated_at || "" : "";
      fin = cur ? dupMerge(cur, after, "", cx) : after; targets.set(nid2, fin);
    }
    const sz = JSON.stringify(r.data || {}).length; if (sz > 1_800_000) { errors.push({ id: r.id, why: "docTooLarge" }); continue; }
    changes.push({ id: r.id, col: r.col || dupColOf(r.id), nid: nid2, before: r.data || {}, beforeUpd: r.updated_at || "", tBefore, tUpd, after: fin, n: cx.n, conf: cx.conf });
  }
  /* a target reached by two changes keeps only the final merged value */
  const last = new Map(); changes.forEach((c, i) => { if (c.nid !== c.id) last.set(c.nid, i); });
  changes.forEach((c, i) => { if (c.nid !== c.id) { c.after = targets.get(c.nid); c.final = last.get(c.nid) === i; } else c.final = true; });
  return { changes, errors, mode: pool ? "pool" : "scan" };
}
/* control-centre records of the same people (read-only: seat numbers and committees are never touched) */
async function dupCtlInfo(env, M) {
  const [stu, com, halls] = await Promise.all([ctlAll(env, "ctlstu").catch(() => []), ctlAll(env, "ctlcom").catch(() => []), ctlAll(env, "ctlhall").catch(() => [])]);
  const nids = new Set(M.filter(m => m.eff.nidOk).map(m => m.eff.nid)), nos = new Set(M.map(m => m.eff.no).filter(Boolean));
  const cm = new Map(com.map(c => [c.id, c])); const hm = new Map(halls.map(h => [h.id, h]));
  const hit = stu.filter(s => (s.nid && nids.has(dupDig(s.nid))) || (s.no && nos.has(String(s.no).trim())));
  return hit.map(s => { const c = cm.get(s.com); const h = c && c.hall ? hm.get(c.hall) : null; return { id: s.id, name: s.name || "", nid: s.nid || "", grade: s.grade || "", cls: s.cls || "", seat: s.seat || "", no: s.no || "", com: c ? c.no : "", place: (c && (c.place || (h && h.name))) || "", ex: !!s.ex }; });
}
function dupBuild(M, P, pick, now, by, opId) {
  const order = [P, ...M.filter(x => x.eff.id !== P.eff.id).sort((a, b) => b.eff.score - a.eff.score)];
  const val = (m, k) => { const v = m.eff[k]; return v === undefined || v === null ? "" : String(v).trim(); };
  const firstOf = k => { for (const m of order) if (val(m, k)) return val(m, k); return ""; };
  const fields = []; const out = {};
  for (let i = order.length - 1; i >= 0; i--) { const r = { ...order[i].raw }; for (const k of DUP_FIELDS) delete r[k]; Object.assign(out, r); }
  for (const k of DUP_FIELDS) {
    const vals = order.map(m => ({ mid: m.eff.id, v: val(m, k) })); const distinct = [...new Set(vals.filter(x => x.v).map(x => (k === "name" ? dupKey(x.v) : k === "nid" || k.includes("phone") ? dupDig(x.v) : dupKey(normDigits(x.v)))))];
    let chosen = pick && pick[k] && vals.find(x => x.mid === pick[k] && x.v) ? pick[k] : (vals.find(x => x.v) || {}).mid || null;
    out[k] = chosen ? vals.find(x => x.mid === chosen).v : "";
    fields.push({ k, vals, chosen, conflict: distinct.length > 1, value: out[k] });
  }
  /* nothing is lost: other phones / e-mails go to the second field or the notes, other names to the aliases */
  const notes = []; const nd = order.map(m => val(m, "notes")).filter(Boolean); const seenN = new Set(); nd.forEach(n => { const k = dupKey(n); if (!seenN.has(k)) { seenN.add(k); notes.push(n); } });
  const phones = []; const addP = p => { p = dupDig(p); if (p && !phones.includes(p)) phones.push(p); };
  addP(out.phone); order.forEach(m => { addP(m.eff.phone); }); addP(out.phone2); order.forEach(m => { addP(m.eff.phone2); });
  out.phone = phones[0] || ""; out.phone2 = phones[1] || ""; if (phones.length > 2) notes.push("جوالات إضافية (من الدمج): " + phones.slice(2).join("، "));
  for (const k of ["email", "semail"]) { const ex = [...new Set(order.map(m => val(m, k)).filter(Boolean))].filter(x => x !== out[k]); if (ex.length) notes.push((k === "email" ? "بريد ولي الأمر" : "بريد الطالب") + " (آخر): " + ex.join("، ")); }
  const sp = [...new Set(order.map(m => dupDig(m.eff.sphone)).filter(Boolean))].filter(x => x !== out.sphone); if (sp.length) notes.push("جوال الطالب (آخر): " + sp.join("، "));
  out.notes = notes.join(" | ");
  const al = new Set((Array.isArray(P.raw.aliases) ? P.raw.aliases : []).map(String)); order.forEach(m => { (Array.isArray(m.raw.aliases) ? m.raw.aliases : []).forEach(a => al.add(String(a))); if (m.eff.name && dupKey(m.eff.name) !== dupKey(out.name)) al.add(m.eff.name); });
  if (al.size) out.aliases = [...al]; else delete out.aliases;
  out.comps = [...new Set(order.flatMap(m => m.eff.comps))];
  out.top = (order.find(m => m.eff.top) || {}).eff ? order.find(m => m.eff.top).eff.top : null; if (!out.top) delete out.top;
  const nos = order.map(m => m.eff.no).filter(Boolean); out.no = P.eff.no || nos.sort((a, b) => (+String(a).replace(/\D/g, "") || 1e9) - (+String(b).replace(/\D/g, "") || 1e9))[0] || ""; if (!out.no) delete out.no;
  out.archived = order.every(m => m.eff.archived); if (!out.archived) delete out.archived;
  out.id = P.eff.id; out.updatedAt = now;
  const prev = Array.isArray(P.raw.mergedFrom) ? P.raw.mergedFrom : [];
  out.mergedFrom = [...prev, ...order.slice(1).map(m => { const alt = {}; for (const k of DUP_FIELDS) { const v = val(m, k); if (v && v !== out[k] && !(k === "phone" || k === "phone2")) alt[k] = v; } return { id: m.eff.id, no: m.eff.no, nid: m.eff.nid, name: m.eff.name || m.raw.name || "", grade: m.eff.grade, cls: m.eff.cls, at: now, by, op: opId || "", alt, ...(m.eff.shifted ? { shifted: m.eff.rawShift } : {}) }; })];
  for (const k of ["comps", "notes"]) if (out[k] === undefined) out[k] = k === "comps" ? [] : "";
  return { merged: out, fields, order };
}
async function dupPlan(env, b, pool) {
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))].slice(0, 12);
  if (ids.length < 2) return { error: "needTwo" };
  const M = await dupStudents(env, ids); if (M.length !== ids.length) return { error: "notFound", missing: ids.filter(i => !M.some(m => m.eff.id === i)) };
  const P = M.find(m => m.eff.id === b.primary) || M.slice().sort((a, c) => c.eff.score - a.eff.score)[0];
  const nids = [...new Set(M.filter(m => m.eff.nidOk).map(m => m.eff.nid))]; if (nids.length > 1) return { error: "nidConflict", nids };
  const sure = M.every(m => m.eff.nidOk) && nids.length === 1;
  const now = new Date().toISOString(); const { merged, fields, order } = dupBuild(M, P, b.pick || {}, now, b.by || "", b.opId || "");
  const repl = new Map(); for (const m of M) { if (m.eff.id === P.eff.id) continue; repl.set(m.eff.id, P.eff.id); if (m.eff.no && merged.no && m.eff.no !== merged.no) repl.set(m.eff.no, merged.no); }
  const pref = b.refPref === "dup" ? "dup" : "primary";
  const ref = await dupRefPlan(env, repl, pref, pool);
  const ctl = await dupCtlInfo(env, M).catch(() => []);
  const warns = [];
  if (!sure) warns.push("لا تتطابق هوية جميع السجلات (بعضها بلا هوية): الدمج هنا بقرار يدوي منك بعد المقارنة.");
  const gn = [...new Set(M.map(m => m.eff.gn).filter(Boolean))]; if (gn.length > 1) warns.push("السجلات من صفوف مختلفة — تأكد أنها للطالب نفسه (قد يكون أحدها سجلًّا قديمًا).");
  if (M.some(m => m.eff.shifted)) warns.push("يوجد سجل بأعمدة مزاحة: يُدمج بقراءته الصحيحة، وتُحفظ صورته الأصلية في سجل العملية للتراجع.");
  if (ctl.length > 1) warns.push("للطالب أكثر من سجل في «أعمال الكنترول» — لم يُغيَّر أيٌّ منها ولا أرقام الجلوس؛ راجعها من مركز الكنترول.");
  if (ref.errors.length) warns.push("وثائق كبيرة جدًا لا يمكن دمجها بأمان: " + ref.errors.map(e => e.id).join("، "));
  const conflicts = ref.changes.flatMap(c => c.conf.map(x => ({ doc: c.id, path: x.path, keep: x.keep, drop: x.drop })));
  return { ok: true, sure, conf: sure ? "sure" : "review", primary: P.eff.id, M, P, merged, fields, order, repl, pref, ref, ctl, warns, conflicts, nids };
}
const dupPlanOut = p => ({ ok: true, sure: p.sure, conf: p.conf, primary: p.primary, members: p.M.map(m => dupPub(m.eff)), merged: p.merged, fields: p.fields,
  refs: { total: p.ref.changes.length, byCol: Object.values(p.ref.changes.reduce((a, c) => { const k = String(c.col).split("/")[0]; (a[k] = a[k] || { col: k, n: 0, moved: 0, conf: 0 }).n++; if (c.nid !== c.id) a[k].moved++; a[k].conf += c.conf.length; return a; }, {})), items: p.ref.changes.slice(0, 120).map(c => ({ id: c.id, nid: c.nid, n: c.n, conf: c.conf.length })), errors: p.ref.errors },
  conflicts: p.conflicts.slice(0, 40).map(c => ({ doc: c.doc, path: c.path, keep: JSON.stringify(c.keep).slice(0, 80), drop: JSON.stringify(c.drop).slice(0, 80) })), nConflicts: p.conflicts.length, ctl: p.ctl, warns: p.warns });
const dupDel = async (env, ids) => { for (let i = 0; i < ids.length; i += 50) { const r = await sb(env, `/rest/v1/app_docs?id=in.(${ids.slice(i, i + 50).map(x => '"' + String(x).replace(/"/g, '\\"') + '"').join(",")})`, { method: "DELETE" }); if (!r.ok && r.status !== 204) throw new Error("dupDel " + r.status); } };
const dupUps = async (env, rows) => { for (let i = 0; i < rows.length; i += 20) await upsert(env, rows.slice(i, i + 20)); };
/* documents that still point at a duplicate (outside the ones about to be removed) */
async function dupLeft(env, tokens, pool, gone) {
  const rx1 = new RegExp(dupRx(tokens).source); let ids;
  if (pool) ids = [...pool.values()].filter(r => tokens.some(t => String(r.data).includes(t) || String(r.id).includes(t))).map(r => r.id); else ids = [...(await dupDocsWith(env, tokens)).rows.keys()];
  ids = ids.filter(id => !gone.has(id)); if (!ids.length) return [];
  const fresh = await dupRead(env, ids); return [...fresh.values()].filter(r => rx1.test(JSON.stringify(r.data || {})) || rx1.test(r.id)).map(r => r.id);
}
const dupRead = async (env, ids) => { const m = new Map(); if (ids.length) for (const r of await sbRows(env, "id", ids, "id,col,data,updated_at")) m.set(r.id, r); return m; };
/* the merge: journal first (before-images), then the writes, then the check, and only then the deletions */
async function dupRun(env, plan, W, extra) {
  const now = new Date().toISOString(); const opId = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); const by = W.name;
  const P = plan.P; const dups = plan.M.filter(m => m.eff.id !== P.eff.id);
  const built = dupBuild(plan.M, P, plan.pick || {}, now, by, opId); const merged = built.merged;
  const ch = plan.ref.changes;
  const dnames = dups.map(m => m.eff.name || m.raw.name || m.eff.id).join("، ").slice(0, 300);
  const op = { id: opId, kind: "merge", status: "pending", at: now, by, batch: extra.batch || "", conf: plan.conf, confirmed: !!extra.confirmed, pref: plan.pref, pname: merged.name || "", pno: merged.no || "", pid: P.eff.id, dn: dups.length, dnames, nref: ch.length, mergedHash: dupHash(dupStable(merged)),
    before: { primary: P.raw, primaryUpd: P.upd, dups: dups.map(m => m.raw) }, members: plan.M.map(m => ({ id: m.eff.id, no: m.eff.no, name: m.eff.name || m.raw.name || "", nid: m.eff.nid, grade: m.eff.grade, cls: m.eff.cls, shifted: m.eff.shifted })), conflicts: plan.conflicts.slice(0, 60).map(c => ({ doc: c.doc, path: c.path, keep: c.keep, drop: c.drop })), nConflicts: plan.conflicts.length, ctl: plan.ctl.map(c => ({ id: c.id, seat: c.seat, com: c.com, name: c.name })) };
  const journal = ch.map((c, i) => ({ id: "dupopd/" + opId + "_" + i, col: "dupopd", data: { op: opId, n: i, docId: c.id, col: c.col, newId: c.nid, before: c.before, tBefore: c.tBefore, afterHash: dupHash(dupStable(c.after)), moved: c.nid !== c.id }, updated_at: now }));
  await dupUps(env, [{ id: "dupop/" + opId, col: "dupop", data: op, updated_at: now }, ...journal]);
  const fail = async (why, detail) => { await dupRevert(env, opId, true, W).catch(() => {}); await upsert(env, [{ id: "dupop/" + opId, col: "dupop", data: { ...op, status: "failed", why, detail: String(detail || "").slice(0, 300) }, updated_at: new Date().toISOString() }]).catch(() => {}); return { error: why, detail, opId }; };
  try {
    const rows = [{ id: "students/" + P.eff.id, col: "students", data: merged, updated_at: now }];
    const seenT = new Set(); for (const c of ch) { if (c.nid !== c.id) { if (seenT.has(c.nid)) continue; seenT.add(c.nid); } rows.push({ id: c.nid, col: c.col, data: c.after, updated_at: now }); }
    await dupUps(env, rows);
    /* check: everything written reads back the same */
    const back = await dupRead(env, rows.map(r => r.id)); for (const r of rows) { const g = back.get(r.id); if (!g || dupStable(g.data) !== dupStable(r.data)) return await fail("verifyWrite", r.id); }
    /* check: nothing that still points at a duplicate remains (except what is about to be removed) */
    const gone = new Set([...dups.map(m => "students/" + m.eff.id), ...ch.filter(c => c.nid !== c.id).map(c => c.id)]);
    const rest = await dupLeft(env, [...plan.repl.keys()], extra.pool, gone); if (rest.length) return await fail("leftover", rest.slice(0, 5).join("، "));
    await dupDel(env, [...gone]);
    const chk = await dupRead(env, [...gone]); if (chk.size) return await fail("verifyDelete", [...chk.keys()].slice(0, 3).join("، "));
  } catch (e) { return await fail("exception", e && e.message); }
  await upsert(env, [{ id: "dupop/" + opId, col: "dupop", data: { ...op, status: "done", doneAt: new Date().toISOString() }, updated_at: new Date().toISOString() }]);
  return { ok: true, opId, primary: P.eff.id, no: merged.no || "", name: merged.name || "", dropped: dups.length, refs: ch.length, conflicts: plan.conflicts.length };
}
/* undo: every document back to its before-image — refused (unless forced) when something changed after the merge */
async function dupRevert(env, opId, force, W) {
  const op = await getDoc(env, "dupop/" + opId); if (!op) return { error: "noOp" };
  if (op.status === "undone") return { error: "alreadyUndone" };
  const jm = await dupRead(env, Array.from({ length: +op.nref || 0 }, (_, i) => "dupopd/" + opId + "_" + i)); const J = [...jm.values()].map(r => r.data).filter(Boolean).sort((a, b) => a.n - b.n);
  const pid = op.pid; const dropIds = (op.before.dups || []).map(d => d.id);
  const need = [...new Set([`students/${pid}`, ...dropIds.map(i => "students/" + i), ...J.flatMap(j => [j.docId, j.newId])])]; const cur = await dupRead(env, need);
  const conflicts = [];
  if (op.status === "done" || op.status === "pending") {
    const pc = cur.get("students/" + pid); if (op.status === "done" && (!pc || dupHash(dupStable(pc.data)) !== op.mergedHash)) conflicts.push({ id: "students/" + pid, why: "عُدّل سجل الطالب الأساسي بعد الدمج" });
    if (op.status === "done") for (const i of dropIds) if (cur.get("students/" + i)) conflicts.push({ id: "students/" + i, why: "أُعيد إنشاء السجل بعد الدمج" });
    if (op.status === "done") for (const j of J) { const t = cur.get(j.newId); if (j.moved && cur.get(j.docId)) conflicts.push({ id: j.docId, why: "أُعيد إنشاء الوثيقة بعد الدمج" }); else if (t && j.afterHash && dupHash(dupStable(t.data)) !== j.afterHash && !J.some(o => o !== j && o.newId === j.newId)) conflicts.push({ id: j.newId, why: "تغيّرت بعد الدمج" }); }
  }
  if (conflicts.length && !force) return { error: "changedSince", conflicts: conflicts.slice(0, 30) };
  const now = new Date().toISOString(); const rows = []; const del = [];
  for (const d of op.before.dups || []) rows.push({ id: "students/" + d.id, col: "students", data: d, updated_at: now });
  rows.push({ id: "students/" + pid, col: "students", data: op.before.primary, updated_at: now });
  const firstOf = new Map(); J.forEach(j => { if (!firstOf.has(j.newId)) firstOf.set(j.newId, j); });
  for (const j of J) rows.push({ id: j.docId, col: j.col, data: j.before, updated_at: now });
  for (const [nid, j] of firstOf) if (j.moved) { if (j.tBefore) rows.push({ id: nid, col: j.col, data: j.tBefore, updated_at: now }); else del.push(nid); }
  await dupUps(env, rows); if (del.length) await dupDel(env, del);
  await upsert(env, [{ id: "dupop/" + opId, col: "dupop", data: { ...op, status: "undone", undoneAt: now, undoneBy: W ? W.name : "", forced: !!(force && conflicts.length) }, updated_at: now }]);
  return { ok: true, restored: dropIds.length + 1 + J.length, conflicts: conflicts.length };
}
async function dupScanAll(env) {
  const S = await dupStudents(env); const E = S.map(s => s.eff); const raws = new Map(S.map(s => [s.eff.id, s.raw]));
  let groups = dupGroups(E);
  const ig = (await getDoc(env, "dupmeta/ignore").catch(() => null)) || { keys: {} }; const ign = ig.keys || {};
  const ops = (await sbRows(env, "col", ["dupop"], "id,at:data->>at,by:data->>by,st:data->>status,batch:data->>batch,pname:data->>pname,pno:data->>pno,dn:data->>dn,nref:data->>nref,conf:data->>conf,dnames:data->>dnames,pid:data->>pid,undoneAt:data->>undoneAt,why:data->>why").catch(() => [])).map(r => ({ id: r.id.split("/").pop(), at: r.at || "", by: r.by || "", st: r.st || "", batch: r.batch || "", pname: r.pname || "", pno: r.pno || "", dn: +r.dn || 0, nref: +r.nref || 0, conf: r.conf || "", dnames: r.dnames || "", pid: r.pid || "", undoneAt: r.undoneAt || "", why: r.why || "" })).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
  const shown = groups.filter(g => !ign[g.k]); const hidden = groups.filter(g => ign[g.k]);
  const mapG = g => ({ k: g.k, conf: g.conf, kinds: g.kinds, pairs: g.pairs, gdiff: g.gdiff, primary: g.primary, members: g.members.map(dupPub), ign: ign[g.k] || null });
  const done = ops.filter(o => o.st === "done");
  return { ok: true, stats: { total: S.length, groups: shown.length, sure: shown.filter(g => g.conf === "sure").length, review: shown.filter(g => g.conf === "review").length, mixed: shown.filter(g => g.conf === "mixed").length, records: shown.reduce((a, g) => a + g.members.length, 0), shifted: E.filter(e => e.shifted).length, ignored: hidden.length, mergedOps: done.length, mergedStudents: done.reduce((a, o) => a + o.dn, 0), undone: ops.filter(o => o.st === "undone").length, failed: ops.filter(o => o.st === "failed").length },
    groups: shown.map(mapG), ignored: hidden.map(mapG), ops, shifted: E.filter(e => e.shifted).slice(0, 200).map(e => ({ id: e.id, no: e.no, name: e.name, nid: e.nid, grade: e.grade, cls: e.cls, note: e.shiftNote })) };
}
async function handleDup(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (!u.tok || u.tok.r !== "admin" || u.level < LV.admin) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const W = { name: (u.tok && u.tok.n) || "الإدارة" }; const now = new Date().toISOString();
  if (p === "/api/dup/scan") return json(await dupScanAll(env));
  if (p === "/api/dup/preview") { const pl = await dupPlan(env, { ...b, by: W.name }); if (pl.error) return json(pl, pl.error === "notFound" ? 404 : 409); return json(dupPlanOut(pl)); }
  if (p === "/api/dup/merge") {
    const pl = await dupPlan(env, { ...b, by: W.name }); if (pl.error) return json(pl, pl.error === "notFound" ? 404 : 409);
    if (!pl.sure && b.confirm !== true) return json({ error: "needConfirm" }, 409);
    if (pl.ref.errors.length) return json({ error: "docTooLarge", docs: pl.ref.errors }, 409);
    pl.pick = b.pick || {}; const r = await dupRun(env, pl, W, { confirmed: b.confirm === true }); return json(r, r.error ? 500 : 200);
  }
  if (p === "/api/dup/bulk") {
    const G = (Array.isArray(b.groups) ? b.groups : []).slice(0, 15); const batch = b.batch || ("b" + Date.now().toString(36)); const res = [];
    const allIds = [...new Set(G.flatMap(g => (Array.isArray(g.ids) ? g.ids : []).map(String)))];
    const SS = allIds.length ? await dupStudents(env, allIds) : []; const pool = SS.length ? (await dupDocsWith(env, [...SS.map(s => s.eff.id), ...SS.map(s => s.eff.no)])).rows : null;
    if (b.dry) { const out = []; for (const g of G) { const pl = await dupPlan(env, { ids: g.ids, primary: g.primary, by: W.name }, pool); out.push(pl.error ? { ids: g.ids, error: pl.error } : { ids: g.ids, sure: pl.sure, name: pl.merged.name, no: pl.merged.no, drop: pl.M.length - 1, refs: pl.ref.changes.length, conflicts: pl.conflicts.length, warns: pl.warns.length }); } return json({ ok: true, batch, groups: out }); }
    for (const g of G) {
      const pl = await dupPlan(env, { ids: g.ids, primary: g.primary, by: W.name }, pool); if (pl.error) { res.push({ ids: g.ids, error: pl.error }); continue; }
      if (!pl.sure) { res.push({ ids: g.ids, error: "notSure" }); continue; }                                /* the bulk path never merges on a name alone */
      if (pl.ref.errors.length) { res.push({ ids: g.ids, error: "docTooLarge" }); continue; }
      pl.pick = {}; const r = await dupRun(env, pl, W, { batch, confirmed: false, pool }); res.push({ ids: g.ids, ...r });
    }
    return json({ ok: true, batch, results: res, done: res.filter(r => r.ok).length, failed: res.filter(r => r.error).length });
  }
  if (p === "/api/dup/undo") { const r = await dupRevert(env, String(b.op || ""), b.force === true, W); return json(r, r.error ? (r.error === "changedSince" ? 409 : 404) : 200); }
  if (p === "/api/dup/undobatch") { const ops = (await sbRows(env, "col", ["dupop"], "id,at:data->>at,st:data->>status,batch:data->>batch")).filter(r => r.batch === String(b.batch || "") && r.st === "done").sort((a, c) => c.at.localeCompare(a.at)); const out = []; for (const o of ops) { const r = await dupRevert(env, o.id.split("/").pop(), b.force === true, W); out.push({ op: o.id.split("/").pop(), ...r }); if (r.error) break; } return json({ ok: !out.some(x => x.error), results: out }); }
  if (p === "/api/dup/ignore") { const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))]; if (ids.length < 2) return bad("ids", 400); const k = ids.slice().sort().join("+"); const cur = (await getDoc(env, "dupmeta/ignore").catch(() => null)) || { keys: {} }; const keys = { ...(cur.keys || {}) }; if (b.off) delete keys[k]; else keys[k] = { by: W.name, at: now, note: String(b.note || "").slice(0, 200) }; await upsert(env, [{ id: "dupmeta/ignore", col: "dupmeta", data: { keys }, updated_at: now }]); return json({ ok: true }); }
  return bad("not found", 404);
}

/*DUP-END*/
async function handleCV(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (u.level < LV.interact) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const [X, err] = await cvLoad(env, b, u); if (err) return err;
  const { id, v, me } = X; const now = new Date().toISOString(); let data = null, note = null;
  if (p === "/api/cv/timing") {          /* live visit bar: the first time the report was opened, and the approved period time (any change is documented) */
    if (!me.vis && !me.adm) return bad("forbidden", 403);
    const hm = x => /^\d{1,2}:\d{2}$/.test(String(x || "")) ? String(x) : "";
    const T = { ...(v.timing || {}) }; const log = [...(v.log || [])]; let ch = false; const who0 = (u.tok && u.tok.n) || "";
    if (!T.openedAt) { T.openedAt = now; T.openedBy = who0; ch = true; log.push({ at: now, by: who0, act: "فتح تقرير الزيارة", note: "" }); }
    const st = hm(b.start), en = hm(b.end);
    if (st && en && (T.start !== st || T.end !== en)) {
      const was = T.start ? T.start + " – " + T.end : String(v.time || "");
      if (T.start || (was && was.replace(/\s/g, "") !== (st + "–" + en))) log.push({ at: now, by: "النظام", act: "اعتماد موعد الحصة من الجدول المعدَّل", note: `كان ${was || "—"} وأصبح ${st} – ${en}` });
      T.start = st; T.end = en; T.at = now; ch = true; }
    if (ch) await upsert(env, [{ id, col: "cvisit", data: { ...v, timing: T, log: log.slice(-200) }, updated_at: now }]);
    return json({ ok: true, now: Date.now(), timing: T });
  }
  if (p === "/api/cv/report") {
    if (!me.vis && !me.adm) return bad("forbidden", 403);
    if (v.status === "cancelled") return bad("cancelled", 409);
    const cur = v.report || {};
    if (cur.state === "approved" && !me.adm) {      /* after approval a visitor may only record how the practice was applied later */
      if (!b.report || !b.report.applied) return bad("locked", 409);
      const data2 = { ...v, report: { ...cur, applied: b.report.applied }, log: cvLog(v, u, "تحديث تطبيق الممارسات المكتسبة") };
      await upsert(env, [{ id, col: "cvisit", data: data2, updated_at: now }]); return json({ ok: true });
    }
    /* pictures, videos and attachments of a report are added by the administration only: a visitor's save keeps them as they are */
    const rep = { ...cur }; for (const k of CV_REP_FIELDS) if (b.report && b.report[k] !== undefined && (k !== "files" || me.adm)) rep[k] = k === "files" ? (Array.isArray(b.report.files) ? b.report.files.slice(0, 12).map(f => ({ id: String(f.id || "").slice(0, 80), name: String(f.name || "").slice(0, 120), type: String(f.type || "").slice(0, 60) })) : []) : CV_OBJ.includes(k) ? (b.report[k] && typeof b.report[k] === "object" && JSON.stringify(b.report[k]).length < 20000 ? b.report[k] : {}) : String(b.report[k] ?? "").slice(0, 4000);
    rep.by = (u.tok && u.tok.n) || rep.by || ""; rep.updatedAt = now;
    Object.assign(rep, cvCardFix(rep));
    if (b.submit) { rep.state = v.needApproval === false ? "approved" : "submitted"; rep.submittedAt = now; if (rep.state === "approved") rep.approvedAt = now; } else if (!rep.state || rep.state === "none" || rep.state === "returned") rep.state = "draft";
    data = { ...v, report: rep, status: v.status === "scheduled" || v.status === "postponed" ? "done" : v.status, log: cvLog(v, u, b.submit ? "رفع التقرير" : "حفظ مسودة التقرير") };
    /* the card: this evaluator's own evaluation is kept apart; the report becomes the average of all evaluators */
    if (rep.rubric === "c1448") {
      const evals = { ...(v.evals && typeof v.evals === "object" ? v.evals : {}) }; const nm = (u.tok && u.tok.n) || "";
      if (!Object.keys(evals).length && cur.by && nName(cur.by) !== nName(nm) && (Object.keys(cur.domains || {}).length || CV_EV_TEXT.some(k => cur[k]))) {
        evals[cvEvKey(cur.by)] = { ...Object.fromEntries(CV_EV_FIELDS.filter(k => cur[k] !== undefined).map(k => [k, cur[k]])), name: cur.by, state: ["submitted", "approved"].includes(cur.state) ? "submitted" : "draft", at: cur.updatedAt || cur.submittedAt || now }; }
      const key = cvEvFind(evals, nm) || cvEvKey(nm);
      if (Array.isArray(data.evDel)) data.evDel = data.evDel.filter(x => nName(x) !== nName(nm));
      evals[key] = { ...Object.fromEntries(CV_EV_FIELDS.filter(k => rep[k] !== undefined && b.report && b.report[k] !== undefined).map(k => [k, rep[k]])), rubric: "c1448", name: nm, aid: (u.tok && u.tok.aid) || "", state: b.submit ? "submitted" : "draft", at: now };
      data = cvUnify({ ...data, evals });
    }
    /* several visitors: the report is complete when ALL of them have submitted — then it waits for the school's approval (unless the visit needs none) */
    if (b.submit) { const R = { ...data.report }; const E = Object.values(data.evals || {}); const names = (v.visitors || []).map(x => x.name).filter(Boolean).filter(n => !(data.evDel || []).some(d => nName(d) === nName(n)));
      const pend = E.length && names.length > 1 ? names.filter(n => !E.some(e => e.state === "submitted" && nName(e.name) === nName(n))) : [];
      if (pend.length) { R.state = "submitted"; R.pend = pend; delete R.approvedAt; } else { R.state = v.needApproval === false ? "approved" : "submitted"; if (R.state === "approved") R.approvedAt = now; else delete R.approvedAt; delete R.pend; }
      data = { ...data, report: R }; }
    note = b.submit ? { title: data.report.pend ? "📝 رُفع تقرير زيارة صفية" : data.report.state === "approved" ? "✅ اكتمل تقرير زيارة صفية" : "📝 اكتمل تقرير زيارة صفية — بانتظار اعتمادك", body: `${v.teacher} • ${v.subj || ""} • ${v.date}${data.report.pend ? " • بانتظار: " + data.report.pend.join("، ") : ""}`, to: { roles: ["adm"] } } : null;
  } else if (p === "/api/cv/seen" || p === "/api/cv/sign") {
    if (!me.t && !me.adm) return bad("forbidden", 403);
    if (!cvRepVisible(v)) return bad("not visible", 403);
    const sg = { ...(v.sign || {}) }; if (!sg.seenAt) sg.seenAt = now;
    if (p === "/api/cv/sign") {
      const name = String(b.name || "").trim().slice(0, 120); const img = String(b.img || ""); if (!name && !img) return bad("sign");
      if (img && (!/^data:image\/png;base64,/.test(img) || img.length > 90000)) return bad("img");
      Object.assign(sg, { name, img, comment: String(b.comment || "").slice(0, 1500), at: now, state: "signed", ack: true });
      note = { title: "✍️ وقّع المعلم على تقرير الزيارة", body: `${v.teacher} • ${v.date}`, to: { roles: ["adm"] } };
    }
    data = { ...v, sign: sg, log: cvLog(v, u, p === "/api/cv/sign" ? "توقيع المعلم واطلاعه" : "اطلاع المعلم على التقرير", b.comment) };
  } else if (p === "/api/cv/reflect") {            /* teacher's own reflection, before or after the visit */
    if (!me.t && !me.adm) return bad("forbidden", 403);
    const ph = b.phase === "post" ? "post" : "pre"; const R = { ...(v.reflect || {}) };
    R[ph] = { focus: String(b.focus || "").slice(0, 2000), gained: String(b.gained || "").slice(0, 2000), want: String(b.want || "").slice(0, 2000), at: now };
    data = { ...v, reflect: R, log: cvLog(v, u, ph === "pre" ? "تأمل المعلم قبل الزيارة" : "تأمل المعلم بعد الزيارة") };
  } else if (p === "/api/cv/feedback") {           /* confidential: stored apart from the visit, the visitor never sees it */
    if (!me.t) return bad("forbidden", 403); if (v.fbDone) return bad("done", 409);
    const n = x => Math.max(1, Math.min(5, +x || 0));
    await upsert(env, [{ id: "cvfb/" + segs(id)[1], col: "cvfb", data: { visit: segs(id)[1], visitors: (v.visitors || []).map(x => x.name), type: v.type, useful: n(b.useful), quality: n(b.quality), clarity: n(b.clarity), comment: String(b.comment || "").slice(0, 1500), at: now }, updated_at: now }]);
    data = { ...v, fbDone: true };
  } else if (p === "/api/cv/action") {             /* improvement plan: the teacher updates progress and evidence */
    if (!me.t && !me.vis && !me.adm) return bad("forbidden", 403);
    const A = (v.actions || []).map(a => a.id === b.aid ? { ...a, status: ["open", "doing", "done"].includes(b.status) ? b.status : a.status, evidence: String(b.evidence ?? a.evidence ?? "").slice(0, 2000), files: Array.isArray(b.files) ? b.files.slice(0, 8) : (a.files || []), updatedAt: now } : a);
    if (!A.some(a => a.id === b.aid)) return bad("not found", 404);
    data = { ...v, actions: A, log: cvLog(v, u, "تحديث خطة التحسين", (A.find(a => a.id === b.aid) || {}).text) };
  } else if (p === "/api/cv/meet") {               /* post-visit meeting: the visitor documents it, both confirm */
    if (!me.t && !me.vis && !me.adm) return bad("forbidden", 403);
    const M = { ...(v.meet || {}) };
    if ((me.vis || me.adm) && b.notes) Object.assign(M, { at: String(b.at || M.at || "").slice(0, 40), place: String(b.place || M.place || "").slice(0, 200), agreed: String(b.agreed || "").slice(0, 3000), recs: String(b.recs || "").slice(0, 3000), by: (u.tok && u.tok.n) || "", docAt: now });
    if (b.ack) { if (me.t) M.tAck = now; if (me.vis) M.vAck = now; }
    data = { ...v, meet: M, log: cvLog(v, u, b.ack ? "تأكيد محضر اللقاء" : "توثيق لقاء ما بعد الزيارة") };
  } else if (p === "/api/cv/consent") {            /* the teacher agrees (or not) to share a practice in the practice bank */
    if (!me.t) return bad("forbidden", 403);
    data = { ...v, consent: { ok: !!b.ok, at: now }, log: cvLog(v, u, b.ok ? "موافقة المعلم على نشر الممارسة" : "اعتذار المعلم عن نشر الممارسة") };
  } else if (p === "/api/cv/evrestore") {   /* the administration brings back ONE deleted evaluation (from a deleted report or a deleted evaluation) */
    if (!me.adm) return bad("forbidden", 403); if (v.status === "cancelled") return bad("cancelled", 409);
    const i = parseInt(b.i, 10); let ev = null, nm = "";
    if (b.from === "rh") { const h = (v.reportHist || [])[i]; if (!h) return bad("noEval", 404); const k = String(b.k || "");
      if (k && h.evals && h.evals[k]) { ev = h.evals[k]; nm = ev.name || ""; } else if (!k && h.by) { ev = { ...Object.fromEntries(CV_EV_FIELDS.filter(x => h[x] !== undefined).map(x => [x, h[x]])), name: h.by, state: ["submitted", "approved"].includes(h.state) ? "submitted" : "draft", at: h.updatedAt || h.submittedAt || now }; nm = h.by; } }
    else if (b.from === "eh") { const h = (v.evHist || [])[i]; if (h && h.ev) { ev = h.ev; nm = h.name || h.ev.name || ""; } }
    if (!ev || !nm) return bad("noEval", 404);
    const evals = { ...(v.evals && typeof v.evals === "object" ? v.evals : {}) }; if (cvEvFind(evals, nm) && !b.replace) return json({ error: "exists", name: nm }, 409);
    const key = cvEvFind(evals, nm) || cvEvKey(nm); evals[key] = { ...ev, name: nm, rubric: ev.rubric || "c1448", restoredAt: now, restoredBy: (u.tok && u.tok.n) || "" };
    const cur = v.report || {}; let evDel = (v.evDel || []).filter(x => nName(x) !== nName(nm));
    /* «only the evaluations that are there»: visitors without an evaluation are not waited for */
    if (b.only) evDel = [...new Set([...evDel, ...(v.visitors || []).map(x => x.name).filter(n => n && !Object.values(evals).some(e => nName(e.name) === nName(n)))])];
    const u2 = cvUnify({ ...v, evals, report: { ...cur } }); const rep2 = { ...u2.report }; const left = Object.values(evals);
    const names = (v.visitors || []).map(x => x.name).filter(Boolean).filter(n => !evDel.some(d => nName(d) === nName(n)));
    const pend = names.length > 1 ? names.filter(n => !left.some(e => e.state === "submitted" && nName(e.name) === nName(n))) : [];
    if (!left.some(e => e.state === "submitted")) { rep2.state = "draft"; delete rep2.pend; }
    else if (pend.length && cur.state !== "approved") { rep2.state = "submitted"; rep2.pend = pend; delete rep2.approvedAt; }
    else { rep2.state = cur.state === "approved" || v.needApproval === false ? "approved" : "submitted"; delete rep2.pend; if (rep2.state === "approved") rep2.approvedAt = cur.approvedAt || now; else delete rep2.approvedAt; }
    rep2.updatedAt = now; if (!rep2.submittedAt && rep2.state !== "draft") rep2.submittedAt = ev.at || now;
    data = { ...v, evals, evDel, report: rep2, status: v.status === "scheduled" || v.status === "postponed" ? "done" : v.status,
      log: cvLog(v, u, "استعادة تقييم محذوف", `${nm}${rep2.score !== "" && rep2.score != null ? " — النتيجة الآن " + rep2.score + "%" : ""}`) };
  } else if (p === "/api/cv/evdel") {   /* an evaluator deletes HIS OWN evaluation only; the report is the average of the others again */
    if (!me.vis) return bad("forbidden", 403); if (v.status === "cancelled") return bad("cancelled", 409);
    const nm = (u.tok && u.tok.n) || ""; const why = String(b.why || "").trim().slice(0, 300); const cur = v.report || {};
    const evals = { ...(v.evals && typeof v.evals === "object" ? v.evals : {}) }; let key = cvEvFind(evals, nm); let mine = key ? evals[key] : null;
    /* an old single report (before separate evaluations) written by him counts as his evaluation */
    if (!mine && !Object.keys(evals).length && cur.by && nName(cur.by) === nName(nm) && cur.state && cur.state !== "none") mine = { ...Object.fromEntries(CV_EV_FIELDS.filter(k => cur[k] !== undefined).map(k => [k, cur[k]])), name: nm, state: cur.state, at: cur.updatedAt || now };
    if (!mine) return bad("noEval", 404);
    if (key) delete evals[key];
    const evHist = [...(v.evHist || []), { name: nm, ev: mine, at: now, why }].slice(-20); const evDel = [...new Set([...(v.evDel || []).filter(x => nName(x) !== nName(nm)), nm])];
    let rep2; const left = Object.values(evals).filter(e => e && typeof e === "object");
    if (left.length) { const u2 = cvUnify({ ...v, evals, report: { ...cur } }); rep2 = { ...u2.report };
      const sub = left.filter(e => e.state === "submitted"); const names = (v.visitors || []).map(x => x.name).filter(Boolean).filter(n => !evDel.some(d => nName(d) === nName(n)));
      const pend = names.length > 1 ? names.filter(n => !left.some(e => e.state === "submitted" && nName(e.name) === nName(n))) : [];
      if (!sub.length) { rep2.state = "draft"; delete rep2.pend; delete rep2.approvedAt; }
      else if (pend.length) { rep2.state = "submitted"; rep2.pend = pend; delete rep2.approvedAt; }
      /* an approved report stays approved (only its result is recalculated), so the teacher keeps seeing it */
      else { rep2.state = cur.state === "approved" || v.needApproval === false ? "approved" : "submitted"; delete rep2.pend; if (rep2.state === "approved") rep2.approvedAt = cur.approvedAt || now; else delete rep2.approvedAt; }
      rep2.updatedAt = now; }
    else rep2 = { state: "none", ...(cur.files ? { files: cur.files } : {}), updatedAt: now };
    /* the teacher's signature is never touched */
    data = { ...v, evals, report: rep2, evHist, evDel,
      log: cvLog(v, u, "حذف المقيِّم تقييمه", `${why ? why + " — " : ""}${left.length ? `النتيجة الآن من ${left.filter(e => e.state === "submitted").length || left.length} تقييم${rep2.score !== "" && rep2.score != null ? "، " + rep2.score + "%" : ""}` : "لم يبقَ تقييم"}`) };
    if (!Object.keys(evals).length) delete data.evals;
    note = { title: "🗑 حذف مقيِّم تقييمه في زيارة صفية", body: `${nm} • ${v.teacher} • ${v.date}${left.length ? ` • النتيجة الآن ${rep2.score !== "" && rep2.score != null ? rep2.score + "%" : "—"}` : " • لم يبقَ تقييم"}`, to: { roles: ["adm"] } };
  } else return bad("not found", 404);
  await upsert(env, [{ id, col: "cvisit", data, updated_at: now }]);
  if (note && ctx) ctx.waitUntil(notifyUsers(env, { src: id, ev: "note", doc: data, key: "cvn:" + id + ":" + note.title + ":" + now, ...note, url: "#cv", kind: "task", exp: addD(todayKSA(), 14), log: false }, note.to).catch(() => {}));
  /* the visited teacher hears about the report as soon as it is visible to him (no waiting for another save) */
  if (ctx && data && cvRepVisible(data)) ctx.waitUntil(cvNotify(env, id, data).catch(() => {}));
  return json({ ok: true });
}
/* notices for a visit, sent once each: scheduled / cancelled / report waiting for the teacher's signature */
async function cvKeys(env, people) {     /* feed keys from the CURRENT phone of each linked account */
  const acc = new Map((await sbRows(env, "col", ["accts"], "id,data")).map(r => [String(r.id).split("/").pop(), r.data || {}]));
  const out = []; for (const p of people) { const a = p.aid && acc.get(p.aid); if (a && a.phone && a.status === "active") out.push(await staffKey(a.phone)); else if (p.key) out.push(p.key); }
  return [...new Set(out)];
}
async function cvNotify(env, id, d) {
  if (!d || !d.pub) return; const today = todayKSA();
  const tk = await cvKeys(env, [{ aid: d.teacherAid, key: d.teacherKey }]); const vk = await cvKeys(env, (d.visitors || []).map(x => ({ aid: x.aid, key: x.key })));
  const when = `${d.dayName || ""} ${d.date} • الحصة ${d.pName || ((+d.p || 0) + 1)}${d.time ? " (" + d.time + ")" : ""}`;
  if (d.status === "scheduled" && d.date >= today) {
    await notifyUsers(env, { src: id, ev: "sched", sig: d.date + "|" + d.p, doc: d, key: `cv:${id}:${d.date}:${d.p}:t`, title: "📋 زيارة صفية مجدولة لك", body: `${when} • ${d.subj || ""} ${d.secLabel || ""} • الزائر: إدارة المدرسة`, url: "#cv", kind: "task", exp: d.date }, { keys: tk, names: tk.length ? [] : [d.teacher] });
    await notifyUsers(env, { src: id, ev: "sched", sig: d.date + "|" + d.p, doc: d, key: `cv:${id}:${d.date}:${d.p}:v`, title: "👁️ زيارة صفية مسندة إليك", body: `${when} • ${d.teacher} • ${d.subj || ""} ${d.secLabel || ""}`, url: "#cv", kind: "task", exp: d.date }, { keys: vk, names: vk.length ? [] : (d.visitors || []).map(x => x.name) });
  }
  if (d.status === "cancelled") await notifyUsers(env, { src: id, ev: "cancel", doc: d, key: `cvx:${id}`, title: "🚫 أُلغيت زيارة صفية", body: when + (d.cancelReason ? " • " + d.cancelReason : ""), url: "#cv", kind: "task", exp: addD(today, 3) }, { keys: [...tk, ...vk], names: [d.teacher, ...(d.visitors || []).map(x => x.name)] });
  if (d.bankReq && !d.consent) await notifyUsers(env, { src: id, ev: "bank", doc: d, key: `cvbank:${id}`, title: "🌟 ممارستك المتميزة مرشحة لبنك الممارسات", body: "وافق على نشرها للزملاء من «زياراتي الصفية».", url: "#cv", kind: "task", exp: addD(today, 14) }, { keys: tk, names: tk.length ? [] : [d.teacher] });
  if (d.meet && d.meet.at && !d.meet.docAt) await notifyUsers(env, { src: id, ev: "meet", sig: d.meet.at, doc: d, key: `cvmeet:${id}:${d.meet.at}`, title: "🗣️ لقاء ما بعد الزيارة", body: `${d.meet.at} • ${d.meet.place || ""}`, url: "#cv", kind: "task", exp: addD(today, 14) }, { keys: [...tk, ...vk], names: [d.teacher, ...(d.visitors || []).map(x => x.name)] });
  /* the visited teacher is told only once the school has APPROVED the report */
  if (d.signReq !== false && cvRepVisible(d) && (d.report || {}).state === "approved" && !(d.sign && d.sign.at))
    await notifyUsers(env, { src: id, ev: "sign", doc: d, key: `cvsign:${id}`, title: "✍️ تقرير زيارتك الصفية بانتظار اطلاعك وتوقيعك", body: when, url: "#cv", kind: "task", imp: "high", exp: addD(today, 14) }, { keys: tk, names: tk.length ? [] : [d.teacher] });
}
/* daily (afternoon): remind tomorrow's visits, ask today's visitors for their report, flag late reports */
async function cvDaily(env) {
  const now = new Date(Date.now() + 3 * 36e5); if (now.getUTCHours() < 14) return;
  const today = todayKSA(), tom = addD(today, 1);
  /* no single daily claim: each notice has its own once-only key, and a run sends at most a few new ones,
     so a large school is served over several 5-minute runs instead of one long (and fragile) run */
  let budget = 6; const send = async (msg, to) => { if (budget <= 0) return; const r = await notifyUsers(env, msg, to); if (!r.dup && !r.stale) budget--; };
  const V = (await sbRows(env, "col", ["cvisit"], "id,data")).map(r => ({ id: r.id, ...(r.data || {}) })).filter(v => v.pub && v.status !== "cancelled");
  for (const v of V.filter(v => v.date === tom && v.status === "scheduled")) { const ks = await cvKeys(env, [{ aid: v.teacherAid, key: v.teacherKey }, ...(v.visitors || []).map(x => ({ aid: x.aid, key: x.key }))]);
    await send({ src: v.id, ev: "rem", sig: v.date + "|" + v.p, doc: v, key: "cvrem:" + v.id + ":" + v.date, title: "⏰ تذكير: زيارة صفية غداً", body: `${v.dayName || ""} ${v.date} • الحصة ${v.pName || ""} • ${v.teacher} • ${v.subj || ""}`, url: "#cv", kind: "task", exp: v.date }, { keys: ks, names: ks.length ? [] : [v.teacher, ...(v.visitors || []).map(x => x.name)] }); }
  const pendOf = v => { const r = v.report || {}; if (r.state === "approved") return []; if (r.state === "submitted") return Array.isArray(r.pend) ? r.pend : []; return (v.visitors || []).map(x => x.name); };
  for (const v of V.filter(v => v.date === today && pendOf(v).length)) { const P = pendOf(v); const who = (v.visitors || []).filter(x => P.some(n => nName(n) === nName(x.name))); const ks = await cvKeys(env, who.map(x => ({ aid: x.aid, key: x.key })));
    await send({ src: v.id, ev: "repdue", doc: v, key: "cvdone:" + v.id + ":" + P.map(nName).sort().join(","), title: "📝 ارفع تقرير زيارة اليوم", body: `${v.teacher} • ${v.subj || ""} • الحصة ${v.pName || ""}`, url: "#cv", kind: "task", imp: "high", exp: addD(today, 7) }, { keys: ks, names: ks.length ? [] : who.map(x => x.name) }); }
  const late = V.filter(v => v.date < today && !(v.report && ["submitted", "approved"].includes(v.report.state)));
  if (late.length) await send({ key: "cvlate:" + today, title: `⚠️ تقارير زيارات صفية متأخرة (${late.length})`, body: late.slice(0, 5).map(v => `${v.teacher} (${v.date})`).join(" • "), url: "#cv-track", kind: "task", exp: addD(today, 1) }, { roles: ["adm"] });
}

/* ---------- chess: public self-registration (creates the player directly, with a number) ---------- */
const CH = "chess/t/";
function chessNorm(v) { let d = String(v || "").replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/\D/g, ""); if (d.startsWith("00966")) d = d.slice(5); if (d.startsWith("966")) d = d.slice(3); if (d.length === 9 && d[0] === "5") d = "0" + d; return d; }
const chessRid = n => { const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(n))].map(x => c[x % c.length]).join(""); };
async function handleChessRegister(req, env) {
  const u = await who(req, env);
  const b = await req.json().catch(() => null);
  if (!b) return bad("bad body");
  const S = (await getDoc(env, CH + "settings/main")) || {};
  if (S.regOpen === false) return bad("closed", 403);
  const TYPES = { student: "1", father: "2", mother: "3" };
  const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 80), type = String(b.type || ""), phone = chessNorm(b.phone);
  if (name.length < 3) return bad("name");
  if (!TYPES[type]) return bad("type");
  if (!/^05\d{8}$/.test(phone)) return bad("phone");
  if (!b.terms) return bad("terms");
  if (type === "student" && !b.parent) return bad("parent");
  const players = await sbRows(env, "col", [CH + "players"], "id,data");
  const privs = await sbRows(env, "col", [CH + "private"], "id,data");
  const pmap = new Map(players.map(r => [r.id.split("/").pop(), r.data || {}]));
  const dup = privs.find(r => { const id = r.id.split("/").pop(), p = pmap.get(id), q = r.data || {}; return p && chessNorm(q.phone) === phone && String(p.name).trim() === name && !["cancelled", "rejected"].includes(p.status); });
  if (dup) { const p = pmap.get(dup.id.split("/").pop()); return json({ error: "dup", no: p.no, id: dup.id.split("/").pop(), name: p.name, cat: p.cat, status: p.status }, 409); }
  const uid = u.pid || u.uid || "";
  if (uid && privs.filter(r => (r.data || {}).by === uid && Date.now() - Date.parse((r.data || {}).at || 0) < 864e5).length >= 8) return bad("too_many", 429);
  const members = await sbRows(env, "col", [CH + "members"], "id,data");
  const m = members.find(r => chessNorm((r.data || {}).phone) === phone && String((r.data || {}).name).trim() === name);
  const mk = m ? m.id.split("/").pop() : "m" + chessRid(8);
  const no = players.reduce((x, r) => Math.max(x, +((r.data || {}).no) || 0), 0) + 1;
  const id = "p" + Date.now().toString(36) + chessRid(3), at = new Date().toISOString(), season = String(S.season || "2026"), cat = TYPES[type];
  const pub = { no, name, cat, type, level: "beg", rating: 0, status: "new", paid: false, withdrawn: false, duo: "", mk, att: {}, season, createdAt: at };
  const partner = String(b.partner || "").trim().slice(0, 20);
  let photo = "";
  if (b.photo64) { const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo64));
    if (!m || m[2].length > 400000) return bad("photo");
    photo = "ph" + [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
    await putAsset(env, photo, "image/" + m[1], m[2]); }
  const pv = { phone, grade: String(b.grade || "").slice(0, 40), branch: String(S.school || ""), terms: true, parent: !!b.parent, photo: !!b.photo, wantsDuo: !!partner || !!b.duo, partner, photo, payMethod: "cash", payAmount: 0, linkCode: chessRid(6), notes: "", source: "التسجيل الإلكتروني", by: uid, at, history: [{ at, text: "تسجيل إلكتروني من ولي الأمر/المشارك" }] };
  const rows = [
    { id: CH + "players/" + id, col: CH + "players", data: pub, updated_at: at },
    { id: CH + "private/" + id, col: CH + "private", data: pv, updated_at: at },
    { id: CH + "audit/" + "r" + Date.now().toString(36) + chessRid(4), col: CH + "audit", data: { act: "تسجيل مشارك", target: "AND" + season.slice(-2) + "-" + String(no).padStart(3, "0"), info: name + " — تسجيل إلكتروني", at, uid }, updated_at: at }
  ];
  if (!m) rows.push({ id: CH + "members/" + mk, col: CH + "members", data: { name, phone, first: season }, updated_at: at });
  await upsert(env, rows);
  return json({ ok: true, id, no, name, cat, type, status: "new", season, photo });
}


/* chess: a participant finds their own card again with registration number + phone */
async function handleChessCard(req, env) {
  const b = await req.json().catch(() => null); if (!b) return bad("bad body");
  const no = +String(b.no || "").split("-").pop().replace(/\D/g, ""), phone = chessNorm(b.phone);
  if (!no || !/^05\d{8}$/.test(phone)) return bad("input");
  const players = await sbRows(env, "col", [CH + "players"], "id,data");
  const hit = players.find(r => +((r.data || {}).no) === no); if (!hit) return bad("not_found", 404);
  const id = hit.id.split("/").pop(); const q = (await getDoc(env, CH + "private/" + id)) || {};
  if (chessNorm(q.phone) !== phone) return bad("not_found", 404);
  const p = hit.data || {};
  return json({ ok: true, id, no: p.no, name: p.name, cat: p.cat, type: p.type, status: p.status, paid: !!p.paid, season: p.season, photo: q.photo || "" });
}

/* proof of official registration (optional): small image or PDF from a parent */
async function handleExtProof(req, env) {
  const b = await req.json().catch(() => null); if (!b) return bad("bad body");
  const m = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
  if (!m) return bad("type"); if (m[2].length > 4200000) return bad("size", 413);
  const id = "xp" + [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
  await putAsset(env, id, m[1], m[2]);
  return json({ id, url: "/_blob/" + id });
}

async function handleImport(req, env) {
  const u = await who(req, env);
  if (u.level < LV.admin) return bad("forbidden", 403);
  const b = await req.json().catch(() => null);
  if (!b) return bad("bad body");
  let n = 0;
  if (Array.isArray(b.docs) && b.docs.length) {
    const rows = [];
    for (const d of b.docs) {
      const id = cleanPath(d.id); if (!id || segs(id).length % 2) continue;
      rows.push({ id, col: segs(id).slice(0, -1).join("/"), data: d.data, updated_at: new Date().toISOString() });
    }
    for (let i = 0; i < rows.length; i += 100) await upsert(env, rows.slice(i, i + 100));
    n = rows.length;
  }
  if (b.asset && /^[a-zA-Z0-9_-]{6,80}$/.test(b.asset.id || "")) {
    await putAsset(env, b.asset.id, b.asset.type || "application/octet-stream", b.asset.b64 || "");
    n++;
  }
  return json({ ok: true, n });
}

// ---------- files (logos, pictures, attachments) ----------
async function putAsset(env, id, type, b64) {
  const r = await sb(env, "/rest/v1/app_assets", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([{ id, type, b64, size: Math.floor(b64.length * 3 / 4) }])
  });
  if (!r.ok) throw new Error("assets " + r.status + " " + (await r.text()).slice(0, 200));
}
async function handleUpload(req, env) {
  const u0 = await who(req, env); const u = await forChess(env, "chess", u0);
  /* administrators upload anything; teachers (e.g. evidence attached to a class-visit report) only
     pictures, PDF and office documents up to 10 MB */
  if (u.level < LV.interact && !u0.fam) return bad("forbidden", 403);
  const type = (req.headers.get("content-type") || "application/octet-stream").slice(0, 100);
  const audio = /^audio\/(webm|ogg|mp4|mpeg|mp3|wav|x-wav|aac|x-m4a|m4a)(;.*)?$/i.test(type);   /* recitations for «ورتّل القرآن ترتيلاً» */
  if (u.level < LV.interact && !audio && !/^(image\/(png|jpe?g|webp|heic)|application\/pdf)$/i.test(type)) return bad("type", 415);
  /* a class-visit report may carry a short video taken with the camera (the administration only, up to 25 MB) */
  const video = u.level >= LV.admin && /^video\/(mp4|webm|quicktime|3gpp)$/i.test(type.split(";")[0].trim());
  if (u.level < LV.admin && !audio && !video && !/^(image\/(png|jpe?g|webp|gif|heic)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.[\w.]+|vnd\.ms-(excel|powerpoint)))$/i.test(type)) return bad("type", 415);
  const buf = await req.arrayBuffer();
  if (buf.byteLength > (video ? 25 : u.level < LV.interact ? 5 : u.level < LV.admin ? 10 : 15) * 1024 * 1024) return bad("too_large", 413);
  const u8 = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");
  await putAsset(env, id, video ? type.split(";")[0].trim() : type, btoa(s));
  return json({ id, url: "/_blob/" + id });
}
async function handleBlob(req, env, ctx, id) {
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(id)) return new Response("not found", { status: 404 });
  const cache = caches.default;
  const key = new Request(new URL("/_blob/" + id, req.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await sb(env, `/rest/v1/app_assets?select=type,b64&id=eq.${encodeURIComponent(id)}`);
  const rows = r.ok ? await r.json() : [];
  if (!rows[0]) return new Response("not found", { status: 404 });
  const bytes = Uint8Array.from(atob(rows[0].b64), c => c.charCodeAt(0));
  const res = new Response(bytes, { headers: { "content-type": rows[0].type, "cache-control": "public, max-age=31536000, immutable" } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/* =====================================================================================================
   The Madinah Mushaf (رواية حفص عن عاصم – مجمع الملك فهد لطباعة المصحف الشريف) served through the platform:
   page layout + word glyphs from the Quran.com API (QCF V2 «mushaf=1»), the King Fahd Complex page fonts (V2 plain, V4 coloured tajweed),
   and verse audio. Everything is fetched once and kept in the edge cache, so the page never depends on outside sites at reading time.
   GET /_mushaf/page/{1-604}           → {p, w:[[verseKey, position, line, glyph, uthmaniText, isEnd]]}
   GET /_mushaf/audio/{recitation}/{p} → {"2:255": "https://…mp3", …}
   GET /_mushaf/key/{surah}/{ayah}     → {p}
   GET /_mushaf/font/{v2|v4}/{p} • /_mushaf/font/hafs   → woff2                                                               */
const QM_API = "https://api.quran.com/api/v4", QM_FONT = "https://verses.quran.foundation/fonts/quran/hafs", QM_AUDIO = "https://verses.quran.com/";
const QM_RC = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
async function handleMushaf(req, env, ctx, p) {
  const cache = caches.default, key = new Request(new URL(p, req.url).toString()); const hit = await cache.match(key); if (hit) return hit;
  const nf = () => new Response("not found", { status: 404 }); const up = async u => { const r = await fetch(u, { headers: { accept: "application/json", "user-agent": "Andalus-School-Platform" } }); if (!r.ok) throw new Error("upstream " + r.status); return r; };
  const out = (body, type, age) => { const res = new Response(body, { headers: { "content-type": type, "cache-control": `public, max-age=${age}`, "access-control-allow-origin": "*" } }); ctx && ctx.waitUntil(cache.put(key, res.clone())); return res; };
  const pg = n => { n = +n; return Number.isInteger(n) && n >= 1 && n <= 604 ? n : 0; };
  let m;
  try {
    if ((m = p.match(/^\/_mushaf\/page\/(\d+)$/)) && pg(m[1])) {
      const j = await (await up(`${QM_API}/verses/by_page/${pg(m[1])}?words=true&word_fields=code_v2,text_uthmani,line_number,page_number&mushaf=1&per_page=50`)).json();
      const w = []; for (const v of j.verses || []) for (const x of v.words || []) w.push([v.verse_key, x.position, x.line_number, x.code_v2 || "", x.text_uthmani || x.text || "", x.char_type_name === "end" ? 1 : 0]);
      if (!w.length) throw new Error("empty");
      return out(JSON.stringify({ p: pg(m[1]), w }), "application/json; charset=utf-8", 2592000);
    }
    if ((m = p.match(/^\/_mushaf\/audio\/(\d+)\/(\d+)$/)) && QM_RC.has(+m[1]) && pg(m[2])) {
      const j = await (await up(`${QM_API}/recitations/${+m[1]}/by_page/${pg(m[2])}?per_page=50`)).json(); const a = {};
      for (const f of j.audio_files || []) if (f.verse_key && f.url) a[f.verse_key] = /^https?:/.test(f.url) ? f.url : QM_AUDIO + String(f.url).replace(/^\/+/, "");
      return out(JSON.stringify(a), "application/json; charset=utf-8", 2592000);
    }
    if ((m = p.match(/^\/_mushaf\/key\/(\d+)\/(\d+)$/)) && +m[1] >= 1 && +m[1] <= 114 && +m[2] >= 1 && +m[2] <= 286) {
      const j = await (await up(`${QM_API}/verses/by_key/${+m[1]}:${+m[2]}?mushaf=1`)).json(); if (!j.verse || !j.verse.page_number) return nf();
      return out(JSON.stringify({ p: j.verse.page_number }), "application/json; charset=utf-8", 2592000);
    }
    if ((m = p.match(/^\/_mushaf\/font\/(v2|v4)\/(\d+)$/)) && pg(m[2])) {
      const r = await fetch(`${QM_FONT}/${m[1] === "v2" ? "v2/woff2" : "v4/colrv1/woff2"}/p${pg(m[2])}.woff2`); if (!r.ok) throw new Error("font " + r.status);
      return out(await r.arrayBuffer(), "font/woff2", 31536000);
    }
    if (p === "/_mushaf/font/hafs") { const r = await fetch(`${QM_FONT}/uthmanic_hafs/UthmanicHafs1Ver18.woff2`); if (!r.ok) throw new Error("font"); return out(await r.arrayBuffer(), "font/woff2", 31536000); }
  } catch (e) { return new Response(JSON.stringify({ error: "mushaf source unavailable" }), { status: 502, headers: { "content-type": "application/json" } }); }
  return nf();
}

/* =====================================================================================================
   «وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا» – منظومة الأندلس القرآنية. Every permission is decided HERE, never in the page.
   collections (closed to the generic API – everything goes through /api/qn/*):
     qncfg/main settings • qnev/<id> evaluations • qnlog/<id> memorisation & review log • qnplan/<sid>_<w|m> plans
     qnnom/<id> nominations (Quran stars / competition) • qncrs/<id> courses • qnenr/<id> enrolments & payments
     qnrec/<id> recitations sent from the interactive mushaf • qnaud/<id> audit trail of every change
   ===================================================================================================== */
const QN_COLS = ["qncfg", "qnev", "qnlog", "qnplan", "qnnom", "qncrs", "qnenr", "qnrec", "qnaud"];
RULES.push(...QN_COLS.map(c => [c, "admin", "admin"]));
const QN_AX = (id, name, w, items) => ({ id, name, w, items: items.map(([i, n]) => ({ id: i, name: n, max: 5 })) });
const QN_DEF_AXES = [
  QN_AX("hifz", "الحفظ والإتقان", 30, [["new", "مقدار الحفظ الجديد"], ["fluent", "الإتقان دون تردد"], ["recall", "استحضار الآيات"], ["mutash", "عدم الخلط بين المتشابهات"], ["plan", "الالتزام بالخطة"], ["old", "ثبات المحفوظ السابق"]]),
  QN_AX("tajweed", "أحكام التجويد", 25, [["makharij", "مخارج الحروف"], ["sifat", "صفات الحروف"], ["noon", "أحكام النون الساكنة والتنوين"], ["meem", "أحكام الميم الساكنة"], ["mudud", "المدود"], ["tafkheem", "التفخيم والترقيق"], ["apply", "التطبيق أثناء التلاوة"]]),
  QN_AX("tilawa", "جودة التلاوة", 20, [["nutq", "سلامة النطق"], ["fluency", "الطلاقة"], ["waqf", "الوقف والابتداء"], ["tartil", "الالتزام بالترتيل"], ["voice", "حسن الأداء الصوتي"], ["conf", "الثقة أثناء القراءة"]]),
  QN_AX("review", "المراجعة والاستمرارية", 15, [["daily", "المراجعة اليومية"], ["prev", "مراجعة المحفوظ السابق"], ["stable", "ثبات الحفظ"], ["regular", "الانتظام في التسميع"], ["growth", "التطور مقارنة بالتقييم السابق"]]),
  QN_AX("adab", "الانضباط والسلوك القرآني", 10, [["care", "الاهتمام بكتاب الله"], ["time", "الالتزام بمواعيد التسميع"], ["part", "التفاعل والمشاركة"], ["ready", "الاستعداد للتعلم والتحسن"]])
];
const QN_DEF_LEVELS = [[90, "متميز"], [80, "متقدم"], [70, "متقن"], [60, "جيد"], [0, "يحتاج إلى تحسين"]];
const QN_TJG = ["makharij", "ghunna", "noon", "meem", "mudud", "qalqala", "wasl", "tafkheem", "waqf"];
const QN_DEF_TITLES = [["reader", "أفضل قارئ", "أعلى متوسط في جودة التلاوة والتجويد خلال الفترة"], ["voice", "أجمل صوت قرآني", "حسن الأداء الصوتي مع سلامة التلاوة (لا يكفي الصوت وحده)"], ["tajweed", "أفضل تطبيق للتجويد", "أعلى درجة في محور أحكام التجويد"],
  ["hifz", "الأكثر إتقاناً للحفظ", "أعلى درجة في الحفظ والإتقان مع ثبات المحفوظ"], ["review", "أفضل طالب في المراجعة", "انتظام المراجعة وثبات الحفظ"], ["growth", "الطالب الأكثر تطوراً", "أكبر نسبة تطور مقارنة بالتقييم السابق"],
  ["week", "نجم التلاوة للأسبوع", "أفضل أداء في تسميع الأسبوع"], ["month", "نجم القرآن للشهر", "أفضل حصيلة حفظ وتقييم خلال الشهر"], ["young", "أصغر موهبة قرآنية", "موهبة لافتة من الصف الأول"], ["steady", "جائزة الالتزام والاستمرارية", "لم ينقطع عن التسميع والمراجعة"]]
  .map(([id, name, crit]) => ({ id, name, crit, on: true }));
const QN_SNAMES = "الفاتحة،البقرة،آل عمران،النساء،المائدة،الأنعام،الأعراف،الأنفال،التوبة،يونس،هود،يوسف،الرعد،إبراهيم،الحجر،النحل،الإسراء،الكهف،مريم،طه،الأنبياء،الحج،المؤمنون،النور،الفرقان،الشعراء،النمل،القصص،العنكبوت،الروم،لقمان،السجدة،الأحزاب،سبأ،فاطر،يس،الصافات،ص،الزمر،غافر،فصلت،الشورى،الزخرف،الدخان،الجاثية،الأحقاف،محمد،الفتح،الحجرات،ق،الذاريات،الطور،النجم،القمر،الرحمن،الواقعة،الحديد،المجادلة،الحشر،الممتحنة،الصف،الجمعة،المنافقون،التغابن،الطلاق،التحريم،الملك،القلم،الحاقة،المعارج،نوح،الجن،المزمل،المدثر،القيامة،الإنسان،المرسلات،النبأ،النازعات،عبس،التكوير،الانفطار،المطففين،الانشقاق،البروج،الطارق،الأعلى،الغاشية،الفجر،البلد،الشمس،الليل،الضحى،الشرح،التين،العلق،القدر،البينة،الزلزلة،العاديات،القارعة،التكاثر،العصر،الهمزة،الفيل،قريش،الماعون،الكوثر،الكافرون،النصر،المسد،الإخلاص،الفلق،الناس".split("،");
const QN_STAGES = ["الترشيح", "التصفيات الأولى", "التصفيات النهائية", "الفائزون"];
const QN_FONTS = ["Amiri", "Aref Ruqaa", "Reem Kufi", "Reem Kufi Ink", "Scheherazade New", "Lateef", "Noto Nastaliq Urdu", "Kufam", "Rakkas", "Katibeh", "Mirza", "El Messiri", "Jomhuria", "Marhey"];
const QN_SUBJ = "قرآن|القران|تجويد|اسلام|إسلام|توحيد|فقه|حديث|تفسير|تلاوه|تلاوة";
async function qnCfg(env) {
  const c = (await getDoc(env, "qncfg/main").catch(() => null)) || {};
  return { active: c.active !== false, title: c.title || "وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا", sub: c.sub || "منظومة الأندلس القرآنية", branch: c.branch || "مدارس الأندلس الأهلية – فرع حي الزهراء",
    axes: Array.isArray(c.axes) && c.axes.length ? c.axes : QN_DEF_AXES, levels: Array.isArray(c.levels) && c.levels.length ? c.levels : QN_DEF_LEVELS,
    titles: Array.isArray(c.titles) && c.titles.length ? c.titles : QN_DEF_TITLES, stages: Array.isArray(c.stages) && c.stages.length ? c.stages : QN_STAGES,
    flow: c.flow === "sup" ? "sup" : "admin", autoPub: !!c.autoPub, supPub: !!c.supPub, teacherPub: Array.isArray(c.teacherPub) ? c.teacherPub : [], planApproval: c.planApproval !== false,
    supervisors: Array.isArray(c.supervisors) ? c.supervisors : [], academy: Array.isArray(c.academy) ? c.academy : [], talent: Array.isArray(c.talent) ? c.talent : [],
    extra: c.extra && typeof c.extra === "object" ? c.extra : {}, exclude: c.exclude && typeof c.exclude === "object" ? c.exclude : {}, subj: c.subj || QN_SUBJ,
    hideTeachers: Array.isArray(c.hideTeachers) ? c.hideTeachers : [], logToParents: c.logToParents !== false, parentMsg: c.parentMsg !== false, remindDays: +c.remindDays || 14,
    board: { on: true, names: "full", grade: true, ...(c.board || {}) }, periods: Array.isArray(c.periods) ? c.periods : [], comp: c.comp || { name: "المسابقة القرآنية السنوية", on: true },
    cycle: { type: QN_CYC.includes((c.cycle || {}).type) ? c.cycle.type : "2week", days: +((c.cycle || {}).days) || 14, start: (c.cycle || {}).start || "" }, desc: c.desc || "", descPar: c.descPar || "",
    tpl: c.tpl || "royal", font: QN_FONTS.includes(c.font) ? c.font : "Amiri", logoSize: Math.max(48, Math.min(160, +c.logoSize || 96)), bgOp: Math.max(10, Math.min(100, c.bgOp == null ? 45 : +c.bgOp)), updatedAt: c.updatedAt || "" };
}
/* the evaluation cycle the school sets: each student is evaluated once in every window */
const QN_CYC = ["week", "2week", "month", "days", "term"];
function qnCycle(cfg, today) {
  const C = cfg.cycle || {}; const t = today || todayKSA(); const D = x => Date.parse(x + "T12:00:00Z"); const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const ty = QN_CYC.includes(C.type) ? C.type : "2week"; const anchor = /^\d{4}-\d{2}-\d{2}$/.test(C.start || "") ? C.start : "2026-08-23";
  if (ty === "week") { const dw = new Date(D(t)).getUTCDay(); const f = iso(D(t) - dw * 864e5); return { type: ty, from: f, to: iso(D(f) + 6 * 864e5) }; }
  if (ty === "month") { const f = t.slice(0, 8) + "01"; const nx = new Date(D(f)); nx.setUTCMonth(nx.getUTCMonth() + 1); return { type: ty, from: f, to: iso(nx.getTime() - 864e5) }; }
  if (ty === "term") { const P = (cfg.periods || []).find(x => x.from && x.to && x.from <= t && t <= x.to); if (P) return { type: ty, from: P.from, to: P.to, name: P.name }; }
  const n = ty === "days" ? Math.max(1, Math.min(120, +C.days || 14)) : 14; const k = Math.floor((D(t) - D(anchor)) / (n * 864e5)); const f = iso(D(anchor) + k * n * 864e5);
  return { type: ty, from: f, to: iso(D(f) + (n - 1) * 864e5) };
}
const qnId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const qnS = (v, n) => String(v == null ? "" : v).slice(0, n || 300);
const qnTk = n => "t:" + nName(n);
/* who is calling, and which students they may see / evaluate (school records + the in-person timetable) */
async function qnCtx(env, u) {
  const cfg = await qnCfg(env); const name = (u.tok && u.tok.n) || ""; const aid = String((u.tok && u.tok.aid) || "");
  const has = L => L.some(x => (aid && x.aid === aid) || (x.name && nName(x.name) === nName(name)));
  const plat = u.level >= LV.admin, staff = u.level >= LV.interact && !u.fam;
  const supRec = staff ? cfg.supervisors.find(x => (aid && x.aid === aid) || (x.name && nName(x.name) === nName(name))) : null;
  const R = { plat, staff, sup: plat || !!supRec, acad: plat || (staff && has(cfg.academy)), talent: plat || (staff && has(cfg.talent)), fam: !!u.fam, name: plat && name === "staff" ? "الإدارة" : name || (plat ? "الإدارة" : ""), aid, tkey: qnTk(name) };
  const studs = (await sbRows(env, "col", ["students"], "id,data")).map(r => { const d = r.data || {}; return { id: r.id.split("/").pop(), name: d.name || "", grade: d.grade || "", g: gradeNo(d.grade), sec: secOf(d), cls: d.cls || "", archived: !!d.archived }; }).filter(s => s.name && !s.archived);
  const rx = new RegExp(cfg.subj || QN_SUBJ); const hid = new Set((cfg.hideTeachers || []).map(nName)); const bySec = new Map();
  for (const r of await sbRows(env, "col", ["wptt"], "id,data")) { const sec = r.id.split("/").pop(); const m = new Map();
    ((r.data || {}).days || []).forEach(row => (row || []).forEach(c => { if (c && c.t && c.s && rx.test(String(c.s)) && !hid.has(nName(c.t))) m.set(nName(c.t), String(c.t)); })); bySec.set(sec, m); }
  const tOf = sec => [...((bySec.get(sec) || new Map()).values())];
  studs.forEach(s => { s.teachers = tOf(s.sec); });
  let mine = new Set();
  if (plat) studs.forEach(s => mine.add(s.id));
  else if (staff) {
    studs.forEach(s => { if (s.teachers.some(t => nName(t) === nName(name))) mine.add(s.id); });
    (cfg.extra[R.tkey] || []).forEach(id => mine.add(id)); (cfg.exclude[R.tkey] || []).forEach(id => mine.delete(id));
    if (supRec) { const G = (supRec.grades || []).map(Number), T = (supRec.teachers || []).map(nName);
      studs.forEach(s => { if ((!G.length || G.includes(s.g)) && (!T.length || s.teachers.some(t => T.includes(nName(t))))) mine.add(s.id); }); }
  }
  const kids = u.fam ? new Set(u.fam.sids || []) : new Set();
  R.supScope = supRec ? { grades: supRec.grades || [], teachers: supRec.teachers || [] } : null;
  return { cfg, R, studs, byId: new Map(studs.map(s => [s.id, s])), mine, kids, tOf };
}
const qnCan = (X, sid) => X.mine.has(sid);
async function qnAll(env, col) { return (await sbRows(env, "col", [col], "id,data")).map(r => ({ ...(r.data || {}), _id: r.id.split("/").pop() })); }
async function qnPut(env, col, id, data) { const now = new Date().toISOString(); await upsert(env, [{ id: col + "/" + id, col, data: { ...data, updatedAt: now }, updated_at: now }]); }
async function qnAudit(env, X, act, ref, sid, note) {
  const id = new Date().toISOString().replace(/\D/g, "").slice(0, 14) + Math.random().toString(36).slice(2, 6);
  await qnPut(env, "qnaud", id, { at: new Date().toISOString(), by: X.R.name, role: X.R.plat ? "الإدارة" : X.R.sup ? "مشرف" : X.R.staff ? "معلم" : X.R.fam ? "ولي أمر" : "", act, ref, sid: sid || "", note: qnS(note, 300) }).catch(() => {});
}
const qnLog = (d, X, act, note) => [...(d.log || []), { at: new Date().toISOString(), by: X.R.name, act, note: qnS(note, 400) }].slice(-120);
/* the score: each axis = its items' sum / their max; the total = weighted average of the axes; then the level */
function qnScore(cfg, scores) {
  const ax = {}; let sw = 0, tot = 0;
  for (const a of cfg.axes) { let s = 0, m = 0, n = 0; for (const it of a.items || []) { const v = scores && scores[it.id]; if (v === "na" || v == null || v === "") continue; const mx = +it.max || 5; s += Math.max(0, Math.min(mx, +v || 0)); m += mx; n++; }
    if (n) { ax[a.id] = Math.round(s / m * 1000) / 10; sw += +a.w || 0; tot += (s / m) * (+a.w || 0); } }
  const pct = sw ? Math.round(tot / sw * 1000) / 10 : 0;
  const lv = (cfg.levels.slice().sort((a, b) => b[0] - a[0]).find(([m]) => pct >= m) || [0, ""])[1];
  return { ax, pct, level: lv };
}
const QN_EV_VIS_PAR = d => d.state === "published" && !d.deleted;
function qnEvVisible(X, d) {
  if (d.deleted) return X.R.plat;
  if (X.R.plat) return true;
  if (X.R.fam) return X.kids.has(d.sid) && QN_EV_VIS_PAR(d);
  if (!X.R.staff) return false;
  if (d.tkey === X.R.tkey) return true;
  return X.mine.has(d.sid) && d.state !== "draft";
}
const qnParName = (X, sid) => (X.byId.get(sid) || {}).name || "";
async function qnNotify(env, msg, to) { try { await notifyUsers(env, { kind: "qn", url: "#qn", ...msg }, to); } catch (e) {} }
const qnSupsFor = (X, sid) => { const s = X.byId.get(sid) || {}; return X.cfg.supervisors.filter(v => { const G = (v.grades || []).map(Number), T = (v.teachers || []).map(nName); return (!G.length || G.includes(s.g)) && (!T.length || (s.teachers || []).some(t => T.includes(nName(t)))); }).map(v => v.name).filter(Boolean); };
function qnCourseFor(c, enr, R) {          /* what a family sees of a course: content only once enrolled (and paid, for a paid course) */
  const open = enr && ["paid", "free", "waived"].includes(enr.payState);
  const o = { ...c }; if (!R.plat && !R.acad && !(c.trainer && nName(c.trainer.name) === nName(R.name))) { delete o.log; if (!open) { o.materials = (c.materials || []).map(m => ({ t: m.t, type: m.type, locked: true })); o.sessions = (c.sessions || []).map(s => ({ at: s.at, title: s.title })); }
    o.pre = (c.pre || []).map(q => ({ q: q.q, opts: q.opts })); o.post = (c.post || []).map(q => ({ q: q.q, opts: q.opts })); }
  return o;
}
function qnEnrCalc(e, c) {
  const paid = (e.payments || []).reduce((a, p) => a + (+p.amt || 0), 0); const fee = Math.max(0, +e.fee || 0);
  e.paid = paid; e.payState = e.waived ? "waived" : fee <= 0 ? "free" : paid >= fee ? "paid" : paid > 0 ? "partial" : "unpaid";
  const n = (c.sessions || []).length; const att = Object.values(e.att || {}).filter(Boolean).length; e.attPct = n ? Math.round(att / n * 100) : 100;
  const C = c.cert || {}; e.certOk = e.attPct >= (+C.att || 0) && (!(c.post || []).length || (+e.post || 0) >= (+C.post || 0)) && ["paid", "free", "waived"].includes(e.payState);
  return e;
}
/* =====================================================================================================
   «سجل متابعة الطالب والتحصيل الدراسي» (gb)
   One log per class + subject («كتاب»), found from the in-person timetable: a teacher sees only the classes/subjects the timetable
   gives him (it follows timetable changes by itself); the administration sees all. Families: not in this phase.
   gbb/<book>            settings (evaluation items, tests, tasks, calculation groups) + all marks {col:{sid:v}} + notes + status
   gbd/<book>_<date>_<p> one period: absences, participation, behaviour (negative / positive)
   gblog/<time>          every change of a mark: old, new, who, when, why (restorable)
   gbpre/<owner>_<id>    saved «طرق الاحتساب المعتمدة» (a teacher's own, or the school's)                                     */
const GB_BEH = ["سلوك غير لائق", "النوم أثناء الحصة", "عدم الانتباه", "عدم حل ورقة العمل", "التأخر عن الحصة", "التأخر في الحمام", "التحدث بكلام غير لائق", "عدم المشاركة أثناء الحصة"];
const GB_POS = ["متعاون مع زملائه", "ملتزم بالتعليمات", "مبادر في المشاركة", "يساعد الآخرين", "يحافظ على نظافة الفصل", "يتميز بالانضباط", "ينجز المهام بإتقان"];
const GB_METH = ["sum", "avg", "max", "last", "top2", "top2avg", "droplow", "weighted"];
const gbH = s => { let h = 5381; for (const ch of nName(s)) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const gbBookId = (sec, subj) => String(sec).replace(/[^\w-]/g, "") + "_" + gbH(subj);
const gbS = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").slice(0, n || 120).trim();
const gbNum = (v, lo, hi, d) => { const x = +v; return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const gbId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/* the default evaluation items – every one renamable, hideable, re-orderable; marks are kept under the item's id, never its name */
const GB_DEF_ITEMS = () => [
  { id: "part", kind: "part", name: "المشاركة", max: 10, on: true },
  { id: "hw", kind: "hw", name: "الواجبات", max: 10, on: true, sub: [{ id: "book", name: "واجبات الكتاب", max: 5 }, { id: "cls", name: "واجبات كلاسيرا", max: 5 }] },
  { id: "tasks", kind: "tasks", name: "المهام الأدائية", max: 20, on: true },
  { id: "tests", kind: "tests", name: "الاختبارات", max: 60, on: true }];
const GB_SHARE = ["grades", "hw", "tasks", "att", "beh", "notes"];
function gbCfgClean(c) { c = c || {}; const sh = c.share || {};
  return { green: gbNum(c.green, 1, 100, 80), yellow: gbNum(c.yellow, 0, 99, 60), absWarn: gbNum(c.absWarn, 1, 99, 3), behWarn: gbNum(c.behWarn, 1, 99, 3), decimals: gbNum(c.decimals, 0, 3, 2),
    /* alert criteria (the administration decides): a fall of N percentage points between two tests, repeated non-participation, missing homework */
    drop: gbNum(c.drop, 1, 100, 20), nonPart: gbNum(c.nonPart, 1, 50, 3), hwMiss: gbNum(c.hwMiss, 1, 50, 2), excel: gbNum(c.excel, 50, 100, 90),
    /* parents: off until the administration turns it on; only approved logs unless it says otherwise; only the parts it allows */
    parentOn: !!c.parentOn, parentApproved: c.parentApproved !== false, share: Object.fromEntries(GB_SHARE.map(k => [k, k === "notes" ? !!sh[k] : sh[k] !== false])),
    terms: (Array.isArray(c.terms) ? c.terms : []).slice(0, 12).map(t => ({ id: gbS(t.id, 20).replace(/[^\w-]/g, "") || gbId(), name: gbS(t.name, 60) || "فترة", from: /^\d{4}-\d{2}-\d{2}$/.test(t.from || "") ? t.from : "", to: /^\d{4}-\d{2}-\d{2}$/.test(t.to || "") ? t.to : "" })),
    /* heads of department / supervisors: by name, over subjects and/or grades; view only unless «edit» */
    /* daily follow-up: a lesson counts late N minutes after it ends; the day closes for teachers N days later (0 = never); a gentle reminder N minutes before the school day ends */
    lateMin: gbNum(c.lateMin, 0, 600, 60), dayLock: gbNum(c.dayLock, 0, 30, 0), nudgeMin: gbNum(c.nudgeMin, 0, 240, 45),
    roles: (Array.isArray(c.roles) ? c.roles : []).slice(0, 60).map(r => ({ name: gbS(r.name, 80), kind: r.kind === "sup" ? "sup" : r.kind === "fol" ? "fol" : "head", subjects: (Array.isArray(r.subjects) ? r.subjects : []).slice(0, 20).map(x => gbS(x, 40)).filter(Boolean), grades: (Array.isArray(r.grades) ? r.grades : []).map(Number).filter(g => g >= 1 && g <= 12), edit: !!r.edit })).filter(r => r.name) }; }
async function gbCfg(env) { return gbCfgClean((await getDoc(env, "gbcfg/main").catch(() => null)) || {}); }
/* who is asking and which logs he may open – rebuilt from the timetable on every request */
async function gbCtx(env, u, G) {
  const T = await exTT(env); const name = (u.tok && u.tok.n) || ""; const admin = u.level >= LV.admin, staff = u.level >= LV.interact && !u.fam;
  const studs = (await sbRows(env, "col", ["students"], "id,data")).map(r => { const d = r.data || {}; return { id: r.id.split("/").pop(), name: d.name || "", sec: secOf(d), sid2: d.sid || d.nid || d.no || "", archived: !!d.archived }; }).filter(s => s.name && !s.archived && s.sec);
  const books = new Map();
  for (const s of T.secs) (s.days || []).forEach((row, d) => (row || []).forEach((c, p) => { if (!c || !c.s) return; if (T.dayPeriods[d] != null && p >= +T.dayPeriods[d]) return;
    const subj = String(c.s).trim(); if (/^(نشاط|فسحة|صلاة|ريادة)$/.test(nName(subj))) return; const id = gbBookId(s.id, subj);
    const b = books.get(id) || { id, sec: s.id, secLabel: s.label || s.id, grade: s.grade, subj, teachers: [], slots: [] }; if (c.t && !b.teachers.some(t => exSameName(t, c.t))) b.teachers.push(String(c.t)); b.slots.push({ d, p, t: String(c.t || "") }); books.set(id, b); }));
  /* a log is tied to class + subject, never to a teacher: whoever teaches it in the timetable now owns it.
     Logs whose class/subject left the timetable are kept and shown to the administration (nothing is deleted). */
  if (admin) { const r = await sb(env, "/rest/v1/app_docs?select=id,sec:data->>sec,subj:data->>subj,movedTo:data->>movedTo&col=eq.gbb&limit=20000"); if (r.ok) for (const x of await r.json()) { const id = x.id.slice(4), d = x; if (books.has(id) || d.movedTo) continue;
    const sc = T.secs.find(z => z.id === d.sec) || {}; books.set(id, { id, sec: d.sec || id.split("_")[0], secLabel: sc.label || d.sec || "", grade: sc.grade, subj: d.subj || "", teachers: [], slots: [], orphan: true }); } }
  const mine = new Set(), roView = new Set(); for (const b of books.values()) if (admin || (staff && b.teachers.some(t => exSameName(t, name)))) mine.add(b.id);
  if (staff && !admin && G) for (const r of G.roles.filter(r => exSameName(r.name, name))) for (const b of books.values()) {
    if (mine.has(b.id) && !roView.has(b.id)) continue; const okS = !r.subjects.length || r.subjects.some(x => nName(b.subj).includes(nName(x)) || nName(x).includes(nName(b.subj))); const okG = !r.grades.length || r.grades.includes(+b.grade);
    if (okS && okG) { mine.add(b.id); if (!r.edit) roView.add(b.id); else roView.delete(b.id); } }
  /* المشرفون التخصصيون: the same supervisors and teachers as the weekly plan; they read their teachers' logs of their subject */
  let ss = null; if (staff && !admin) { const sc = await plnScope(env, u).catch(() => null); if (sc && !sc.admin && sc.me) { ss = sc; for (const id of gbSSBooks(books, sc)) if (!mine.has(id)) { mine.add(id); roView.add(id); } } }
  const bySec = new Map(); studs.forEach(s => { (bySec.get(s.sec) || bySec.set(s.sec, []).get(s.sec)).push(s); }); for (const L of bySec.values()) L.sort((a, b) => a.name.localeCompare(b.name, "ar"));
  return { T, admin, staff, name: admin && (!name || name === "staff") ? "الإدارة" : name, books, mine, roView, bySec, studs, ss, role: admin ? "admin" : ss ? "ss" : roView.size || (G && G.roles.some(r => exSameName(r.name, name))) ? "role" : "teacher" };
}
/* ===================== the daily follow-up: which lessons were owed on a day and what became of each =====================
   st: upcoming (not over yet – not owed) • excused (absence / cancelled / blocked / holiday – not owed) • missing (over, nothing recorded)
       partial (recorded, not completed) • done (completed) • pending / approved (completed, its log sent / approved)
   Only lessons that are over and not excused are «owed»; the rate is done ÷ owed.  */
const gbMin = t => { const m = String(t || "").match(/(\d{1,2})\s*[:٫.]\s*(\d{2})/); if (!m) return null; let h = +m[1]; if (h < 6) h += 12; return h * 60 + +m[2]; };
async function gbSubFor(env, X, id, date, p) { const bk = X.books.get(id); if (!bk) return false; const S = await getDoc(env, "wpsub/" + date).catch(() => null);
  return !!(S && (S.items || []).some(it => it.sec === bk.sec && +it.p === +p && it.status !== "cancelled" && it.status !== "unassigned" && exSameName(it.subName || it.sub || "", X.name))); }
async function gbDayClosed(env, G, date) { if (!G.dayLock) return false; const lim = new Date(Date.parse(exToday() + "T12:00:00Z") - G.dayLock * 864e5).toISOString().slice(0, 10); if (date >= lim) return false; return !(await getDoc(env, "gbopen/" + date).catch(() => null)); }
/* everything a range of days needs, in five queries (D1 allows few queries per request): the calendar, the substitutions,
   the excuses, the lesson records and the logs' states — not one query per day or per log */
async function gbLoadRange(env, X, from, to) {
  const q = async col => { const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.${col}&data->>date=gte.${from}&data->>date=lte.${to}&limit=50000`); return r.ok ? await r.json() : []; };
  const ids = [...X.books.values()].filter(b => !b.orphan).map(b => "gbb/" + b.id);
  const [cal, subs, exs, recs, bst] = await Promise.all([sbRows(env, "col", ["calendar"], "id,data").catch(() => []), q("wpsub"), q("gbex"), q("gbd"), ids.length ? sbRows(env, "id", ids, "id,status:data->>status").catch(() => []) : []]);
  const by = (L, f) => { const m = new Map(); for (const r of L) { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
  return { cal: cal.map(r => r.data || {}), subs: new Map(subs.map(r => [(r.data || {}).date, r.data || {}])), ex: by(exs.map(r => ({ ...(r.data || {}), _id: r.id.slice(5) })), r => r.date), recs: by(recs, r => (r.data || {}).date), bst: new Map(bst.map(r => [r.id.slice(4), r.status || "draft"])) }; }
async function gbDaySlots(env, X, G, date, scope, onlyT, pre) {
  const T = X.T, d = exDayIdx(date), nowK = exNow(), today = nowK.toISOString().slice(0, 10), nowMin = nowK.getUTCHours() * 60 + nowK.getUTCMinutes();
  if (!T.schoolDays.includes(d)) return { date, off: "ليس يوماً دراسياً", slots: [] };
  if (!pre) pre = await gbLoadRange(env, X, date, date);
  /* a holiday in the school calendar */
  const cal = pre.cal.find(e => (e.type === "hol" || e.type === "hol-l" || /إجازة|اجازة|عطلة/.test(e.title || "")) && !/عودة|استئناف|بدء الدراسة|بداية الدراسة|انتهاء الإجازة|نهاية الإجازة/.test(e.title || "") && String(e.start || "").slice(0, 10) <= date && String(e.end || e.start || "").slice(0, 10) >= date);
  if (cal) return { date, off: "إجازة: " + (cal.title || ""), slots: [] };
  const subD = pre.subs.get(date) || null, exL = pre.ex.get(date) || [], recs = (pre.recs.get(date) || []).filter(x => x.id.includes("_" + date + "_"));
  if (exL.some(e => e.kind === "holiday" && !e.teacher && !e.sec)) return { date, off: "يوم مستثنى: " + (exL.find(e => e.kind === "holiday").note || "إجازة"), slots: [], ex: exL };
  const rec = new Map(recs.map(r => [r.id.slice(4), r.data || {}])); const subs = ((subD && subD.items) || []).filter(it => it.status !== "cancelled" && it.status !== "unassigned" && (it.subName || it.sub));
  const bookIds = []; const slots = [];
  for (const b of X.books.values()) { if (b.orphan || (scope && !scope.has(b.id))) continue;
    for (const s of b.slots.filter(x => x.d === d)) { const P = ((T.dayTimes || {})[d] || [])[s.p] || (T.periods || [])[s.p] || []; const from = P[0] || "", to = P[1] || ""; const end = gbMin(to) ?? (420 + (s.p + 1) * 50);
      const sub = subs.find(it => it.sec === b.sec && +it.p === +s.p); const orig = s.t || ""; const resp = sub ? (sub.subName || sub.sub) : orig;
      if (onlyT && !exSameName(resp, onlyT)) continue;
      const ex = exL.find(e => e.kind !== "sub" && (!e.sec || e.sec === b.sec) && (e.p == null || +e.p === +s.p) && (!e.teacher || exSameName(e.teacher, orig) || exSameName(e.teacher, resp)) && (e.teacher || e.sec));
      const exSub = exL.find(e => e.kind === "sub" && (!e.sec || e.sec === b.sec) && (e.p == null || +e.p === +s.p) && exSameName(e.teacher, orig));
      const t = exSub ? exSub.sub : resp; const r = rec.get(b.id + "_" + date + "_" + s.p) || null;
      const over = date < today || (date === today && end != null && nowMin >= end); const lateBy = date < today ? 24 * 60 : end != null ? nowMin - end : 0;
      let st; if (ex || !t) st = "excused"; else if (r && r.done) st = "done"; else if (r) st = "partial"; else if (!over) st = "upcoming"; else st = "missing";
      slots.push({ book: b.id, subj: b.subj, sec: b.sec, secLabel: b.secLabel, grade: b.grade, p: s.p, from, to, t, orig, sub: t !== orig ? t : "", st, why: ex ? (GB_EXK[ex.kind] || "") + (ex.note ? ": " + ex.note : "") : !t ? "حصة بلا معلم في الجدول" : "",
        late: (st === "missing" || st === "partial") && over && lateBy >= (G.lateMin || 0), lateMin: over ? Math.max(0, lateBy) : 0, by: r ? r.by || "" : "", at: r ? r.at || "" : "", first: r ? r.first || r.at || "" : "", abs: r ? (r.abs || []).length : 0, recSub: r ? r.sub || "" : "" });
      bookIds.push(b.id); } }
  /* the log's state turns a completed lesson into «waiting for approval» / «approved» */
  const st = pre.bst;
  slots.forEach(s => { const bs = st.get(s.book) || "draft"; s.bst = bs; if (s.st === "done" && bs === "pending") s.st = "pending"; if (s.st === "done" && bs === "approved") s.st = "approved"; });
  /* the same class, day and lesson recorded in two logs */
  const seen = new Map(); for (const r of recs) { const [bk, , pp] = r.id.slice(4).split(/_(?=\d{4}-\d{2}-\d{2}_)|_(?=\d+$)/); const sec = (r.data || {}).sec; const k = sec + "|" + (r.data || {}).p; if (!seen.has(k)) seen.set(k, []); seen.get(k).push(r.id.slice(4)); }
  const dup = [...seen.entries()].filter(([, L]) => L.length > 1).map(([k, L]) => ({ sec: k.split("|")[0], p: +k.split("|")[1], ids: L }));
  slots.sort((a, c) => a.p - c.p || a.sec.localeCompare(c.sec, undefined, { numeric: true }));
  return { date, off: "", slots, dup, now: nowMin, today }; }
const GB_EXK = { absent: "غياب المعلم", cancel: "حصة ملغاة", blocked: "محجوبة إدارياً", holiday: "إجازة", sub: "معلم بديل", other: "عذر" };
function gbDayByTeacher(slots) { const m = {}; for (const s of slots) { const k = s.t || "—"; const o = m[k] = m[k] || { due: 0, done: 0, partial: 0, missing: 0, up: 0, ex: 0 };
  if (s.st === "upcoming") o.up++; else if (s.st === "excused") o.ex++; else { o.due++; if (["done", "pending", "approved"].includes(s.st)) o.done++; else if (s.st === "partial") o.partial++; else o.missing++; } } return m; }
/* was each reminder delivered (in the teacher's notifications) and read */
async function gbRemRead(env, L) { if (!L.length) return L; const keys = new Map(L.map(r => [r.to, r.keys || []]));
  const all = [...new Set([...keys.values()].flat())]; const feeds = new Map((await sbRows(env, "id", all.map(k => "ntf/" + k), "id,data")).map(r => [r.id.slice(4), (r.data || {}).items || []]));
  return L.map(r => { const ks = r.keys || keys.get(r.to) || []; const items = ks.flatMap(k => feeds.get(k) || []).filter(x => x.id === r.nid); return { ...r, delivered: items.length > 0 || r.n > 0, read: items.some(x => x.read) }; }); }
/* the gentle reminder before the school day ends: lessons owed and not recorded (once per teacher per day) */
async function gbNudge(env) { const G = await gbCfg(env); if (!G.nudgeMin) return; const nowK = exNow(), today = nowK.toISOString().slice(0, 10), d = exDayIdx(today); const T = await exTT(env); if (!T.schoolDays.includes(d)) return;
  const times = ((T.dayTimes || {})[d] || T.periods || []).map(x => gbMin((x || [])[1])).filter(x => x != null); if (!times.length) return; const endMin = Math.max(...times); const nowMin = nowK.getUTCHours() * 60 + nowK.getUTCMinutes();
  if (nowMin < endMin - G.nudgeMin || nowMin > endMin + 30) return; if (!(await claimOnce(env, "srv/gbnudge/" + today))) return;
  const X = await gbCtx(env, { level: LV.admin, tok: { n: "النظام" } }, G); const D = await gbDaySlots(env, X, G, today, null); const by = gbDayByTeacher(D.slots);
  for (const [t, o] of Object.entries(by)) { const left = o.missing + o.partial; if (!left || t === "—") continue;
    await notifyUsers(env, { key: "gbnudge:" + today + ":" + nName(t), title: "📒 تذكير لطيف قبل نهاية اليوم", body: `لديك ${left} ${left === 1 ? "حصة" : "حصص"} لم يكتمل تسجيل متابعتها اليوم. نأمل استكمالها قبل نهاية الدوام، شاكرين تعاونكم.`, url: "#gb", kind: "task", exp: today }, { names: [t] }).catch(() => {}); } }
/* a supervisor's logs: his teachers (or all), and his subject when his teachers have logs in it */
function gbSSBooks(books, sc) { const L = [...books.values()].filter(b => !b.orphan && b.teachers.some(t => !sc.names || sc.names.some(n => exSameName(n, t))));
  const sn = nName(sc.me && sc.me.subjName || ""); const subjOk = b => sn && (nName(b.subj).includes(sn) || sn.includes(nName(b.subj)) || nName(b.subj).replace(/^ال/, "").includes(sn.replace(/^ال/, "")));
  const S2 = L.filter(subjOk); return (S2.length ? S2 : L).map(b => b.id); }
async function gbGetBook(env, X, id) { const meta = X.books.get(id); if (!meta) return null; let d = (await getDoc(env, "gbb/" + id).catch(() => null)) || {};
  /* this class/subject came back to the timetable after its marks were linked elsewhere: start clean, keep the old copy */
  let bak = null; if (d.movedTo && !meta.orphan) { bak = d; d = { tHist: d.tHist || [] }; }
  const cfg = d.cfg || {}; return { ...d, meta, cfg: { items: Array.isArray(cfg.items) && cfg.items.length ? cfg.items : GB_DEF_ITEMS(), tests: cfg.tests || [], tasks: cfg.tasks || [], groups: cfg.groups || [], partFrom: cfg.partFrom || "", partTo: cfg.partTo || "" }, scores: d.scores || {}, notes: d.notes || {}, status: d.status || "draft", locked: !!d.locked, _bak: bak }; }
async function gbPutBook(env, id, B) { if (B._bak) { await qnPut(env, "gbbak", id + "_" + Date.now().toString(36), B._bak); B._bak = null; } const tHist = [...(B.tHist || [])]; for (const t of B.meta.teachers || []) if (!tHist.some(x => exSameName(x, t))) tHist.push(t);
  await qnPut(env, "gbb", id, { sec: B.meta.sec, subj: B.meta.subj, tHist, ssN: (B.ssN || []).slice(-50), movedTo: B.movedTo || "", movedFrom: B.movedFrom || [], cfg: B.cfg, scores: B.scores, notes: B.notes, status: B.status, locked: B.locked, lockAt: B.lockAt || "", deadline: B.deadline || "", by: B.by || "", subAt: B.subAt || "", apprBy: B.apprBy || "", apprAt: B.apprAt || "" }); }
async function gbPrefix(env, col, prefix) { const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.${col}&id=like.${encodeURIComponent(col + "/" + prefix)}*&order=id.asc&limit=20000`); if (!r.ok) return [];
  return (await r.json()).filter(x => x.id.startsWith(col + "/" + prefix)).map(x => ({ ...(x.data || {}), _id: x.id.split("/").pop() })); }
/* cleaning a saved configuration: ids stay, names/marks are checked, totals cannot exceed their item */
function gbCleanCfg(c, old) {
  const items = (Array.isArray(c.items) ? c.items : []).slice(0, 30).map(x => ({ id: gbS(x.id, 24).replace(/[^\w-]/g, "") || gbId(), kind: ["part", "hw", "tasks", "tests", "man"].includes(x.kind) ? x.kind : "man", name: gbS(x.name, 60) || "عنصر", max: gbNum(x.max, 0, 1000, 10), on: x.on !== false,
    sub: x.kind === "hw" ? (Array.isArray(x.sub) ? x.sub : []).slice(0, 6).map(s => ({ id: gbS(s.id, 24).replace(/[^\w-]/g, "") || gbId(), name: gbS(s.name, 60) || "واجب", max: gbNum(s.max, 1, 100, 5) })) : undefined }));
  const seen = new Set(); for (const x of items) { if (seen.has(x.id)) x.id = gbId(); seen.add(x.id); }
  const tests = (Array.isArray(c.tests) ? c.tests : []).slice(0, 80).map(t => ({ id: gbS(t.id, 24).replace(/[^\w-]/g, "") || gbId(), name: gbS(t.name, 60) || "اختبار", type: gbS(t.type, 30) || "قصير", max: gbNum(t.max, 0.5, 1000, 20), date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || "") ? t.date : "" }));
  const tn = new Set(); for (const t of tests) { const k = nName(t.name); if (tn.has(k)) return { err: "dupTest", name: t.name }; tn.add(k); }
  const tIds = new Set(tests.map(t => t.id));
  const tasks = (Array.isArray(c.tasks) ? c.tasks : []).slice(0, 40).map(t => ({ id: gbS(t.id, 24).replace(/[^\w-]/g, "") || gbId(), name: gbS(t.name, 80) || "مهمة", pts: gbNum(t.pts, 0, 1000, 1) }));
  const tItem = items.find(x => x.kind === "tasks"); if (tItem && tasks.reduce((a, t) => a + t.pts, 0) > tItem.max + 1e-9) return { err: "tasksOver", max: tItem.max };
  const groups = (Array.isArray(c.groups) ? c.groups : []).slice(0, 20).map(g => ({ id: gbS(g.id, 24).replace(/[^\w-]/g, "") || gbId(), name: gbS(g.name, 60) || "مجموعة", method: GB_METH.includes(g.method) ? g.method : "avg", target: g.target === "" || g.target == null ? null : gbNum(g.target, 0, 1000, 20),
    tests: (Array.isArray(g.tests) ? g.tests : []).filter(id => tIds.has(id)), excl: (Array.isArray(g.excl) ? g.excl : []).filter(id => tIds.has(id)), w: Object.fromEntries(Object.entries(g.w || {}).filter(([k]) => tIds.has(k)).map(([k, v]) => [k, gbNum(v, 0, 100, 1)])), preset: gbS(g.preset, 40) }));
  const gItem = items.find(x => x.kind === "tests"); const gSum = groups.reduce((a, g) => a + (g.target || 0), 0); if (gItem && gItem.on && groups.length && gSum > gItem.max + 1e-9) return { err: "groupsOver", max: gItem.max };
  return { cfg: { items, tests, tasks, groups, partFrom: /^\d{4}-\d{2}-\d{2}$/.test(c.partFrom || "") ? c.partFrom : "", partTo: /^\d{4}-\d{2}-\d{2}$/.test(c.partTo || "") ? c.partTo : "" } };
}
/* one mark: "" (not recorded) • a number within the column's maximum • «غ» absent (counts 0) • «ع» excused (not counted) */
function gbCellOk(B, col, v) {
  if (v === "" || v == null) return { v: "" };
  const t = B.cfg.tests.find(x => x.id === col); const hw = col.startsWith("hw:") ? ((B.cfg.items.find(x => x.kind === "hw") || {}).sub || []).find(s => "hw:" + s.id === col) : null;
  const task = col.startsWith("task:") ? B.cfg.tasks.find(x => "task:" + x.id === col) : null; const man = col.startsWith("man:") ? B.cfg.items.find(x => "man:" + x.id === col && x.kind === "man") : null;
  if (task) return { v: v === true || v === 1 || v === "1" ? 1 : v === 0 || v === "0" || v === false ? 0 : "" };
  if (t && (v === "غ" || v === "ع")) return { v };
  const mx = t ? t.max : hw ? hw.max : man ? man.max : col === "part" ? ((B.cfg.items.find(x => x.kind === "part") || {}).max || 10) : null; if (mx == null) return { err: "col" };
  const x = +String(v).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace("٫", "."); if (!Number.isFinite(x) || x < 0) return { err: "num" }; if (x > mx + 1e-9) return { err: "over", max: mx };
  return { v: Math.round(x * 1000) / 1000 };
}
const gbDeny = () => bad("forbidden", 403);
async function handleGB(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const b = await req.json().catch(() => ({})); const now = new Date().toISOString(); const G = await gbCfg(env);
  if (u.fam && (p === "/api/gb/parent" || p === "/api/gb/pon")) return gbParent(env, u, G, p);
  if (u.level < LV.interact || u.fam) return gbDeny();
  const X = await gbCtx(env, u, G);
  const canBook = id => X.mine.has(id); const by = X.name || "—";
  const studsOf = sec => (X.bySec.get(sec) || []).map(s => ({ id: s.id, name: s.name, no: s.sid2 }));
  /* closed when locked, approved, past its grading deadline, or opened by a head/supervisor with view-only rights */
  const pastDl = B => !!(B.deadline && exToday() > B.deadline);
  const editable = B => X.admin || (!B.locked && B.status !== "approved" && !pastDl(B) && !X.roView.has(B.meta.id));
  const log = async (B, sid, col, oldV, newV, why) => { const id = now.replace(/\D/g, "").slice(0, 17) + Math.random().toString(36).slice(2, 6);
    await qnPut(env, "gblog", id, { book: B.meta.id, sec: B.meta.sec, subj: B.meta.subj, sid, col, old: oldV === undefined ? "" : oldV, nv: newV, by, at: now, why: gbS(why, 200) }); };
  if (p === "/api/gb/me") {
    const today = exToday(), d = exDayIdx(today); const L = [...X.mine].map(id => X.books.get(id)).sort((a, c) => a.subj.localeCompare(c.subj, "ar") || a.sec.localeCompare(c.sec, undefined, { numeric: true }));
    const docs = await sbRows(env, "id", L.map(x => "gbb/" + x.id), "id,data"); const dm = new Map(docs.map(r => [r.id.slice(4), r.data || {}]));
    const books = L.map(x => { const D = dm.get(x.id) || {}; const tests = ((D.cfg || {}).tests || []); const n = (X.bySec.get(x.sec) || []).length;
      const unrec = tests.filter(t => { const col = (D.scores || {})[t.id] || {}; return (X.bySec.get(x.sec) || []).some(s => col[s.id] === undefined || col[s.id] === ""); }).length;
      return { id: x.id, sec: x.sec, secLabel: x.secLabel, grade: x.grade, subj: x.subj, teachers: x.teachers, orphan: !!x.orphan, n, tests: tests.length, unrec, status: D.status || "draft", locked: !!D.locked, deadline: D.deadline || "", view: X.roView.has(x.id), updatedAt: D.updatedAt || "" }; });
    const todayP = []; if (X.T.schoolDays.includes(d)) for (const x of L) x.slots.filter(s => s.d === d && (X.admin ? true : exSameName(s.t, X.name))).forEach(s => { const P = ((X.T.dayTimes || {})[d] || [])[s.p] || (X.T.periods || [])[s.p] || []; todayP.push({ p: s.p, from: P[0] || "", to: P[1] || "", book: x.id, sec: x.sec, secLabel: x.secLabel, subj: x.subj }); });
    todayP.sort((a, c) => a.p - c.p);
    /* today's records already made (to show what is done) */
    const done = new Set(); if (todayP.length && !X.admin) { const r = await sb(env, `/rest/v1/app_docs?select=id&col=eq.gbd&data->>date=eq.${today}&limit=20000`); if (r.ok) (await r.json()).forEach(x => done.add(x.id.slice(4))); }
    todayP.forEach(t => { t.done = done.has(t.book + "_" + today + "_" + t.p); });
    const students = X.admin ? X.studs.map(s => ({ id: s.id, name: s.name, sec: s.sec, no: s.sid2 })) : [...new Set(L.map(x => x.sec))].flatMap(sec => studsOf(sec).map(s => ({ ...s, sec })));
    return json({ role: { admin: X.admin, name: X.name, kind: X.role, dash: X.admin || (G.roles || []).some(r => exSameName(r.name, X.name)) }, today, day: d, books, todayP: X.admin ? [] : todayP, students, beh: GB_BEH, pos: GB_POS, cfg: G, secLabels: Object.fromEntries(X.T.secs.map(s => [s.id, s.label || s.id])) });
  }
  if (p === "/api/gb/book") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id);
    const days = await gbPrefix(env, "gbd", id + "_");
    const plans = (await gbPrefix(env, "gbplan", id + "_")); const hon = (await gbPrefix(env, "gbhon", id + "_")); const arch = (await gbPrefix(env, "gbarch", id + "_")).map(a => ({ _id: a._id, at: a.at, by: a.by, status: a.status }));
    return json({ book: { id, sec: B.meta.sec, secLabel: B.meta.secLabel, grade: B.meta.grade, subj: B.meta.subj, teachers: B.meta.teachers, ssN: (B.ssN || []).slice(-6), prevT: (B.tHist || []).filter(t => !(B.meta.teachers || []).some(x => exSameName(x, t))), orphan: !!B.meta.orphan, cfg: B.cfg, scores: B.scores, notes: B.notes, status: B.status, locked: B.locked, deadline: B.deadline || "", pastDl: pastDl(B), apprBy: B.apprBy || "", apprAt: B.apprAt || "" }, students: studsOf(B.meta.sec), days, plans, hon, arch, editable: editable(B), view: X.roView.has(id), admin: X.admin, cfg: G }); }
  if (p === "/api/gb/cfg") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id); if (!editable(B)) return bad("locked", 423);
    const r = gbCleanCfg(b.cfg || {}, B.cfg); if (r.err) return json({ error: r.err, ...r }, 400);
    /* removed tests/tasks keep their marks in the log only if confirmed: a deleted test's column is dropped from the marks */
    const keep = new Set([...r.cfg.tests.map(t => t.id), ...r.cfg.tasks.map(t => "task:" + t.id), "part", ...r.cfg.items.filter(x => x.kind === "man").map(x => "man:" + x.id), ...((r.cfg.items.find(x => x.kind === "hw") || {}).sub || []).map(s => "hw:" + s.id)]);
    for (const col of Object.keys(B.scores)) if (!keep.has(col)) { const had = Object.values(B.scores[col] || {}).filter(v => v !== "" && v != null).length; if (had && !b.confirmDrop) return json({ error: "dropMarks", col, n: had }, 409); if (had) await log(B, "*", col, "(عمود محذوف)", "", "حذف عمود من السجل"); delete B.scores[col]; }
    B.cfg = r.cfg; B.by = by; await gbPutBook(env, id, B); return json({ ok: true, cfg: B.cfg }); }
  if (p === "/api/gb/cells") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id); if (!editable(B)) return bad("locked", 423);
    const sids = new Set(studsOf(B.meta.sec).map(s => s.id)); const errs = []; let n = 0;
    for (const c of (Array.isArray(b.cells) ? b.cells : []).slice(0, 3000)) { const col = String(c.c || ""), sid = String(c.sid || ""); if (!sids.has(sid)) { errs.push({ sid, col, err: "student" }); continue; }
      const r = gbCellOk(B, col, c.v); if (r.err) { errs.push({ sid, col, err: r.err, max: r.max }); continue; }
      const m = B.scores[col] = B.scores[col] || {}; const old = m[sid] === undefined ? "" : m[sid]; if (old === r.v) continue;
      if (r.v === "") delete m[sid]; else m[sid] = r.v; n++; await log(B, sid, col, old, r.v, b.why); }
    if (n) { if (B.status === "complete" && !X.admin) B.status = "draft"; B.by = by; await gbPutBook(env, id, B); }
    return json({ ok: true, n, errs, scores: B.scores }); }
  if (p === "/api/gb/notes") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id); const sid = String(b.sid || ""); if (!studsOf(B.meta.sec).some(s => s.id === sid)) return bad("student");
    B.notes[sid] = { strong: gbS(b.strong, 600), improve: gbS(b.improve, 600), rec: gbS(b.rec, 600), note: gbS(b.note, 600), by, at: now }; await gbPutBook(env, id, B); return json({ ok: true }); }
  if (p === "/api/gb/day") { const id = String(b.id || ""); const date = String(b.date || ""); const pp = gbNum(b.p, 0, 12, 0); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("date");
    const subMine = !canBook(id) && X.books.get(id) ? await gbSubFor(env, X, id, date, pp) : false;      /* the substitute covering this lesson records it */
    if (!canBook(id) && !subMine) return gbDeny(); if (subMine) { X.mine.add(id); }
    const key = id + "_" + date + "_" + pp;
    if (!b.save) return json({ day: (await getDoc(env, "gbd/" + key).catch(() => null)) || null, closed: !X.admin && await gbDayClosed(env, G, date) });
    if (date > exToday()) return bad("future"); const B = await gbGetBook(env, X, id); if (!editable(B) && !subMine) return bad("locked", 423);
    if (!X.admin && await gbDayClosed(env, G, date)) return bad("dayClosed", 423);
    const prev = (await getDoc(env, "gbd/" + key).catch(() => null)) || {};
    const sids = new Set(studsOf(B.meta.sec).map(s => s.id)); const okS = a => (Array.isArray(a) ? a : []).filter(s => sids.has(String(s))).map(String);
    const mapS = (o, allow) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => sids.has(k)).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).filter(x => allow(x))]).filter(([, v]) => v.length));
    const abs = okS(b.abs), A = new Set(abs);
    const part = Object.fromEntries(Object.entries(b.part || {}).filter(([k, v]) => sids.has(k) && !A.has(k) && (v === 1 || v === 0)));
    const D = { book: id, sec: B.meta.sec, subj: B.meta.subj, date, p: pp, abs, part, beh: mapS(b.beh, x => GB_BEH.includes(x)), pos: mapS(b.pos, x => GB_POS.includes(x)), pts: Object.fromEntries(Object.entries(b.pts || {}).filter(([k, v]) => sids.has(k) && +v > 0).map(([k, v]) => [k, gbNum(v, 0, 50, 0)])), by, at: now,
      /* «completed» only when the teacher says so (opening or a draft save is not an evaluation); who recorded it and whether as a substitute */
      done: b.done === undefined ? !!prev.done : !!b.done, doneAt: b.done === true ? (prev.done ? prev.doneAt || now : now) : b.done === false ? "" : prev.doneAt || "", sub: subMine ? by : prev.sub || "", first: prev.first || now, n: (prev.n || 0) + 1 };
    await qnPut(env, "gbd", key, D); return json({ ok: true, day: D }); }
  /* ===================== لوحة متابعة الإدارة ===================== */
  const dashOk = X.admin || (G.roles || []).some(r => exSameName(r.name, X.name));
  if (p === "/api/gb/dash") { if (!dashOk) return gbDeny(); const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? b.date : exToday();
    const scope = X.admin ? null : X.mine;
    /* the last 5 school days before it (regularity, repeated lateness, the week grid) */
    const days = []; let dd = date; for (let i = 0; i < 14 && days.length < 5; i++) { dd = new Date(Date.parse(dd + "T12:00:00Z") - 864e5).toISOString().slice(0, 10); if (X.T.schoolDays.includes(exDayIdx(dd))) days.push(dd); }
    const pre = await gbLoadRange(env, X, days.length ? days[days.length - 1] : date, date); const D = await gbDaySlots(env, X, G, date, scope, null, pre);
    const week = []; for (const w of days.reverse()) { const W = await gbDaySlots(env, X, G, w, scope, null, pre); week.push({ date: w, off: W.off, t: gbDayByTeacher(W.slots) }); }
    const ex = pre.ex.get(date) || []; const rem = (await gbPrefix(env, "gbrem", date.replace(/-/g, ""))).sort((a, c) => String(c.at).localeCompare(String(a.at)));
    const notes = X.admin ? (await sbRows(env, "col", ["gbtn"], "id,data")).map(r => r.data || {}) : [];
    const allT = [...new Set([...X.books.values()].filter(x => !x.orphan && (!scope || scope.has(x.id))).flatMap(x => x.teachers))].sort();
    return json({ ...D, allT, week, ex, rem: await gbRemRead(env, rem.slice(0, 80)), notes, cfg: { lateMin: G.lateMin, dayLock: G.dayLock, green: G.green, yellow: G.yellow }, closed: await gbDayClosed(env, G, date), opened: !!(await getDoc(env, "gbopen/" + date).catch(() => null)), admin: X.admin, scopeName: X.admin ? "" : X.name }); }
  if (p === "/api/gb/dashrange") { if (!dashOk) return gbDeny(); const from = String(b.from || ""), to = String(b.to || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return bad("range");
    const out = []; let dd = from; const scope = X.admin ? null : X.mine; const lim = new Date(Date.parse(from + "T12:00:00Z") + 61 * 864e5).toISOString().slice(0, 10); const pre = await gbLoadRange(env, X, from, to < lim ? to : lim);
    for (let i = 0; i < 62 && dd <= to; i++) { if (X.T.schoolDays.includes(exDayIdx(dd))) { const W = await gbDaySlots(env, X, G, dd, scope, null, pre); out.push({ date: dd, off: W.off, slots: W.slots.map(s => ({ t: s.t, orig: s.orig, subj: s.subj, sec: s.sec, secLabel: s.secLabel, grade: s.grade, p: s.p, st: s.st, late: s.late, why: s.why })) }); } dd = new Date(Date.parse(dd + "T12:00:00Z") + 864e5).toISOString().slice(0, 10); }
    return json({ days: out }); }
  /* reminders and messages to teachers: the platform's notifications, logged; the same reminder is not repeated within the hour */
  if (p === "/api/gb/remind") { if (!dashOk) return gbDeny(); const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? b.date : exToday(); const kind = ["rem", "missing", "thanks", "msg"].includes(b.kind) ? b.kind : "msg";
    const text = gbS(b.text, 600); if (!text) return bad("text"); const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(x => gbS(x, 80)).filter(Boolean))].slice(0, 200); if (!to.length) return bad("to");
    if (!X.admin) { const mineT = new Set([...X.mine].flatMap(id => (X.books.get(id) || {}).teachers || []).map(nName)); if (to.some(t => !mineT.has(nName(t)))) return gbDeny(); }
    const prev = await gbPrefix(env, "gbrem", date.replace(/-/g, "")); const out = [], send = [];
    for (const t of to) { const last = prev.filter(r => exSameName(r.to, t) && r.kind === kind).sort((a, c) => String(c.at).localeCompare(String(a.at)))[0];
      if (last && !b.force && Date.now() - Date.parse(last.at) < 60 * 60e3) out.push({ to: t, skipped: true, last: last.at }); else send.push(t); }
    if (send.length) { const R = await resolveTo(env, { names: send }).catch(() => new Map()); const keysOf = t => [...R.entries()].filter(([, n]) => nName(n) === nName(t)).map(([k]) => k);
      const key = `gbrem:${date}:${kind}:${now}`; const r = await notifyUsers(env, { key, title: kind === "thanks" ? "🌟 شكر من الإدارة" : kind === "msg" ? "✉️ رسالة من الإدارة" : "📒 تذكير: المتابعة اليومية", body: text, url: "#gb", kind: kind === "msg" ? "admin" : "task", imp: kind === "missing" ? "high" : "normal", exp: new Date(Date.parse(date + "T12:00:00Z") + 3 * 864e5).toISOString().slice(0, 10) }, { names: send }).catch(e => ({ err: String(e && e.message || e) }));
      const nid = (await sha256hex(key)).slice(0, 16); const at = new Date().toISOString(); const rows = [];
      send.forEach((t, i) => { const ks = keysOf(t); const rid = date.replace(/-/g, "") + "_" + Date.now().toString(36) + i.toString(36) + Math.random().toString(36).slice(2, 4);
        rows.push({ id: "gbrem/" + rid, col: "gbrem", data: { to: t, kind, text, date, by, at, nid, keys: ks, n: ks.length, err: r.err || "" }, updated_at: at }); out.push({ to: t, ok: ks.length > 0 && !r.err, n: ks.length }); });
      if (rows.length) await upsert(env, rows); }
    return json({ ok: true, out }); }
  /* excuses and exceptions: a lesson that is not owed (teacher absent, lesson cancelled, blocked by the administration, holiday, a substitute) */
  if (p === "/api/gb/ex") { if (!X.admin) return gbDeny(); const date = String(b.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("date");
    if (b.del) { const id = String(b.del).replace(/[^\w-]/g, ""); const cur = await getDoc(env, "gbex/" + id).catch(() => null); if (cur) { await qnPut(env, "gbex_del", id, { ...cur, delBy: by, delAt: now }); await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("gbex/" + id)}`, { method: "DELETE" }); } return json({ ok: true, ex: await gbPrefix(env, "gbex", date + "_") }); }
    const kind = ["absent", "cancel", "blocked", "holiday", "sub", "other"].includes(b.kind) ? b.kind : "other"; const E = { date, kind, teacher: gbS(b.teacher, 80), sec: gbS(b.sec, 20), p: b.p === "" || b.p == null ? null : gbNum(b.p, 0, 12, 0), sub: kind === "sub" ? gbS(b.sub, 80) : "", note: gbS(b.note, 300), by, at: now };
    if (kind === "sub" && !E.sub) return bad("sub"); if (!E.teacher && !E.sec && kind !== "holiday") return bad("who");
    await qnPut(env, "gbex", date + "_" + Date.now().toString(36), E); return json({ ok: true, ex: await gbPrefix(env, "gbex", date + "_") }); }
  /* closing / reopening a day for teachers */
  if (p === "/api/gb/dayopen") { if (!X.admin) return gbDeny(); const date = String(b.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("date");
    if (b.open) await qnPut(env, "gbopen", date, { by, at: now }); else await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("gbopen/" + date)}`, { method: "DELETE" }); return json({ ok: true, closed: await gbDayClosed(env, G, date) }); }
  /* an administrative note to one teacher (only he and the administration see it) */
  if (p === "/api/gb/tnote") { const tid = "t" + gbH(nName(String(b.teacher || X.name)));
    if (b.text !== undefined) { if (!X.admin) return gbDeny(); const text = gbS(b.text, 800); if (!text || !b.teacher) return bad("text"); const cur = (await getDoc(env, "gbtn/" + tid).catch(() => null)) || { teacher: gbS(b.teacher, 80), notes: [] };
      cur.notes = [...(cur.notes || []), { text, by, at: now }].slice(-40); await qnPut(env, "gbtn", tid, cur);
      await notifyUsers(env, { key: "gbtn:" + tid + ":" + now, title: "📝 ملاحظة من الإدارة", body: text.slice(0, 200), url: "#gb", kind: "admin" }, { names: [cur.teacher] }).catch(() => {}); return json({ ok: true, notes: cur.notes }); }
    if (!X.admin && !exSameName(b.teacher || X.name, X.name)) return gbDeny(); return json({ notes: ((await getDoc(env, "gbtn/" + tid).catch(() => null)) || {}).notes || [] }); }
  /* the teacher's own day: his lessons today, what is left from the last days, what waits for approval, the latest notes */
  if (p === "/api/gb/mydash") { const date = exToday(); const mineS = new Set([...X.mine].filter(id => !X.roView.has(id)));
    const pre = await gbLoadRange(env, X, new Date(Date.parse(date + "T12:00:00Z") - 14 * 864e5).toISOString().slice(0, 10), date);
    const D = await gbDaySlots(env, X, G, date, mineS, X.name, pre); const back = []; let dd = date; let nd = 0;
    for (let i = 0; i < 14 && nd < 5; i++) { dd = new Date(Date.parse(dd + "T12:00:00Z") - 864e5).toISOString().slice(0, 10); if (X.T.schoolDays.includes(exDayIdx(dd))) { nd++; const W = await gbDaySlots(env, X, G, dd, mineS, X.name, pre); back.push(...W.slots.filter(s => s.st === "missing" || s.st === "partial").map(s => ({ ...s, date: dd }))); } }
    const docs = await sbRows(env, "id", [...mineS].map(id => "gbb/" + id), "id,data"); const pend = docs.filter(r => (r.data || {}).status === "pending").map(r => ({ id: r.id.slice(4), subj: (X.books.get(r.id.slice(4)) || {}).subj, secLabel: (X.books.get(r.id.slice(4)) || {}).secLabel }));
    const ssN = docs.flatMap(r => ((r.data || {}).ssN || []).map(n => ({ ...n, book: r.id.slice(4), subj: (X.books.get(r.id.slice(4)) || {}).subj, secLabel: (X.books.get(r.id.slice(4)) || {}).secLabel })));
    const tn = (((await getDoc(env, "gbtn/t" + gbH(nName(X.name))).catch(() => null)) || {}).notes || []).map(n => ({ ...n, admin: true }));
    return json({ date, off: D.off, slots: D.slots, back, pend, notes: [...ssN, ...tn].sort((a, c) => String(c.at).localeCompare(String(a.at))).slice(0, 6), closedDays: G.dayLock }); }
  if (p === "/api/gb/student") { const sid = String(b.sid || ""); const s = X.studs.find(x => x.id === sid); if (!s) return bad("student", 404);
    const L = [...X.mine].map(id => X.books.get(id)).filter(x => x.sec === s.sec); if (!L.length) return gbDeny();
    const out = []; for (const x of L) { const B = await gbGetBook(env, X, x.id); const days = (await gbPrefix(env, "gbd", x.id + "_")).filter(d => d.abs.includes(sid) || d.part[sid] !== undefined || (d.beh[sid] || []).length || (d.pos[sid] || []).length || d.pts && d.pts[sid]);
      out.push({ id: x.id, subj: x.subj, sec: x.sec, secLabel: x.secLabel, teachers: x.teachers, cfg: B.cfg, scores: Object.fromEntries(Object.entries(B.scores).map(([c, m]) => [c, { [sid]: m[sid] }])), notes: B.notes[sid] || null, status: B.status,
        days: days.map(d => ({ date: d.date, p: d.p, by: d.by, abs: d.abs.includes(sid), part: d.part[sid], beh: d.beh[sid] || [], pos: d.pos[sid] || [], pts: (d.pts || {})[sid] || 0 })),
        sessions: (await gbPrefix(env, "gbd", x.id + "_")).filter(d => !d.abs.includes(sid)).filter(d => d.part[sid] !== undefined).length }); }
    /* a student moved to another class keeps his marks: the same subject's logs in other classes, read-only here */
    const ids = await sb(env, "/rest/v1/app_docs?select=id&col=eq.gbb&limit=20000"); const allIds = ids.ok ? (await ids.json()).map(r => r.id.slice(4)) : [];
    for (const x of L) { const h = "_" + gbH(x.subj); for (const oid of allIds.filter(i => i.endsWith(h) && i !== x.id)) { const D = (await getDoc(env, "gbb/" + oid).catch(() => null)) || {}; if (D.movedTo) continue;
      const mine = Object.fromEntries(Object.entries(D.scores || {}).filter(([, m]) => m && m[sid] !== undefined && m[sid] !== "").map(([c, m]) => [c, { [sid]: m[sid] }])); if (!Object.keys(mine).length) continue;
      const sc = X.T.secs.find(z => z.id === D.sec) || {}; const cfg = D.cfg || {};
      out.push({ id: oid, prev: true, into: x.id, subj: D.subj || x.subj, sec: D.sec, secLabel: sc.label || D.sec, teachers: D.tHist || [], cfg: { items: Array.isArray(cfg.items) && cfg.items.length ? cfg.items : GB_DEF_ITEMS(), tests: cfg.tests || [], tasks: cfg.tasks || [], groups: cfg.groups || [], partFrom: "", partTo: "" }, scores: mine, notes: (D.notes || {})[sid] || null, status: D.status || "draft", days: [], sessions: 0 }); } }
    return json({ student: { id: s.id, name: s.name, sec: s.sec, secLabel: (X.T.secs.find(z => z.id === s.sec) || {}).label || s.sec, no: s.sid2 }, books: out }); }
  /* المشرفون التخصصيون: the supervisor's board (the admin sees every supervisor and can open the board «as» one of them) */
  if (p === "/api/gb/ss") { let sc = X.ss, sups = null;
    if (X.admin) { const c = await ssCfg(env), ros = await ssRoster(env, false);
      sups = Object.entries(c.sups || {}).filter(([, x]) => x && x.active !== false && x.name).map(([aid, x]) => ({ aid, name: x.name, subj: x.subj || "", subjName: SS_SUBJ[x.subj] || x.subj || "", canApprove: !!x.canApprove, all: !!x.all,
        names: x.all ? null : ros.filter(t => (x.tids || []).includes(t.id)).flatMap(t => [t.name, ...(t.aliases || [])]).filter(Boolean) }));
      const a = sups.find(x => x.aid === String(b.as || "")); sc = a ? { me: { name: a.name, subjName: a.subjName, canApprove: a.canApprove, all: a.all }, names: a.names } : null;
      sups = sups.map(x => ({ ...x, nBooks: gbSSBooks(X.books, { me: x, names: x.names }).length, nT: x.all ? null : (x.names || []).length })); }
    if (!sc) return X.admin ? json({ admin: true, sups, me: null, books: [] }) : json({ admin: false, me: null, books: [] });
    const ids = gbSSBooks(X.books, sc); const docs = await sbRows(env, "id", ids.map(i => "gbb/" + i), "id,data"); const dm = new Map(docs.map(r => [r.id.slice(4), r.data || {}]));
    const books = ids.map(id => { const x = X.books.get(id), D = dm.get(id) || {}; const tests = ((D.cfg || {}).tests || []); const st = X.bySec.get(x.sec) || []; const sc2 = D.scores || {};
      const unrec = tests.filter(t => st.some(s => (sc2[t.id] || {})[s.id] === undefined || (sc2[t.id] || {})[s.id] === "")).length;
      /* the class average over the recorded tests (each student: his marks ÷ the maxima of the tests he sat) */
      const pcs = st.map(s => { let a = 0, m = 0; for (const t of tests) { const v = (sc2[t.id] || {})[s.id]; if (v === undefined || v === "" || v === "ع") continue; a += v === "غ" ? 0 : +v || 0; m += +t.max || 0; } return m ? a / m * 100 : null; }).filter(v => v != null);
      const avg = pcs.length ? Math.round(pcs.reduce((p, q) => p + q, 0) / pcs.length * 10) / 10 : null;
      return { id, subj: x.subj, sec: x.sec, secLabel: x.secLabel, grade: x.grade, teachers: x.teachers, n: st.length, tests: tests.length, unrec, avg, low: pcs.filter(v => v < G.yellow).length, status: D.status || "draft", locked: !!D.locked, updatedAt: D.updatedAt || "", ssLast: (D.ssN || []).slice(-1)[0] || null }; });
    return json({ admin: X.admin, sups, me: sc.me, books }); }
  if (p === "/api/gb/ssnote") { const id = String(b.id || ""); const inS = X.admin || (X.ss && gbSSBooks(X.books, X.ss).includes(id)); if (!inS || !X.books.get(id)) return gbDeny();
    const res = ["note", "reviewed", "revise"].includes(b.res) ? b.res : "note"; const text = gbS(b.text, 1500); if (!text && res === "note") return bad("text", 400);
    const B = await gbGetBook(env, X, id); B.ssN = [...(B.ssN || []), { by, at: now, text, res, sup: !X.admin }];
    if (res === "revise" && B.status === "pending") B.status = "draft";
    await gbPutBook(env, id, B); await log(B, "*", "ss", "", res, "ملاحظة المشرف التخصصي");
    if (B.meta.teachers.length) await notifyUsers(env, { src: "gbb/" + id, ev: "note", key: "gbss:" + id + ":" + now, title: "📒 ملاحظة المشرف التخصصي", body: `${by} على سجل ${B.meta.subj} – ${B.meta.secLabel}: ${res === "revise" ? "أُعيد للتعديل. " : res === "reviewed" ? "تمت المراجعة. " : ""}${text}`.slice(0, 300), url: "#gb-b-" + id, kind: "gb" }, { names: B.meta.teachers }).catch(() => {});
    return json({ ok: true, ssN: B.ssN.slice(-6), status: B.status }); }
  /* the administration previews exactly what a parent sees */
  if (p === "/api/gb/parent") { if (!X.admin) return gbDeny(); const r = await gbParent(env, { fam: { sids: [String(b.sid || "")] } }, { ...G, parentOn: true }, p); const j = await r.json(); return json({ ...j, preview: true, realOn: G.parentOn }); }
  if (p === "/api/gb/carry") { const sid = String(b.sid || ""), to = String(b.to || ""), from = String(b.from || ""); if (!canBook(to)) return gbDeny(); const B = await gbGetBook(env, X, to); if (!editable(B)) return bad("locked", 423);
    if (!studsOf(B.meta.sec).some(s => s.id === sid)) return bad("student", 404); if (!from.endsWith("_" + gbH(B.meta.subj)) || from === to) return bad("from", 400);
    const F = (await getDoc(env, "gbb/" + from).catch(() => null)) || {}; const FS = F.scores || {}, FC = F.cfg || {};
    /* columns are matched by name; a column the new log lacks is created (tests); nothing already recorded is overwritten */
    const map = []; for (const t of FC.tests || []) { let n = B.cfg.tests.find(x => nName(x.name) === nName(t.name)); if (!n && FS[t.id] && FS[t.id][sid] !== undefined && FS[t.id][sid] !== "") { n = { ...t, id: gbId() }; B.cfg.tests.push(n); } if (n) map.push([t.id, n.id, n.max / (t.max || n.max)]); }
    for (const t of FC.tasks || []) { const n = B.cfg.tasks.find(x => nName(x.name) === nName(t.name)); if (n) map.push(["task:" + t.id, "task:" + n.id, 1]); }
    const hs = ((FC.items || []).find(x => x.kind === "hw") || {}).sub || [], hd = ((B.cfg.items.find(x => x.kind === "hw") || {}).sub || []); for (const t of hs) { const n = hd.find(x => nName(x.name) === nName(t.name)); if (n) map.push(["hw:" + t.id, "hw:" + n.id, n.max / (t.max || n.max)]); }
    const pf = (FC.items || []).find(x => x.kind === "part"), pd = B.cfg.items.find(x => x.kind === "part"); if (pf && pd) map.push(["part", "part", (pd.max || 10) / (pf.max || 10)]);
    let n = 0; for (const [a, c, k] of map) { const v = (FS[a] || {})[sid]; if (v === undefined || v === "") continue; const m = B.scores[c] = B.scores[c] || {}; if (m[sid] !== undefined && m[sid] !== "") continue;
      const nv = typeof v === "number" ? Math.round(v * k * 1000) / 1000 : v; m[sid] = nv; n++; await log(B, sid, c, "", nv, "نقل من سجل الفصل السابق " + (F.sec || "")); }
    if (F.notes && F.notes[sid] && !B.notes[sid]) B.notes[sid] = F.notes[sid];
    B.by = by; await gbPutBook(env, to, B); return json({ ok: true, n, scores: B.scores, cfg: B.cfg }); }
  if (p === "/api/gb/relink") { if (!X.admin) return gbDeny(); const from = String(b.from || ""), to = String(b.to || ""); const A = X.books.get(from), Z = X.books.get(to); if (!A || !Z || !A.orphan || Z.orphan || from === to) return bad("books", 400);
    const F = await gbGetBook(env, X, from), B = await gbGetBook(env, X, to); const has = Object.values(B.scores).some(m => Object.values(m || {}).some(v => v !== "")) || B.cfg.tests.length;
    if (has) return json({ error: "notEmpty" }, 409);
    /* the target takes the old log whole; the old one stays stored, marked as moved (nothing deleted) */
    const N = { ...F, meta: Z, tHist: F.tHist || [], movedFrom: [...(B.movedFrom || []), from], movedTo: "" }; await gbPutBook(env, to, N);
    for (const [col, pre] of [["gbd", from + "_"], ["gbplan", from + "_"], ["gbhon", from + "_"]]) for (const d of await gbPrefix(env, col, pre)) { const { _id, ...data } = d; await qnPut(env, col, to + _id.slice(from.length), data); }
    await gbPutBook(env, from, { ...F, movedTo: to }); await log(N, "*", "*", from, to, "ربط سجل محفوظ بسجل الجدول الحالي"); return json({ ok: true }); }
  if (p === "/api/gb/presets") { const own = "t" + gbH(X.name || "adm");
    if (b.save) { const P = b.save; const id = (X.admin && b.school ? "school_" : own + "_") + (gbS(P.id, 24).replace(/[^\w-]/g, "") || gbId());
      const D = { name: gbS(P.name, 60) || "طريقة محفوظة", method: GB_METH.includes(P.method) ? P.method : "avg", target: P.target === "" || P.target == null ? null : gbNum(P.target, 0, 1000, 20), filter: gbS(P.filter, 30), by, school: !!(X.admin && b.school) };
      await qnPut(env, "gbpre", id, D); return json({ ok: true, id }); }
    if (b.del) { const id = String(b.del); if (!(id.startsWith(own + "_") || (X.admin && id.startsWith("school_")))) return gbDeny(); await upsert(env, [{ id: "gbpre/" + id, col: "gbpre_del", data: {}, updated_at: now }]); return json({ ok: true }); }
    const all = [...(await gbPrefix(env, "gbpre", own + "_")), ...(await gbPrefix(env, "gbpre", "school_"))]; return json({ presets: all }); }
  if (p === "/api/gb/status") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id); const a = String(b.action || "");
    if (a === "submit" || a === "complete" || a === "draft") { if (!editable(B)) return bad("locked", 423); B.status = a === "submit" ? "pending" : a; if (a === "submit") B.subAt = now; }
    else if (!X.admin) return gbDeny();
    else if (a === "approve") { B.status = "approved"; B.locked = true; B.apprBy = by; B.apprAt = now;
      /* the approved log is archived as it stands (marks, settings, notes, students) – reports can be re-issued from it later */
      await qnPut(env, "gbarch", id + "_" + now.replace(/\D/g, "").slice(0, 14), { book: id, sec: B.meta.sec, subj: B.meta.subj, cfg: B.cfg, scores: B.scores, notes: B.notes, studs: studsOf(B.meta.sec), days: await gbPrefix(env, "gbd", id + "_"), status: "approved", by, at: now }); }
    else if (a === "reopen") { B.status = "draft"; B.locked = false; }
    else if (a === "lock") { B.locked = true; B.lockAt = now; } else if (a === "unlock") { B.locked = false; }
    else if (a === "deadline") { B.deadline = /^\d{4}-\d{2}-\d{2}$/.test(b.deadline || "") ? b.deadline : ""; } else return bad("action");
    await log(B, "*", "status", "", a, "حالة السجل"); await gbPutBook(env, id, B); return json({ ok: true, status: B.status, locked: B.locked }); }
  if (p === "/api/gb/log") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny();
    const L = (await sbRows(env, "col", ["gblog"], "id,data")).map(r => ({ ...(r.data || {}), _id: r.id.split("/").pop() })).filter(x => x.book === id).sort((a, c) => String(c.at).localeCompare(String(a.at))).slice(0, 400);
    if (b.restore) { const e = L.find(x => x._id === b.restore); if (!e || e.sid === "*") return bad("entry"); const B = await gbGetBook(env, X, id); if (!editable(B)) return bad("locked", 423); const r = gbCellOk(B, e.col, e.old); if (r.err) return bad(r.err);
      const m = B.scores[e.col] = B.scores[e.col] || {}; const cur = m[e.sid] === undefined ? "" : m[e.sid]; if (r.v === "") delete m[e.sid]; else m[e.sid] = r.v; await log(B, e.sid, e.col, cur, r.v, "استعادة الدرجة السابقة"); await gbPutBook(env, id, B); return json({ ok: true }); }
    return json({ log: L }); }
  if (p === "/api/gb/copy") { const from = String(b.from || ""); if (!canBook(from)) return gbDeny(); const S0 = await gbGetBook(env, X, from); const to = (Array.isArray(b.to) ? b.to : []).filter(id => canBook(id) && id !== from && nName(X.books.get(id).subj) === nName(S0.meta.subj));
    let n = 0; for (const id of to) { const B = await gbGetBook(env, X, id); if (!editable(B)) continue; const ids = new Set(Object.keys(B.scores));
      /* settings only: same items, tests (new ids where the target already uses one), tasks and calculation groups – marks stay per class */
      B.cfg = JSON.parse(JSON.stringify({ ...S0.cfg, tests: S0.cfg.tests.map(t => ({ ...t, id: ids.has(t.id) ? t.id : t.id })) })); B.by = by; await gbPutBook(env, id, B); n++; }
    return json({ ok: true, n }); }
  if (p === "/api/gb/admin") { if (!X.admin) return gbDeny();
    if (b.cfg) { const c = gbCfgClean({ ...G, ...b.cfg }); await upsert(env, [{ id: "gbcfg/main", col: "gbcfg", data: { ...c, updatedAt: now }, updated_at: now }]); return json({ ok: true, cfg: c }); }
    const today = exToday(), d = exDayIdx(today); const docs = await sbRows(env, "col", ["gbb"], "id,data"); const dm = new Map(docs.map(r => [r.id.slice(4), r.data || {}]));
    const daysToday = new Set(); { const r = await sb(env, `/rest/v1/app_docs?select=id,book:data->>book&col=eq.gbd&data->>date=eq.${today}&limit=20000`); if (r.ok) (await r.json()).forEach(x => daysToday.add(x.book)); }
    const rows = [...X.books.values()].map(x => { const D = dm.get(x.id) || {}; const tests = ((D.cfg || {}).tests || []); const S1 = X.bySec.get(x.sec) || [];
      const unrec = tests.filter(t => S1.some(s => { const v = ((D.scores || {})[t.id] || {})[s.id]; return v === undefined || v === ""; })).length;
      return { id: x.id, sec: x.sec, secLabel: x.secLabel, subj: x.subj, teachers: x.teachers, n: S1.length, tests: tests.length, unrec, status: D.status || "draft", locked: !!D.locked, updatedAt: D.updatedAt || "", today: x.slots.some(s => s.d === d), followed: daysToday.has(x.id) }; });
    const plans = (await sbRows(env, "col", ["gbplan"], "id")).length, hon = (await sbRows(env, "col", ["gbhon"], "id")).length;
    return json({ rows, cfg: G, today, plans, hon, subjects: [...new Set([...X.books.values()].map(x => x.subj))].sort((a, c) => a.localeCompare(c, "ar")), staff: [...new Set([...X.books.values()].flatMap(x => x.teachers))].sort((a, c) => a.localeCompare(c, "ar")) }); }
  /* import from the platform's existing «إدخال الدرجات» (exam grade entry): the same class + subject, any type/term */
  if (p === "/api/gb/ga") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const M = X.books.get(id); const gc = (await getDoc(env, "gacfg/main").catch(() => null)) || {};
    const ent = (gc.ent || {}); const tn = Object.fromEntries([...(ent.types || []), ...(ent.comps || [])].map(t => [t.k, t.n]));
    const digits = x => String(x || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
    const out = []; for (const r of await sbRows(env, "col", ["gaent"], "id,data")) { const d = r.data || {}; for (const [k, v] of Object.entries(d.items || {})) { const [type, subj, sec, term] = k.split("|");
      if (!v || !Array.isArray(v.rows) || !v.rows.length) continue; if (nName(subj) !== nName(M.subj) && !nName(subj).includes(nName(M.subj)) && !nName(M.subj).includes(nName(subj))) continue;
      if (!(sec === M.sec || nName(sec) === nName(M.secLabel) || (digits(sec) && digits(sec) === digits(M.sec)))) continue;
      out.push({ key: k, name: tn[type] || type, term: term || "", mx: +v.mx || 0, status: v.status || "draft", by: d.by || "", rows: v.rows.slice(0, 200).map(x => ({ name: String(x.name || ""), v: x.v })) }); } }
    return json({ entries: out }); }
  /* remedial plans (خطة علاجية) and excellence (المتفوقون) */
  if (p === "/api/gb/plan" || p === "/api/gb/honor") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const B = await gbGetBook(env, X, id); const col = p.endsWith("plan") ? "gbplan" : "gbhon";
    const sid = String(b.sid || ""); if (!studsOf(B.meta.sec).some(s => s.id === sid)) return bad("student"); const pid = gbS(b.pid, 30).replace(/[^\w-]/g, "") || (id + "_" + gbId());
    if (b.del) { if (!pid.startsWith(id + "_")) return gbDeny(); await upsert(env, [{ id: col + "/" + pid, col: col + "_del", data: {}, updated_at: now }]); return json({ ok: true }); }
    const D = col === "gbplan" ? { book: id, sid, skill: gbS(b.skill, 200), cause: gbS(b.cause, 300), action: gbS(b.action, 500), start: gbS(b.start, 10), follow: gbS(b.follow, 10), level: ["", "none", "some", "good", "full"].includes(b.level) ? b.level : "", result: gbS(b.result, 400), state: ["open", "done"].includes(b.state) ? b.state : "open", by, at: now }
      : { book: id, sid, reason: gbS(b.reason, 300), ach: gbS(b.ach, 500), nominated: !!b.nominated, by, at: now };
    if (!pid.startsWith(id + "_")) return gbDeny(); await qnPut(env, col, pid, D); return json({ ok: true, pid }); }
  if (p === "/api/gb/arch") { const id = String(b.id || ""); if (!canBook(id)) return gbDeny(); const a = String(b.aid || ""); if (!a.startsWith(id + "_")) return gbDeny();
    const d = await getDoc(env, "gbarch/" + a).catch(() => null); if (!d) return bad("archive", 404); return json({ arch: d }); }
  return bad("unknown", 404);
}
/* the family's view: off unless the administration turned it on; only their own children, only what it shares */
async function gbParent(env, u, G, p) {
  if (p === "/api/gb/pon") return json({ on: G.parentOn });
  if (!G.parentOn) return json({ on: false, kids: [] });
  const X = await gbCtx(env, { level: LV.admin, tok: { n: "" } }, G); const kids = (u.fam.sids || []).map(id => X.studs.find(s => s.id === id)).filter(Boolean);
  const out = []; for (const k of kids) { const books = []; for (const x of [...X.books.values()].filter(x => x.sec === k.sec)) { const B = await gbGetBook(env, X, x.id);
      if (G.parentApproved && B.status !== "approved") continue; if (!B.updatedAt && !Object.keys(B.scores).length) continue;
      const pick = c => (G.share.grades || !(B.cfg.tests.some(t => t.id === c) || c === "part" || c.startsWith("man:"))) && (G.share.hw || !c.startsWith("hw:")) && (G.share.tasks || !c.startsWith("task:"));
      const days = G.share.att || G.share.beh ? (await gbPrefix(env, "gbd", x.id + "_")).map(d => ({ date: d.date, p: d.p, abs: G.share.att && (d.abs || []).includes(k.id) ? [k.id] : [], part: G.share.att && (d.part || {})[k.id] !== undefined ? { [k.id]: d.part[k.id] } : {}, beh: G.share.beh ? { [k.id]: (d.beh || {})[k.id] || [] } : {}, pos: G.share.beh ? { [k.id]: (d.pos || {})[k.id] || [] } : {}, pts: {} })) : [];
      books.push({ subj: x.subj, teachers: x.teachers, status: B.status, cfg: { ...B.cfg, tests: G.share.grades ? B.cfg.tests : [], groups: G.share.grades ? B.cfg.groups : [], tasks: G.share.tasks ? B.cfg.tasks : [] }, scores: Object.fromEntries(Object.entries(B.scores).filter(([c]) => pick(c)).map(([c, m]) => [c, m[k.id] === undefined ? {} : { [k.id]: m[k.id] }])), notes: G.share.notes ? B.notes[k.id] || null : null, days }); }
    out.push({ id: k.id, name: k.name, secLabel: (X.T.secs.find(z => z.id === k.sec) || {}).label || k.sec, books }); }
  return json({ on: true, kids: out, share: G.share, cfg: G }); }

/* =====================================================================================================
   أعمال الكنترول والاختبارات — the school's exam-control room. The administration only: platform admins, and staff the
   system admin adds as control supervisors (ctlusr/a_<aid>) with a role, sections and grades. Every check is made here,
   on the server; all collections are admin-only in RULES, so nothing is reachable around these endpoints.
   Its own data (it does not use the platform's student records): ctlcfg/main, ctlsched (exam sessions), ctlstu (imported
   students), ctlcom (committees), ctlroute/<session> (the exam paper's route), ctlcor/<session> (correction committee),
   ctltask (tasks), ctlusr (supervisors), ctllog (every operation), ctl_del (anything deleted, kept).
   ===================================================================================================== */
const CTL_ROLES = { sys: "مدير النظام", examadmin: "مسؤول الاختبارات", viewer: "اطلاع فقط", principal: "مدير المدرسة", vp: "وكيل الاختبارات", control: "مسؤول الكنترول", examsup: "مشرف الاختبارات", comsup: "مشرف اللجان", corsup: "مشرف التصحيح" };
const CTL_SECS = ["dash", "setup", "students", "coms", "inv", "att", "papers", "route", "cor", "tasks", "reports", "users"];
/* 0 none • 1 view • 2 add/edit • 3 approve */
const CTL_DEF = { sys: { dash: 3, setup: 3, students: 3, coms: 3, inv: 3, att: 3, papers: 3, route: 3, cor: 3, tasks: 3, reports: 3, users: 3 },
  principal: { dash: 3, setup: 3, students: 3, coms: 3, inv: 3, att: 3, papers: 3, route: 3, cor: 3, tasks: 3, reports: 3, users: 1 },
  examadmin: { dash: 3, setup: 2, students: 3, coms: 3, inv: 2, att: 2, papers: 2, route: 2, cor: 2, tasks: 2, reports: 3, users: 0 },
  viewer: { dash: 1, setup: 1, students: 1, coms: 1, inv: 1, att: 1, papers: 1, route: 1, cor: 1, tasks: 1, reports: 1, users: 0 },
  vp: { dash: 1, setup: 2, students: 2, coms: 2, inv: 3, att: 2, papers: 2, route: 2, cor: 2, tasks: 3, reports: 1, users: 0 },
  control: { dash: 1, setup: 1, students: 1, coms: 1, inv: 2, att: 2, papers: 3, route: 3, cor: 2, tasks: 2, reports: 1, users: 0 },
  examsup: { dash: 1, setup: 1, students: 1, coms: 1, inv: 2, att: 2, papers: 2, route: 1, cor: 1, tasks: 2, reports: 1, users: 0 },
  comsup: { dash: 1, setup: 1, students: 1, coms: 1, inv: 1, att: 2, papers: 1, route: 0, cor: 0, tasks: 2, reports: 0, users: 0 },
  corsup: { dash: 1, setup: 1, students: 0, coms: 0, inv: 0, att: 1, papers: 2, route: 2, cor: 2, tasks: 2, reports: 1, users: 0 } };
const CTL_STAGES = [["سُلِّمت ورقياً", "مسؤول الكنترول"], ["اعتُمدت", "المدير والوكيل"], ["فتح المظاريف", "مسؤول الكنترول"], ["استلام الإجابة", "مسؤول الاستلام والتسليم"], ["صُحّحت يدوياً", "معلم المادة"], ["صُحّحت آلياً", "مسؤول التصحيح الآلي"], ["رُصدت", "معلم المادة"], ["طُبعت من نور", "معلم المادة"], ["مطابقة الرصد", "لجنة المطابقة"], ["الاستلام النهائي", "وكيل الاختبارات"]];
const CTL_RULES = `على مدير المدرسة أو من ينوب عنه إعداد كشوف بأسماء وتواقيع المصححين والمراجعين والمدققين.
يكون تقدير الدرجات طبقاً لنماذج الإجابة.
يمنع فتح أظرف نماذج الإجابة إلا بعد التأكد من استلام جميع أوراق الإجابة من الطلبة.
تُصحح أوراق الإجابة بالمدرسة في المكان المخصص لذلك، بالقلم الأحمر، والمراجعة والتدقيق بلون مغاير، مع اسم وتوقيع المعلم والمدقق على الظرف الخارجي.
يسلّم المعلم أوراق الإجابة متسلسلة بعد تصحيحها ومراجعتها، ويوقّع المسؤول على كشوف التسليم.
تفحص أوراق الإجابة للتأكد من تقدير جميع الإجابات ومراجعتها وتدقيقها مع كتابة أسماء المصححين والمراجعين والمدققين صريحة.
تطبيق ضوابط التصحيح الآلي وفق التعميم المنظم لذلك.
يمنع تصوير إجابات الطلبة أو أجزاء منها بأي وسيلة إلا للدواعي الرسمية.`;
const ctlS = (v, n) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n || 200);
const ctlId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function ctlCfgClean(c) { c = c || {}; const grades = (Array.isArray(c.grades) && c.grades.length ? c.grades : [{ id: "1", name: "الأول المتوسط" }, { id: "2", name: "الثاني المتوسط" }, { id: "3", name: "الثالث المتوسط" }]).slice(0, 12).map((g, i) => ({ id: ctlS(g.id || String(i + 1), 8).replace(/[^\w-]/g, "") || String(i + 1), name: ctlS(g.name, 60) })).filter(g => g.name);
  return { year: ctlS(c.year, 30), term: ctlS(c.term, 40), title: ctlS(c.title || "الاختبارات النهائية", 80), stage: ctlS(c.stage || "المرحلة المتوسطة", 40), grades,
    subjects: (Array.isArray(c.subjects) ? c.subjects : ["رياضيات", "لغتي", "اللغة الإنجليزية", "علوم", "الدراسات الإسلامية", "الدراسات الاجتماعية", "المهارات الرقمية"]).map(x => ctlS(x, 60)).filter(Boolean).slice(0, 40),
    buildings: (Array.isArray(c.buildings) ? c.buildings : []).map(x => ctlS(x, 60)).filter(Boolean).slice(0, 20),
    types: ["نهائي", "فصلي", "مركزي", "قصير"],
    stages: (Array.isArray(c.stages) && c.stages.length ? c.stages : CTL_STAGES.map(([n, r], i) => ({ id: "s" + (i + 1), n, r }))).slice(0, 25).map((s, i) => ({ id: ctlS(s.id || "s" + ctlId(), 20).replace(/[^\w-]/g, "") || "s" + i, n: ctlS(s.n, 60), r: ctlS(s.r, 60), who: (Array.isArray(s.who) ? s.who : String(s.who || "").split(/\n|،|,|\+/)).map(w => ctlS(w, 80).trim()).filter(Boolean).slice(0, 4) })).filter(s => s.n),
    seatStart: Math.max(1, Math.min(999999, parseInt(c.seatStart, 10) || 1001)), minCom: Math.max(0, Math.min(300, parseInt(c.minCom, 10) || 0)), maxCom: Math.max(0, Math.min(300, parseInt(c.maxCom, 10) || 0)), rules: ctlS(c.rules ?? CTL_RULES, 4000), principal: ctlS(c.principal, 80) }; }
async function ctlWho(env, u) {
  if (u.badTok || u.fam || !u.tok) return null; const name = String(u.tok.n || "");
  if (u.level >= LV.admin) return { key: "adm", aid: String(u.tok.aid || ""), name: name === "staff" ? "الإدارة" : name || "الإدارة", role: "sys", perms: { ...CTL_DEF.sys }, grades: [], coms: [] };
  if (u.level < LV.interact || !u.tok.aid) return null;
  const rec = await getDoc(env, "ctlusr/a_" + String(u.tok.aid).replace(/[^\w-]/g, "")).catch(() => null); if (!rec || rec.active === false) return null;
  const perms = { ...(CTL_DEF[rec.role] || CTL_DEF.examsup), ...(rec.perms || {}) }; perms.users = rec.role === "sys" ? 3 : Math.min(perms.users || 0, 1);
  return { key: "a_" + u.tok.aid, aid: String(u.tok.aid), name: rec.name || name, role: rec.role, perms, grades: Array.isArray(rec.grades) ? rec.grades : [], coms: Array.isArray(rec.coms) ? rec.coms : [] }; }
async function ctlLog(env, W, act, what, extra) { const at = new Date().toISOString(); await upsert(env, [{ id: "ctllog/" + at.replace(/[-:.TZ]/g, "") + "_" + Math.random().toString(36).slice(2, 6), col: "ctllog", data: { by: W.name, key: W.key, role: W.role, act, what: String(what || "").slice(0, 300), ...(extra || {}), at }, updated_at: at }]).catch(() => {}); }
const ctlAll = async (env, col) => (await sbRows(env, "col", [col], "id,data")).map(r => ({ ...(r.data || {}), id: r.id.slice(col.length + 1) }));
const ctlPut = (env, col, id, data) => upsert(env, [{ id: col + "/" + id, col, data: { ...data, updatedAt: new Date().toISOString() }, updated_at: new Date().toISOString() }]);
/* many deletions in a handful of queries: each record is copied to ctl_del first (it can be restored), then all are removed together */
async function ctlDelMany(env, col, docs, W) { if (!docs.length) return 0; const now = new Date().toISOString(); const t = Date.now().toString(36);
  for (let i = 0; i < docs.length; i += 100) { const part = docs.slice(i, i + 100); await upsert(env, part.map(d => ({ id: `ctl_del/${col}_${d.id}_${t}`, col: "ctl_del", data: { col, id: d.id, data: { ...d, id: undefined }, by: W.name, at: now }, updated_at: now })));
    await sb(env, `/rest/v1/app_docs?id=in.(${part.map(d => '"' + col + "/" + d.id + '"').join(",")})`, { method: "DELETE" }); } return docs.length; }
async function ctlDel(env, col, id, W) { const cur = await getDoc(env, col + "/" + id).catch(() => null); if (!cur) return false; await ctlPut(env, "ctl_del", col + "_" + id + "_" + Date.now().toString(36), { col, id, data: cur, by: W.name, at: new Date().toISOString() }); await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(col + "/" + id)}`, { method: "DELETE" }); return true; }
const ctlMin = t => { const m = String(t || "").match(/(\d{1,2}):(\d{2})/); if (!m) return null; let h = +m[1]; if (h < 6) h += 12; return h * 60 + +m[2]; };
/* where the students go: alternate grades/classes, random, balanced across committees, or in list order — pinned ones stay */
function ctlDistribute(studs, coms, mode, seatStart, keepSeats) {
  const C = [...coms].sort((a, b) => (+a.no || 0) - (+b.no || 0) || String(a.no).localeCompare(String(b.no))); const cap = new Map(C.map(c => [c.id, Math.max(0, +c.cap || 0)]));
  const out = new Map(); const fill = new Map(C.map(c => [c.id, []]));
  const pinned = studs.filter(s => s.pin && cap.has(s.pin)); pinned.forEach(s => fill.get(s.pin).push(s));
  let rest = studs.filter(s => !(s.pin && cap.has(s.pin)));
  const by = k => { const m = new Map(); rest.forEach(s => { const g = k(s); if (!m.has(g)) m.set(g, []); m.get(g).push(s); }); return [...m.values()]; };
  const inter = groups => { const L = groups.map(g => [...g]); const o = []; while (L.some(g => g.length)) for (const g of L) if (g.length) o.push(g.shift()); return o; };
  const nm = (a, b) => String(a.name).localeCompare(String(b.name), "ar");
  if (mode === "random") { rest = [...rest]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } }
  else if (mode === "order") rest = [...rest].sort((a, b) => String(a.grade).localeCompare(String(b.grade)) || String(a.cls || "").localeCompare(String(b.cls || ""), undefined, { numeric: true }) || nm(a, b));
  else rest = inter(by(s => s.grade).map(g => inter([...new Map(g.map(s => [String(s.cls || ""), g.filter(x => String(x.cls || "") === String(s.cls || "")).sort(nm)])).values()])));   /* alt + balanced: grade by grade, class by class */
  const free = id => cap.get(id) - fill.get(id).length;
  if (mode === "balanced") { const total = rest.length + pinned.length, tc = C.reduce((a, c) => a + cap.get(c.id), 0) || 1; const target = new Map(C.map(c => [c.id, Math.min(cap.get(c.id), Math.ceil(total * cap.get(c.id) / tc))]));
    for (const s of rest) { const c = C.filter(c => fill.get(c.id).length < target.get(c.id)).sort((a, b) => fill.get(a.id).length / target.get(a.id) - fill.get(b.id).length / target.get(b.id))[0] || C.find(c => free(c.id) > 0); if (!c) break; fill.get(c.id).push(s); } }
  else { let ci = 0; for (const s of rest) { while (ci < C.length && free(C[ci].id) <= 0) ci++; if (ci >= C.length) break; fill.get(C[ci].id).push(s); } }
  let seat = seatStart; for (const c of C) fill.get(c.id).forEach((s, i) => { out.set(s.id, { com: c.id, idx: i + 1, seat: keepSeats && s.seat ? s.seat : String(seat++) }); });
  return { out, left: studs.filter(s => !out.has(s.id)).map(s => s.id) }; }

/* the envelope of an exam session × committee, step by step: [key, label, who usually holds it after] */
/* every change to placements keeps the records as they were, so the last operation can be undone exactly */
async function ctlUndoRec(env, W, act, docs) { const L = (docs || []).filter(d => d && d.id); if (!L.length) return; const id = new Date().toISOString().replace(/[-:.TZ]/g, "") + ctlId().slice(-3);
  await ctlPut(env, "ctlundo", id, { act, by: W.name, key: W.key, at: new Date().toISOString(), docs: L.slice(0, 3000).map(d => ({ id: d.id, data: d.data ? { ...d.data, id: undefined } : null })) }); }
/* the teachers as the platform knows them: accounts + the weekly timetable (subjects and classes) — read, never copied into a second registry */
async function ctlTeachersFromPlatform(env) { const [acc, T] = await Promise.all([sbRows(env, "col", ["accts"], "id,name:data->>name,role:data->>role,status:data->>status,spec:data->>spec,subject:data->>subject"), exTT(env).catch(() => ({ secs: [] }))]);
  const L = acc.filter(a => a.status === "active" && STAFF_ROLES.includes(a.role) && a.name).map(a => ({ aid: a.id.split("/").pop(), name: a.name, role: PROF_ROLE[a.role] || a.role, spec: a.spec || a.subject || "", subj: new Set(), cls: new Set(), periods: 0 }));
  for (const s of T.secs || []) (s.days || []).forEach(row => (row || []).forEach(c => { if (!c || !c.s || !c.t) return; const subj = String(c.s).trim(); if (/^(نشاط|فسحة|صلاة|ريادة)$/.test(nName(subj))) return;
    let t = L.find(x => exSameName(x.name, c.t)); if (!t) { t = { aid: "", name: String(c.t), role: "معلم", spec: "", subj: new Set(), cls: new Set(), periods: 0 }; L.push(t); } t.subj.add(subj); t.cls.add(s.label || s.id); t.periods++; }));
  return L.map(t => ({ ...t, subj: [...t.subj], cls: [...t.cls] })); }
/* «رياضيات» = «الرياضيات», «لغتي» = «اللغة العربية», «انجليزي» = «اللغة الإنجليزية»… */
const CTL_SUBJ_AL = [[/رياضي/, "math"], [/لغتي|عربي|العربيه|العربية|نحو|ادب/, "ar"], [/انجليز|إنجليز|english/i, "en"], [/علوم|فيزيا|كيميا|احيا|أحيا/, "sci"], [/اجتماع|تاريخ|جغرا|وطني/, "soc"], [/قرآن|قران|تجويد/, "qur"], [/اسلامي|إسلامي|توحيد|فقه|حديث|تفسير|دين/, "isl"], [/رقمي|حاسب|حاسوب|تقني/, "dig"], [/حياتي|اسري|أسري/, "life"], [/فني|رسم/, "art"], [/بدني|رياضة/, "pe"], [/تفكير|ناقد/, "crit"]];
function ctlSubjK(x) { const t = nName(String(x || "")); for (const [re, k] of CTL_SUBJ_AL) if (re.test(t)) return k; return t.replace(/^ال/, "").replace(/\s+/g, ""); }
/* who teaches what, and in which grade — from the school timetable (the weekly plans are built on the same timetable) */
async function ctlTeachMap(env) { const T = await exTT(env).catch(() => ({ secs: [] })); const M = {}; const ALL = {};
  for (const sc of T.secs || []) { const g = String(sc.grade || (String(sc.id).match(/^(\d)/) || [])[1] || ""); (sc.days || []).forEach(row => (row || []).forEach(c => { if (!c || !c.s || !c.t) return; const k = ctlSubjK(c.s); const t = String(c.t).trim(); ((M[k] = M[k] || {})[g] = M[k][g] || {})[t] = (M[k][g][t] || 0) + 1; (ALL[k] = ALL[k] || {})[t] = (ALL[k][t] || 0) + 1; })); }
  return { M, ALL }; }
const CTL_ENVST = [["recv", "استلام الكنترول من اللجنة", "الكنترول"], ["count", "العدّ والمطابقة مع الحضور", "الكنترول"], ["seal", "التغليف وتوقيع الغلاف", "الكنترول"], ["toCor", "التسليم للمصحح", "المصحح"], ["cor", "التصحيح", "المصحح"], ["review", "المراجعة", "المراجع"], ["shade", "التظليل", "لجنة التظليل"], ["audit", "التدقيق", "المدقق"], ["entry", "الرصد", "معلم المادة"], ["match", "المطابقة", "لجنة المطابقة"], ["back", "الإعادة للكنترول والحفظ", "الكنترول"], ["approve", "اعتماد النتائج", "مدير المدرسة"]];
/* exam periods: every (date, period) with the grades tested in it and the committees that hold any of those grades */
function ctlSlots(sched, studs, coms) { const m = new Map();
  for (const s of sched) { const k = s.date + "_" + (s.period || 1); if (!m.has(k)) m.set(k, { key: k, date: s.date, period: +(s.period || 1), grades: [], subj: [], sids: [], from: s.from || "", to: s.to || "" }); const x = m.get(k); if (!x.grades.includes(String(s.grade))) x.grades.push(String(s.grade)); if (!x.subj.includes(s.subj)) x.subj.push(s.subj); x.sids.push(s.id); if (s.from && (!x.from || s.from < x.from)) x.from = s.from; if (s.to && s.to > x.to) x.to = s.to; }
  const used = new Map(); for (const s of studs) if (s.com && !s.ex) { if (!used.has(s.com)) used.set(s.com, new Set()); used.get(s.com).add(String(s.grade)); }
  const C = [...coms].sort((a, b) => (+a.no || 0) - (+b.no || 0));
  return [...m.values()].map(x => ({ ...x, coms: C.filter(c => [...(used.get(c.id) || [])].some(g => x.grades.includes(g))).map(c => c.id) })).sort((a, b) => a.key.localeCompare(b.key)); }
/* ONE ledger of assignments (a number of times, never minutes): every task is read from the single place it is recorded — invigilation (ctlobs), correction committees (ctlcors) and the duties/supervision/shifts (ctlduty) — and the same assignment is never counted twice */
const ctlDutyGrp = k => ["floor1", "floor2", "move", "corridor", "sup"].includes(k) ? "sup" : k === "shift" ? "shift" : k === "reserve" ? "res" : "other";
function ctlCounts(obs, duties, cors) { const M = new Map(), seen = new Set(); const get = n => { const k = nName(n); if (!M.has(k)) M.set(k, { name: n, inv: 0, res: 0, cor: 0, sup: 0, shift: 0, other: 0, total: 0 }); return M.get(k); };
  const add = (n, kind, key) => { if (!n) return; const k = nName(n) + "|" + key; if (seen.has(k)) return; seen.add(k); const t = get(n); t[kind]++; t.total++; };
  for (const o of obs || []) { if (o.id === "pool") continue; for (const [c, L] of Object.entries(o.coms || {})) (L || []).forEach(n => add(n, "inv", "inv|" + o.id + "|" + c)); (o.reserve || []).forEach(n => add(n, "res", "res|" + o.id)); }
  for (const d of duties || []) { if (d.status === "cancel" || d.status === "absent") continue; if (d.kind === "cover" && d.slot) { const o = (obs || []).find(x => x.id === d.slot); if (o && [...Object.values(o.coms || {}).flat(), ...(o.reserve || [])].some(n => nName(n) === nName(d.name))) continue; } add(d.name, ctlDutyGrp(d.kind), "duty|" + d.id); }
  for (const c of cors || []) { const key = c.id || (c.subj + "|" + (c.grade || "")); [c.head, ...["primary", "assist", "review", "shade", "audit", "match", "entry"].flatMap(r => c[r] || [])].filter(Boolean).forEach(n => add(n, "cor", "cor|" + key)); }
  return M; }
const CTL_POSTS = [{ id: "f1", name: "إشراف الدور الأول", grp: "sup", need: 1 }, { id: "f2", name: "إشراف الدور الثاني", grp: "sup", need: 1 }, { id: "cr", name: "الإشراف على الممرات", grp: "sup", need: 1 }, { id: "mv", name: "الإشراف على حركة الطلاب", grp: "sup", need: 1 }, { id: "gt", name: "مناوبة بوابة المدرسة", grp: "shift", need: 1 }, { id: "ct", name: "مناوبة غرفة الكنترول", grp: "shift", need: 1 }];
const CTL_DUTY = { sup: "إشراف", shift: "مناوبة", floor1: "إشراف الدور الأول", floor2: "إشراف الدور الثاني", move: "الإشراف على حركة الطلاب", corridor: "الإشراف على الممرات", reserve: "احتياط أثناء الاختبار", cover: "تغطية غياب مراقب", admin: "مهام إدارية في الكنترول", other: "أخرى" };
/*OBSALGO-BEGIN*/
/* invigilators, fairly — the rules, in this order, for every exam period (= the day's distribution of the teachers who are present):
   1) coverage first: every committee gets one before any committee gets a second (and a second before a third…), up to what it needs (2 by default, 1 where chosen);
   2) nobody is left in the reserve while a committee still needs an invigilator;
   3) a teacher marked «بديل عن ملاحظين» (p.dual) stands alone in ONE committee as two invigilators — used only when the people present are fewer than the places needed;
   4) the surplus goes to the committees that need support most (most students per invigilator), up to a cap per committee; what is left after that is the reserve;
   5) fair loads (fewest duties first), no teacher on a day off or watching an exam of his own subject, rotation between committees, a cap per person;
   6) the committees that could not be covered are reported (gaps) with the number missing. */
function ctlObsAuto(pool, slots, per, reserve, keep, busy, one, tm, X) { busy = busy || new Set(); one = one || new Set(); X = X || {};
  const tk = n => ctlArKey(nName(n)); const TT = {}; for (const [k, T] of Object.entries((tm && tm.ALL) || {})) TT[k] = new Set(Object.keys(T).map(tk));
  const subjOf = (p, s) => { const ks = s.subj.map(ctlSubjK); return (p.subj || []).some(x => s.subj.includes(x) || ks.includes(ctlSubjK(x))) || ks.some(k => TT[k] && TT[k].has(tk(p.name))); };
  const dualSet = new Set([...pool.filter(p => p.dual).map(p => nName(p.name)), ...(Array.isArray(X.dual) ? X.dual.map(nName) : [])]); const isDual = p => dualSet.has(nName(p.name));
  const present = Array.isArray(X.present) ? new Set(X.present.map(nName)) : null; const maxPer = Math.max(per, Math.min(8, parseInt(X.maxPer, 10) || 4));
  const load = new Map(pool.map(p => [nName(p.name), 0])), hall = new Map(), extra = new Map(); const bump = (n, c) => { const k = nName(n); load.set(k, (load.get(k) || 0) + 1); if (c) hall.set(k + "|" + c, (hall.get(k + "|" + c) || 0) + 1); };
  for (const o of keep) { for (const [c, L] of Object.entries(o.coms || {})) L.forEach(n => bump(n, c)); (o.reserve || []).forEach(n => bump(n)); }
  const H = (n, c) => hall.get(nName(n) + "|" + c) || 0, Cn = n => load.get(nName(n)) || 0, Pre = n => ((X.pre && X.pre.get(nName(n))) || { total: 0 }).total, Ld = n => Cn(n) + (extra.get(nName(n)) || 0) + Pre(n);
  const plan = [], gaps = []; let short = 0, repeats = 0, resSubj = 0, extras = 0, dualUsed = 0, resN = 0;
  for (const s of slots) { const used = new Set(), dbl = new Set(); const needOf = c => one.has(String(c)) ? 1 : per; const sz = c => (X.size ? X.size(s, c) : 0) || 0;
    const avail = p => !used.has(nName(p.name)) && !busy.has(s.key + "|" + nName(p.name)) && !(p.off || []).includes(s.date) && (!p.max || Cn(p.name) < p.max) && (!present || present.has(nName(p.name)));
    const free = p => avail(p) && !subjOf(p, s);
    const pByName = n => pool.find(p => nName(p.name) === nName(n)); const maxOf = n => (pByName(n) || {}).max || 0; const subjByName = n => { const p = pByName(n); return !p || subjOf(p, s); };
    const score = (n, c) => Ld(n) + (c ? 3 * H(n, c) : 0);
    const best = (c, f) => { const ok = pool.filter(p => free(p) && (!f || f(p))); if (!ok.length) return null; let b = null, bs = 1e9; for (const p of ok) { const v = score(p.name, c) + Math.random() * .5; if (v < bs) { bs = v; b = p; } } return b; };
    const coms = {}; s.coms.forEach(c => coms[c] = []); const shortage = pool.filter(free).length < s.coms.reduce((a, c) => a + needOf(c), 0);
    const units = c => coms[c].length + (shortage && coms[c].length < needOf(c) && coms[c].some(n => dbl.has(nName(n))) ? 1 : 0);
    const take = (p, c, d) => { used.add(nName(p.name)); coms[c].push(p.name); if (d) { dbl.add(nName(p.name)); extra.set(nName(p.name), (extra.get(nName(p.name)) || 0) + .5); dualUsed++; } };
    /* 3) too few people: each dual teacher alone covers one whole committee (biggest first) */
    if (shortage) for (const c of [...s.coms].filter(c => needOf(c) >= 2).sort((a, b) => sz(b) - sz(a))) { const p = best(c, isDual); if (!p) break; take(p, c, true); }
    /* 1) coverage rounds: the committees with the fewest invigilators first, one person at a time */
    for (let guard = 0; guard < 400; guard++) { const need = s.coms.filter(c => units(c) < needOf(c)); if (!need.length) break; const mu = Math.min(...need.map(units)); const R = need.filter(c => units(c) === mu).sort((x, y) => pool.filter(p => free(p) && !H(p.name, x)).length - pool.filter(p => free(p) && !H(p.name, y)).length || sz(y) - sz(x)); let any = false;
      for (const c of R) { const p = best(c); if (!p) continue; take(p, c, false); any = true; } if (!any) break; }
    /* clean-up of repeats (also after the surplus is placed): swap between committees, or with someone free today / in the reserve (never touching the dual teachers) */
    const tidy = (resL) => { for (let pass = 0; pass < 6; pass++) { let moved = false;
      for (const c1 of s.coms) for (let i = 0; i < coms[c1].length; i++) { const n1 = coms[c1][i]; if (!H(n1, c1) || dbl.has(nName(n1))) continue; let done = false;
        for (const c2 of s.coms) { if (c2 === c1 || done) continue; for (let j = 0; j < coms[c2].length; j++) { const n2 = coms[c2][j]; if (dbl.has(nName(n2)) || coms[c1].includes(n2) || coms[c2].includes(n1)) continue;
          if (H(n1, c2) + H(n2, c1) < H(n1, c1) + H(n2, c2)) { coms[c1][i] = n2; coms[c2][j] = n1; moved = done = true; break; } } }
        if (!done && resL) { const k = resL.findIndex(q => !H(q, c1) && !(maxOf(q) && Cn(q) >= maxOf(q) + 0) ); if (k >= 0 && !subjByName(resL[k])) { const q = resL[k]; resL[k] = n1; coms[c1][i] = q; moved = done = true; } }
        if (!done) { const q = pool.filter(p => free(p) && !H(p.name, c1) && Ld(p.name) <= Ld(n1) + 1).sort((a, b) => Ld(a.name) - Ld(b.name))[0];
          if (q) { used.delete(nName(n1)); used.add(nName(q.name)); coms[c1][i] = q.name; moved = true; } } }
      if (!moved) break; } };
    tidy(null);
    /* the gaps: committees short of what they need */
    for (const c of s.coms) { const have = units(c), need = needOf(c); if (have < need) { gaps.push({ slot: s.key, date: s.date, period: s.period, com: c, need, have }); short += need - have; } }
    /* the reserve the school asked for comes only out of the surplus (coverage is already done); then the surplus supports the busiest committees */
    const res = []; const pickRes = () => { const ok = pool.filter(avail); if (!ok.length) return null; ok.sort((a, b) => (subjOf(b, s) ? 1 : 0) - (subjOf(a, s) ? 1 : 0) || Ld(a.name) - Ld(b.name) || Math.random() - .5); return ok[0]; };
    if (!gaps.some(g => g.slot === s.key)) { for (let i = 0; i < reserve; i++) { const p = pickRes(); if (!p) break; used.add(nName(p.name)); res.push(p.name); if (subjOf(p, s)) resSubj++; }
      for (let guard = 0; guard < 200; guard++) { const open = X.extras === false ? [] : s.coms.filter(c => needOf(c) >= 2 && coms[c].length < maxPer); if (!open.length) break; const c = open.sort((a, b) => sz(b) / Math.max(1, units(b)) - sz(a) / Math.max(1, units(a)) || units(a) - units(b))[0]; const p = best(c); if (!p) break; take(p, c, false); extras++; } }
    /* whoever is still free and has no committee to go to (all at the cap, or he teaches today's subject) is the reserve */
    for (let guard = 0; guard < 400; guard++) { const p = pickRes(); if (!p) break; used.add(nName(p.name)); res.push(p.name); if (subjOf(p, s)) resSubj++; }
    tidy(res);
    for (const c of s.coms) coms[c].forEach(n => { if (H(n, c)) repeats++; bump(n, c); }); res.forEach(n => bump(n)); resN += res.length;
    plan.push({ key: s.key, date: s.date, period: s.period, coms, reserve: res, dual: [...dbl].length ? s.coms.flatMap(c => coms[c].filter(n => dbl.has(nName(n)))) : [] }); }
  return { plan, short, gaps, repeats, resSubj, extras, dualUsed, resN, load: Object.fromEntries([...load.entries()].filter(([, v]) => v)) }; }
/*OBSALGO-END*/
/* ===== مركز التحكم المركزي: helpers shared by the distribution engine, the audit and the versions ===== */
/* Arabic names compared the way people read them: hamza forms, taa marbuta, alef maqsura, tatweel and spacing folded */
const ctlArKey = s => String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[-_.]/g, " ").replace(/\s+/g, " ").trim();
const ctlColl = new Intl.Collator("ar", { sensitivity: "base", numeric: true });
const ctlByName = (a, b) => ctlColl.compare(ctlArKey(a.name), ctlArKey(b.name)) || String(a.seat || "").localeCompare(String(b.seat || ""), undefined, { numeric: true });
/* a reproducible random sequence: the same seed always gives the same draw */
function ctlRand(seed) { let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ctlShuffle = (L, rnd) => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* the best committee count and sizes for N students between min and max */
/* committee sizes in proportion to the capacity of each hall, never above it */
function ctlCapSizes(N, caps) { const T = caps.reduce((a, b) => a + b, 0) || 1; const raw = caps.map(c => N * c / T); const out = raw.map(Math.floor); let left = N - out.reduce((a, b) => a + b, 0);
  const ord = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]); for (let t = 0; left > 0 && t < caps.length * 3; t++) { const i = ord[t % ord.length][1]; if (out[i] < caps[i]) { out[i]++; left--; } } return out; }
function ctlSizes(N, k) { const base = Math.floor(N / k), r = N % k; return Array.from({ length: k }, (_, i) => base + (i < r ? 1 : 0)); }
function ctlSuggest(N, min, max, have) { const lo = Math.max(1, Math.ceil(N / Math.max(1, max))), hi = Math.max(lo, Math.floor(N / Math.max(1, min))); const opts = [];
  for (let k = lo; k <= Math.min(hi, lo + 6); k++) { const sz = ctlSizes(N, k); opts.push({ k, min: Math.min(...sz), max: Math.max(...sz), ok: Math.min(...sz) >= min && Math.max(...sz) <= max }); }
  const ok = opts.filter(o => o.ok); const best = (ok.find(o => o.k === have) || ok[0] || opts[0] || { k: Math.max(1, have || 1) }).k; return { lo, hi, best, opts }; }
/* the engine: N students → k committees, sizes as equal as possible, the grade policy kept, the "keep apart" rules enforced by swaps */
function ctlPlanRun(studs, slots, o) {
  const k = slots.length, rnd = ctlRand(o.seed || "x"); const fixed = slots.map(s => s.fixed || 0); const N = studs.length + fixed.reduce((a, b) => a + b, 0);
  const target = (o.caps ? ctlCapSizes(N, o.caps) : ctlSizes(N, k)).map((t, i) => Math.max(0, t - fixed[i])); const tot = target.reduce((a, b) => a + b, 0); if (tot !== studs.length) { let d = studs.length - tot; for (let i = 0; d !== 0 && i < k * 4; i++) { const j = i % k; if (d > 0) { target[j]++; d--; } else if (target[j] > 0) { target[j]--; d++; } } }
  const grades = [...new Set(studs.map(s => String(s.grade)))].sort(); const byG = g => studs.filter(s => String(s.grade) === g);
  const order = L => o.mode === "alpha" ? [...L].sort(ctlByName) : o.mode === "seat" ? [...L].sort((a, b) => String(a.seat || "~").localeCompare(String(b.seat || "~"), undefined, { numeric: true }) || ctlByName(a, b)) : o.mode === "random" ? ctlShuffle(L, rnd) : [...L].sort((a, b) => String(a.cls || "").localeCompare(String(b.cls || ""), undefined, { numeric: true }) || ctlByName(a, b));
  const out = new Map(); const fill = Array(k).fill(0);
  if (o.policy === "mix" && grades.length > 1) {
    /* every committee receives each grade in proportion to its size (largest-remainder apportionment, then rows repaired) */
    const q = grades.map(g => { const n = byG(g).length; const raw = target.map(t => tot ? n * t / studs.length : 0); const fl = raw.map(Math.floor); let rem = n - fl.reduce((a, b) => a + b, 0); raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rem > 0) { fl[i]++; rem--; } }); return fl; });
    for (let it = 0; it < 500; it++) { const row = target.map((t, i) => q.reduce((a, r) => a + r[i], 0) - t); const over = row.findIndex(x => x > 0), under = row.findIndex(x => x < 0); if (over < 0 || under < 0) break; const g = q.findIndex(r => r[over] > 0); if (g < 0) break; q[g][over]--; q[g][under]++; }
    grades.forEach((g, gi) => { const L = order(byG(g)); let p = 0; for (let i = 0; i < k; i++) for (let j = 0; j < q[gi][i]; j++) { const s = L[p++]; if (s) { out.set(s.id, i); fill[i]++; } } });
  } else { const L = o.policy === "grade" || o.mode === "grade" ? grades.flatMap(g => order(byG(g))) : order(studs); let p = 0; for (let i = 0; i < k; i++) for (let j = 0; j < target[i]; j++) { const s = L[p++]; if (s) { out.set(s.id, i); fill[i]++; } } }
  /* keep apart: two classes (or two named students) must not share a committee — fixed by swapping with a student of the same grade elsewhere */
  const rules = (o.apart || []).map(r => [r.a, r.b]).filter(([a, b]) => a && b); const tag = s => [`cls:${s.grade}|${s.cls}`, `stu:${s.id}`];
  const viol = () => { const V = []; for (const [a, b] of rules) for (let i = 0; i < k; i++) { const inC = studs.filter(s => out.get(s.id) === i); const A = inC.filter(s => tag(s).includes(a)), B = inC.filter(s => tag(s).includes(b)); if (A.length && B.length) V.push({ i, a, b, A, B }); } return V; };
  for (let guard = 0; guard < 400; guard++) { const V = viol(); if (!V.length) break; const v = V[0]; const s = v.B.length <= v.A.length ? v.B[0] : v.A[0]; const other = v.B.length <= v.A.length ? v.a : v.b;
    let done = false; for (let j = 0; j < k && !done; j++) { if (j === v.i) continue; const inJ = studs.filter(x => out.get(x.id) === j); if (inJ.some(x => tag(x).includes(other))) continue;
      const cand = inJ.find(x => String(x.grade) === String(s.grade) && !rules.some(([a, b]) => tag(x).includes(a) || tag(x).includes(b))) || inJ.find(x => !rules.some(([a, b]) => tag(x).includes(a) || tag(x).includes(b)));
      if (cand) { out.set(s.id, j); out.set(cand.id, v.i); done = true; } } if (!done) break; }
  return { out, target, left: studs.filter(s => !out.has(s.id)), viol: viol().map(v => ({ com: v.i, a: v.a, b: v.b, n: v.A.length + v.B.length })) }; }
/* desks inside the room, read row by row the way the kroki is drawn (desk = row * cols + col + 1) */
const ctlBySeatK = (a, b) => String(a.seat || "~").localeCompare(String(b.seat || "~"), undefined, { numeric: true }) || ctlByName(a, b);
function ctlGroupsByGrade(L) { const G = new Map(); for (const s of [...L].sort(ctlBySeatK)) { const g = String(s.grade); if (!G.has(g)) G.set(g, []); G.get(g).push(s); } return [...G.keys()].sort().map(g => [g, G.get(g)]); }
/* ===== the seating engine (one for the distribution plan, the kroki and the reports) =====
   The room is a grid: cols × rows, desk = row * cols + col + 1, column 0 on the right, row 0 at the front.
   1) every column gets an even share of the students (±1); empty desks stay at the back of the columns, never holes in the middle;
   2) every desk gets a grade: «cols» starts from whole-grade columns alternating (first, second, third, first…) as the school draws it,
      «bal» starts mixed; then a seeded local search removes same-grade neighbours — side by side and diagonal count most, front/back counts
      only in the mixed layout (in «cols» a column of one grade is the point);
   3) inside every grade the seat numbers run in ascending order through its desks (column by column from the right, front to back),
      so the seat number never changes and the order stays readable;
   4) the result is scored honestly: how many side/diagonal neighbour pairs are of different grades, and which desks could not be separated. */
function ctlSeatScore(gAt, C, R) { let hs = 0, ht = 0, ds = 0, dt = 0, vs = 0, vt = 0; const bad = new Set(); const g = (r, c) => (r >= 0 && r < R && c >= 0 && c < C) ? gAt[r * C + c] : null;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const a = g(r, c); if (a == null) continue;
    const h = g(r, c + 1); if (h != null) { ht++; if (h === a) { hs++; bad.add(r * C + c + 1); bad.add(r * C + c + 2); } }
    for (const dc of [-1, 1]) { const d = g(r + 1, c + dc); if (d != null) { dt++; if (d === a) { ds++; bad.add(r * C + c + 1); bad.add((r + 1) * C + c + dc + 1); } } }
    const v = g(r + 1, c); if (v != null) { vt++; if (v === a) vs++; } }
  const t = ht + dt; return { h: [hs, ht], d: [ds, dt], v: [vs, vt], pct: t ? Math.round((1 - (hs + ds) / t) * 1000) / 10 : 100, bad: [...bad].sort((a, b) => a - b) }; }
function ctlSeatGrid(L, o) { o = o || {}; const C = Math.max(1, Math.min(12, parseInt(o.cols, 10) || 5)); const n = L.length; const R = Math.max(1, Math.ceil(Math.max(n, +o.cap || 0) / C)); const out = new Map(); if (!n) return { map: out, C, R, score: ctlSeatScore([], C, R) };
  let G = ctlGroupsByGrade(L); if (o.gorder === "desc") G = [...G].reverse(); else if (o.gorder === "rot" && G.length) { const k = (parseInt(o.rot, 10) || 0) % G.length; G = [...G.slice(k), ...G.slice(0, k)]; }
  const k = G.length, cnt = G.map(([, s]) => s.length); const rnd = ctlRand(String(o.seed || "s") + ":" + (o.rot || 0));
  /* 1) column heights: n spread evenly, the extra students in evenly spaced columns */
  const h = Array(C).fill(Math.floor(n / C)); const ex = n % C; for (let j = 0; j < ex; j++) h[Math.min(C - 1, Math.floor((j + .5) * C / ex))]++;
  if (k === 1) { const all = []; for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) all.push([r, c]); const pick = [...all.filter(([, c]) => c % 2 === 0), ...all.filter(([, c]) => c % 2 === 1)].slice(0, n).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    pick.forEach(([r, c], j) => out.set(G[0][1][j].id, r * C + c + 1)); const gk = Array(R * C).fill(null); pick.forEach(([r, c]) => gk[r * C + c] = G[0][0]); return { map: out, C, R, score: ctlSeatScore(gk, C, R) }; }
  const cells = []; for (let c = 0; c < C; c++) for (let r = 0; r < h[c]; r++) cells.push([r, c]);
  /* 2a) the starting picture: columns per grade in proportion, alternating, then filled column by column */
  const kk = cnt.map(x => Math.max(1, Math.round(x / n * C)));
  while (kk.reduce((a, b) => a + b, 0) > C) { let bi = -1; kk.forEach((v, j) => { if (v > 1 && (bi < 0 || cnt[j] / v < cnt[bi] / kk[bi])) bi = j; }); if (bi < 0) break; kk[bi]--; }
  while (kk.reduce((a, b) => a + b, 0) < C) { let bi = 0; cnt.forEach((x, j) => { if (x / kk[j] > cnt[bi] / kk[bi]) bi = j; }); kk[bi]++; }
  /* the columns cycle through the grades in order (first, second, third, first, second…); only if that puts two columns of one grade side by side, the largest remaining different grade is taken */
  let seq = []; { const left = [...kk]; let i = 0; while (seq.length < C && left.some(v => v > 0)) { if (left[i % k] > 0) { seq.push(i % k); left[i % k]--; } i++; } while (seq.length < C) seq.push(0); }
  if (seq.some((g, j) => j && g === seq[j - 1])) { const left = [...kk]; let prev = -1; seq = []; while (seq.length < C) { let bi = -1; left.forEach((v, j) => { if (v > 0 && j !== prev && (bi < 0 || v > left[bi])) bi = j; }); if (bi < 0) bi = left.findIndex(v => v > 0); if (bi < 0) bi = 0; seq.push(bi); left[bi] = Math.max(0, left[bi] - 1); prev = bi; } }
  const rem = [...cnt]; const gAt = Array(R * C).fill(null);
  for (let c = 0; c < C; c++) for (let r = 0; r < h[c]; r++) { let gi = seq[c]; if (!rem[gi]) { const nb = new Set([gAt[r * C + c - 1], gAt[r * C + c + 1]]); gi = rem.map((v, j) => [v, j]).filter(x => x[0] > 0).sort((a, b) => (nb.has(a[1]) - nb.has(b[1])) || b[0] - a[0])[0][1]; } gAt[r * C + c] = gi; rem[gi]--; }
  /* 2b) seeded local search on the grades of occupied desks */
  const W = o.mode === "bal" ? { h: 10, d: 6, vs: 5, vd: 0 } : { h: 10, d: 6, vs: 0, vd: 1.5 };
  const nbr = (i) => { const r = Math.floor(i / C), c = i % C, L2 = []; const add = (rr, cc, w) => { if (rr >= 0 && rr < R && cc >= 0 && cc < C && gAt[rr * C + cc] != null) L2.push([rr * C + cc, w]); };
    add(r, c - 1, "h"); add(r, c + 1, "h"); add(r - 1, c - 1, "d"); add(r - 1, c + 1, "d"); add(r + 1, c - 1, "d"); add(r + 1, c + 1, "d"); add(r - 1, c, "v"); add(r + 1, c, "v"); return L2; };
  const NB = gAt.map((_, i) => gAt[i] == null ? [] : nbr(i)); const local = (i, gv) => NB[i].reduce((a, [j, t]) => { const same = gAt[j] === gv; return a + (t === "v" ? (same ? W.vs : W.vd) : same ? W[t] : 0); }, 0);
  const occ = cells.map(([r, c]) => r * C + c); if (k > 1 && occ.length > 2) { const N = 3000 + occ.length * 300; let T = 4;
    for (let it = 0; it < N; it++) { const a = occ[Math.floor(rnd() * occ.length)], b = occ[Math.floor(rnd() * occ.length)]; const ga = gAt[a], gb = gAt[b]; if (ga === gb) continue;
      const before = local(a, ga) + local(b, gb); gAt[a] = gb; gAt[b] = ga; const after = local(a, gb) + local(b, ga); const dlt = after - before;
      if (dlt > 0 && rnd() >= Math.exp(-dlt / Math.max(.05, T))) { gAt[a] = ga; gAt[b] = gb; } T = 4 * (1 - it / N); } }
  /* 3) seat numbers ascending through each grade's desks (column by column from the right, front to back) */
  const desks = G.map(() => []); for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) { const gi = gAt[r * C + c]; if (gi != null) desks[gi].push(r * C + c + 1); }
  G.forEach(([, s], gi) => s.forEach((st, j) => out.set(st.id, desks[gi][j])));
  const gk = gAt.map(x => x == null ? null : G[x][0]); return { map: out, C, R, score: ctlSeatScore(gk, C, R) }; }
/* «column blocks» — the school's own way (the kroki picture): each grade, in seat-number order, is cut into columns of equal height (±1);
   the columns are dealt to the committees cycling through the grades (first, second, third, first…), so every committee holds whole
   columns of one grade side by side with columns of another grade, and its seat numbers run on from column to column.
   Committee sizes stay even because all columns have (almost) the same height and every committee has the same number of columns. */
function ctlBlockPlan(pool, slots, o) { const k = slots.length; const Cs = slots.map(sl => Math.max(1, Math.min(12, +sl.cols || 5))); const T = Cs.reduce((a, b) => a + b, 0); const N = pool.length;
  let G = ctlGroupsByGrade(pool); if (o.gorder === "desc") G = [...G].reverse(); const kg = G.length; if (!N || !kg) return null;
  const rnd = ctlRand(String(o.seed || "b")); const ord = L => o.mode === "alpha" ? [...L].sort(ctlByName) : o.mode === "random" ? (() => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })() : [...L].sort(ctlBySeatK);
  /* columns per grade in proportion (largest remainder), at least one each */
  const raw = G.map(([, s]) => s.length / N * T); const kk = raw.map(x => Math.max(1, Math.floor(x))); let left = T - kk.reduce((a, b) => a + b, 0);
  const rem = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]); for (let t = 0; left > 0; t++) { kk[rem[t % kg][1]]++; left--; } while (left < 0) { const i = kk.indexOf(Math.max(...kk)); kk[i]--; left++; }
  /* the global sequence of column grades; dealt committee by committee */
  /* smooth weighted round robin: every grade's columns spread evenly over the whole sequence, so every committee gets its fair share */
  const curW = Array(kg).fill(0); const seq = []; for (let t = 0; t < T; t++) { for (let i = 0; i < kg; i++) curW[i] += kk[i]; let bi = 0; for (let i = 1; i < kg; i++) if (curW[i] > curW[bi]) bi = i; seq.push(bi); curW[bi] -= T; }
  const comCols = []; let p = 0; for (let i = 0; i < k; i++) { let L = seq.slice(p, p + Cs[i]); p += Cs[i];
    if (o.gorder !== "rot") { /* inside every committee the columns start with the first grade (or the last, reversed) and cycle, never two of a grade side by side if avoidable */
      const c2 = Array(kg).fill(0); L.forEach(g => c2[g]++); const out = []; let g = 0; while (out.length < L.length) { let pick = -1; for (let t = 0; t < kg; t++) { const x = (g + t) % kg; if (c2[x] > 0 && x !== out[out.length - 1]) { pick = x; break; } } if (pick < 0) pick = c2.findIndex(v => v > 0); out.push(pick); c2[pick]--; g = pick + 1; } L = out; }
    comCols.push(L); }
  /* heights: every column of a grade gets the same share; the grade's extra students go one by one to its columns in the committees that are smallest so far — committee sizes end up within one of each other */
  const hgt = comCols.map(L => L.map(gi => Math.floor(G[gi][1].length / kk[gi]))); const tot = hgt.map(h => h.reduce((a, b) => a + b, 0));
  G.map(([, s2], gi) => [s2.length % kk[gi], gi]).sort((a, b) => b[0] - a[0]).forEach(([ex, gi]) => { for (let e = 0; e < ex; e++) { let bi = -1, bc = -1; comCols.forEach((L, i) => L.forEach((g2, c) => { if (g2 === gi && hgt[i][c] === Math.floor(G[gi][1].length / kk[gi]) && (bi < 0 || tot[i] < tot[bi])) { bi = i; bc = c; } })); if (bi < 0) break; hgt[bi][bc]++; tot[bi]++; } });
  const queues = G.map(([, s]) => ord(s)); const used = G.map(() => 0); const out = new Map(), idx = new Map(), sc = [];
  comCols.forEach((L, i) => { const C = Cs[i]; const hs = hgt[i]; const R = Math.max(1, ...hs); const gk = Array(R * C).fill(null);
    L.forEach((gi, c) => { for (let r = 0; r < hs[c]; r++) { const st = queues[gi].shift(); if (!st) break; out.set(st.id, i); idx.set(st.id, r * C + c + 1); gk[r * C + c] = G[gi][0]; } });
    const s = ctlSeatScore(gk, C, R); sc.push({ pct: s.pct, bad: s.bad.length, cols: C, rows: R, h: s.h, d: s.d }); });
  queues.forEach(q => q.forEach(st => { let best = 0; for (let i = 1; i < k; i++) if ([...out.values()].filter(x => x === i).length < [...out.values()].filter(x => x === best).length) best = i; out.set(st.id, best); idx.set(st.id, 0); }));
  return { out, idx, sc, kk, seq: comCols }; }
const ctlDeskBal = (L, cols, o) => ctlSeatGrid(L, { ...(o || {}), cols, mode: "bal" }).map;
const ctlDeskCols = (L, cols, info, o) => ctlSeatGrid(L, { ...(o || {}), cols, mode: "cols" }).map;
const ctlDeskMap = (L, order, cols, info, o) => order === "cols" || order === "bal" ? ctlSeatGrid(L, { ...(o || {}), cols, mode: order }).map : new Map(ctlDesks(L, order).map((s, i) => [s.id, i + 1]));
/* desks inside a committee: by name, by seat number, or grades alternating (no two neighbours of the same grade where possible) */
function ctlDesks(L, order) { if (order === "alpha") return [...L].sort(ctlByName); if (order === "seat") return [...L].sort((a, b) => String(a.seat || "~").localeCompare(String(b.seat || "~"), undefined, { numeric: true }));
  const G = new Map(); for (const s of [...L].sort((a, b) => String(a.seat || "~").localeCompare(String(b.seat || "~"), undefined, { numeric: true }) || ctlByName(a, b))) { const g = String(s.grade); if (!G.has(g)) G.set(g, []); G.get(g).push(s); }
  const out = []; const keys = [...G.keys()].sort(); let last = null; while (out.length < L.length) { const ks = keys.filter(g => G.get(g).length).sort((a, b) => G.get(b).length - G.get(a).length); const g = ks.find(x => x !== last) || ks[0]; out.push(G.get(g).shift()); last = g; } return out; }
/* the automatic audit: what blocks final approval (crit) and what needs a look (warn) */
function ctlAudit(studs, coms, halls, cfg, master) { const crit = [], warn = []; const add = (L, k, t, ids, extra) => { if (ids.length) L.push({ k, t, n: ids.length, ids: ids.slice(0, 400), ...(extra || {}) }); };
  const act = studs.filter(s => !s.ex); const C = new Map(coms.map(c => [c.id, c])); const H = new Map(halls.map(h => [h.id, h]));
  add(crit, "unassigned", "طلاب غير موزعين على لجان", act.filter(s => !s.com || !C.has(s.com)).map(s => s.id));
  const grp = (L, key) => { const m = new Map(); for (const s of L) { const k = key(s); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(s.id); } return [...m.values()].filter(v => v.length > 1); };
  const dn = grp(studs, s => s.nid && s.nid !== "0" ? s.nid : ""); add(crit, "dupNid", "رقم هوية مكرر لأكثر من طالب", dn.flat(), { groups: dn.slice(0, 60) });
  const dm = grp(studs, s => ctlArKey(s.name) + "|" + s.grade); add(crit, "dupName", "اسم مكرر في الصف نفسه (طالب مكرر محتمل)", dm.flat(), { groups: dm.slice(0, 60) });
  const ds = grp(act, s => s.seat ? String(s.seat) : ""); add(crit, "dupSeat", "رقم جلوس مكرر", ds.flat(), { groups: ds.slice(0, 60) });
  const di = grp(act.filter(s => s.com && +s.idx > 0), s => s.com + "|" + s.idx); add(crit, "dupDesk", "رقم مقعد مكرر داخل لجنة", di.flat(), { groups: di.slice(0, 60) });
  const max = +cfg.maxCom || 0, min = +cfg.minCom || 0; const per = coms.map(c => ({ c, n: act.filter(s => s.com === c.id).length }));
  per.filter(x => !x.c.special && ((max && x.n > max) || (+x.c.cap && x.n > +x.c.cap))).forEach(x => crit.push({ k: "over", t: `اللجنة ${x.c.no} تجاوزت العدد المسموح (${x.n} من ${Math.min(...[max, +x.c.cap].filter(Boolean))})`, n: x.n, com: x.c.id, ids: [] }));
  per.filter(x => x.c.special && +x.c.cap && x.n > +x.c.cap).forEach(x => crit.push({ k: "over", t: `اللجنة الخاصة ${x.c.no} تجاوزت سعتها (${x.n} من ${x.c.cap})`, n: x.n, com: x.c.id, ids: [] }));
  per.filter(x => !x.c.special && min && x.n > 0 && x.n < min).forEach(x => warn.push({ k: "under", t: `اللجنة ${x.c.no} أقل من العدد المستهدف (${x.n} من ${min})`, n: x.n, com: x.c.id, ids: [] }));
  per.filter(x => x.n === 0).forEach(x => warn.push({ k: "empty", t: `اللجنة ${x.c.no} فارغة`, n: 0, com: x.c.id, ids: [] }));
  for (const h of halls.filter(h => h.kind !== "other")) { const n = per.filter(x => x.c.hall === h.id).reduce((a, x) => a + x.n, 0); if (+h.cap && n > +h.cap) crit.push({ k: "hallOver", t: `القاعة «${h.name}» تجاوزت سعتها (${n} من ${h.cap})`, n, hall: h.id, ids: [] }); }
  add(warn, "noHall", "لجان غير مربوطة بقاعة", coms.filter(c => !c.hall || !H.has(c.hall)).map(c => c.id), { coms: true });
  add(warn, "noSeat", "طلاب بلا رقم جلوس", act.filter(s => !s.seat).map(s => s.id)); add(warn, "noDesk", "طلاب موزعون بلا رقم مقعد", act.filter(s => s.com && !(+s.idx > 0)).map(s => s.id));
  add(warn, "badNid", "رقم هوية ناقص أو غير صحيح (يجب 10 أرقام تبدأ بـ1 أو 2)", studs.filter(s => !/^[12]\d{9}$/.test(String(s.nid || ""))).map(s => s.id));
  add(warn, "noCls", "طلاب بلا فصل", studs.filter(s => !s.cls).map(s => s.id)); add(warn, "badName", "اسم ناقص أو فيه علامات غير معتادة", studs.filter(s => String(s.name || "").trim().split(/\s+/).length < 3 || /\s-\s|^-|-$|\d/.test(s.name || "")).map(s => s.id));
  if (master && Array.isArray(master.rows) && master.rows.length) { const M = new Map(master.rows.map(r => [r.nid || "s:" + r.seat, r])); const diff = [];
    for (const s of studs) { const r = M.get(s.nid || "s:" + s.seat); if (!r) continue; const f = ["name", "grade", "cls"].filter(k => String(r[k] || "") !== String(s[k] || "")); if (f.length) diff.push(s.id); }
    add(warn, "master", "طلاب تختلف بياناتهم عن الملف الرئيسي المستورد", diff); const inM = new Set(studs.map(s => s.nid || "s:" + s.seat)); const miss = master.rows.filter(r => !inM.has(r.nid || "s:" + r.seat));
    if (miss.length) crit.push({ k: "masterMissing", t: `${miss.length} طالباً في الملف الرئيسي غير موجودين في النظام`, n: miss.length, ids: [], names: miss.slice(0, 40).map(r => r.name) });
    if (master.rows.length !== studs.length) warn.push({ k: "total", t: `إجمالي الملف الرئيسي ${master.rows.length} وإجمالي النظام ${studs.length} (المستبعدون ${studs.filter(s => s.ex).length})`, n: Math.abs(master.rows.length - studs.length), ids: [] }); }
  return { crit, warn, at: new Date().toISOString() }; }
function ctlHallClean(h, i) { const n = (v, a, z, d) => Math.max(a, Math.min(z, parseInt(v, 10) || d));
  return { name: ctlS(h.name, 60), kind: h.kind === "other" ? "other" : "hall", cap: n(h.cap, 0, 500, 0), floor: ctlS(h.floor, 30) || "الدور الأول", x: n(h.x, 1, 40, 1 + (i || 0) % 8), y: n(h.y, 1, 80, 1 + Math.floor((i || 0) / 8)), w: n(h.w, 1, 20, 2), h: n(h.h, 1, 20, 2), note: ctlS(h.note, 120), no: ctlS(h.no, 10), st: ["corr", "stairs", "wc", "entry", "office", "mosque"].includes(h.st) ? h.st : "" }; }
/* a hall's identity for matching layouts: grade + section ("أولى/3" = "الأول 3" = "صف الأول/3 قاعة") */
function ctlHallKey(name) { const t = nName(String(name || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))); const num = (t.match(/(\d+)(?!.*\d)/) || [])[1];
  const g = /(^|\s|\/)(ال)?(اول|اولي)/.test(t) ? 1 : /(^|\s|\/)(ال)?ثاني/.test(t) ? 2 : /(^|\s|\/)(ال)?ثالث/.test(t) ? 3 : 0; return g && num ? g + "-" + num : ""; }
/*SCARD-BEGIN*/
const SC_LOGO = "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";
const SC_EMB = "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";
const SC_AVATAR = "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";
const SC_STAR = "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";
const SCARD_VER = "175";
const SCARD_R = "/* «بطاقة طالب الأندلس» — one renderer for the guardians' page and the administration:\n   draws the card on a canvas (CR80 portrait, 54 × 85.6 mm), makes the QR, and writes PNG and PDF files. */\n(function(){\n\"use strict\";\nconst W = 1080, H = 1712;\nconst SC_DEF = { tpl:\"royal\", title:\"بطاقة الطالب المدرسية\", dua:\"اللهم علّمني ما ينفعني، وانفعني بما علّمتني، وزدني علماً\", footer:\"إدارة المرحلة المتوسطة\",\n  c1:\"#00327E\", c2:\"#914C93\", bg:\"#F6F8FC\", logoSize:1, logoPos:\"center\", wm:.07, photoMode:\"auto\",\n  byGrade:1, gc:{ \"1\":{ c1:\"#0063AE\", c2:\"#00A3CF\" }, \"2\":{ c1:\"#914C93\", c2:\"#E0605F\" }, \"3\":{ c1:\"#00327E\", c2:\"#00A3CF\" } },\n  f:{ photo:1, name:1, seat:1, grade:1, cls:1, com:1, hall:1, floor:1, dua:1, qr:1 } };\nconst TPL = { royal:\"ملكي (إطار مزخرف)\", classic:\"كلاسيكي (شريط علوي)\", calm:\"هادئ (خلفية ناعمة)\" };\nconst FONT = '\"Cairo\",\"Tajawal\",\"Segoe UI\",Tahoma,Arial,sans-serif';\nconst merge = s => { s = s || {}; const gc = {}; for(const k of new Set([...Object.keys(SC_DEF.gc), ...Object.keys(s.gc || {})])) gc[k] = { ...(SC_DEF.gc[k] || {}), ...((s.gc || {})[k] || {}) }; return { ...SC_DEF, ...s, gc, f:{ ...SC_DEF.f, ...(s.f || {}) } }; };\nconst hex = (c, a) => { c = String(c || \"#000\").replace(\"#\",\"\"); if(c.length === 3) c = c.split(\"\").map(x => x + x).join(\"\"); const n = parseInt(c, 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a == null ? 1 : a})`; };\nconst mix = (c, w, t) => { c = String(c || \"#000\").replace(\"#\",\"\"); const n = parseInt(c, 16) || 0; const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return `rgb(${Math.round(r + (255 - r) * t)},${Math.round(g + (255 - g) * t)},${Math.round(b + (255 - b) * t)})`; };\nconst load = src => new Promise(res => { if(!src) return res(null); const im = new Image(); im.crossOrigin = \"anonymous\"; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });\nlet fontsP = null;\nconst fonts = () => fontsP || (fontsP = (async () => { try{ if(document.fonts){ await Promise.race([Promise.all([\"400\",\"700\",\"800\",\"900\"].map(w => document.fonts.load(`${w} 40px Cairo`, \"بطاقة 1234\"))), new Promise(r => setTimeout(r, 2500))]); } }catch(e){} })());\nlet assetsP = null;\nconst assets = base => assetsP || (assetsP = Promise.all([\"logo.png\",\"star.png\",\"avatar.jpg\"].map(f => load((base || \"/api/card/\") + f))).then(([logo, star, avatar]) => ({ logo, star, avatar })));\n\nfunction rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }\n/* the eight-pointed Andalusian star */\nfunction star8(x, cx, cy, R, fill, stroke, lw){ x.save(); x.beginPath(); for(let k = 0; k < 2; k++){ const a0 = k * Math.PI / 4; x.moveTo(cx + R * Math.cos(a0), cy + R * Math.sin(a0)); for(let i = 1; i <= 4; i++){ const a = a0 + i * Math.PI / 2; x.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); } x.closePath(); }\n  if(fill){ x.fillStyle = fill; x.fill(\"nonzero\"); } if(stroke){ x.strokeStyle = stroke; x.lineWidth = lw || 2; x.stroke(); } x.restore(); }\nfunction txt(x, s, cx, y, size, weight, color, maxW){ x.font = `${weight || 700} ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = \"center\"; x.direction = \"rtl\"; x.textBaseline = \"middle\";\n  let z = size; while(maxW && x.measureText(s).width > maxW && z > size * .62){ z -= 2; x.font = `${weight || 700} ${z}px ${FONT}`; } x.fillText(s, cx, y); return z; }\nfunction wrap(x, s, maxW, size, weight){ x.font = `${weight || 700} ${size}px ${FONT}`; const words = String(s || \"\").split(/\\s+/).filter(Boolean); const L = []; let cur = \"\";\n  for(const w of words){ const t = cur ? cur + \" \" + w : w; if(x.measureText(t).width <= maxW || !cur) cur = t; else { L.push(cur); cur = w; } } if(cur) L.push(cur); return L; }\nfunction cover(x, im, X, Y, w, h){ const r = Math.max(w / im.width, h / im.height); const sw = w / r, sh = h / r; x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, X, Y, w, h); }\n\n/* QR matrix through the platform's QR library (/chess/lib/qrcode.js) */\nlet qrP = null;\nconst qrLib = () => qrP || (qrP = new Promise((res, rej) => { if(window.qrcode) return res(window.qrcode); const s = document.createElement(\"script\"); s.src = \"/chess/lib/qrcode.js\"; s.onload = () => res(window.qrcode); s.onerror = () => { qrP = null; rej(new Error(\"qr\")); }; document.head.appendChild(s); }));\nasync function qrOf(text){ const q = await qrLib(); const qr = q(0, \"M\"); qr.addData(text); qr.make(); const n = qr.getModuleCount(); return { n, dark:(r, c) => qr.isDark(r, c) }; }\nfunction drawQR(x, M, X, Y, S, color){ x.fillStyle = \"#fff\"; rr(x, X, Y, S, S, 18); x.fill(); const q = 2, n = M.n + q * 2, m = (S - 16) / n; x.fillStyle = color;\n  for(let r = 0; r < M.n; r++) for(let c = 0; c < M.n; c++) if(M.dark(r, c)) x.fillRect(Math.floor(X + 8 + (c + q) * m), Math.floor(Y + 8 + (r + q) * m), Math.ceil(m), Math.ceil(m)); }\n\n/* d: {name, seat, grade, cls, floor, photo(Image), qr(matrix)}; st: settings; A: {logo, star, avatar} */\nfunction draw(cv, d, st, A){ st = merge(st); const F = st.f; cv.width = W; cv.height = H; const x = cv.getContext(\"2d\"); const gcol = st.byGrade && st.gc && st.gc[String(d.gid || \"\")]; const c1 = (gcol && gcol.c1) || st.c1, c2 = (gcol && gcol.c2) || st.c2;\n  x.clearRect(0, 0, W, H); x.save(); rr(x, 0, 0, W, H, 54); x.clip();\n  /* background */\n  if(st.tpl === \"calm\"){ const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, mix(c2, 0, .9)); g.addColorStop(.5, st.bg); g.addColorStop(1, mix(c1, 0, .9)); x.fillStyle = g; x.fillRect(0, 0, W, H); }\n  else { x.fillStyle = st.tpl === \"classic\" ? \"#fff\" : st.bg; x.fillRect(0, 0, W, H); }\n  if(st.tpl === \"royal\"){ x.save(); x.globalAlpha = .045; for(let r = 0; r < 14; r++) for(let c = 0; c < 9; c++) star8(x, 60 + c * 120 + (r % 2) * 60, 60 + r * 124, 26, null, c1, 3); x.restore(); }\n  /* watermark: the emblem, faint, in the middle */\n  if(A.star && st.wm > 0){ x.save(); x.globalAlpha = Math.min(.25, +st.wm || .07); const ww = 760, hh = ww * A.star.height / A.star.width; x.drawImage(A.star, (W - ww) / 2, H * .5 - hh / 2 + 40, ww, hh); x.restore(); }\n  let y = 64;\n  /* header */\n  if(st.tpl === \"classic\"){ const g = x.createLinearGradient(W, 0, 0, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 150); x.quadraticCurveTo(W / 2, 205, 0, 150); x.closePath(); x.fill();\n    txt(x, st.title, W / 2, 82, 54, 900, \"#fff\", W - 160); y = 214; }\n  if(st.tpl === \"royal\"){ x.save(); x.strokeStyle = c1; x.lineWidth = 7; rr(x, 22, 22, W - 44, H - 44, 40); x.stroke(); x.strokeStyle = c2; x.lineWidth = 2.5; rr(x, 40, 40, W - 80, H - 80, 30); x.stroke(); x.restore();\n    for(const [cx, cy] of [[64, 64], [W - 64, 64], [64, H - 150], [W - 64, H - 150]]) { star8(x, cx, cy, 30, st.bg, c1, 4); star8(x, cx, cy, 12, c2, null); } }\n  if(st.tpl === \"calm\"){ x.save(); x.shadowColor = hex(c1, .14); x.shadowBlur = 40; x.fillStyle = \"rgba(255,255,255,.72)\"; rr(x, 34, 34, W - 68, H - 68, 44); x.fill(); x.restore(); }\n  /* logo */\n  if(A.logo){ const lw = 330 * Math.max(.6, Math.min(1.4, +st.logoSize || 1)), lh = lw * A.logo.height / A.logo.width; const lx = st.logoPos === \"right\" ? W - 90 - lw : st.logoPos === \"left\" ? 90 : (W - lw) / 2; x.drawImage(A.logo, lx, y, lw, lh); y += lh + 26; }\n  if(st.tpl !== \"classic\"){ txt(x, st.title, W / 2, y + 28, 52, 900, c1, W - 180); y += 70; }\n  /* ornament line */\n  x.save(); const g0 = x.createLinearGradient(220, 0, W - 220, 0); g0.addColorStop(0, hex(c2, 0)); g0.addColorStop(.5, c2); g0.addColorStop(1, hex(c2, 0)); x.strokeStyle = g0; x.lineWidth = 3; x.beginPath(); x.moveTo(200, y); x.lineTo(W - 200, y); x.stroke(); x.restore(); star8(x, W / 2, y, 13, c2, null); y += 32;\n  /* photo */\n  if(F.photo){ const pw = 372, ph = 496, px = (W - pw) / 2; const g = x.createLinearGradient(px, y, px + pw, y + ph); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; rr(x, px - 10, y - 10, pw + 20, ph + 20, 40); x.fill();\n    x.fillStyle = \"#fff\"; rr(x, px - 3, y - 3, pw + 6, ph + 6, 34); x.fill(); x.save(); rr(x, px + 2, y + 2, pw - 4, ph - 4, 30); x.clip(); const im = d.photo || A.avatar; if(im) cover(x, im, px + 2, y + 2, pw - 4, ph - 4); else { x.fillStyle = mix(c1, 0, .9); x.fillRect(px, y, pw, ph); } x.restore(); y += ph + 40; }\n  /* name */\n  if(F.name){ const L = wrap(x, d.name || \"\", W - 180, 58, 900).slice(0, 2); L.forEach((l, i) => txt(x, l, W / 2, y + 30 + i * 66, L.length > 1 ? 52 : 58, 900, \"#0f172a\", W - 160)); y += 30 + L.length * 66; }\n  /* seat number */\n  if(F.seat){ const sw = 560, sh = 118, sx = (W - sw) / 2; const g = x.createLinearGradient(sx + sw, 0, sx, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; rr(x, sx, y, sw, sh, 59); x.fill();\n    x.font = `800 30px ${FONT}`; x.fillStyle = \"rgba(255,255,255,.88)\"; x.textAlign = \"right\"; x.direction = \"rtl\"; x.textBaseline = \"middle\"; x.fillText(\"رقم الجلوس\", sx + sw - 44, y + sh / 2);\n    x.font = `900 76px ${FONT}`; x.fillStyle = \"#fff\"; x.textAlign = \"left\"; x.direction = \"ltr\"; x.fillText(String(d.seat || \"—\"), sx + 44, y + sh / 2 + 4); y += sh + 34; }\n  /* grade / class / committee / its place / floor beside the QR: up to three as rows, more as a two-column grid */\n  const info = [F.grade && [\"الصف\", d.grade], F.cls && [\"الفصل\", d.cls], F.com && [\"رقم اللجنة\", d.com, 1], F.hall && [\"مقر اللجنة\", d.hall], F.floor && [\"الدور\", d.floor]].filter(z => z && z[1]);\n  const qrS = F.qr && d.qr ? 236 : 0; const top = y; const iw = W - 160 - (qrS ? qrS + 34 : 0), ix = W - 80 - iw; let infoH = 0;\n  const fit = (v, w, z0, min) => { let z = z0; x.font = `900 ${z}px ${FONT}`; while(x.measureText(String(v)).width > w && z > min){ z -= 2; x.font = `900 ${z}px ${FONT}`; } return z; };\n  if(info.length <= 3){ info.forEach(([k, v, hi], i) => { const by = y + i * 82; x.fillStyle = hi ? mix(c2, 0, .86) : mix(c1, 0, .92); rr(x, ix, by, iw, 68, 20); x.fill(); x.fillStyle = hi ? c2 : c1; rr(x, ix + iw - 10, by + 12, 6, 44, 3); x.fill();\n      x.font = `700 28px ${FONT}`; x.fillStyle = \"#64748b\"; x.textAlign = \"right\"; x.direction = \"rtl\"; x.textBaseline = \"middle\"; x.fillText(k, ix + iw - 32, by + 35);\n      fit(v, iw - 190, 34, 22); x.fillStyle = hi ? c2 : c1; x.direction = \"rtl\"; x.textAlign = \"left\"; x.fillText(String(v), ix + 28, by + 35); }); infoH = info.length * 82; }\n  else { const gap = 12, cw = (iw - gap) / 2, ch = 88; info.forEach(([k, v, hi], i) => { const r = Math.floor(i / 2), cI = i % 2; const last = i === info.length - 1 && info.length % 2 === 1; const w0 = last ? iw : cw; const bx = last ? ix : ix + iw - (cI + 1) * cw - cI * gap, by = y + r * (ch + gap);\n      x.fillStyle = hi ? mix(c2, 0, .86) : mix(c1, 0, .92); rr(x, bx, by, w0, ch, 18); x.fill(); x.fillStyle = hi ? c2 : c1; rr(x, bx + w0 - 9, by + 14, 5, ch - 28, 3); x.fill();\n      x.font = `700 24px ${FONT}`; x.fillStyle = \"#64748b\"; x.textAlign = \"right\"; x.direction = \"rtl\"; x.textBaseline = \"middle\"; x.fillText(k, bx + w0 - 26, by + 26);\n      fit(v, w0 - 48, hi ? 42 : 34, 20); x.fillStyle = hi ? c2 : c1; x.textAlign = \"right\"; x.fillText(String(v), bx + w0 - 26, by + 60); }); infoH = Math.ceil(info.length / 2) * (ch + gap) - gap + 14; }\n  if(qrS){ const qy = top + Math.max(0, (infoH - 14 - qrS - 34) / 2); x.save(); x.shadowColor = hex(c1, .18); x.shadowBlur = 18; x.fillStyle = \"#fff\"; rr(x, 80, qy, qrS, qrS, 18); x.fill(); x.restore(); drawQR(x, d.qr, 80, qy, qrS, c1); txt(x, \"امسح للتحقق\", 80 + qrS / 2, qy + qrS + 20, 24, 700, \"#64748b\"); }\n  y = Math.max(y + infoH, qrS ? top + qrS + 48 : 0) + 12;\n  /* the supplication */\n  const foot = 118;\n  if(F.dua && st.dua){ const L = wrap(x, st.dua, W - 220, 33, 700).slice(0, 3); const room = H - foot - 40 - y; const lh = 46; const yy = y + Math.max(0, (room - L.length * lh) / 2);\n    x.save(); x.globalAlpha = .9; star8(x, 118, yy + (L.length * lh) / 2, 14, c2, null); star8(x, W - 118, yy + (L.length * lh) / 2, 14, c2, null); x.restore();\n    L.forEach((l, i) => txt(x, l, W / 2, yy + lh / 2 + i * lh, 33, 700, c2, W - 240)); }\n  /* footer */\n  const g2 = x.createLinearGradient(W, 0, 0, 0); g2.addColorStop(0, c1); g2.addColorStop(1, c2); x.fillStyle = g2; x.fillRect(0, H - foot, W, foot); x.fillStyle = hex(\"#ffffff\", .25); x.fillRect(0, H - foot, W, 3);\n  txt(x, st.footer, W / 2, H - foot / 2, 40, 800, \"#fff\", W - 160);\n  x.restore(); return cv; }\n\n/* ----- files ----- */\nconst b64u8 = s => { const b = atob(s); const u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };\n/* a small PDF writer: one JPEG per page, page size in points */\nfunction pdf(pages){ const enc = new TextEncoder(); const parts = []; let len = 0; const offs = []; const push = p => { const u = typeof p === \"string\" ? enc.encode(p) : p; parts.push(u); len += u.length; };\n  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\\n`); body(); push(\"\\nendobj\\n\"); };\n  push(\"%PDF-1.4\\n%\\xE2\\xE3\\xCF\\xD3\\n\"); const N = pages.length; const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(\" \");\n  obj(1, () => push(\"<< /Type /Catalog /Pages 2 0 R >>\")); obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${N} >>`));\n  pages.forEach((p, i) => { const pg = 3 + i * 3, ct = pg + 1, im = pg + 2; const jpg = b64u8(p.jpg.split(\",\")[1]); const cs = `q ${p.w} 0 0 ${p.h} 0 0 cm /Im0 Do Q`;\n    obj(pg, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.w} ${p.h}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`));\n    obj(ct, () => { push(`<< /Length ${cs.length} >>\\nstream\\n`); push(cs); push(\"\\nendstream\"); });\n    obj(im, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\\nstream\\n`); push(jpg); push(\"\\nendstream\"); }); });\n  const xref = len; push(`xref\\n0 ${3 + N * 3}\\n0000000000 65535 f \\n`); for(let i = 1; i < 3 + N * 3; i++) push(String(offs[i]).padStart(10, \"0\") + \" 00000 n \\n\");\n  push(`trailer\\n<< /Size ${3 + N * 3} /Root 1 0 R >>\\nstartxref\\n${xref}\\n%%EOF`); return new Blob(parts, { type:\"application/pdf\" }); }\nconst MM = 72 / 25.4;\nfunction cardPdf(cv){ return pdf([{ jpg: cv.toDataURL(\"image/jpeg\", .95), w: +(54 * MM).toFixed(2), h: +(85.6 * MM).toFixed(2), pw: cv.width, ph: cv.height }]); }\n/* many cards: A4 sheets with 9 cards each (3 × 3, real size, cut marks) or one card per page; each card is drawn in turn\n   into one reusable canvas (fill(i, canvas)), so even a whole stage never holds hundreds of images at once */\nasync function sheetsPdf(n, fill, mode, prog){ const pages = []; const tmp = document.createElement(\"canvas\");\n  if(mode === \"one\"){ for(let i = 0; i < n; i++){ await fill(i, tmp); pages.push({ jpg: tmp.toDataURL(\"image/jpeg\", .92), w: +(54 * MM).toFixed(2), h: +(85.6 * MM).toFixed(2), pw: tmp.width, ph: tmp.height }); prog && prog(i + 1, n); } return pdf(pages); }\n  const DPI = 220, px = mm => Math.round(mm / 25.4 * DPI); const PW = px(210), PH = px(297), cw = px(54), ch = px(85.6), gap = px(6); const tw = cw * 3 + gap * 2, th = ch * 3 + gap * 2; const mx = (PW - tw) / 2, my = (PH - th) / 2;\n  const P = document.createElement(\"canvas\"); P.width = PW; P.height = PH; const x = P.getContext(\"2d\");\n  for(let i = 0; i < n; i += 9){ x.fillStyle = \"#fff\"; x.fillRect(0, 0, PW, PH);\n    for(let k = 0; k < 9 && i + k < n; k++){ await fill(i + k, tmp); const c = k % 3, r = Math.floor(k / 3); const X = PW - mx - (c + 1) * cw - c * gap, Y = my + r * (ch + gap); x.drawImage(tmp, X, Y, cw, ch);\n      x.strokeStyle = \"#94a3b8\"; x.lineWidth = 2; const m = px(3); [[X, Y], [X + cw, Y], [X, Y + ch], [X + cw, Y + ch]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a - m, b); x.lineTo(a + m, b); x.moveTo(a, b - m); x.lineTo(a, b + m); x.stroke(); }); prog && prog(i + k + 1, n); }\n    pages.push({ jpg: P.toDataURL(\"image/jpeg\", .9), w: +(210 * MM).toFixed(2), h: +(297 * MM).toFixed(2), pw: PW, ph: PH }); }\n  return pdf(pages); }\nfunction save(blob, name){ const a = document.createElement(\"a\"); a.href = URL.createObjectURL(blob); a.download = name; a.rel = \"noopener\"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }\nconst pngBlob = cv => new Promise(r => cv.toBlob(r, \"image/png\"));\n/* the whole card from the server's data: {card:{...}, set, qr} */\nasync function render(cv, data, base){ await fonts(); const A = await assets(base); const c = data.card || {}; const [photo, qr] = await Promise.all([c.photo ? load(c.photo) : null, data.qr ? qrOf(data.qr).catch(() => null) : null]);\n  return draw(cv, { ...c, photo, qr }, data.set, A); }\nwindow.SCARD = { W, H, SC_DEF, TPL, merge, draw, render, qrOf, fonts, assets, load, pdf, cardPdf, sheetsPdf, save, pngBlob };\n})();\n";
const SCARD_PAGE = "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>بطاقة طالب الأندلس</title><meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"theme-color\" content=\"#00327E\">\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link href=\"https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap\" rel=\"stylesheet\">\n<style>\n:root{--n:#00327E;--b:#0063AE;--p:#914C93;--r:#E0605F;--bg:#f4f6fb;--ink:#0f172a;--mut:#64748b}\n*{box-sizing:border-box}body{margin:0;font-family:Cairo,Tahoma,Arial,sans-serif;background:var(--bg);color:var(--ink);min-height:100vh}\nbody:before{content:\"\";position:fixed;inset:0;background:radial-gradient(circle at 90% 0,rgba(145,76,147,.10),transparent 40%),radial-gradient(circle at 0 100%,rgba(0,99,174,.10),transparent 45%);pointer-events:none}\n.wrap{position:relative;max-width:520px;margin:0 auto;padding:18px 16px 40px}\n.top{display:flex;justify-content:center;padding:6px 0 2px}.top img{height:64px;width:auto}\n.hero{text-align:center;margin:10px 0 16px}.hero h1{margin:0;font-size:22px;color:var(--n);font-weight:900}.hero p{margin:4px 0 0;color:var(--mut);font-size:14px}\n.card{background:#fff;border-radius:22px;padding:18px;box-shadow:0 18px 40px -26px rgba(0,50,126,.45);border:1px solid #e5eaf4}\nlabel{display:block;font-weight:800;font-size:14px;margin:0 0 6px;color:#1e293b}label small{font-weight:600;color:var(--mut)}\n.in{width:100%;font:inherit;font-size:20px;font-weight:800;letter-spacing:1px;text-align:center;padding:12px 14px;border:2px solid #d6deec;border-radius:14px;background:#f9fbff;outline:none;direction:ltr}\n.in:focus{border-color:var(--b);background:#fff}.f{margin-bottom:12px}\n.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;font:inherit;font-weight:800;font-size:16px;border:0;border-radius:14px;padding:13px 16px;cursor:pointer;background:linear-gradient(90deg,var(--n),var(--b) 60%,var(--p));color:#fff}\n.btn.sec{background:#eef3fb;color:var(--n)}.btn.ghost{background:transparent;color:var(--mut);font-weight:700}.btn:disabled{opacity:.6;cursor:wait}\n.row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}\n.msg{margin:10px 0 0;padding:10px 12px;border-radius:12px;font-size:14px;font-weight:700;display:none}.msg.bad{display:block;background:#fef2f2;color:#b91c1c}.msg.ok{display:block;background:#ecfdf5;color:#047857}.msg.info{display:block;background:#eff6ff;color:#1d4ed8}\n.cv{display:block;width:100%;max-width:340px;margin:0 auto 12px;border-radius:18px;box-shadow:0 22px 40px -22px rgba(0,50,126,.55)}\n.note{font-size:12.5px;color:var(--mut);text-align:center;margin:12px 0 0;line-height:1.7}\n.hide{display:none!important}\n.mod{position:fixed;inset:0;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;z-index:9;padding:14px}\n.mb{background:#fff;border-radius:20px;padding:16px;width:100%;max-width:420px}.mb h3{margin:0 0 10px;color:var(--n);font-size:18px}\n.crop{position:relative;width:270px;height:360px;margin:0 auto;border-radius:22px;overflow:hidden;background:#e2e8f0;touch-action:none;cursor:grab;box-shadow:inset 0 0 0 3px var(--b)}\n.crop img{position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;-webkit-user-drag:none;max-width:none}\n.zm{width:100%;margin:12px 0 4px;accent-color:var(--b)}\n.sl{display:grid;gap:6px;max-height:420px;overflow:auto}.sl button{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:start;font:inherit;border:1.5px solid #dbe4f6;background:#f9fbff;border-radius:12px;padding:9px 12px;cursor:pointer}.sl button b{font-size:14.5px}.sl button small{color:var(--mut);font-size:12px;white-space:nowrap}.sl .m{color:var(--mut);font-size:13px;text-align:center;padding:6px}\n.st{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:2px 10px;margin-inline-start:6px}.st.p{background:#fef3c7;color:#92400e}.st.o{background:#dcfce7;color:#166534}\n</style></head><body><div class=\"wrap\">\n<div class=\"top\"><img src=\"/api/card/logoh.png\" alt=\"مدارس الأندلس الأهلية\"></div>\n<div class=\"hero\" id=\"heroP\"><h1>أهلاً بكم في خدمة إصدار بطاقة الطالب</h1><p>المرحلة المتوسطة — مدارس الأندلس الأهلية</p></div>\n<div class=\"hero hide\" id=\"heroS\"><h1>🪪 بطاقات الطلاب</h1><p>للمعلمين والإدارة — المرحلة المتوسطة</p></div>\n<section class=\"card hide\" id=\"login\" style=\"text-align:center\"><h2 style=\"margin:0 0 6px;font-size:18px;color:var(--n)\">🔒 هذه الصفحة للمعلمين والإدارة</h2><p class=\"note\" style=\"margin:0 0 12px\" id=\"loginWhy\">سجّل الدخول بحسابك في المنصة، ثم افتح «🪪 بطاقات الطلاب» من القائمة.</p>\n  <a class=\"btn\" href=\"/#login\" style=\"text-decoration:none\">دخول المعلم</a><a class=\"btn sec\" href=\"/#admin\" style=\"text-decoration:none;margin-top:8px\">دخول الإدارة</a></section>\n\n<section class=\"card hide\" id=\"find\">\n  <div class=\"f\"><label for=\"nid\">رقم هوية الطالب <small>(أو الإقامة)</small></label><input class=\"in\" id=\"nid\" inputmode=\"numeric\" autocomplete=\"off\" maxlength=\"15\" placeholder=\"10 أرقام\"></div>\n  <button class=\"btn\" id=\"go\">🔍 البحث عن البطاقة</button>\n  <div class=\"msg\" id=\"fm\"></div>\n  <button class=\"btn ghost hide\" id=\"again\" style=\"margin-top:6px\">فتح البطاقة المحفوظة على هذا الجهاز</button>\n  <p class=\"note\">للحفاظ على خصوصية الطلاب: لا تظهر البطاقة إلا برقم الهوية الصحيح، وتتوقف الخدمة مؤقتاً بعد محاولات خاطئة متكررة.</p>\n</section>\n\n<section class=\"card hide\" id=\"staff\" style=\"margin-top:12px\">\n  <h2 style=\"margin:0 0 4px;font-size:17px;color:var(--n)\">🔎 بحث المعلمين والإدارة</h2><p class=\"note\" style=\"margin:0 0 10px;text-align:start\" id=\"sWho\">ابحث عن أي طالب بالاسم أو الفصل أو رقم الهوية، وعاين بطاقته ونزّلها.</p>\n  <div class=\"f\"><input class=\"in\" id=\"sQ\" style=\"direction:rtl;font-size:16px;letter-spacing:0\" placeholder=\"اسم الطالب أو رقم الهوية أو رقم الجلوس\" autocomplete=\"off\"></div>\n  <div class=\"f\"><select class=\"in\" id=\"sC\" style=\"direction:rtl;font-size:15px;letter-spacing:0\"><option value=\"\">كل الفصول</option></select></div>\n  <div id=\"sL\" class=\"sl\"></div>\n</section>\n\n<section class=\"card hide\" id=\"res\">\n  <canvas class=\"cv\" id=\"cv\"></canvas>\n  <div style=\"text-align:center;font-weight:800;color:var(--n)\" id=\"who\"></div>\n  <div class=\"msg\" id=\"rm\"></div>\n  <button class=\"btn sec\" id=\"ph\" style=\"margin-top:10px\">📷 إضافة صورة الطالب</button>\n  <div class=\"row\"><button class=\"btn\" id=\"dPng\">⬇️ تنزيل صورة PNG</button><button class=\"btn\" id=\"dPdf\">⬇️ تنزيل PDF</button></div>\n  <button class=\"btn ghost\" id=\"other\" style=\"margin-top:6px\">بحث عن طالب آخر</button>\n  <p class=\"note\">البطاقة تحمل رمز QR للتحقق من صحتها، ولا يظهر عند مسحه إلا بيانات البطاقة.</p>\n</section>\n<input type=\"file\" id=\"file\" accept=\"image/*\" class=\"hide\">\n</div>\n\n<div class=\"mod hide\" id=\"cm\"><div class=\"mb\"><h3>صورة الطالب</h3>\n  <div class=\"crop\" id=\"cb\"><img id=\"ci\" alt=\"\"></div>\n  <input type=\"range\" class=\"zm\" id=\"cz\" min=\"1\" max=\"4\" step=\"0.01\" value=\"1\">\n  <p class=\"note\" style=\"margin:2px 0 10px\">اسحب الصورة لضبط موضعها، واستخدم الشريط للتكبير. يفضّل صورة واضحة للوجه بخلفية فاتحة.</p>\n  <div class=\"row\" style=\"margin-top:0\"><button class=\"btn\" id=\"cOk\">اعتماد الصورة</button><button class=\"btn sec\" id=\"cNew\">اختيار صورة أخرى</button></div>\n  <button class=\"btn ghost\" id=\"cNo\" style=\"margin-top:6px\">إلغاء</button></div></div>\n\n<script src=\"/api/card/r.js?v=__VER__\"></script>\n<script>\n(function(){\nconst $=s=>document.querySelector(s); let cur=null; const MODE=\"__MODE__\"; if(MODE!==\"staff\") $(\"#find\").classList.remove(\"hide\");\nconst LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};\nconst msg=(el,t,k)=>{ el.className=\"msg \"+(t?k||\"bad\":\"\"); el.textContent=t||\"\"; };\nasync function call(p,b){ const r=await fetch(\"/api/card/\"+p,{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify(b||{})}); let j=null; try{ j=await r.json(); }catch(e){} if(!r.ok||!j||j.error){ const e=new Error((j&&j.msg)||\"تعذّر الاتصال، حاول مرة أخرى\"); e.code=j&&j.error; throw e; } return j; }\nconst digits=s=>String(s||\"\").replace(/[٠-٩]/g,d=>\"٠١٢٣٤٥٦٧٨٩\".indexOf(d)).replace(/[۰-۹]/g,d=>\"۰۱۲۳۴۵۶۷۸۹\".indexOf(d)).replace(/\\D/g,\"\");\n[\"#nid\"].forEach(s=>$(s).addEventListener(\"input\",e=>{ const v=digits(e.target.value); if(v!==e.target.value) e.target.value=v; }));\nasync function show(j){ cur=j; if(!j.staff) LS.set(\"scard\",j.tok+\".\"+j.ek); $(\"#staff\").classList.add(\"hide\"); $(\"#ph\").classList.toggle(\"hide\",!!j.staff); $(\"#find\").classList.add(\"hide\"); $(\"#res\").classList.remove(\"hide\"); msg($(\"#rm\"),\"\");\n  await SCARD.render($(\"#cv\"),j); const c=j.card||{}; $(\"#who\").innerHTML=\"\"; $(\"#who\").textContent=c.name||\"\";\n  if(c.photo){ const s=document.createElement(\"span\"); s.className=\"st \"+(c.photoSt===\"pending\"?\"p\":\"o\"); s.textContent=c.photoSt===\"pending\"?\"الصورة بانتظار اعتماد الإدارة\":\"الصورة معتمدة\"; $(\"#who\").appendChild(s); }\n  $(\"#ph\").textContent=c.photo?\"📷 تغيير صورة الطالب\":\"📷 إضافة صورة الطالب\"; window.scrollTo({top:0,behavior:\"smooth\"}); }\n$(\"#go\").onclick=async()=>{ const nid=digits($(\"#nid\").value); if(nid.length<8) return msg($(\"#fm\"),\"أدخل رقم هوية الطالب كاملاً\");\n  $(\"#go\").disabled=true; msg($(\"#fm\"),\"جارٍ البحث…\",\"info\"); try{ await show(await call(\"find\",{nid})); msg($(\"#fm\"),\"\"); }catch(e){ msg($(\"#fm\"),e.message); } finally{ $(\"#go\").disabled=false; } };\n$(\"#nid\").addEventListener(\"keydown\",e=>{ if(e.key===\"Enter\") $(\"#go\").click(); });\n/* teachers and the administration: signed in to the platform on this device */\nconst TOK=LS.get(\"andalusTok\"); let staffOn=false;\nasync function staff(b){ const r=await fetch(\"/api/card/staff\",{method:\"POST\",headers:{\"content-type\":\"application/json\",authorization:\"Bearer \"+TOK},body:JSON.stringify(b||{})}); const j=await r.json().catch(()=>null); if(!r.ok||!j||j.error){ const e=new Error((j&&j.msg)||\"تعذّر الاتصال\"); e.code=j&&j.error; throw e; } return j; }\nconst sList=j=>{ const L=j.list||[]; $(\"#sL\").innerHTML=\"\"; if(!$(\"#sQ\").value.trim()&&!$(\"#sC\").value){ $(\"#sL\").innerHTML='<div class=\"m\">اكتب الاسم أو رقم الهوية، أو اختر فصلاً</div>'; return; } if(!L.length){ $(\"#sL\").innerHTML='<div class=\"m\">لا نتائج</div>'; return; }\n  L.forEach(x=>{ const b=document.createElement(\"button\"); const n=document.createElement(\"b\"); n.textContent=x.name; const m=document.createElement(\"small\"); m.textContent=`${x.grade} • ${x.cls} • ${x.seat}`; b.append(n,m); b.onclick=async()=>{ b.disabled=true; try{ await show(await staff({sid:x.sid})); }catch(e){ msg($(\"#fm\"),e.message); } b.disabled=false; }; $(\"#sL\").appendChild(b); });\n  if(j.more){ const d=document.createElement(\"div\"); d.className=\"m\"; d.textContent=\"تظهر أول 60 نتيجة؛ ضيّق البحث\"; $(\"#sL\").appendChild(d); } };\nlet sT; const sGo=()=>{ clearTimeout(sT); sT=setTimeout(async()=>{ try{ sList(await staff({q:$(\"#sQ\").value.trim(),cls:$(\"#sC\").value})); }catch(e){ $(\"#sL\").innerHTML=\"\"; } },250); };\n/* only on the staff page, and only for a teacher or an administrator signed in with their own account */\nif(MODE===\"staff\"){ $(\"#heroP\").classList.add(\"hide\"); $(\"#heroS\").classList.remove(\"hide\"); document.title=\"بطاقات الطلاب – للمعلمين والإدارة\";\n const need=t=>{ if(t) $(\"#loginWhy\").textContent=t; $(\"#login\").classList.remove(\"hide\"); };\n if(!TOK) need(); else staff({}).then(j=>{ staffOn=true; $(\"#staff\").classList.remove(\"hide\"); j.classes.forEach(c=>{ const o=document.createElement(\"option\"); o.value=c.k; o.textContent=c.l; $(\"#sC\").appendChild(o); }); sList(j); $(\"#sQ\").oninput=sGo; $(\"#sC\").onchange=sGo; }).catch(e=>need(e.code===\"session\"?\"انتهت جلستك؛ سجّل الدخول مرة أخرى بحسابك.\":e.code===\"forbidden\"?\"حسابك ليس حساب معلم أو إدارة.\":\"تعذّر التحقق من الحساب؛ حاول مرة أخرى.\")); }\nconst saved=MODE===\"staff\"?null:(location.hash.match(/k=([A-Za-z0-9]+\\.[A-Za-z0-9]+)/)||[])[1]||LS.get(\"scard\");\nasync function reopen(k){ const [tok,ek]=String(k).split(\".\"); try{ await show(await call(\"open\",{tok,ek})); }catch(e){ LS.del(\"scard\"); $(\"#again\").classList.add(\"hide\"); msg($(\"#fm\"),e.code===\"gone\"?\"أُعيد إصدار هذه البطاقة؛ ابحث مرة أخرى برقم الجلوس.\":e.message); } }\nif(saved){ if(/k=/.test(location.hash)) reopen(saved); else { $(\"#again\").classList.remove(\"hide\"); $(\"#again\").onclick=()=>reopen(saved); } }\n$(\"#other\").onclick=()=>{ const wasStaff=cur&&cur.staff; cur=null; if(!wasStaff) LS.del(\"scard\"); if(staffOn) $(\"#staff\").classList.remove(\"hide\"); history.replaceState(null,\"\",location.pathname); $(\"#res\").classList.add(\"hide\"); $(\"#find\").classList.remove(\"hide\"); if(MODE===\"staff\") $(\"#find\").classList.add(\"hide\"); if(!wasStaff){ $(\"#again\").classList.add(\"hide\"); $(\"#nid\").value=\"\"; $(\"#nid\").focus(); } };\nconst fname=ext=>`بطاقة-${(cur.card.name||\"طالب\").split(\" \").slice(0,2).join(\"-\")}-${cur.card.seat||\"\"}.${ext}`;\nconst dl=kind=>{ if(!cur.staff) call(\"dl\",{tok:cur.tok,ek:cur.ek,kind}).catch(()=>{}); };\n$(\"#dPng\").onclick=async()=>{ SCARD.save(await SCARD.pngBlob($(\"#cv\")),fname(\"png\")); dl(\"png\"); };\n$(\"#dPdf\").onclick=()=>{ SCARD.save(SCARD.cardPdf($(\"#cv\")),fname(\"pdf\")); dl(\"pdf\"); };\n/* photo: pick → position and zoom in a 3:4 frame → upload */\nlet img=null, z=1, ox=0, oy=0, base=1; const FW=270, FH=360;\nconst place=()=>{ const s=base*z; const w=img.naturalWidth*s, h=img.naturalHeight*s; ox=Math.min(0,Math.max(FW-w,ox)); oy=Math.min(0,Math.max(FH-h,oy)); $(\"#ci\").style.transform=`translate(${ox}px,${oy}px) scale(${s})`; };\n$(\"#ph\").onclick=()=>$(\"#file\").click(); $(\"#cNew\").onclick=()=>$(\"#file\").click(); $(\"#cNo\").onclick=()=>$(\"#cm\").classList.add(\"hide\");\n$(\"#file\").onchange=e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=\"\"; if(!f) return; if(!/^image\\//.test(f.type)) return msg($(\"#rm\"),\"اختر ملف صورة\");\n  if(f.size>15e6) return msg($(\"#rm\"),\"حجم الصورة كبير جداً\"); const u=URL.createObjectURL(f); const im=$(\"#ci\"); im.onload=()=>{ img=im; base=Math.max(FW/im.naturalWidth,FH/im.naturalHeight); z=1; $(\"#cz\").value=1; const s=base; ox=(FW-im.naturalWidth*s)/2; oy=(FH-im.naturalHeight*s)/2; place(); $(\"#cm\").classList.remove(\"hide\"); }; im.onerror=()=>msg($(\"#rm\"),\"تعذّر فتح الصورة\"); im.src=u; };\n$(\"#cz\").oninput=e=>{ const nz=+e.target.value; const cx=FW/2, cy=FH/2; const s0=base*z, s1=base*nz; ox=cx-(cx-ox)*s1/s0; oy=cy-(cy-oy)*s1/s0; z=nz; place(); };\nlet drag=null; const cb=$(\"#cb\");\ncb.addEventListener(\"pointerdown\",e=>{ drag={x:e.clientX,y:e.clientY,ox,oy}; cb.setPointerCapture(e.pointerId); });\ncb.addEventListener(\"pointermove\",e=>{ if(!drag) return; ox=drag.ox+e.clientX-drag.x; oy=drag.oy+e.clientY-drag.y; place(); });\ncb.addEventListener(\"pointerup\",()=>drag=null); cb.addEventListener(\"pointercancel\",()=>drag=null);\ncb.addEventListener(\"wheel\",e=>{ e.preventDefault(); const v=Math.min(4,Math.max(1,z*(e.deltaY<0?1.08:.93))); $(\"#cz\").value=v; $(\"#cz\").oninput({target:{value:v}}); },{passive:false});\n$(\"#cOk\").onclick=async()=>{ const s=base*z; const c=document.createElement(\"canvas\"); c.width=600; c.height=800; const x=c.getContext(\"2d\"); x.fillStyle=\"#fff\"; x.fillRect(0,0,600,800); const k=600/FW; x.drawImage(img,-ox/s,-oy/s,FW/s,FH/s,0,0,600,800);\n  const data=c.toDataURL(\"image/jpeg\",.88); $(\"#cOk\").disabled=true; try{ const j=await call(\"photo\",{tok:cur.tok,ek:cur.ek,img:data}); $(\"#cm\").classList.add(\"hide\"); await show(j); msg($(\"#rm\"),j.card.photoSt===\"pending\"?\"✓ رُفعت الصورة، وتظهر في البطاقة الآن، وستعتمدها الإدارة\":\"✓ أُضيفت الصورة إلى البطاقة\",\"ok\"); }catch(e){ msg($(\"#rm\"),e.message); } finally{ $(\"#cOk\").disabled=false; } };\n})();\n</script></body></html>\n";
/* ======================= «بطاقة طالب الأندلس» =======================
   The cards come from the students registered in «أعمال الكنترول» (name, ID, grade, class, seat number, committee → hall → floor);
   nothing is copied: a card record (ctlcard/<student id>) holds only what belongs to the card — its secret tokens, the photo,
   counts, and optional display corrections. Guardians reach a card with the seat number + the last 4 digits of the student's ID;
   wrong attempts are limited per device and per seat. The QR carries only a random token that opens a verification page. */
const SC_DEF = { tpl: "royal", title: "بطاقة الطالب المدرسية", dua: "اللهم علّمني ما ينفعني، وانفعني بما علّمتني، وزدني علماً", footer: "إدارة المرحلة المتوسطة", c1: "#00327E", c2: "#914C93", bg: "#F6F8FC", logoSize: 1, logoPos: "center", wm: .07, photoMode: "auto", byGrade: 1, gc: { "1": { c1: "#0063AE", c2: "#00A3CF" }, "2": { c1: "#914C93", c2: "#E0605F" }, "3": { c1: "#00327E", c2: "#00A3CF" } }, f: { photo: 1, name: 1, seat: 1, grade: 1, cls: 1, com: 1, hall: 1, floor: 1, dua: 1, qr: 1 } };
const SC_FIELDS = ["photo", "name", "seat", "grade", "cls", "com", "hall", "floor", "dua", "qr"];
function scSet(x) { x = x || {}; const col = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : d; const f = {}; SC_FIELDS.forEach(k => f[k] = x.f && k in x.f ? (x.f[k] ? 1 : 0) : SC_DEF.f[k]);
  return { tpl: ["royal", "classic", "calm"].includes(x.tpl) ? x.tpl : SC_DEF.tpl, title: ctlS(x.title ?? SC_DEF.title, 60) || SC_DEF.title, dua: ctlS(x.dua ?? SC_DEF.dua, 160), footer: ctlS(x.footer ?? SC_DEF.footer, 60) || SC_DEF.footer,
    c1: col(x.c1, SC_DEF.c1), c2: col(x.c2, SC_DEF.c2), bg: col(x.bg, SC_DEF.bg), logoSize: Math.max(.6, Math.min(1.4, +x.logoSize || 1)), logoPos: ["center", "right", "left"].includes(x.logoPos) ? x.logoPos : "center",
    wm: Math.max(0, Math.min(.2, x.wm == null ? SC_DEF.wm : +x.wm || 0)), photoMode: x.photoMode === "review" ? "review" : "auto",
    /* a colour for each grade (first, second, third…) — on by default */
    byGrade: x.byGrade == null ? 1 : (x.byGrade ? 1 : 0), gc: Object.fromEntries(["1", "2", "3", "4", "5", "6"].map(g => { const d = SC_DEF.gc[g] || { c1: SC_DEF.c1, c2: SC_DEF.c2 }; const v = (x.gc && x.gc[g]) || {}; return [g, { c1: col(v.c1, d.c1), c2: col(v.c2, d.c2) }]; })), f }; }
const scTok = n => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; const u = crypto.getRandomValues(new Uint8Array(n)); let s = ""; for (const v of u) s += A[v % A.length]; return s; };
const scHash = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sc|" + s)))].slice(0, 10).map(b => b.toString(16).padStart(2, "0")).join("");
async function scCtx(env) { const [cfg0, studs, coms, halls, meta] = await Promise.all([getDoc(env, "ctlcfg/main").catch(() => null), ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlAll(env, "ctlhall"), getDoc(env, "ctlmeta/card").catch(() => null)]);
  const cfg = ctlCfgClean(cfg0); const set = scSet(meta && meta.live); const draft = scSet(meta && (meta.draft || meta.live));
  const info = (s, card) => { const ov = (card && card.ov) || {}; const c = coms.find(x => x.id === s.com); const h = c && halls.find(x => x.id === c.hall);
    return { gid: String(s.grade || ""), name: ov.name || s.name || "", seat: String(s.seat || ""), grade: ov.grade || (cfg.grades.find(g => String(g.id) === String(s.grade)) || {}).name || "", cls: ov.cls || String(s.cls || ""),
      /* the committee: its number, and where it sits (the hall's name, or the place written on the committee) */
      com: ov.com || (c ? (c.special ? "اللجنة الخاصة" : String(c.no || "")) : ""), hall: ov.hall || (h && h.name) || (c && c.place) || "", floor: ov.floor || (h && h.floor) || (c && c.floor) || "" }; };
  return { cfg, studs: studs.filter(s => !s.ex), coms, halls, set, draft, meta: meta || {}, info }; }
const scPublic = (req, X, s, card) => { const o = new URL(req.url).origin; const i = X.info(s, card); return { ok: true, tok: card.tok, ek: card.ek, card: { ...i, photo: card.photo || "", photoSt: card.photo ? card.photoSt || "ok" : "" }, set: X.set, qr: o + "/api/card/v/" + card.tok }; };
const scFail = (msg, code, st) => new Response(JSON.stringify({ error: code || "bad", msg }), { status: st || 400, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const scImg = (b64, type) => new Response(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { headers: { "content-type": type, "cache-control": "public, max-age=604800" } });
const scHtml = h => new Response(h, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" } });
const scEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* attempts: 8 wrong per device in 15 minutes, 5 wrong per seat in 30 minutes, 40 successful look-ups per device in an hour */
async function scLimit(env, key, max, win, add) { const id = "cardrl/" + key; const d = (await getDoc(env, id).catch(() => null)) || {}; const t = Date.now(); const L = (d.t || []).filter(x => t - x < win);
  if (add) { L.push(t); await ctlPut(env, "cardrl", key, { t: L.slice(-60) }); } return L.length >= max; }
async function handleCard(req, env, ctx, p) {
  if (req.method === "GET") {
    if (p === "/api/card" || p === "/api/card/") return scHtml(SCARD_PAGE.replace("__VER__", SCARD_VER).replace("__MODE__", "guardian"));
    if (p === "/api/card/staff") return scHtml(SCARD_PAGE.replace("__VER__", SCARD_VER).replace("__MODE__", "staff"));
    if (p === "/api/card/r.js") return new Response(SCARD_R, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=3600" } });
    if (p === "/api/card/logo.png") return scImg(SC_EMB, "image/png");
    if (p === "/api/card/logoh.png") return scImg(SC_LOGO, "image/png");
    if (p === "/api/card/star.png") return scImg(SC_STAR, "image/png");
    if (p === "/api/card/avatar.jpg") return scImg(SC_AVATAR, "image/jpeg");
    if (p.startsWith("/api/card/v/")) { const tok = p.slice(12).replace(/[^A-Za-z0-9]/g, "").slice(0, 40); const X = await scCtx(env); const cards = await ctlAll(env, "ctlcard"); const card = tok.length >= 20 && cards.find(c => c.tok === tok); const s = card && X.studs.find(x => x.id === card.sid);
      return scHtml(scVerifyHTML(card && s ? { ...X.info(s, card), photo: card.photo && (card.photoSt || "ok") === "ok" ? card.photo : "", at: card.issuedAt, ver: card.ver || 1 } : null, X.set)); }
    return bad("not found", 404); }
  if (req.method !== "POST") return bad("method", 405);
  const b = await req.json().catch(() => ({})); const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "local"; const ipk = "ip_" + await scHash(ip);
  const byTok = async () => { const tok = String(b.tok || ""), ek = String(b.ek || ""); if (tok.length < 20 || ek.length < 16) return null; const card = (await ctlAll(env, "ctlcard")).find(c => c.tok === tok); if (!card) return "gone"; if (card.ek !== ek) return null; return card; };
  /* guardians: the student's ID (or iqama) number, nothing else */
  if (p === "/api/card/find") {
    const nid = String(b.nid || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/\D/g, "").slice(0, 15);
    if (nid.length < 8) return scFail("أدخل رقم هوية الطالب كاملاً");
    if (await scLimit(env, ipk, 8, 15 * 60e3, false)) return scFail("محاولات كثيرة غير صحيحة من هذا الجهاز. حاول بعد 15 دقيقة.", "limit", 429);
    const X = await scCtx(env); const s = X.studs.find(x => String(x.nid || "").replace(/\D/g, "") === nid);
    if (!s) { await scLimit(env, ipk, 8, 15 * 60e3, true); await new Promise(r => setTimeout(r, 450)); return scFail("لم يُعثر على طالب بهذا الرقم. تأكد من رقم الهوية، أو راجع إدارة المرحلة المتوسطة.", "nomatch", 404); }
    if (await scLimit(env, "ok_" + ipk, 40, 60 * 60e3, true)) return scFail("تجاوزت عدد مرات البحث المسموح. حاول لاحقاً.", "limit", 429);
    let card = await getDoc(env, "ctlcard/" + s.id).catch(() => null); const now = new Date().toISOString();
    if (!card || !card.tok) { card = { ...(card || {}), sid: s.id, tok: scTok(24), ek: scTok(20), ver: (card && card.ver) || 1, issuedAt: now }; }
    card.views = (card.views || 0) + 1; card.lastAt = now; await ctlPut(env, "ctlcard", s.id, card); return json(scPublic(req, X, s, card)); }
  /* teachers and the administration (signed in to the platform): search by name, class or ID number, view and download — no editing here */
  if (p === "/api/card/staff") { const u = await who(req, env); if (u.badTok) return scFail("انتهت الجلسة؛ سجّل الدخول في المنصة.", "session", 401); if ((u.level || 0) < 1 || u.fam) return scFail("هذه الخدمة للمعلمين والإدارة.", "forbidden", 403);
    const X = await scCtx(env); const lbl = s => X.info(s, null);
    if (b.sid) { const s = X.studs.find(x => x.id === String(b.sid)); if (!s) return scFail("الطالب غير موجود.", "nomatch", 404); let card = await getDoc(env, "ctlcard/" + s.id).catch(() => null); const now = new Date().toISOString();
      if (!card || !card.tok) { card = { ...(card || {}), sid: s.id, tok: scTok(24), ek: scTok(20), ver: (card && card.ver) || 1, issuedAt: now }; await ctlPut(env, "ctlcard", s.id, card); }
      const out = scPublic(req, X, s, card); delete out.ek; out.staff = true; return json(out); }
    const classes = [...new Set(X.studs.map(s => s.grade + "|" + s.cls))].sort().map(k => { const [g, c] = k.split("|"); return { k, l: ((X.cfg.grades.find(x => String(x.id) === g) || {}).name || g) + " – فصل " + c }; });
    const q = ctlArKey(String(b.q || "")).slice(0, 80), qd = String(b.q || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, ""), cl = String(b.cls || "");
    if (!q && !cl) return json({ ok: true, classes, list: [] });
    const L = X.studs.filter(s => (!cl || s.grade + "|" + s.cls === cl) && (!q || ctlArKey(s.name).includes(q) || (qd.length >= 4 && (String(s.nid || "").includes(qd) || String(s.seat || "") === qd))))
      .sort((a, c) => String(a.seat || "").localeCompare(String(c.seat || ""), undefined, { numeric: true })).slice(0, 60);
    return json({ ok: true, classes, list: L.map(s => { const i = lbl(s); return { sid: s.id, name: i.name, seat: i.seat, grade: i.grade, cls: i.cls }; }), more: L.length === 60 }); }
  if (p === "/api/card/open") { if (await scLimit(env, ipk, 8, 15 * 60e3, false)) return scFail("حاول بعد قليل.", "limit", 429); const card = await byTok(); if (card === "gone") return scFail("أُعيد إصدار هذه البطاقة.", "gone", 404);
    if (!card) { await scLimit(env, ipk, 8, 15 * 60e3, true); return scFail("الرابط غير صالح.", "nomatch", 404); } const X = await scCtx(env); const s = X.studs.find(x => x.id === card.sid); if (!s) return scFail("البطاقة غير متاحة.", "gone", 404); return json(scPublic(req, X, s, card)); }
  if (p === "/api/card/photo") { const card = await byTok(); if (!card || card === "gone") return scFail("انتهت صلاحية الجلسة؛ ابحث عن البطاقة مرة أخرى.", "gone", 403);
    const m = String(b.img || "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/); if (!m || m[1].length > 700000) return scFail("الصورة غير صالحة أو كبيرة جداً.");
    if (await scLimit(env, "ph_" + card.sid, 12, 24 * 3600e3, true)) return scFail("تجاوزت عدد مرات تغيير الصورة اليوم.", "limit", 429);
    const X = await scCtx(env); const s = X.studs.find(x => x.id === card.sid); if (!s) return scFail("البطاقة غير متاحة.", "gone", 404);
    const id = "scp_" + scTok(26); await putAsset(env, id, "image/jpeg", m[1]); const now = new Date().toISOString();
    Object.assign(card, { photo: "/_blob/" + id, photoAt: now, photoBy: "ولي الأمر", photoSt: X.set.photoMode === "review" ? "pending" : "ok" }); await ctlPut(env, "ctlcard", card.sid, card); return json(scPublic(req, X, s, card)); }
  if (p === "/api/card/dl") { const card = await byTok(); if (!card || card === "gone") return json({ ok: true }); card.dl = (card.dl || 0) + 1; card.dlAt = new Date().toISOString(); await ctlPut(env, "ctlcard", card.sid, card); return json({ ok: true }); }
  return bad("not found", 404); }
function scVerifyHTML(c, set) { const ok = !!c; const g = ok && set.byGrade && set.gc && set.gc[c.gid]; const col = (g && g.c1) || set.c1 || "#00327E", col2 = (g && g.c2) || set.c2 || "#914C93";
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>التحقق من بطاقة الطالب</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet"><style>body{margin:0;font-family:Cairo,Tahoma,sans-serif;background:#f4f6fb;color:#0f172a}.w{max-width:440px;margin:0 auto;padding:20px 16px}.lg{display:block;height:58px;margin:4px auto 14px}
.k{background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 18px 40px -26px rgba(0,50,126,.45);border:1px solid #e5eaf4}.h{background:linear-gradient(90deg,${col},${col2});color:#fff;text-align:center;padding:14px;font-weight:900;font-size:19px}.h.no{background:#b91c1c}
.b{padding:18px;text-align:center}.ph{width:150px;height:200px;object-fit:cover;border-radius:18px;border:4px solid #fff;box-shadow:0 0 0 3px ${col};margin-bottom:10px}.n{font-size:21px;font-weight:900;margin:4px 0 12px}
.g{display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center}.g div{background:#f1f5fb;border-radius:12px;padding:8px}.g small{display:block;color:#64748b;font-size:12px}.g b{color:${col}}.f{color:#64748b;font-size:12.5px;margin-top:12px}</style></head><body><div class="w">
<img class="lg" src="/api/card/logoh.png" alt="مدارس الأندلس الأهلية"><div class="k">${ok ? `<div class="h">✓ بطاقة طالب صالحة</div><div class="b">${c.photo ? `<img class="ph" src="${scEsc(c.photo)}" alt="">` : ""}<div class="n">${scEsc(c.name)}</div>
<div class="g"><div><small>الصف</small><b>${scEsc(c.grade || "—")}</b></div><div><small>الفصل</small><b>${scEsc(c.cls || "—")}</b></div><div><small>رقم الجلوس</small><b>${scEsc(c.seat || "—")}</b></div><div><small>الإصدار</small><b>${scEsc(String(c.at || "").slice(0, 10))}${c.ver > 1 ? ` (${c.ver})` : ""}</b></div></div>
<div class="f">${scEsc(set.footer || "إدارة المرحلة المتوسطة")} — مدارس الأندلس الأهلية</div></div>` : `<div class="h no">✗ بطاقة غير صالحة</div><div class="b">لم يُعثر على هذه البطاقة، أو أُعيد إصدارها بعد طباعتها. للتحقق راجع إدارة المرحلة المتوسطة.</div>`}</div></div></body></html>`; }
/* administration: everything about the cards, under «أعمال الكنترول» permissions (students) */
async function scAdmin(req, env, b, W, can, now) { const op = String(b.op || "list"); const X = await scCtx(env); const cards = await ctlAll(env, "ctlcard"); const byS = new Map(cards.map(c => [c.sid, c]));
  if (op === "list") { if (!can("students")) return bad("forbidden", 403); return json({ ok: true, cards: cards.map(c => ({ sid: c.sid, tok: c.tok, ek: c.ek, photo: c.photo || "", photoSt: c.photo ? c.photoSt || "ok" : "", photoAt: c.photoAt || "", photoBy: c.photoBy || "", dl: c.dl || 0, adl: c.adl || 0, views: c.views || 0, ver: c.ver || 1, issuedAt: c.issuedAt || "", ov: c.ov || null })), set: { live: X.set, draft: X.draft, pub: X.meta.pubAt || "", by: X.meta.by || "" }, origin: new URL(req.url).origin }); }
  if (!can("students", 2)) return bad("forbidden", 403);
  const stu = sid => X.studs.find(x => x.id === String(sid || "")); const put = (sid, c) => ctlPut(env, "ctlcard", sid, c);
  if (op === "gen") { const want = Array.isArray(b.sids) && b.sids.length ? X.studs.filter(s => b.sids.includes(s.id)) : X.studs; const rows = [];
    for (const s of want) { const c = byS.get(s.id); if (c && c.tok) continue; rows.push({ id: "ctlcard/" + s.id, col: "ctlcard", data: { ...(c || {}), sid: s.id, tok: scTok(24), ek: scTok(20), ver: (c && c.ver) || 1, issuedAt: now, updatedAt: now }, updated_at: now }); }
    for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); await ctlLog(env, W, "بطاقة الطالب", `إنشاء ${rows.length} بطاقة`); return json({ ok: true, n: rows.length }); }
  if (op === "dl") { const ids = (Array.isArray(b.sids) ? b.sids : []).map(String).slice(0, 3000); const rows = ids.map(id => byS.get(id)).filter(Boolean).map(c => ({ id: "ctlcard/" + c.sid, col: "ctlcard", data: { ...c, adl: (c.adl || 0) + 1, adlAt: now, updatedAt: now }, updated_at: now }));
    for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); return json({ ok: true, n: rows.length }); }
  const s = stu(b.sid); if (!s) return bad("student", 404); const c = byS.get(s.id) || { sid: s.id };
  if (op === "reissue") { Object.assign(c, { tok: scTok(24), ek: scTok(20), ver: (c.ver || (c.tok ? 1 : 0)) + 1, issuedAt: now }); await put(s.id, c); await ctlLog(env, W, "بطاقة الطالب", `إعادة إصدار بطاقة ${s.name}`); return json({ ok: true, card: c }); }
  if (op === "edit") { const o = b.ov || {}; const ov = {}; for (const k of ["name", "grade", "cls", "com", "hall", "floor"]) { const v = ctlS(o[k], k === "name" ? 100 : 40); if (v) ov[k] = v; } c.ov = Object.keys(ov).length ? ov : null; if (!c.tok) Object.assign(c, { tok: scTok(24), ek: scTok(20), ver: 1, issuedAt: now });
    await put(s.id, c); await ctlLog(env, W, "بطاقة الطالب", `تعديل بيانات بطاقة ${s.name}`); return json({ ok: true, card: c }); }
  if (op === "photo") { if (b.reset) { Object.assign(c, { photo: "", photoSt: "", photoAt: now, photoBy: W.name }); await put(s.id, c); await ctlLog(env, W, "بطاقة الطالب", `إعادة تعيين صورة ${s.name}`); return json({ ok: true }); }
    const m = String(b.img || "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/); if (!m || m[1].length > 700000) return bad("img"); const id = "scp_" + scTok(26); await putAsset(env, id, "image/jpeg", m[1]);
    Object.assign(c, { photo: "/_blob/" + id, photoSt: "ok", photoAt: now, photoBy: W.name }); if (!c.tok) Object.assign(c, { tok: scTok(24), ek: scTok(20), ver: 1, issuedAt: now }); await put(s.id, c); await ctlLog(env, W, "بطاقة الطالب", `صورة ${s.name}`); return json({ ok: true, card: c }); }
  if (op === "approve") { if (!c.photo) return bad("nophoto"); if (b.ok) c.photoSt = "ok"; else Object.assign(c, { photo: "", photoSt: "", rejAt: now }); await put(s.id, c); await ctlLog(env, W, "بطاقة الطالب", `${b.ok ? "اعتماد" : "رفض"} صورة ${s.name}`); return json({ ok: true }); }
  return bad("op"); }
async function scAdminSet(env, b, W, can, now) { if (!can("students", 3)) return bad("forbidden", 403); const m = (await getDoc(env, "ctlmeta/card").catch(() => null)) || {};
  if (b.draft) m.draft = scSet(b.draft); if (b.publish) { m.live = scSet(b.draft || m.draft || m.live); m.draft = m.live; m.pubAt = now; m.by = W.name; } await ctlPut(env, "ctlmeta", "card", m);
  await ctlLog(env, W, "بطاقة الطالب", b.publish ? "اعتماد تصميم البطاقة وتعميمه" : "حفظ مسودة تصميم البطاقة"); return json({ ok: true }); }

/*SCARD-END*/
async function handleCTL(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401); const W = await ctlWho(env, u); if (!W) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const can = (sec, lv) => (W.perms[sec] || 0) >= (lv || 1); const deny = () => bad("forbidden", 403); const now = new Date().toISOString();
  const gOk = g => !W.grades.length || W.grades.includes(String(g));
  const ctlMeta = async k => (await getDoc(env, "ctlmeta/" + k).catch(() => null)) || {};
  const isLocked = async () => !!(await ctlMeta("lock")).on; const lockedRes = () => json({ error: "locked" }, 423);
  const allGrades = () => !W.grades.length;
  if (p === "/api/ctl/me") return json({ ok: true, name: W.name, role: W.role, roleName: CTL_ROLES[W.role] || "", perms: W.perms, grades: W.grades, coms: W.coms });
  const cfg = ctlCfgClean(await getDoc(env, "ctlcfg/main").catch(() => null));
  if (p === "/api/ctl/scard") return await scAdmin(req, env, b, W, can, now);
  if (p === "/api/ctl/scardset") return await scAdminSet(env, b, W, can, now);
  /* everything this person may see, in one call (the screens compute from it) */
  if (p === "/api/ctl/state") {
    const [sched, studs, coms, route, cor, tasks] = await Promise.all([ctlAll(env, "ctlsched"), can("students") || can("coms") || can("att") || can("papers") || can("inv") ? ctlAll(env, "ctlstu") : [], can("coms") || can("students") || can("att") || can("papers") || can("inv") ? ctlAll(env, "ctlcom") : [], can("route") || can("dash") ? ctlAll(env, "ctlroute") : [], can("cor") || can("dash") ? ctlAll(env, "ctlcor") : [], can("tasks") ? ctlAll(env, "ctltask") : []]);
    const staff = (await sbRows(env, "col", ["accts"], "id,name:data->>name,role:data->>role,status:data->>status")).filter(a => a.status === "active" && STAFF_ROLES.includes(a.role)).map(a => ({ aid: a.id.split("/").pop(), name: a.name, role: PROF_ROLE[a.role] || a.role })).sort((a, c) => String(a.name).localeCompare(String(c.name), "ar"));
    const users = can("users") ? await ctlAll(env, "ctlusr") : [];
    const [obs, att, envs] = await Promise.all([can("inv") || can("att") || can("dash") ? ctlAll(env, "ctlobs") : [], can("att") || can("papers") || can("dash") || can("reports") ? ctlAll(env, "ctlatt") : [], can("papers") || can("dash") || can("reports") ? ctlAll(env, "ctlenv") : []]);
    const [duties, cors, undoL] = await Promise.all([can("inv") || can("dash") ? ctlAll(env, "ctlduty") : [], can("cor") || can("papers") || can("dash") ? ctlAll(env, "ctlcors") : [], can("coms", 2) || can("students", 2) ? sbRows(env, "col", ["ctlundo"], "id,act:data->>act,by:data->>by,at:data->>at") : []]);
    const [halls, dvs, metas] = await Promise.all([can("coms") || can("students") ? ctlAll(env, "ctlhall") : [], can("coms") ? sbRows(env, "col", ["ctldv"], "id,title:data->>title,kind:data->>kind,status:data->>status,mode:data->>mode,seed:data->>seed,at:data->>at,by:data->>by,k:data->>k") : [], ctlAll(env, "ctlmeta")]);
    const meta = Object.fromEntries(metas.map(m => [m.id, m])); const master = meta.master || null; if (master) meta.master = { at: master.at, by: master.by, file: master.file, n: (master.rows || []).length };
    const audit = can("students") || can("coms") ? ctlAudit(studs, coms, halls, cfg, master) : null;
    const S = studs.filter(s => gOk(s.grade)); const counts = { students: studs.length };
    return json({ me: { name: W.name, role: W.role, roleName: CTL_ROLES[W.role], perms: W.perms, grades: W.grades, coms: W.coms }, cfg, sched: sched.filter(s => gOk(s.grade)), studs: S, coms, halls, duties, cors, dutyKinds: CTL_DUTY, undo: undoL.map(x => ({ id: x.id.slice(8), act: x.act, by: x.by, at: x.at })).sort((a, c) => String(c.at).localeCompare(String(a.at))).slice(0, 5), dvs: dvs.map(d => ({ ...d, id: d.id.slice(6) })).sort((a, c) => String(c.at).localeCompare(String(a.at))), meta, audit, studs_all: undefined, route, cor, tasks, staff, users, obs, att, envs, envst: CTL_ENVST, slots: ctlSlots(sched, studs, coms), ai: !!env.ANTHROPIC_API_KEY, counts, now, today: exToday() }); }
  /* settings */
  if (p === "/api/ctl/cfg") { if (!can("setup", 2)) return deny(); const c = ctlCfgClean({ ...cfg, ...(b.cfg || {}) }); await ctlPut(env, "ctlcfg", "main", c); await ctlLog(env, W, "الإعدادات", "تعديل إعدادات الاختبارات"); return json({ ok: true, cfg: c }); }
  /* the exam schedule: no two subjects for one grade at overlapping times */
  if (p === "/api/ctl/sched") { if (!can("setup", 2)) return deny();
    if (b.delMany) { if (!can("setup", 3)) return deny(); const all = (await ctlAll(env, "ctlsched")).filter(x => gOk(x.grade)); const want = b.delMany === "all" ? all : all.filter(x => (Array.isArray(b.delMany) ? b.delMany : []).includes(x.id) || (b.date && x.date === b.date));
      const n = await ctlDelMany(env, "ctlsched", want, W); await ctlLog(env, W, "حذف من الجدول", b.delMany === "all" ? `حذف الجدول كاملاً (${n} جلسة)` : `${n} جلسة`); return json({ ok: true, n }); }
    if (b.del) { const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); const cur = await getDoc(env, "ctlsched/" + id).catch(() => null); if (!cur) return bad("missing", 404); if (!gOk(cur.grade)) return deny(); await ctlDel(env, "ctlsched", id, W); await ctlLog(env, W, "حذف من الجدول", `${cur.subj} – ${cur.date}`); return json({ ok: true }); }
    const x = b.s || {}; const id = x.id ? ctlS(x.id, 40).replace(/[^\w-]/g, "") : ctlId(); const prev = x.id ? await getDoc(env, "ctlsched/" + id).catch(() => null) : null;
    const s = { grade: ctlS(x.grade, 8), subj: ctlS(x.subj, 60), date: ctlS(x.date, 10), from: ctlS(x.from, 5), half: ctlS(x.half, 5), to: ctlS(x.to, 5), type: ["نهائي", "فصلي", "مركزي", "قصير"].includes(x.type) ? x.type : "نهائي", period: Math.max(1, Math.min(4, parseInt(x.period, 10) || 1)), building: ctlS(x.building, 60), note: ctlS(x.note, 200) };
    if (!cfg.grades.some(g => g.id === s.grade) || !s.subj || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) return bad("fields"); if (!gOk(s.grade)) return deny();
    const a = ctlMin(s.from), z = ctlMin(s.to); if (a != null && z != null && z <= a) return bad("time");
    const all = (await ctlAll(env, "ctlsched")).filter(o => o.id !== id && o.grade === s.grade && o.date === s.date);
    const clash = all.find(o => o.subj === s.subj || o.period === s.period && (a == null || ctlMin(o.from) == null) || (a != null && z != null && ctlMin(o.from) != null && ctlMin(o.to) != null && a < ctlMin(o.to) && ctlMin(o.from) < z));
    if (clash) return json({ error: "clash", with: `${clash.subj} (${clash.from || "الفترة " + clash.period}–${clash.to || ""})` }, 409);
    const hist = [...((prev && prev.hist) || []), ...(prev ? [{ by: W.name, at: now, was: { date: prev.date, from: prev.from, to: prev.to, subj: prev.subj } }] : [])].slice(-30);
    await ctlPut(env, "ctlsched", id, { ...s, hist, by: W.name, at: (prev && prev.at) || now }); await ctlLog(env, W, prev ? "تعديل الجدول" : "إضافة للجدول", `${s.subj} – ${cfg.grades.find(g => g.id === s.grade).name} – ${s.date}`); return json({ ok: true, id }); }
  /* students: imported from Excel (not the platform's records); duplicates refused; exclude / pin / move */
  /* ===== مركز التحكم المركزي ===== */
  /* ===== التراجع عن آخر عملية ===== */
  if (p === "/api/ctl/undo") { if (!can("coms", 2) && !can("students", 2)) return deny();
    const L = (await sbRows(env, "col", ["ctlundo"], "id,act:data->>act,by:data->>by,at:data->>at")).map(x => ({ id: x.id.slice(8), act: x.act, by: x.by, at: x.at })).sort((a, c) => String(c.at).localeCompare(String(a.at)));
    if (b.list) return json({ list: L.slice(0, 15) });
    const id = ctlS(b.go, 60).replace(/[^\w-]/g, "") || (L[0] || {}).id; if (!id) return bad("nothing", 404); const U = await getDoc(env, "ctlundo/" + id).catch(() => null); if (!U) return bad("nothing", 404);
    if (await isLocked()) return lockedRes();
    /* refused if any of those records was changed again after this operation (unless confirmed) */
    const cur = new Map((await sbRows(env, "id", U.docs.map(d => d.id), "id,data")).map(r => [r.id, r.data || {}])); const later = U.docs.filter(d => { const c = cur.get(d.id); return c && c.updatedAt && c.updatedAt > U.at; });
    if (later.length && !b.force) return json({ error: "changed", n: later.length }, 409);
    const up = U.docs.filter(d => d.data).map(d => ({ id: d.id, col: d.id.split("/")[0], data: { ...d.data, updatedAt: now }, updated_at: now })); const del = U.docs.filter(d => !d.data).map(d => d.id);
    for (let i = 0; i < up.length; i += 200) await upsert(env, up.slice(i, i + 200)); if (del.length) await sb(env, `/rest/v1/app_docs?id=in.(${del.map(x => '"' + x + '"').join(",")})`, { method: "DELETE" });
    await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("ctlundo/" + id)}`, { method: "DELETE" }); await ctlLog(env, W, "تراجع", `${U.act} (${U.docs.length} سجل) — كانت بواسطة ${U.by}`); return json({ ok: true, act: U.act, n: U.docs.length }); }

  /* ===== المعلمون من المنصة: merged into the invigilators list, settings kept, nobody duplicated ===== */
  if (p === "/api/ctl/teachers") { if (!can("inv", 1) && !can("cor", 1)) return deny(); const T = await ctlTeachersFromPlatform(env);
    if (!b.sync) return json({ list: T });
    if (!can("inv", 2)) return deny(); const P = (await getDoc(env, "ctlobs/pool").catch(() => null)) || { list: [] }; const pool = [...(P.list || [])]; let added = 0, upd = 0;
    for (const t of T.filter(t => /معلم|وكيل|موجه|رائد|مشرف/.test(t.role) || t.subj.length)) { const i = pool.findIndex(x => (t.aid && x.aid === t.aid) || exSameName(x.name, t.name));
      if (i < 0) { pool.push({ name: t.name, aid: t.aid, subj: t.subj.slice(0, 6), cls: t.cls.slice(0, 12), spec: t.spec, periods: t.periods, role: t.role, off: [], max: 0, out: false, src: "platform" }); added++; }
      else { const x = pool[i]; pool[i] = { ...x, aid: x.aid || t.aid, subj: [...new Set([...(t.subj || []), ...(x.subj || [])])].slice(0, 6), cls: t.cls.slice(0, 12), spec: t.spec || x.spec || "", periods: t.periods, role: t.role, src: "platform" }; upd++; } }
    const gone = pool.filter(x => x.src === "platform" && !T.some(t => (t.aid && x.aid === t.aid) || exSameName(x.name, t.name))); gone.forEach(x => x.gone = true);
    await ctlPut(env, "ctlobs", "pool", { list: pool.slice(0, 400), by: W.name }); await ctlLog(env, W, "استيراد المعلمين من المنصة", `جديد ${added}، تحديث ${upd}${gone.length ? `، لم يعودوا في المنصة ${gone.length}` : ""}`); return json({ ok: true, added, upd, gone: gone.length }); }

  /* ===== تكليفات المعلمين البديلة والإضافية (إشراف الأدوار، الحركة، الممرات، الاحتياط، التغطية، أعمال الكنترول…) ===== */
  if (p === "/api/ctl/duty") { if (!can("inv", 2)) return deny(); const [duties, obs] = await Promise.all([ctlAll(env, "ctlduty"), ctlAll(env, "ctlobs")]);
    const busy = (name, slot, skip) => { const k = nName(name); const o = obs.find(x => x.id === slot); const inObs = o && ([...Object.values(o.coms || {}).flat(), ...(o.reserve || [])].some(n => nName(n) === k)); const inDuty = duties.some(d => d.id !== skip && d.slot === slot && nName(d.name) === k && d.status !== "cancel"); return inObs ? "obs" : inDuty ? "duty" : ""; };
    if (b.del) { const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); const d = duties.find(x => x.id === id); if (!d) return bad("missing", 404); await ctlDelMany(env, "ctlduty", [d], W); await ctlLog(env, W, "حذف تكليف", `${d.name}: ${d.label}`); return json({ ok: true }); }
    if (b.auto) { /* the teachers excluded from invigilation get the alternative duties, fairly, one per period at most */
      const pool = ((await getDoc(env, "ctlobs/pool").catch(() => null)) || { list: [] }).list.filter(x => x.out && !x.gone); const kinds = (Array.isArray(b.auto.kinds) && b.auto.kinds.length ? b.auto.kinds : ["floor1", "floor2", "move"]).slice(0, 8);
      const slots = ctlSlots(await ctlAll(env, "ctlsched"), await ctlAll(env, "ctlstu"), await ctlAll(env, "ctlcom")).filter(s => !b.auto.slots || b.auto.slots.includes(s.key)); if (!pool.length) return bad("noExcluded");
      const load = new Map(pool.map(x => [nName(x.name), duties.filter(d => nName(d.name) === nName(x.name)).length])); const rows = []; let short = 0;
      for (const s of slots) for (const kd of kinds) { if (duties.some(d => d.slot === s.key && d.kind === kd && d.status !== "cancel")) continue; const cand = pool.filter(x => !(x.off || []).includes(s.date) && !busy(x.name, s.key) && !rows.some(r => r.data.slot === s.key && nName(r.data.name) === nName(x.name))).sort((a, c) => load.get(nName(a.name)) - load.get(nName(c.name)) || Math.random() - .5);
        const x = cand[0]; if (!x) { short++; continue; } load.set(nName(x.name), load.get(nName(x.name)) + 1); rows.push({ id: "ctlduty/" + ctlId() + rows.length, col: "ctlduty", data: { name: x.name, aid: x.aid || "", kind: kd, label: CTL_DUTY[kd] || kd, slot: s.key, date: s.date, from: s.from, to: s.to, place: "", status: "assigned", reason: x.reason || "", by: W.name, at: now }, updated_at: now }); }
      if (b.dry) return json({ ok: true, n: rows.length, short, plan: rows.map(r => r.data) }); for (let i = 0; i < rows.length; i += 100) await upsert(env, rows.slice(i, i + 100)); await ctlLog(env, W, "توزيع التكليفات البديلة", `${rows.length} تكليف${short ? `، نقص ${short}` : ""}`); return json({ ok: true, n: rows.length, short }); }
    const x = b.d || {}; const id = x.id ? ctlS(x.id, 40).replace(/[^\w-]/g, "") : ctlId(); const prev = duties.find(d => d.id === id);
    const d = { name: ctlS(x.name, 80), aid: ctlS(x.aid, 40), kind: CTL_DUTY[x.kind] ? x.kind : "other", label: ctlS(x.label, 80) || CTL_DUTY[x.kind] || "مهمة", slot: ctlS(x.slot, 30), date: ctlS(x.date, 10), from: ctlS(x.from, 5), to: ctlS(x.to, 5), place: ctlS(x.place, 80), status: ["assigned", "done", "absent", "cancel"].includes(x.status) ? x.status : "assigned", reason: ctlS(x.reason, 200), note: ctlS(x.note, 300), post: ctlS(x.post, 20).replace(/[^\w-]/g, ""), auto: false, by: W.name, at: (prev && prev.at) || now };
    if (["sup", "shift"].includes(d.kind) && d.date && d.status !== "cancel" && d.status !== "absent" && !b.force) { const dup = duties.find(o => o.id !== id && o.date === d.date && ["sup", "shift"].includes(o.kind) && o.status !== "cancel" && o.status !== "absent" && nName(o.name) === nName(d.name)); if (dup) return json({ error: "conflict", where: "day" }, 409); if (obs.some(o => o.id !== "pool" && o.date === d.date && Object.values(o.coms || {}).flat().some(n => nName(n) === nName(d.name)))) return json({ error: "conflict", where: "obs-day" }, 409); }
    if (!d.name) return bad("name"); if (d.slot && d.status !== "cancel") { const c = busy(d.name, d.slot, id); if (c && !b.force) return json({ error: "conflict", where: c }, 409); }
    await ctlPut(env, "ctlduty", id, d); await ctlLog(env, W, prev ? (prev.name !== d.name ? "استبدال مكلَّف" : "تعديل تكليف") : "إضافة تكليف", `${d.name}: ${d.label}${d.date ? " " + d.date : ""}${prev && prev.name !== d.name ? ` (بدلاً من ${prev.name})` : ""}`); return json({ ok: true, id }); }

  /* ===== «جدول الإشراف والمناوبة اليومية للاختبارات»: every exam day, the teachers present and free are spread over the supervision and shift posts, fairly (by the number of times already assigned across ALL tasks); none twice a day, no post left empty while a free teacher exists ===== */
  if (p === "/api/ctl/sup") { if (!can("inv", 2)) return deny();
    const [duties, obs, cors, sched, studs, coms, meta] = await Promise.all([ctlAll(env, "ctlduty"), ctlAll(env, "ctlobs"), ctlAll(env, "ctlcors"), ctlAll(env, "ctlsched"), ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlMeta("sup")]);
    const pool = (((obs.find(o => o.id === "pool") || {}).list) || []).filter(x => !x.gone); const posts = (meta.posts && meta.posts.length ? meta.posts : CTL_POSTS); const slots = ctlSlots(sched, studs, coms); const allDates = [...new Set(slots.map(s => s.date))].sort();
    const a = b.auto || {}; const only = a.grp === "sup" || a.grp === "shift" ? a.grp : ""; const dates = (Array.isArray(a.dates) && a.dates.length ? a.dates : a.date ? [a.date] : allDates).map(x => String(x)).filter(x => allDates.includes(x)); if (!dates.length) return bad("noDates", 404); if (!pool.length) return bad("noPool");
    const present = Array.isArray(a.present) ? new Set(a.present.map(nName)) : null; const isSupK = d => ["sup", "shift"].includes(d.kind) || ["floor1", "floor2", "move", "corridor"].includes(d.kind);
    const PP = posts.filter(x => !only || x.grp === only);
    /* which of the earlier automatic rows are replaced (manual ones, done and absent rows stay) */
    const toDel = a.fill ? [] : duties.filter(d => dates.includes(d.date) && ["sup", "shift"].includes(d.kind) && d.auto && d.status === "assigned" && PP.some(x => x.id === d.post));
    if (b.dry !== true && toDel.length && !a.confirm) return json({ error: "confirm", n: toDel.length }, 409);
    const delSet = new Set(toDel.map(d => d.id)); const left = duties.filter(d => !delSet.has(d.id)); const cnt = ctlCounts(obs.filter(o => o.id !== "pool"), left, cors); const T = n => (cnt.get(nName(n)) || { total: 0 }).total;
    const rot = new Map(); for (const d of left) if (d.post && d.status !== "cancel") rot.set(nName(d.name) + "|" + d.post, (rot.get(nName(d.name) + "|" + d.post) || 0) + 1);
    const rows = [], gaps = []; const now2 = now;
    for (const date of dates) { const day = slots.filter(s => s.date === date); const from = day.map(s => s.from).filter(Boolean).sort()[0] || "", to = day.map(s => s.to).filter(Boolean).sort().slice(-1)[0] || "";
      const kept = left.filter(d => d.date === date && ["sup", "shift"].includes(d.kind) && d.status !== "cancel"); const taken = new Set([...left.filter(d => d.date === date && isSupK(d) && d.status !== "cancel" && d.status !== "absent").map(d => nName(d.name)), ...rows.filter(r => r.data.date === date).map(r => nName(r.data.name))]);
      const inObs = new Set(), inRes = new Set(); for (const o of obs) { if (o.id === "pool" || o.date !== date) continue; Object.values(o.coms || {}).flat().forEach(n => inObs.add(nName(n))); (o.reserve || []).forEach(n => inRes.add(nName(n))); }
      const cand = pool.filter(x => !(x.off || []).includes(date) && (!present || present.has(nName(x.name))) && !taken.has(nName(x.name)) && !inObs.has(nName(x.name)));
      for (const pt of PP) { const have = kept.filter(d => d.post === pt.id && d.status !== "absent").length; for (let k = have; k < pt.need; k++) {
        let best = null, bs = 1e9; for (const x of cand) { const v = T(x.name) + 2 * (rot.get(nName(x.name) + "|" + pt.id) || 0) + (inRes.has(nName(x.name)) ? .5 : 0) + Math.random() * .3; if (v < bs) { bs = v; best = x; } }
        if (!best) { gaps.push({ date, post: pt.id, name: pt.name, grp: pt.grp, need: pt.need, have: have + rows.filter(r => r.data.date === date && r.data.post === pt.id).length }); continue; }
        cand.splice(cand.indexOf(best), 1); const cc = cnt.get(nName(best.name)) || (cnt.set(nName(best.name), { name: best.name, total: 0 }), cnt.get(nName(best.name))); cc.total++; rot.set(nName(best.name) + "|" + pt.id, (rot.get(nName(best.name) + "|" + pt.id) || 0) + 1);
        rows.push({ id: "ctlduty/" + ctlId() + rows.length, col: "ctlduty", data: { name: best.name, aid: best.aid || "", kind: pt.grp, label: pt.name, post: pt.id, slot: "", date, from, to, place: pt.name, status: "assigned", auto: true, reason: best.reason || "", by: W.name, at: now2 }, updated_at: now2 }); } } }
    const short = gaps.reduce((t, g) => t + 1, 0); const present0 = pool.length;
    if (b.dry === true) return json({ ok: true, n: rows.length, replaced: toDel.length, gaps, short, plan: rows.map(r => r.data), teachers: present0 });
    if (toDel.length) await ctlDelMany(env, "ctlduty", toDel, W); for (let i = 0; i < rows.length; i += 100) await upsert(env, rows.slice(i, i + 100));
    await ctlLog(env, W, "توزيع الإشراف والمناوبة", `${dates.length === 1 ? "يوم " + dates[0] : dates.length + " يوم"}: ${rows.length} تكليف${short ? `، مواقع بلا تغطية ${short}` : ""}${toDel.length ? `، استُبدل ${toDel.length}` : ""}`); return json({ ok: true, n: rows.length, gaps, short }); }

  /* ===== لجان التصحيح والرصد والتدقيق لكل مادة: teachers of the subject are its core, the others support, loads balanced ===== */
  /* correction committees, one per exam (subject × grade), as the school draws them:
     مسؤول اللجنة = the teacher who teaches this subject most in this grade (school timetable);
     فريق المصححين = the subject's other teachers; التظليل and التدقيق = one teacher each; المطابقة = two (the head and one more).
     Shading / audit / matching go to the least loaded teachers, never twice on the same day when avoidable. */
  if (p === "/api/ctl/corsubj") { if (!can("cor", 2)) return deny(); const cur = await ctlAll(env, "ctlcors"); const key = (s0, g) => ctlS(nName(s0), 60).replace(/\s+/g, "_").replace(/[^\w؀-ۿ-]/g, "") + (g ? "_g" + String(g).replace(/[^\w]/g, "") : "");
    const R = ["primary", "shade", "audit", "match"];
    if (b.auto) { const pool = ((await getDoc(env, "ctlobs/pool").catch(() => null)) || { list: [] }).list.filter(x => !x.gone); const sched = (await ctlAll(env, "ctlsched")).sort((x, y) => String(x.date).localeCompare(String(y.date)) || String(x.grade).localeCompare(String(y.grade)));
      if (!sched.length) return bad("noSched"); const { M, ALL } = await ctlTeachMap(env); if (!pool.length && !Object.keys(ALL).length) return bad("noPool");
      const out_ = new Set(pool.filter(x => x.outCor).map(x => nName(x.name))); const okP = n => n && !out_.has(nName(n));
      const per = { shade: Math.max(0, Math.min(3, parseInt(b.auto.shade ?? 1, 10))), audit: Math.max(0, Math.min(3, parseInt(b.auto.audit ?? 1, 10))), match: Math.max(0, Math.min(4, parseInt(b.auto.match ?? 2, 10))) }; const headMatch = b.auto.headMatch !== false;
      const teachersOf = k => { const fromTT = Object.entries(ALL[k] || {}).sort((x, y) => y[1] - x[1]).map(x => x[0]); const fromPool = pool.filter(x => (x.subj || []).some(v => ctlSubjK(v) === k) || ctlSubjK(x.spec) === k).map(x => x.name); return [...new Set([...fromTT, ...fromPool.filter(n => !fromTT.some(t => exSameName(t, n)))])]; };
      const load = new Map(); const day = new Map(); const add = (n, d, w) => { load.set(nName(n), (load.get(nName(n)) || 0) + w); if (!day.has(d)) day.set(d, new Set()); day.get(d).add(nName(n)); };
      const out = [], miss = [];
      for (const e of sched) { const id = key(e.subj, e.grade); const prev = cur.find(c => c.id === id); if (prev && prev.manual && !b.auto.all) { out.push({ ...prev, id }); [prev.head, ...R.flatMap(r => prev[r] || [])].filter(Boolean).forEach(n => add(n, e.date, 1)); continue; }
        const k = ctlSubjK(e.subj); const inG = Object.entries((M[k] || {})[String(e.grade)] || {}).sort((x, y) => y[1] - x[1]).map(x => x[0]).filter(okP); const all = teachersOf(k).filter(okP);
        const head = inG[0] || all[0] || ""; if (!head) miss.push(e.subj + " – " + e.grade); const team = all.filter(n => !exSameName(n, head)).slice(0, 5);
        const C = { id, subj: e.subj, grade: String(e.grade), date: e.date, sid: e.id, head, primary: team, auto: true }; const used = new Set([head, ...team].filter(Boolean).map(nName)); if (head) add(head, e.date, 2); team.forEach(n => add(n, e.date, 1));
        const others = pool.map(x => x.name).filter(n => okP(n) && !all.some(t => exSameName(t, n)));
        const pick = n => { const L = others.filter(x => !used.has(nName(x))).sort((x, y) => ((day.get(e.date) || new Set()).has(nName(x)) - (day.get(e.date) || new Set()).has(nName(y))) || (load.get(nName(x)) || 0) - (load.get(nName(y)) || 0) || Math.random() - .5); const r = L.slice(0, n); r.forEach(x => { used.add(nName(x)); add(x, e.date, 1); }); return r; };
        C.shade = pick(per.shade); C.audit = pick(per.audit); C.match = headMatch && head && per.match ? [head, ...pick(per.match - 1)] : pick(per.match); out.push(C); }
      if (b.dry) return json({ ok: true, list: out, noHead: miss, noPrimary: miss });
      const stale = cur.filter(c => !out.some(o => o.id === c.id) && !c.manual); if (stale.length) await ctlDelMany(env, "ctlcors", stale, W);
      await upsert(env, out.map(c => ({ id: "ctlcors/" + c.id, col: "ctlcors", data: { ...c, id: undefined, by: W.name, at: now, updatedAt: now }, updated_at: now }))); await ctlLog(env, W, "تشكيل لجان التصحيح", `${out.length} لجنة (مادة × صف)`); return json({ ok: true, n: out.length, noHead: miss }); }
    if (b.del) { const id = ctlS(b.del, 80); const c = cur.find(x => x.id === id); if (c) await ctlDelMany(env, "ctlcors", [c], W); return json({ ok: true }); }
    const x = b.c || {}; const sj = ctlS(x.subj, 60); if (!sj) return bad("subj"); const g = ctlS(x.grade, 4); const L = v => [...new Set((Array.isArray(v) ? v : []).map(n => ctlS(n, 80)).filter(Boolean))].slice(0, 20);
    const C = { subj: sj, grade: g, date: ctlS(x.date, 10), sid: ctlS(x.sid, 40), head: ctlS(x.head, 80), place: ctlS(x.place, 80), manual: true, ...Object.fromEntries(R.map(r => [r, L(x[r])])) }; await ctlPut(env, "ctlcors", key(sj, g), C); await ctlLog(env, W, "لجنة تصحيح " + sj + (g ? " – " + g : ""), `المسؤول ${C.head || "—"} • المصححون ${C.primary.length}`); return json({ ok: true }); }
  if (p === "/api/ctl/halls") { if (!can("coms", 2)) return deny();
    if (b.seed) { const cur = await ctlAll(env, "ctlhall"); if (cur.length && !b.confirm) return json({ error: "confirm", n: cur.length }, 409);
      const L = (Array.isArray(b.seed) ? b.seed : []).slice(0, 80); await upsert(env, L.map((h, i) => ({ id: "ctlhall/" + ctlId() + i, col: "ctlhall", data: ctlHallClean(h, i), updated_at: now })));
      await ctlLog(env, W, "مخطط القاعات", `إنشاء ${L.length} عنصر من النموذج`); return json({ ok: true, n: L.length }); }
    /* a new school layout over the existing halls: matched halls keep their id (and every committee linked to them), facilities are replaced; preview first, undoable */
    if (b.relayout) { const [cur, coms] = await Promise.all([ctlAll(env, "ctlhall"), ctlAll(env, "ctlcom")]); const L = (Array.isArray(b.relayout) ? b.relayout : []).slice(0, 80).map((h, i) => ({ ...ctlHallClean(h, i), capFix: !!h.capFix }));
      const used = new Set(), keep = [], add = []; for (const h of L) { const k = h.kind === "hall" ? ctlHallKey(h.name) : ""; const m = k ? cur.filter(c => c.kind !== "other" && !used.has(c.id) && ctlHallKey(c.name) === k).sort((a, c) => (coms.some(x => x.hall === c.id) - coms.some(x => x.hall === a.id)) || (/[(]/.test(a.name) - /[(]/.test(c.name)))[0] : null;
        if (m) { used.add(m.id); keep.push({ prev: m, next: { ...m, ...h, capFix: undefined, id: undefined, cap: h.capFix ? h.cap : (+m.cap || h.cap) } }); } else add.push(h); }
      const rest = cur.filter(c => !used.has(c.id)); const linked = rest.filter(c => coms.some(x => x.hall === c.id)); const remove = rest.filter(c => !linked.includes(c));
      const plan = { keep: keep.map(x => ({ from: x.prev.name, to: x.next.name, cap: x.next.cap, coms: coms.filter(c => c.hall === x.prev.id).length })), add: add.map(h => h.name + (h.kind === "hall" ? " (قاعة)" : "")), remove: remove.map(h => h.name), stay: linked.map(h => h.name) };
      if (b.dry) return json({ ok: true, plan });
      const comUp = coms.filter(c => keep.some(x => x.prev.id === c.hall && x.prev.name !== x.next.name)); const newIds = add.map((h, i) => "ctlhall/" + ctlId() + "r" + i);
      const T = new Date().toISOString(); await ctlUndoRec(env, W, "تحديث كروكي المبنى", [...cur.map(h => ({ id: "ctlhall/" + h.id, data: { ...h, id: undefined } })), ...comUp.map(c => ({ id: "ctlcom/" + c.id, data: { ...c, id: undefined } })), ...newIds.map(id => ({ id, data: null }))]);
      await upsert(env, [...keep.map(x => ({ id: "ctlhall/" + x.prev.id, col: "ctlhall", data: { ...x.next, updatedAt: T }, updated_at: T })), ...add.map((h, i) => ({ id: newIds[i], col: "ctlhall", data: { ...h, capFix: undefined, cap: h.cap, updatedAt: T }, updated_at: T })),
        ...comUp.map(c => { const x = keep.find(k => k.prev.id === c.hall); return { id: "ctlcom/" + c.id, col: "ctlcom", data: { ...c, id: undefined, place: x.next.name, updatedAt: T }, updated_at: T }; })]);
      if (remove.length) await ctlDelMany(env, "ctlhall", remove, W); await ctlLog(env, W, "تحديث كروكي المبنى", `${keep.length} قاعة محدثة • ${add.length} جديد • ${remove.length} أزيل${linked.length ? ` • ${linked.length} بقي لارتباطه بلجان` : ""}`); return json({ ok: true, plan }); }
    if (b.del) { const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); const C = (await ctlAll(env, "ctlcom")).filter(c => c.hall === id); if (C.length && !b.force) return json({ error: "hasComs", n: C.length }, 409);
      for (const c of C) await ctlPut(env, "ctlcom", c.id, { ...c, hall: "" }); await ctlDel(env, "ctlhall", id, W); await ctlLog(env, W, "حذف قاعة", id); return json({ ok: true }); }
    if (b.link) { if (await isLocked()) return lockedRes(); const cid = ctlS(b.link.com, 40).replace(/[^\w-]/g, ""), hid = ctlS(b.link.hall, 40).replace(/[^\w-]/g, ""); const C = await getDoc(env, "ctlcom/" + cid).catch(() => null); if (!C) return bad("com", 404);
      const H = hid ? await getDoc(env, "ctlhall/" + hid).catch(() => null) : null; if (hid && !H) return bad("hall", 404); const before = { hall: C.hall || "", place: C.place || "" };
      await ctlPut(env, "ctlcom", cid, { ...C, hall: hid, place: H ? H.name : C.place }); await ctlLog(env, W, "نقل لجنة إلى قاعة", `لجنة ${C.no} ← ${H ? H.name : "بلا قاعة"}`, { before, after: { hall: hid, place: H ? H.name : "" } }); return json({ ok: true }); }
    const x = b.h || {}; const id = x.id ? ctlS(x.id, 40).replace(/[^\w-]/g, "") : ctlId(); const prev = x.id ? await getDoc(env, "ctlhall/" + id).catch(() => null) : null; const h = ctlHallClean({ ...(prev || {}), ...x });
    if (!h.name) return bad("name"); await ctlPut(env, "ctlhall", id, h);
    if (prev && prev.name !== h.name) { for (const c of (await ctlAll(env, "ctlcom")).filter(c => c.hall === id)) await ctlPut(env, "ctlcom", c.id, { ...c, place: h.name }); }
    await ctlLog(env, W, prev ? "تعديل قاعة" : "إضافة قاعة", h.name, prev ? { before: { name: prev.name, cap: prev.cap }, after: { name: h.name, cap: h.cap } } : undefined); return json({ ok: true, id }); }

  /* التوزيع الذكي: a draft first (saved as a version), never applied directly */
  if (p === "/api/ctl/plan") { if (!can("coms", 2) || !can("students", 2) || !allGrades()) return deny();
    const [studs, coms] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom")]); const act = studs.filter(s => !s.ex);
    const mode = ["balanced", "alpha", "seat", "random", "grade"].includes(b.mode) ? b.mode : "balanced"; const policy = ["mix", "grade", "none"].includes(b.policy) ? b.policy : (mode === "balanced" ? "mix" : "none");
    const min = Math.max(1, Math.min(200, parseInt(b.min, 10) || cfg.minCom || 20)), max = Math.max(min, Math.min(300, parseInt(b.max, 10) || cfg.maxCom || 30));
    const special = new Set(coms.filter(c => c.special).map(c => c.id)); const regular = coms.filter(c => !c.special).sort((a, c) => (+a.no || 0) - (+c.no || 0));
    const inSpecial = act.filter(s => special.has(s.com)); const pinned = act.filter(s => !special.has(s.com) && s.pin && regular.some(c => c.id === s.pin));
    const pool = act.filter(s => !special.has(s.com) && !pinned.includes(s)); const N = pool.length + pinned.length;
    const sug = ctlSuggest(N, min, max, regular.length); let k = Math.max(1, Math.min(150, parseInt(b.n, 10) || sug.best));
    let next = Math.max(0, ...coms.map(c => parseInt(c.no, 10) || 0)); let slots;
    if (b.byHalls) { /* one committee per hall of the kroki, its size fitted to that hall's capacity */
      const fl = f => { const i = ["الأرضي", "الأول", "الثاني", "الثالث", "الرابع"].findIndex(w => String(f).includes(w)); return i < 0 ? 9 : i; }; const hk = h => ctlHallKey(h.name) || "9-" + h.name;
      const HL = (await ctlAll(env, "ctlhall")).filter(h => h.kind !== "other" && +h.cap > 0).sort((a, c) => hk(a).localeCompare(hk(c), undefined, { numeric: true }) || fl(a.floor) - fl(c.floor));
      if (!HL.length) return json({ error: "noHalls" }, 409); const capT = HL.reduce((a, h) => a + +h.cap, 0); if (capT < N) return json({ error: "capShort", cap: capT, N }, 409);
      const usedC = new Set(); slots = HL.map(h => { const c = regular.find(x => x.hall === h.id && !usedC.has(x.id)); if (c) { usedC.add(c.id); return { key: c.id, no: c.no, cap: +h.cap, hall: h.id, hallName: h.name }; } return { key: "new:" + (++next), no: String(next), cap: +h.cap, isNew: true, hall: h.id, hallName: h.name }; });
      k = slots.length; }
    else slots = Array.from({ length: k }, (_, i) => regular[i] ? { key: regular[i].id, no: regular[i].no, cap: +regular[i].cap || 0 } : { key: "new:" + (++next), no: String(next), cap: max, isNew: true });
    slots.forEach(sl => { sl.fixed = pinned.filter(s => s.pin === sl.key).length; }); const lost = pinned.filter(s => !slots.some(sl => sl.key === s.pin));
    const seed = mode === "random" ? ctlS(b.seed, 40) || Date.now().toString(36) : ""; const apart = (Array.isArray(b.apart) ? b.apart : []).slice(0, 40).map(r => ({ a: ctlS(r.a, 60), b: ctlS(r.b, 60), why: ctlS(r.why, 120) })).filter(r => r.a && r.b);
    const deskOrder = ["alpha", "seat", "mix", "cols", "bal"].includes(b.desk) ? b.desk : "cols"; const gorder = ["asc", "desc", "rot"].includes(b.gorder) ? b.gorder : "asc"; const dseed = String(b.dseed || seed || now);
    /* the school's column blocks for the balanced and seat-number distributions, when nothing else binds them (no pinned students, no «keep apart» rules, no fitting to hall capacity); alphabetical, random and by-class keep their own order */
    const BP = deskOrder === "cols" && (mode === "balanced" || mode === "seat") && !b.byHalls && !apart.length && !pinned.length && b.blocks !== false ? ctlBlockPlan(pool, slots.map(sl => ({ ...sl, cols: (regular.find(c => c.id === sl.key) || {}).cols || 5 })), { mode, seed: seed || dseed, gorder }) : null;
    const R = BP ? { out: BP.out, viol: [] } : ctlPlanRun([...pool, ...lost], slots, { mode, policy, seed, apart, caps: b.byHalls ? slots.map(s => s.cap) : null });
    const map = {};
    const per = slots.map((sl, i) => { const L = [...[...pool, ...lost].filter(s => R.out.get(s.id) === i), ...pinned.filter(s => s.pin === sl.key)]; const cm = regular.find(c => c.id === sl.key) || {}; const cols = cm.cols || 5;
      let sc = null, dm; if (BP) { dm = new Map(L.map(s => [s.id, BP.idx.get(s.id)])); sc = BP.sc[i]; } else if (deskOrder === "cols" || deskOrder === "bal") { const g = ctlSeatGrid(L, { cols, cap: +sl.cap || +cm.cap || 0, mode: deskOrder, seed: dseed + ":" + sl.no, gorder, rot: i }); dm = g.map; sc = { pct: g.score.pct, bad: g.score.bad.length, cols: g.C, rows: g.R, h: g.score.h, d: g.score.d }; } else dm = ctlDeskMap(L, deskOrder, cols);
      L.forEach(s => map[s.id] = [sl.key, dm.get(s.id)]);
      const byG = {}; L.forEach(s => byG[s.grade] = (byG[s.grade] || 0) + 1); const al = [...L].sort(ctlByName); return { key: sl.key, no: sl.no, n: L.length, byG, cap: sl.cap, cols, sc, isNew: !!sl.isNew, hall: sl.hallName || "", first: al[0] ? al[0].name : "", last: al.length ? al[al.length - 1].name : "" }; });
    const scs = per.filter(p => p.sc); const sep = scs.length ? (() => { const t = scs.reduce((a, p) => a + p.sc.h[1] + p.sc.d[1], 0), bd = scs.reduce((a, p) => a + p.sc.h[0] + p.sc.d[0], 0); return t ? Math.round((1 - bd / t) * 1000) / 10 : 100; })() : null;
    for (const c of coms.filter(c => c.special)) ctlDesks(inSpecial.filter(s => s.com === c.id), deskOrder === "cols" ? "mix" : deskOrder).forEach((s, j) => map[s.id] = [c.id, +s.idx || j + 1]);
    const moved = act.filter(s => map[s.id] && s.com && map[s.id][0] !== s.com).length; const extra = regular.slice(k).filter(c => act.some(s => s.com === c.id && !map[s.id])).map(c => c.no);
    const stats = { blocks: !!BP, sep, gorder, byHalls: !!b.byHalls, N: act.length, k, per, moved, newly: act.filter(s => !s.com && map[s.id]).length, special: inSpecial.length, left: act.filter(s => !map[s.id]).length, viol: R.viol, sug, min, max, emptyAfter: regular.slice(k).map(c => c.no) };
    const id = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + "_" + ctlId().slice(-4);
    let title = ctlS(b.title, 80) || ({ balanced: "توزيع متوازن", alpha: "توزيع أبجدي", seat: "حسب أرقام الجلوس", random: "قرعة عشوائية", grade: "حسب الصف والفصل" }[mode] + (seed ? ` (بذرة ${seed})` : "")); if (b.byHalls && !b.title) title += " – موائم لسعة القاعات";
    const hallOf = b.byHalls ? Object.fromEntries(slots.map(s => [s.key, s.hall])) : undefined; await ctlPut(env, "ctldv", id, { hallOf, title, kind: "plan", status: "draft", mode, policy, seed, desk: deskOrder, apart, min, max, k, map, stats, by: W.name, at: now });
    await ctlLog(env, W, "معاينة توزيع", `${title}: ${act.length} طالب على ${k} لجنة`); return json({ ok: true, id, title, stats, extra, map }); }

  if (p === "/api/ctl/dv") { if (!can("coms", 1)) return deny();
    if (b.get) { const d = await getDoc(env, "ctldv/" + ctlS(b.get, 40).replace(/[^\w-]/g, "")).catch(() => null); return d ? json({ v: d }) : bad("version", 404); }
    if (!can("coms", 2) || !can("students", 2) || !allGrades()) return deny();
    if (b.snap) { const st = (await ctlAll(env, "ctlstu")).filter(s => !s.ex); const map = {}; st.forEach(s => { if (s.com) map[s.id] = [s.com, +s.idx || 0]; }); const id = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + "_" + ctlId().slice(-4);
      await ctlPut(env, "ctldv", id, { title: ctlS(b.title, 80) || "نسخة محفوظة من التوزيع الحالي", kind: "snap", status: "saved", map, stats: { N: st.length }, by: W.name, at: now }); await ctlLog(env, W, "حفظ نسخة من التوزيع", ctlS(b.title, 80)); return json({ ok: true, id }); }
    if (b.del) { const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); const d = await getDoc(env, "ctldv/" + id).catch(() => null); if (!d) return bad("version", 404); if (d.status === "applied") return json({ error: "applied" }, 409); await ctlDel(env, "ctldv", id, W); await ctlLog(env, W, "حذف نسخة توزيع", d.title); return json({ ok: true }); }
    if (b.approve) { if (await isLocked()) return lockedRes(); const id = ctlS(b.approve, 40).replace(/[^\w-]/g, ""); const V = await getDoc(env, "ctldv/" + id).catch(() => null); if (!V || !V.map) return bad("version", 404);
      const [studs, coms, halls, master] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlAll(env, "ctlhall"), ctlMeta("master")]);
      /* committees the plan needs and that do not exist yet */
      const newKeys = [...new Set(Object.values(V.map).map(v => v[0]).filter(k => String(k).startsWith("new:")))]; const made = {}; const newRows = [];
      for (const k of newKeys) { const no = k.slice(4); const ex = coms.find(c => String(c.no) === no); if (ex) { made[k] = ex.id; continue; } const cid = ctlId() + no; made[k] = cid; const hl = V.hallOf && V.hallOf[k] ? halls.find(h => h.id === V.hallOf[k]) : null; const c = { no, name: "لجنة " + no, place: hl ? hl.name : "", building: "", cap: hl ? +hl.cap : (+V.max || 30), cols: 5, chief: "", hall: hl ? hl.id : "", at: now }; coms.push({ id: cid, ...c }); newRows.push({ id: "ctlcom/" + cid, col: "ctlcom", data: c, updated_at: now }); }
      const planned = studs.map(s => { const m = V.map[s.id]; if (s.ex || !m) return V.kind === "snap" ? { ...s, com: "", idx: 0 } : s; const com = made[m[0]] || m[0]; return { ...s, com: coms.some(c => c.id === com) ? com : "", idx: m[1] || 0 }; });
      const A = ctlAudit(planned, coms, halls, cfg, master); const crit = A.crit.filter(x => !["masterMissing"].includes(x.k));
      if (crit.length && !ctlS(b.reason, 300)) return json({ error: "crit", audit: { crit, warn: A.warn } }, 409);
      if (!b.confirm) return json({ error: "confirm", audit: { crit, warn: A.warn }, moved: planned.filter((s, i) => s.com !== studs[i].com).length }, 409);
      /* the distribution in force is kept as a version before anything changes */
      const bmap = {}; studs.filter(s => !s.ex && s.com).forEach(s => bmap[s.id] = [s.com, +s.idx || 0]); const bid = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + "_bk" + ctlId().slice(-3);
      await ctlPut(env, "ctldv", bid, { title: "نسخة تلقائية قبل اعتماد «" + V.title + "»", kind: "snap", status: "backup", map: bmap, stats: { N: studs.filter(s => !s.ex).length }, by: W.name, at: now });
      if (newRows.length) await upsert(env, newRows);
      const rows = []; planned.forEach((s, i) => { const o = studs[i]; if (s.com === o.com && +s.idx === +o.idx) return; const hist = [...(o.hist || []), { at: now, by: W.name, from: o.com || "", to: s.com || "", why: "توزيع: " + V.title }].slice(-12);
        const d = { ...s, id: undefined, hist, origCom: o.origCom || o.com || s.com, distAt: now, updatedAt: now }; rows.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: d, updated_at: now }); });
      for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200));
      const all = await ctlAll(env, "ctldv"); const ups = all.filter(d => d.status === "applied" && d.id !== id).map(d => ({ id: "ctldv/" + d.id, col: "ctldv", data: { ...d, id: undefined, status: "old" }, updated_at: now }));
      ups.push({ id: "ctldv/" + id, col: "ctldv", data: { ...V, status: "applied", appliedAt: now, appliedBy: W.name, exception: ctlS(b.reason, 300) || undefined }, updated_at: now }); await upsert(env, ups);
      await ctlPut(env, "ctlmeta", "dist", { active: id, title: V.title, at: now, by: W.name });
      if (V.min && V.max && (cfg.minCom !== V.min || cfg.maxCom !== V.max)) await ctlPut(env, "ctlcfg", "main", { ...cfg, minCom: V.min, maxCom: V.max });
      await ctlLog(env, W, "اعتماد توزيع", `${V.title}: نُقل ${rows.length} طالب${newRows.length ? `، أُنشئت ${newRows.length} لجان` : ""}${b.reason ? ` — استثناء: ${ctlS(b.reason, 200)}` : ""}`, { before: { version: bid }, after: { version: id } }); return json({ ok: true, changed: rows.length, backup: bid }); }
    return bad("op"); }

  /* إعادة الموازنة after moves: the smallest number of students from the fullest committees to the emptiest */
  if (p === "/api/ctl/rebalance") { if (!can("coms", 2) || !allGrades()) return deny(); if (!b.dry && await isLocked()) return lockedRes();
    const [studs, coms] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom")]); const reg = coms.filter(c => !c.special); const act = studs.filter(s => !s.ex && reg.some(c => c.id === s.com));
    const cnt = new Map(reg.map(c => [c.id, act.filter(s => s.com === c.id).length])); const moves = []; const where = new Map(act.map(s => [s.id, s.com]));
    for (let g = 0; g < 500; g++) { const L = [...cnt.entries()].sort((a, c) => c[1] - a[1]); const [hi, nh] = L[0] || [], [lo, nl] = L[L.length - 1] || []; if (!hi || nh - nl <= 1) break;
      const inLo = act.filter(s => where.get(s.id) === lo); const gc = g2 => inLo.filter(s => s.grade === g2).length; const cand = act.filter(s => where.get(s.id) === hi && !s.pin).sort((a, c) => gc(a.grade) - gc(c.grade) || (+c.idx || 0) - (+a.idx || 0))[0]; if (!cand) break;
      where.set(cand.id, lo); cnt.set(hi, nh - 1); cnt.set(lo, nl + 1); moves.push({ id: cand.id, name: cand.name, from: hi, to: lo }); }
    if (b.dry || !moves.length) return json({ ok: true, moves: moves.map(m => ({ ...m, fromNo: (coms.find(c => c.id === m.from) || {}).no, toNo: (coms.find(c => c.id === m.to) || {}).no })) });
    const rows = moves.map(m => { const s = studs.find(x => x.id === m.id); const top = Math.max(0, ...studs.filter(x => x.com === m.to).map(x => +x.idx || 0)) + 1 + moves.filter(z => z.to === m.to).indexOf(m);
      return { id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, com: m.to, idx: top, hist: [...(s.hist || []), { at: now, by: W.name, from: m.from, to: m.to, why: "إعادة موازنة" }].slice(-12), updatedAt: now }, updated_at: now }; });
    await ctlUndoRec(env, W, "إعادة موازنة", moves.map(m => ({ id: "ctlstu/" + m.id, data: studs.find(x => x.id === m.id) }))); await upsert(env, rows); await ctlLog(env, W, "إعادة موازنة اللجان", `${rows.length} طالب`); return json({ ok: true, n: rows.length }); }

  /* أرقام الجلوس (school-wide) and أرقام المقاعد (inside each committee) */
  if (p === "/api/ctl/seatno") { if (!can("coms", 2) || !can("students", 2) || !allGrades()) return deny(); if (!b.dry && await isLocked()) return lockedRes();
    const [studs, coms] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom")]); const act = studs.filter(s => !s.ex); const rows = []; const C = new Map(coms.map(c => [c.id, c]));
    if (b.op === "renumber") { const order = b.order === "com" ? (a, c) => (+(C.get(a.com) || {}).no || 999) - (+(C.get(c.com) || {}).no || 999) || (+a.idx || 0) - (+c.idx || 0) : b.order === "cls" ? (a, c) => String(a.cls).localeCompare(String(c.cls), undefined, { numeric: true }) || ctlByName(a, c) : ctlByName;
      const scheme = b.scheme === "seq" ? "seq" : "grade"; const start = Math.max(1, parseInt(b.start, 10) || (scheme === "seq" ? cfg.seatStart : 1)); const list = [];
      if (scheme === "grade") { for (const g of cfg.grades) act.filter(s => String(s.grade) === g.id).sort(order).forEach((s, i) => list.push([s, String((parseInt(g.id, 10) || 1) * 1000 + start - 1 + i + 1)])); }
      else cfg.grades.flatMap(g => act.filter(s => String(s.grade) === g.id).sort(order)).forEach((s, i) => list.push([s, String(start + i)]));
      const ch = list.filter(([s, n]) => String(s.seat || "") !== n); if (b.dry) return json({ ok: true, n: list.length, changed: ch.length, sample: ch.slice(0, 12).map(([s, n]) => ({ name: s.name, from: s.seat || "", to: n })) });
      for (const [s, n] of ch) rows.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, seat: n, seatOld: s.seat || "", updatedAt: now }, updated_at: now });
      await ctlUndoRec(env, W, "إعادة ترقيم أرقام الجلوس", rows.map(r => ({ id: r.id, data: studs.find(x => "ctlstu/" + x.id === r.id) }))); for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); await ctlLog(env, W, "إعادة ترقيم أرقام الجلوس", `${rows.length} طالب (${scheme === "grade" ? "حسب الصف" : "تسلسلي من " + start})`); return json({ ok: true, n: rows.length }); }
    if (b.op === "desk") { const order = ["alpha", "seat", "mix", "cols", "bal"].includes(b.order) ? b.order : "cols"; const T = b.com && b.com !== "all" ? coms.filter(c => c.id === b.com) : coms;
      const info = {}, scores = {}; const gorder = ["asc", "desc", "rot"].includes(b.gorder) ? b.gorder : "asc"; const dseed = String(b.seed || now);
      T.forEach((c, ci) => { const L = act.filter(s => s.com === c.id); let dm; if (order === "cols" || order === "bal") { const g = ctlSeatGrid(L, { cols: c.cols || 5, cap: +c.cap || 0, mode: order, seed: dseed + ":" + c.no, gorder, rot: coms.indexOf(c) }); dm = g.map; scores[c.id] = { pct: g.score.pct, bad: g.score.bad.length }; } else dm = ctlDeskMap(L, order, c.cols || 5, info);
        L.forEach(s => { const n = dm.get(s.id); if (+s.idx !== n) rows.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: n, updatedAt: now }, updated_at: now }); }); });
      if (b.dry) return json({ ok: true, changed: rows.length, fallback: info.fallback || 0, scores }); await ctlUndoRec(env, W, "ترقيم المقاعد", rows.map(r => ({ id: r.id, data: studs.find(x => "ctlstu/" + x.id === r.id) }))); for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); await ctlLog(env, W, "ترقيم المقاعد", `${T.length} لجنة (${{ alpha: "أبجدي", seat: "حسب رقم الجلوس", mix: "تناوب الصفوف", cols: "أعمدة حسب الصف", bal: "متوازن مختلط" }[order]})`); return json({ ok: true, n: rows.length, fallback: info.fallback || 0, scores }); }
    if (b.op === "set") { const s = studs.find(x => x.id === ctlS(b.id, 40)); if (!s || !s.com) return bad("student"); const n = Math.max(1, parseInt(b.idx, 10) || 0); const o = act.find(x => x.id !== s.id && x.com === s.com && +x.idx === n);
      if (o) return json({ error: "taken", name: o.name }, 409); const up = [{ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: n, updatedAt: now }, updated_at: now }];
      await ctlUndoRec(env, W, "تعديل رقم مقعد", [{ id: "ctlstu/" + s.id, data: s }, ...(o ? [{ id: "ctlstu/" + o.id, data: o }] : [])]); await upsert(env, up); await ctlLog(env, W, "تعديل رقم مقعد", `${s.name}: ${s.idx || "—"} ← ${n}${o ? " (تبادل مع " + o.name + ")" : ""}`, { before: { idx: s.idx }, after: { idx: n } }); return json({ ok: true }); }
    return bad("op"); }

  /* القفل: final approval needs a clean audit or a documented exception; unlocking needs approval rights */
  if (p === "/api/ctl/lock") { if (!can("coms", 3)) return deny();
    if (b.unlock) { const L = await ctlMeta("lock"); if (!L.on) return json({ ok: true }); if (!ctlS(b.reason, 300)) return bad("reason"); await ctlPut(env, "ctlmeta", "lock", { on: false, unlockedAt: now, unlockedBy: W.name, why: ctlS(b.reason, 300), last: L }); await ctlLog(env, W, "فتح قفل التوزيع", ctlS(b.reason, 300)); return json({ ok: true }); }
    const [studs, coms, halls, master] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlAll(env, "ctlhall"), ctlMeta("master")]); const A = ctlAudit(studs, coms, halls, cfg, master);
    if (A.crit.length && !ctlS(b.reason, 300)) return json({ error: "crit", audit: A }, 409);
    await ctlPut(env, "ctlmeta", "lock", { on: true, at: now, by: W.name, exception: ctlS(b.reason, 300), crit: A.crit.map(x => x.t).slice(0, 20), n: studs.filter(s => !s.ex).length }); await ctlLog(env, W, "اعتماد نهائي وقفل التوزيع", A.crit.length ? "مع استثناء: " + ctlS(b.reason, 300) : "بلا أخطاء حرجة"); return json({ ok: true }); }

  /* small settings and the printing record: card design, what was printed, which cards are out of date */
  /* the strip refreshes itself every minute: the exam times as they are now, its settings, and the server's clock */
  if (p === "/api/ctl/strip") { const [sched, m] = await Promise.all([ctlAll(env, "ctlsched"), getDoc(env, "ctlmeta/strip").catch(() => null)]);
    return json({ ok: true, now: Date.now(), set: m || null, sched: sched.filter(x => gOk(x.grade)).map(x => ({ id: x.id, date: x.date, from: x.from || "", half: x.half || "", to: x.to || "", period: x.period || 1, grade: String(x.grade || ""), subj: x.subj || "" })) }); }
  if (p === "/api/ctl/meta") { const k = ctlS(b.k, 20);
    if (k === "cardcfg") { if (!can("coms", 2)) return deny(); const v = b.v || {}; const c = { gate: ctlS(v.gate, 80), note: ctlS(v.note, 120), note2: ctlS(v.note2, 120), tips: (Array.isArray(v.tips) ? v.tips : []).map(x => ctlS(x, 120)).filter(Boolean).slice(0, 10), nid: !!v.nid, qr: v.qr !== false, desk: v.desk !== false, hall: v.hall !== false, cls: v.cls !== false, per: [1, 2, 4].includes(+v.per) ? +v.per : 2,
        themes: Object.fromEntries(Object.entries(v.themes || {}).slice(0, 12).map(([g, t]) => [ctlS(g, 8), ["blue", "rose", "gold", "green", "purple", "navy"].includes(t) ? t : "blue"])) };
      await ctlPut(env, "ctlmeta", "cardcfg", c); await ctlLog(env, W, "إعدادات البطاقات", ""); return json({ ok: true }); }
    /* مصمم البطاقات: القوالب ونسخها السابقة؛ القالب المعتمد لا يتغير إلا بصلاحية الاعتماد */
    if (k === "stk") { if (!can("coms", 2)) return deny(); const v = b.v || {}; const tpls = (Array.isArray(v.tpls) ? v.tpls : []).slice(0, 30); const hist = (Array.isArray(v.hist) ? v.hist : []).slice(-12);
      const raw = JSON.stringify({ tpls, hist }); if (raw.length > 900000) return bad("big", 413); const cur = await ctlMeta("stk"); const ap = t => (t.tpls || []).find(x => x.id === t.approved) || null;
      const nv = { tpls, hist, approved: ctlS(v.approved, 40) }; const changedAp = (cur.approved || "") !== nv.approved || JSON.stringify(ap(cur)) !== JSON.stringify(ap(nv));
      if (changedAp && !can("coms", 3)) return json({ error: "approve" }, 403);
      await ctlPut(env, "ctlmeta", "stk", { ...nv, at: now, by: W.name }); await ctlLog(env, W, "مصمم البطاقات", changedAp ? "اعتماد قالب البطاقات: " + ((ap(nv) || {}).name || "—") : "حفظ قوالب البطاقات"); return json({ ok: true }); }
    /* «شريط متابعة الاختبار»: shown or hidden, for which control roles, and the minutes before the start for the envelopes and the question papers */
    if (k === "strip") { if (!can("setup", 3)) return deny(); const roles = (Array.isArray(b.roles) ? b.roles : []).map(String).filter(r => CTL_ROLES[r]);
      const envM = Math.max(5, Math.min(120, Math.round(+b.env || 30))), dlv = Math.max(0, Math.min(90, Math.round(b.dlv == null ? 10 : +b.dlv || 0)));
      await ctlPut(env, "ctlmeta", "strip", { on: b.on !== false, roles, env: envM, dlv, by: W.name, at: now }); await ctlLog(env, W, "شريط متابعة الاختبار", b.on === false ? "إخفاء الشريط" : `إظهار الشريط${roles.length ? " لـ" + roles.map(r => CTL_ROLES[r]).join("، ") : " لجميع مستخدمي الكنترول"}`); return json({ ok: true }); }
    if (k === "obs") { if (!can("inv", 2)) return deny(); const per = [1, 2].includes(+b.per) ? +b.per : 2; const mix = per === 2 && !!b.mix; const one = mix ? [...new Set((Array.isArray(b.one) ? b.one : []).map(x => ctlS(x, 60)).filter(Boolean))].slice(0, 200) : [];
      await ctlPut(env, "ctlmeta", "obs", { per, mix, one, by: W.name, at: now }); await ctlLog(env, W, "عدد الملاحظين لكل لجنة", per === 1 ? "ملاحظ واحد" : mix ? `مختلط: ${one.length} لجنة بملاحظ واحد والباقي ملاحظان` : "ملاحظان"); return json({ ok: true }); }
    if (k === "sup") { if (!can("inv", 2)) return deny(); const posts = (Array.isArray(b.posts) ? b.posts : []).slice(0, 40).map((p, i) => ({ id: ctlS(p.id, 20).replace(/[^\w-]/g, "") || "p" + i + Date.now().toString(36).slice(-3), name: ctlS(p.name, 60), grp: p.grp === "shift" ? "shift" : "sup", need: Math.max(1, Math.min(6, parseInt(p.need, 10) || 1)) })).filter(p => p.name);
      if (!posts.length) return bad("posts"); await ctlPut(env, "ctlmeta", "sup", { posts, by: W.name, at: now }); await ctlLog(env, W, "مواقع الإشراف والمناوبة", `${posts.length} موقع`); return json({ ok: true }); }
    if (k === "print") { if (!can("coms", 1)) return deny(); const P = await ctlMeta("prints"); const kind = ctlS(b.kind, 30); P[kind] = { at: now, by: W.name, n: parseInt(b.n, 10) || 0 };
      if (b.cards && typeof b.cards === "object") { const Cd = await ctlMeta("cards"); const h = { ...(Cd.h || {}) }; for (const [id, v] of Object.entries(b.cards).slice(0, 3000)) h[ctlS(id, 40)] = ctlS(v, 120); await ctlPut(env, "ctlmeta", "cards", { h, at: now }); }
      await ctlPut(env, "ctlmeta", "prints", P); return json({ ok: true }); }
    return bad("op"); }
  if (p === "/api/ctl/students") { if (!can("students", 2)) return deny(); const op = b.op; const lockOn = await isLocked();
    const clean = r => ({ name: ctlS(r.name, 100).replace(/\s+/g, " "), nid: ctlS(r.nid, 20).replace(/\D/g, ""), grade: ctlS(r.grade, 8), cls: ctlS(r.cls, 10).replace(/\.0$/, ""), no: ctlS(r.no, 20), seat: ctlS(r.seat, 12).replace(/\.0$/, ""), phone: ctlS(r.phone, 20) });
    const valid = s => s.name && s.name !== "0" && cfg.grades.some(g => g.id === s.grade) && gOk(s.grade);
    const saveMaster = async (rows, file) => { await ctlPut(env, "ctlmeta", "master", { at: now, by: W.name, file: ctlS(file, 120), rows: rows.map(s => ({ nid: s.nid, seat: s.seat, name: s.name, grade: s.grade, cls: s.cls })) }); };
    if (op === "import") { if (lockOn && !b.dry) return lockedRes(); const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000); const cur = await ctlAll(env, "ctlstu"); const key = s => s.nid ? "n:" + s.nid : "m:" + nName(s.name) + "|" + s.grade;
      const seen = new Set(b.replace ? [] : cur.map(key)); const add = [], dup = [], bad2 = [], all = [];
      for (const r of rows) { const s = clean(r); if (!valid(s)) { bad2.push(r.name || "—"); continue; } all.push(s); const k = key(s); if (seen.has(k)) { dup.push(s.name); continue; } seen.add(k); add.push(s); }
      if (b.dry) return json({ ok: true, add: add.length, dup: dup.length, bad: bad2.length, dupN: dup.slice(0, 30), badN: bad2.slice(0, 30) });
      if (b.replace) { if (W.perms.students < 3) return deny(); for (const s of cur) await ctlPut(env, "ctl_del", "ctlstu_" + s.id + "_" + Date.now().toString(36), { col: "ctlstu", id: s.id, data: s, by: W.name, at: now }); const ids = cur.map(s => "ctlstu/" + s.id); for (let i = 0; i < ids.length; i += 100) await sb(env, `/rest/v1/app_docs?id=in.(${ids.slice(i, i + 100).map(x => '"' + x + '"').join(",")})`, { method: "DELETE" }); }
      for (let i = 0; i < add.length; i += 200) await upsert(env, add.slice(i, i + 200).map((s, j) => ({ id: "ctlstu/" + ctlId() + (i + j), col: "ctlstu", data: { ...s, by: W.name, at: now }, updated_at: now })));
      if (b.master !== false) await saveMaster(all, b.file);
      await ctlLog(env, W, "استيراد الطلاب", `${add.length} طالب${b.replace ? " (استبدال الكل)" : ""}${dup.length ? `، ${dup.length} مكرر لم يُضف` : ""}${b.file ? " من " + ctlS(b.file, 80) : ""}`); return json({ ok: true, add: add.length, dup: dup.length, bad: bad2.length }); }
    /* a new Excel file against what the system holds: who is new, whose data changed, who is no longer in the file */
    if (op === "sync") { const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000).map(clean).filter(valid); const cur = await ctlAll(env, "ctlstu");
      const byN = new Map(cur.filter(s => s.nid).map(s => [s.nid, s])), byS = new Map(cur.filter(s => s.seat).map(s => [String(s.seat), s])), byM = new Map(cur.map(s => [ctlArKey(s.name) + "|" + s.grade, s]));
      const nw = [], ch = [], hit = new Set();
      for (const r of rows) { const s = (r.nid && byN.get(r.nid)) || (r.seat && byS.get(String(r.seat))) || byM.get(ctlArKey(r.name) + "|" + r.grade); if (!s) { nw.push(r); continue; } hit.add(s.id);
        const f = {}; for (const k of ["name", "nid", "grade", "cls", "seat"]) if (r[k] && String(r[k]) !== String(s[k] || "")) f[k] = [s[k] || "", r[k]]; if (Object.keys(f).length) ch.push({ id: s.id, name: s.name, f }); }
      const gone = cur.filter(s => !hit.has(s.id) && !s.ex && gOk(s.grade));
      if (b.dry) return json({ ok: true, total: rows.length, cur: cur.length, nw: nw.slice(0, 300), ch: ch.slice(0, 300), gone: gone.slice(0, 300).map(s => ({ id: s.id, name: s.name, grade: s.grade, seat: s.seat })), n: { nw: nw.length, ch: ch.length, gone: gone.length } });
      if (lockOn) return lockedRes(); const A = b.apply || {}; const up = [];
      if (A.nw) nw.forEach((s, i) => up.push({ id: "ctlstu/" + ctlId() + "n" + i, col: "ctlstu", data: { ...s, by: W.name, at: now, added: "sync" }, updated_at: now }));
      if (A.ch) for (const c of ch) { const s = cur.find(x => x.id === c.id); const n = { ...s, id: undefined }; for (const [k, [, v]] of Object.entries(c.f)) { if (k === "seat" && !A.seat) continue; n[k] = v; } n.updatedAt = now; up.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: n, updated_at: now }); }
      if (A.gone) for (const s of gone) up.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, ex: true, com: "", exReason: "غير موجود في الملف المحدّث", exBy: W.name, exAt: now, updatedAt: now }, updated_at: now });
      for (let i = 0; i < up.length; i += 200) await upsert(env, up.slice(i, i + 200)); await saveMaster(rows, b.file);
      await ctlLog(env, W, "تحديث الطلاب من ملف جديد", `جديد ${A.nw ? nw.length : 0}، تعديل ${A.ch ? ch.length : 0}، استبعاد ${A.gone ? gone.length : 0}`, { after: { file: ctlS(b.file, 80) } }); return json({ ok: true, n: up.length }); }
    if (op === "add") { if (lockOn) return lockedRes(); const s = clean(b.s || {}); if (!valid(s)) return bad("fields"); const cur = await ctlAll(env, "ctlstu"); if (s.nid && cur.some(x => x.nid === s.nid)) return json({ error: "dupNid" }, 409);
      if (s.seat && cur.some(x => String(x.seat) === s.seat)) return json({ error: "dupSeat" }, 409); const id = ctlId(); await ctlPut(env, "ctlstu", id, { ...s, by: W.name, at: now, addReason: ctlS(b.reason, 200) });
      await ctlLog(env, W, "إضافة طالب", `${s.name}${b.reason ? " — " + ctlS(b.reason, 200) : ""}`, { after: s }); return json({ ok: true, id }); }
    const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(x => ctlS(x, 40).replace(/[^\w-]/g, "")).filter(Boolean).slice(0, 2000); const cur = new Map((await sbRows(env, "id", ids.map(i => "ctlstu/" + i), "id,data")).map(r => [r.id.slice(7), r.data || {}]));
    if (lockOn && op !== "edit") return lockedRes(); const why = ctlS(b.reason, 300);
    const rows = []; const allS = op === "move" ? await ctlAll(env, "ctlstu") : null; const coms = op === "move" ? new Map((await ctlAll(env, "ctlcom")).map(c => [c.id, c])) : null; const logs = [];
    for (const id of ids) { const s = cur.get(id); if (!s || !gOk(s.grade)) continue; let n = { ...s };
      if (op === "exclude") { n.ex = !!b.on; if (n.ex) { n.com = ""; n.idx = 0; n.exReason = why; n.exBy = W.name; n.exAt = now; } else { n.exReason = ""; } n.hist = [...(s.hist || []), { at: now, by: W.name, from: s.com || "", to: "", why: (b.on ? "استبعاد" : "إلغاء الاستبعاد") + (why ? ": " + why : "") }].slice(-12); logs.push({ name: s.name, before: { ex: !!s.ex, com: s.com || "" }, after: { ex: n.ex } }); }
      else if (op === "pin") n.pin = b.on ? ctlS(b.com || s.com, 40) : "";
      else if (op === "move") { const c = coms.get(ctlS(b.com, 40)); if (!c && b.com) return bad("com"); if (c && c.id === s.com) continue; n.com = c ? c.id : ""; const used = new Set([...allS.filter(x => x.com === n.com && !ids.includes(x.id)).map(x => +x.idx || 0), ...rows.filter(r => r.data.com === n.com).map(r => +r.data.idx || 0)]); const want = parseInt(b.idx, 10) || 0;
        if (c && want && used.has(want)) return json({ error: "occupied", idx: want }, 409); let fr = 1; while (used.has(fr)) fr++; n.idx = c ? (want || fr) : 0;
        if (c && c.special && !s.origCom) n.origCom = s.com || ""; n.hist = [...(s.hist || []), { at: now, by: W.name, from: s.com || "", to: n.com, why: why || "نقل يدوي" }].slice(-12); if (!n.origCom) n.origCom = s.com || "";
        logs.push({ name: s.name, before: { com: (coms.get(s.com) || {}).no || "", idx: s.idx || 0 }, after: { com: c ? c.no : "", idx: n.idx } }); }
      else if (op === "edit") { const keys = lockOn ? ["name", "nid", "cls", "note", "phone"] : ["name", "nid", "grade", "cls", "no", "seat", "note", "phone"]; const bf = {}, af = {};
        for (const k of keys) if (b.s && b.s[k] !== undefined) { const v = ctlS(b.s[k], k === "note" ? 300 : 100); if (String(v) !== String(s[k] || "")) { bf[k] = s[k] || ""; af[k] = v; n[k] = v; } } if (!cfg.grades.some(g => g.id === n.grade)) return bad("grade");
        if (af.seat && allS === null) { const A2 = await ctlAll(env, "ctlstu"); if (A2.some(x => x.id !== s.id && String(x.seat) === String(af.seat) && !x.ex)) return json({ error: "dupSeat" }, 409); }
        if (af.nid) { const A3 = await ctlAll(env, "ctlstu"); if (A3.some(x => x.id !== s.id && x.nid === af.nid)) return json({ error: "dupNid" }, 409); } if (!Object.keys(af).length) continue; logs.push({ name: s.name, before: bf, after: af }); }
      else if (op === "del") { if (W.perms.students < 3) return deny(); if (!why) return bad("reason"); await ctlUndoRec(env, W, "حذف طالب", [{ id: "ctlstu/" + id, data: s }]); await ctlDel(env, "ctlstu", id, W); logs.push({ name: s.name, before: { name: s.name, nid: s.nid, grade: s.grade, com: s.com || "" }, after: null }); continue; } else return bad("op");
      rows.push({ id: "ctlstu/" + id, col: "ctlstu", data: { ...n, updatedAt: now }, updated_at: now }); }
    if (op === "move") { const C = coms; for (const c of new Set(rows.map(r => r.data.com).filter(Boolean))) { const n = allS.filter(s => s.com === c && !s.ex && !ids.includes(s.id)).length + rows.filter(r => r.data.com === c).length; if (C.get(c) && +C.get(c).cap && n > (+C.get(c).cap || 0) && !b.force) return json({ error: "full", com: C.get(c).no, n, cap: C.get(c).cap }, 409); } }
    if (rows.length) await ctlUndoRec(env, W, { exclude: "استبعاد", pin: "تثبيت", move: "نقل طلاب", edit: "تعديل بيانات طالب" }[op] || op, rows.map(r => ({ id: r.id, data: cur.get(r.id.slice(7)) })));
    if (rows.length) await upsert(env, rows); const act = { exclude: b.on ? "استبعاد طلاب" : "إلغاء الاستبعاد", pin: b.on ? "تثبيت في لجنة" : "إلغاء التثبيت", move: "نقل بين اللجان", edit: "تعديل بيانات طالب", del: "حذف طالب" }[op] || op;
    if (logs.length === 1) await ctlLog(env, W, act, `${logs[0].name}${why ? " — " + why : ""}`, { before: logs[0].before, after: logs[0].after }); else await ctlLog(env, W, act, `${logs.length || ids.length} طالب${why ? " — " + why : ""}`, logs.length ? { before: { list: logs.slice(0, 40).map(l => l.name + ": " + JSON.stringify(l.before)) }, after: { list: logs.slice(0, 40).map(l => JSON.stringify(l.after)) } } : undefined);
    return json({ ok: true, n: rows.length }); }
  /* committees (halls): number, place, building, capacity */
  if (p === "/api/ctl/coms") { if (!can("coms", 2)) return deny();
    /* «تقليل لجنة»: the committee's students go to the committees chosen for them, each to a free desk with the fewest same-grade
       neighbours; then the empty committee is removed. Only com and desk change — seat numbers, names, grades and every report stay as they are.
       One undo record covers the students, the committee and the invigilators of that committee. dry → the plan to preview. */
    if (b.reduce) { const R0 = b.reduce || {}; const cid = ctlS(R0.com, 40).replace(/[^\w-]/g, ""); const [coms, studs, obs, atts, envs] = await Promise.all([ctlAll(env, "ctlcom"), ctlAll(env, "ctlstu"), ctlAll(env, "ctlobs"), ctlAll(env, "ctlatt"), ctlAll(env, "ctlenv")]);
      const src = coms.find(c => c.id === cid); if (!src) return bad("com", 404); const mine = studs.filter(x => x.com === cid && !x.ex);
      const allowed = new Set((Array.isArray(R0.targets) && R0.targets.length ? R0.targets : coms.map(c => c.id)).map(String)); const T = coms.filter(c => c.id !== cid && allowed.has(c.id));
      if (!T.length) return bad("noTargets");
      const occ = new Map(T.map(c => [c.id, studs.filter(x => x.com === c.id && !x.ex)])); const want = new Map((Array.isArray(R0.moves) ? R0.moves : []).map(m => [String(m.sid), String(m.to || "")]));
      /* the plan: the student's chosen committee, or the best one — room left, already holds his grade, least full */
      const room = c => (+c.cap || 0) ? (+c.cap) - occ.get(c.id).length : 999; const plan = [];
      for (const st0 of [...mine].sort((a, c) => String(a.grade).localeCompare(String(c.grade)) || String(a.seat || "").localeCompare(String(c.seat || ""), undefined, { numeric: true }))) {
        let to = want.get(st0.id); let tc = to && T.find(c => c.id === to);
        if (!tc) { tc = [...T].sort((a, c) => (room(c) > 0) - (room(a) > 0) || (occ.get(c.id).some(x => x.grade === st0.grade) ? 1 : 0) - (occ.get(a.id).some(x => x.grade === st0.grade) ? 1 : 0) || occ.get(a.id).length / Math.max(1, +a.cap || 30) - occ.get(c.id).length / Math.max(1, +c.cap || 30) || (+a.no || 0) - (+c.no || 0))[0]; }
        /* the desk: free, the fewest same-grade neighbours beside (×3), in front/behind (×1) */
        const L = occ.get(tc.id); const C = Math.max(1, +tc.cols || 5); const used = new Set(L.map(x => +x.idx || 0)); const Rn = Math.max(1, Math.ceil(Math.max(+tc.cap || 0, L.length + 1, ...L.map(x => +x.idx || 0)) / C));
        const gAt = new Map(L.map(x => [+x.idx || 0, String(x.grade)])); let best = 0, bs = 1e9;
        for (let i = 1; i <= Rn * C; i++) { if (used.has(i)) continue; const r = Math.floor((i - 1) / C), c = (i - 1) % C; const g = String(st0.grade); const same = j => gAt.get(j) === g ? 1 : 0;
          const sc = 3 * ((c > 0 ? same(i - 1) : 0) + (c < C - 1 ? same(i + 1) : 0)) + (r > 0 ? same(i - C) : 0) + (r < Rn - 1 ? same(i + C) : 0) + ((+tc.cap || 0) && i > +tc.cap ? 50 : 0); if (sc < bs) { bs = sc; best = i; } }
        L.push({ ...st0, com: tc.id, idx: best }); plan.push({ sid: st0.id, name: st0.name, seat: st0.seat || "", grade: st0.grade, cls: st0.cls || "", from: src.no, to: tc.id, toNo: tc.no, idx: best, adj: bs }); }
      const after = T.map(c => ({ id: c.id, no: c.no, cap: +c.cap || 0, before: studs.filter(x => x.com === c.id && !x.ex).length, after: occ.get(c.id).length, grades: [...new Set(occ.get(c.id).map(x => String(x.grade)))].sort() })).sort((a, c) => (+a.no || 0) - (+c.no || 0));
      const over = after.filter(c => c.cap && c.after > c.cap); const myAtt = atts.filter(a => String(a.id || "").endsWith("_" + cid) && (a.openAt || (a.abs || []).length)); const myEnv = envs.filter(e => e.com === cid);
      const ids = new Set(plan.map(x => x.sid)); const okAll = ids.size === mine.length && mine.every(x => ids.has(x.id));
      if (b.dry || R0.dry) return json({ ok: true, com: { id: src.id, no: src.no, n: mine.length }, plan, after, over: over.map(c => c.no), warn: { att: myAtt.length, env: myEnv.length }, complete: okAll });
      if (await isLocked()) return lockedRes(); if (!okAll) return bad("incomplete"); if (over.length && !R0.force) return json({ error: "full", coms: over.map(c => c.no) }, 409);
      if ((myAtt.length || myEnv.length) && !R0.force) return json({ error: "inUse", att: myAtt.length, env: myEnv.length }, 409);
      /* invigilators of the removed committee: to the reserve of the same period (nobody is lost) */
      const obsUp = obs.filter(o => o.id !== "pool" && o.coms && o.coms[cid]); const renum = !!R0.renumber && R0.drop !== false;
      const keepComs = coms.filter(c => c.id !== cid); const reNo = renum ? keepComs.filter(c => !c.special).sort((a, c) => (+a.no || 0) - (+c.no || 0)).map((c, i) => [c, i + 1]).filter(([c, n]) => +c.no !== n) : [];
      await ctlUndoRec(env, W, `تقليل اللجان: لجنة ${src.no}`, [...mine.map(x => ({ id: "ctlstu/" + x.id, data: x })), ...(R0.drop !== false ? [{ id: "ctlcom/" + src.id, data: src }] : []), ...obsUp.map(o => ({ id: "ctlobs/" + o.id, data: o })), ...reNo.map(([c]) => ({ id: "ctlcom/" + c.id, data: c }))]);
      const byS = new Map(mine.map(x => [x.id, x])); const rows = plan.map(m => { const st0 = byS.get(m.sid); return { id: "ctlstu/" + m.sid, col: "ctlstu", data: { ...st0, id: undefined, com: m.to, idx: m.idx, origCom: st0.origCom || cid, hist: [...(st0.hist || []), { at: now, by: W.name, from: cid, to: m.to, why: `تقليل اللجان (لجنة ${src.no})` }].slice(-12), updatedAt: now }, updated_at: now }; });
      for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200));
      if (obsUp.length) await upsert(env, obsUp.map(o => { const c2 = { ...o.coms }; const moved = c2[cid] || []; delete c2[cid]; return { id: "ctlobs/" + o.id, col: "ctlobs", data: { ...o, id: undefined, coms: c2, reserve: [...new Set([...(o.reserve || []), ...moved])], updatedAt: now }, updated_at: now }; }));
      if (R0.drop !== false) await ctlDelMany(env, "ctlcom", [src], W);
      if (reNo.length) await upsert(env, reNo.map(([c, n]) => ({ id: "ctlcom/" + c.id, col: "ctlcom", data: { ...c, id: undefined, no: n, updatedAt: now }, updated_at: now })));
      await ctlLog(env, W, "تقليل اللجان", `لجنة ${src.no}: نُقل ${rows.length} طالب إلى ${[...new Set(plan.map(m => m.toNo))].sort((a, c) => a - c).join("، ")}${R0.drop !== false ? "، وحُذفت اللجنة" : ""}${obsUp.length ? `، وانتقل ملاحظوها إلى الاحتياط` : ""}${reNo.length ? `، وأُعيد ترقيم ${reNo.length} لجنة` : ""} (أرقام الجلوس لم تتغير)`,
        { before: { list: plan.slice(0, 60).map(m => `${m.name} (${m.seat}): لجنة ${m.from}`) }, after: { list: plan.slice(0, 60).map(m => `لجنة ${m.toNo} مقعد ${m.idx}`) } });
      return json({ ok: true, n: rows.length, dropped: R0.drop !== false, renumbered: reNo.length }); }
    if (b.delMany) { if (await isLocked()) return lockedRes(); const [coms, studs] = await Promise.all([ctlAll(env, "ctlcom"), ctlAll(env, "ctlstu")]);
      const want = b.delMany === "all" ? coms : b.delMany === "empty" ? coms.filter(c => !studs.some(s => s.com === c.id && !s.ex)) : coms.filter(c => (Array.isArray(b.delMany) ? b.delMany : []).includes(c.id));
      const ids = new Set(want.map(c => c.id)); const hit = studs.filter(s => ids.has(s.com) || ids.has(s.pin)); const act = hit.filter(s => !s.ex && ids.has(s.com));
      if (act.length && !b.force) return json({ error: "hasStudents", n: act.length, coms: want.length }, 409);
      for (let i = 0; i < hit.length; i += 200) await upsert(env, hit.slice(i, i + 200).map(s => ({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, com: ids.has(s.com) ? "" : s.com, idx: ids.has(s.com) ? 0 : s.idx, pin: ids.has(s.pin) ? "" : s.pin, updatedAt: now }, updated_at: now })));
      const n = await ctlDelMany(env, "ctlcom", want, W); await ctlLog(env, W, "حذف لجان", `${n} لجنة${b.delMany === "empty" ? " فارغة" : b.delMany === "all" ? " (الكل)" : ""}${act.length ? `، وأصبح ${act.length} طالب غير موزع` : ""}`); return json({ ok: true, n, freed: act.length }); }
    if (b.del) { if (await isLocked()) return lockedRes(); const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); const st = (await ctlAll(env, "ctlstu")).filter(s => s.com === id); if (st.length && !b.force) return json({ error: "hasStudents", n: st.length }, 409);
      if (st.length) await upsert(env, st.map(s => ({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, com: "", pin: s.pin === id ? "" : s.pin }, updated_at: now }))); await ctlDel(env, "ctlcom", id, W); await ctlLog(env, W, "حذف لجنة", id); return json({ ok: true }); }
    if (b.bulk) { const special = !!b.bulk.special; const n = Math.max(1, Math.min(100, parseInt(b.bulk.n, 10) || 1)), cap = Math.max(1, Math.min(200, parseInt(b.bulk.cap, 10) || 20)); const cur = await ctlAll(env, "ctlcom"); let no = Math.max(0, ...cur.map(c => parseInt(c.no, 10) || 0));
      await upsert(env, Array.from({ length: n }, () => { no++; return { id: "ctlcom/" + ctlId() + no, col: "ctlcom", data: { no: String(no), name: (special ? "اللجنة الخاصة " : "لجنة ") + no, special, place: "", building: ctlS(b.bulk.building, 60), cap, cols: Math.max(1, Math.min(10, parseInt(b.bulk.cols, 10) || 4)), chief: "", at: now, updatedAt: now }, updated_at: now }; }));
      await ctlLog(env, W, "إنشاء لجان", `${n} لجان بسعة ${cap}`); return json({ ok: true }); }
    const x = b.c || {}; const id = x.id ? ctlS(x.id, 40).replace(/[^\w-]/g, "") : ctlId(); const prev = x.id ? await getDoc(env, "ctlcom/" + id).catch(() => null) : null;
    const c = { no: ctlS(x.no, 10), name: ctlS(x.name, 60), place: ctlS(x.place, 80), building: ctlS(x.building, 60), cap: Math.max(0, Math.min(300, parseInt(x.cap, 10) || 0)), cols: Math.max(1, Math.min(10, parseInt(x.cols, 10) || 4)), chief: ctlS(x.chief, 80), note: ctlS(x.note, 200), special: !!x.special, deskStart: Math.max(1, Math.min(999, parseInt(x.deskStart, 10) || 1)), hall: ctlS(x.hall ?? (prev && prev.hall) ?? "", 40).replace(/[^\w-]/g, "") };
    if (c.hall) { const H = await getDoc(env, "ctlhall/" + c.hall).catch(() => null); if (H) c.place = H.name; else c.hall = ""; }
    if (!c.no) return bad("no"); const dupNo = (await ctlAll(env, "ctlcom")).find(o => o.id !== id && String(o.no) === c.no); if (dupNo) return json({ error: "dupNo" }, 409);
    await ctlPut(env, "ctlcom", id, { ...(prev || {}), ...c, at: (prev && prev.at) || now }); await ctlLog(env, W, prev ? "تعديل لجنة" : "إضافة لجنة", "لجنة " + c.no); return json({ ok: true, id }); }
  /* distribution: preview first; replacing an existing distribution needs confirmation */
  if (p === "/api/ctl/distribute") { if (!can("coms", 2) || !can("students", 2)) return deny(); if (!b.dry && await isLocked()) return lockedRes(); const studs = (await ctlAll(env, "ctlstu")).filter(s => !s.ex && gOk(s.grade)); const coms = await ctlAll(env, "ctlcom");
    const grades = Array.isArray(b.grades) && b.grades.length ? b.grades.map(String) : null; const S = grades ? studs.filter(s => grades.includes(String(s.grade))) : studs; const C = Array.isArray(b.coms) && b.coms.length ? coms.filter(c => b.coms.includes(c.id)) : coms;
    if (!C.length) return bad("noComs"); const mode = ["alt", "random", "balanced", "order"].includes(b.mode) ? b.mode : "alt";
    const others = (await ctlAll(env, "ctlstu")).filter(s => s.com && C.some(c => c.id === s.com) && !S.some(x => x.id === s.id)); if (others.length) return json({ error: "occupied", n: others.length }, 409);
    const R = ctlDistribute(S, C.map(c => ({ ...c, cap: c.cap })), mode, parseInt(b.seatStart, 10) || cfg.seatStart, !!b.keepSeats);
    const per = C.map(c => ({ id: c.id, no: c.no, n: [...R.out.values()].filter(v => v.com === c.id).length, cap: c.cap }));
    if (b.dry) return json({ ok: true, per, left: R.left.length, total: S.length, had: S.filter(s => s.com).length });
    if (S.some(s => s.com) && !b.confirm) return json({ error: "confirm", had: S.filter(s => s.com).length }, 409);
    const rows = S.map(s => { const o = R.out.get(s.id); return { id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, com: o ? o.com : "", idx: o ? o.idx : 0, seat: o ? o.seat : s.seat || "", distAt: now }, updated_at: now }; });
    for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200));
    await ctlLog(env, W, "توزيع الطلاب على اللجان", `${S.length - R.left.length} طالب على ${C.length} لجنة (${{ alt: "بالتناوب", random: "عشوائي", balanced: "متوازن", order: "حسب الترتيب" }[mode]})${R.left.length ? `، ${R.left.length} دون لجنة` : ""}`); return json({ ok: true, per, left: R.left.length }); }
  /* the exam paper's route: stage by stage, in order; who and when; undoing needs approval rights */
  if (p === "/api/ctl/route") { if (!can("route", 2)) return deny(); const sid = ctlS(b.sid, 40).replace(/[^\w-]/g, ""); const S1 = await getDoc(env, "ctlsched/" + sid).catch(() => null); if (!S1) return bad("session", 404); if (!gOk(S1.grade)) return deny();
    const st = cfg.stages.findIndex(x => x.id === b.stage); if (st < 0) return bad("stage"); const R = (await getDoc(env, "ctlroute/" + sid).catch(() => null)) || { steps: {} }; R.steps = R.steps || {};
    if (b.done) { const prevMissing = cfg.stages.slice(0, st).find(x => !(R.steps[x.id] && R.steps[x.id].done)); if (prevMissing && !b.force) return json({ error: "order", need: prevMissing.n }, 409);
      R.steps[cfg.stages[st].id] = { done: true, by: W.name, at: now, note: ctlS(b.note, 300), forced: prevMissing ? true : undefined }; }
    else if (b.undo) { if (!can("route", 3)) return deny(); const later = cfg.stages.slice(st + 1).find(x => R.steps[x.id] && R.steps[x.id].done); if (later) return json({ error: "later", need: later.n }, 409); R.steps[cfg.stages[st].id] = { done: false, undoneBy: W.name, undoneAt: now, was: R.steps[cfg.stages[st].id], note: ctlS(b.note, 300) }; }
    else { const cur = R.steps[cfg.stages[st].id] || {}; R.steps[cfg.stages[st].id] = { ...cur, note: ctlS(b.note, 300), noteBy: W.name, noteAt: now }; }
    R.hist = [...(R.hist || []), { stage: cfg.stages[st].n, act: b.done ? "إنجاز" : b.undo ? "تراجع" : "ملاحظة", by: W.name, at: now, note: ctlS(b.note, 300) }].slice(-200);
    await ctlPut(env, "ctlroute", sid, { sid, grade: S1.grade, subj: S1.subj, date: S1.date, steps: R.steps, hist: R.hist }); await ctlLog(env, W, "خط سير الورقة", `${S1.subj} – ${S1.date}: ${cfg.stages[st].n} (${b.done ? "تم" : b.undo ? "تراجع" : "ملاحظة"})`); return json({ ok: true, route: { steps: R.steps, hist: R.hist } }); }
  /* the correction committee of an exam session */
  if (p === "/api/ctl/cor") { if (!can("cor", 2)) return deny(); const sid = ctlS(b.sid, 40).replace(/[^\w-]/g, ""); const S1 = await getDoc(env, "ctlsched/" + sid).catch(() => null); if (!S1) return bad("session", 404); if (!gOk(S1.grade)) return deny();
    const L = k => [...new Set((Array.isArray(b[k]) ? b[k] : []).map(x => ctlS(x, 80)).filter(Boolean))].slice(0, 12);
    const C = { sid, grade: S1.grade, subj: S1.subj, date: S1.date, head: ctlS(b.head, 80), team: L("team"), review: L("review"), shade: L("shade"), audit: L("audit"), match: L("match"), place: ctlS(b.place, 80), by: W.name, at: now };
    await ctlPut(env, "ctlcor", sid, C); await ctlLog(env, W, "لجنة التصحيح", `${S1.subj} – ${S1.date}`); return json({ ok: true, cor: C }); }
  /* tasks: owner(s), due date, state, progress, approval; owners are notified (the notice goes when the task is done or deleted) */
  if (p === "/api/ctl/task") { if (!can("tasks", 2)) return deny();
    if (b.del) { const id = ctlS(b.del, 40).replace(/[^\w-]/g, ""); if (!can("tasks", 3)) return deny(); await ctlDel(env, "ctltask", id, W); await ntfReconcile(env, "ctltask/" + id, null).catch(() => {}); await ctlLog(env, W, "حذف مهمة", id); return json({ ok: true }); }
    if (b.seed) { if (!can("tasks", 3)) return deny(); const have = new Set((await ctlAll(env, "ctltask")).map(t => nName(t.title))); const L = (Array.isArray(b.seed) ? b.seed : []).slice(0, 120).filter(t => t && t.title && !have.has(nName(t.title)));
      await upsert(env, L.map((t, i) => ({ id: "ctltask/" + ctlId() + i, col: "ctltask", data: { phase: ["before", "during", "after"].includes(t.phase) ? t.phase : "before", title: ctlS(t.title, 300), owners: Array.isArray(t.owners) ? [...new Set(t.owners.map(o => ctlS(o, 80)).filter(Boolean))].slice(0, 10) : [], due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || "") ? t.due : "", status: "todo", pct: 0, note: ctlS(t.note, 500), ord: Date.now() + i, src: ctlS(t.src, 40), by: W.name, at: now, updatedAt: now }, updated_at: now })));
      await ctlLog(env, W, "إضافة مهام الكنترول", `${L.length} مهمة${(b.seed.length - L.length) ? ` (تُركت ${b.seed.length - L.length} موجودة)` : ""}`); return json({ ok: true, n: L.length, skipped: b.seed.length - L.length }); }
    const x = b.t || {}; const id = x.id ? ctlS(x.id, 40).replace(/[^\w-]/g, "") : ctlId(); const prev = x.id ? await getDoc(env, "ctltask/" + id).catch(() => null) : null;
    const isOwner = prev && (prev.owners || []).some(o => exSameName(o, W.name)); if (prev && !can("tasks", 3) && !isOwner && W.perms.tasks < 2) return deny();
    const t = { phase: ["before", "during", "after"].includes(x.phase) ? x.phase : (prev && prev.phase) || "before", title: ctlS(x.title ?? (prev && prev.title), 300), owners: Array.isArray(x.owners) ? [...new Set(x.owners.map(o => ctlS(o, 80)).filter(Boolean))].slice(0, 10) : (prev && prev.owners) || [], due: /^\d{4}-\d{2}-\d{2}$/.test(x.due || "") ? x.due : x.due === "" ? "" : (prev && prev.due) || "",
      status: ["todo", "doing", "done"].includes(x.status) ? x.status : (prev && prev.status) || "todo", pct: Math.max(0, Math.min(100, parseInt(x.pct ?? (prev && prev.pct), 10) || 0)), note: ctlS(x.note ?? (prev && prev.note), 500), ord: prev ? prev.ord || 0 : Date.now() };
    if (!t.title) return bad("title"); if (t.status === "done") t.pct = 100; if (t.pct === 100 && t.status !== "done") t.status = "done";
    let appr = prev && prev.appr || null; if (b.approve !== undefined) { if (!can("tasks", 3)) return deny(); appr = b.approve ? { by: W.name, at: now } : null; } if (t.status !== "done") appr = null;
    const T = { ...t, appr, doneAt: t.status === "done" ? (prev && prev.doneAt) || now : "", by: (prev && prev.by) || W.name, at: (prev && prev.at) || now, hist: [...((prev && prev.hist) || []), { by: W.name, at: now, status: t.status, pct: t.pct }].slice(-50) };
    await ctlPut(env, "ctltask", id, T); await ctlLog(env, W, prev ? "تحديث مهمة" : "إضافة مهمة", t.title.slice(0, 80) + ` (${({ todo: "لم تبدأ", doing: "قيد التنفيذ", done: "مكتملة" })[t.status]})`);
    const newOwners = t.owners.filter(o => !((prev && prev.owners) || []).some(x => exSameName(x, o)));
    if (newOwners.length && t.status !== "done") await notifyUsers(env, { src: "ctltask/" + id, ev: "task", key: "ctltask:" + id + ":" + newOwners.map(nName).join(","), title: "🗂️ تكليف جديد – أعمال الكنترول", body: t.title.slice(0, 180) + (t.due ? ` • الموعد ${t.due}` : ""), url: "#home", kind: "task" }, { names: newOwners }).catch(() => {});
    return json({ ok: true, id }); }
  /* supervisors and permissions: the system admin only */
  if (p === "/api/ctl/users") { if (W.role !== "sys") return deny();
    if (b.log) { const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.ctllog&order=id.desc&limit=400${b.key ? `&data->>key=eq.${encodeURIComponent(b.key)}` : ""}`); return json({ log: r.ok ? (await r.json()).map(x => x.data) : [] }); }
    const x = b.u || {}; const aid = ctlS(x.aid, 40).replace(/[^\w-]/g, ""); if (!aid) return bad("aid"); const acc = await getDoc(env, "accts/" + aid).catch(() => null); if (!acc || acc.status !== "active") return bad("acct");
    const prev = await getDoc(env, "ctlusr/a_" + aid).catch(() => null); const role = CTL_ROLES[x.role] && x.role !== "sys" ? x.role : (prev && prev.role) || "examsup";
    const perms = {}; for (const k of CTL_SECS) if (x.perms && x.perms[k] !== undefined) perms[k] = Math.max(0, Math.min(3, parseInt(x.perms[k], 10) || 0)); perms.users = 0;
    const U = { aid, name: acc.name, role, perms, grades: Array.isArray(x.grades) ? x.grades.map(String).filter(g => cfg.grades.some(z => z.id === g)) : (prev && prev.grades) || [], coms: Array.isArray(x.coms) ? x.coms.map(c => ctlS(c, 40)) : (prev && prev.coms) || [], note: ctlS(x.note ?? (prev && prev.note), 200), active: x.active === undefined ? (prev ? prev.active !== false : true) : !!x.active, by: (prev && prev.by) || W.name, at: (prev && prev.at) || now };
    await ctlPut(env, "ctlusr", "a_" + aid, U); await ctlLog(env, W, prev ? (U.active ? "تعديل صلاحيات مشرف" : "إيقاف مشرف") : "إضافة مشرف", `${acc.name} – ${CTL_ROLES[role]}`); return json({ ok: true }); }
  /* ===== المرحلة 2: الكروكي — the place of each student in the hall (idx), the hall's layout ===== */
  if (p === "/api/ctl/seat") { if (!can("coms", 2)) return deny(); if (!b.layout && await isLocked()) return lockedRes(); const cid = ctlS(b.com, 40).replace(/[^\w-]/g, ""); const C = await getDoc(env, "ctlcom/" + cid).catch(() => null); if (!C) return bad("com", 404);
    if (b.layout) { const L = b.layout; const c2 = { ...C, cols: Math.max(1, Math.min(12, parseInt(L.cols, 10) || C.cols || 4)), door: ["fr", "fl", "br", "bl"].includes(L.door) ? L.door : C.door || "fr", board: L.board === "back" ? "back" : "front", gap: Math.max(0, Math.min(11, parseInt(L.gap, 10) || 0)) };
      await ctlPut(env, "ctlcom", cid, c2); await ctlLog(env, W, "الكروكي", "تخطيط لجنة " + C.no); return json({ ok: true }); }
    const st = (await ctlAll(env, "ctlstu")).filter(s => s.com === cid); const sid = ctlS(b.sid, 40); const s = st.find(x => x.id === sid); if (!s) return bad("student");
    const cols = Math.max(1, +C.cols || 5); const maxIdx = Math.ceil(Math.max(+C.cap || 0, st.length, ...st.map(x => +x.idx || 0)) / cols) * cols; const to = parseInt(b.idx, 10) || 0;
    if (to < 1 || to > maxIdx) return json({ error: "noDesk", max: maxIdx }, 409); if (to === +s.idx) return json({ ok: true, same: true });
    const o = st.find(x => x.id !== s.id && +x.idx === to); if (o) return json({ error: "occupied", name: o.name, seat: o.seat || "" }, 409);
    await ctlUndoRec(env, W, "نقل طالب إلى مقعد فارغ", [{ id: "ctlstu/" + s.id, data: s }]); await upsert(env, [{ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: to, updatedAt: now }, updated_at: now }]);
    await ctlLog(env, W, "الكروكي", `لجنة ${C.no}: نقل ${s.name} (جلوس ${s.seat || "—"}) من المقعد ${s.idx || "—"} إلى المقعد الفارغ ${to}`, { before: { idx: s.idx }, after: { idx: to } }); return json({ ok: true }); }

  /* ===== المرحلة 3: الملاحظون — the pool, a fair distribution per exam period, the hand edits, the notices ===== */
  if (p === "/api/ctl/obs") { if (!can("inv", 2)) return deny();
    if (b.pool) { const P = (Array.isArray(b.pool) ? b.pool : []).slice(0, 300).map(x => ({ name: ctlS(x.name, 80), aid: ctlS(x.aid, 40).replace(/[^\w-]/g, ""), subj: [...new Set((Array.isArray(x.subj) ? x.subj : []).map(v => ctlS(v, 60)).filter(Boolean))].slice(0, 6), off: (Array.isArray(x.off) ? x.off : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 40), max: Math.max(0, Math.min(99, parseInt(x.max, 10) || 0)), out: !!x.out, dual: !!x.dual, outCor: !!x.outCor, reason: ctlS(x.reason, 200), cls: (Array.isArray(x.cls) ? x.cls : []).map(v => ctlS(v, 30)).slice(0, 12), spec: ctlS(x.spec, 60), periods: parseInt(x.periods, 10) || 0, role: ctlS(x.role, 40), src: x.src === "platform" ? "platform" : "", ext: ctlS(x.ext, 40), gone: !!x.gone && !x.ext })).filter(x => x.name);
      const seen = new Set(); const pool = P.filter(x => { const k = nName(x.name); if (seen.has(k)) return false; seen.add(k); return true; });
      await ctlPut(env, "ctlobs", "pool", { list: pool, by: W.name }); await ctlLog(env, W, "الملاحظون", `قائمة الملاحظين (${pool.length})`); return json({ ok: true, n: pool.length }); }
    const [sched, studs, coms, pool0, cur] = await Promise.all([ctlAll(env, "ctlsched"), ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), getDoc(env, "ctlobs/pool").catch(() => null), ctlAll(env, "ctlobs")]);
    const slots = ctlSlots(sched, studs, coms); const slotOf = k => slots.find(s => s.key === k);
    if (b.auto) { const per = Math.max(1, Math.min(4, parseInt(b.auto.per, 10) || 2)), res = Math.max(0, Math.min(10, parseInt(b.auto.reserve, 10) || 0)); const dt = /^\d{4}-\d{2}-\d{2}$/.test(String(b.auto.date || "")) ? String(b.auto.date) : "";
      /* one day only («توزيع اليوم»): the other days are kept exactly as they are */
      const want = (Array.isArray(b.auto.slots) && b.auto.slots.length ? slots.filter(s => b.auto.slots.includes(s.key)) : slots).filter(s => !dt || s.date === dt); if (!want.length) return bad("noSlots", 404);
      const pool = ((pool0 && pool0.list) || []).filter(x => !x.out && !x.gone); if (!pool.length) return bad("noPool"); const busy = new Set((await ctlAll(env, "ctlduty")).filter(d => d.slot && d.status !== "cancel").map(d => d.slot + "|" + nName(d.name)));
      const keepOthers = cur.filter(o => o.id !== "pool" && !want.some(s => s.key === o.id)); const one = new Set(Array.isArray(b.auto.one) ? b.auto.one.map(String) : []); const tm = await ctlTeachMap(env).catch(() => null);
      const act = studs.filter(s => s.com && !s.ex); const szm = new Map(); for (const s of act) { const k = s.com + "|" + String(s.grade); szm.set(k, (szm.get(k) || 0) + 1); }
      const preC = ctlCounts([], await ctlAll(env, "ctlduty"), await ctlAll(env, "ctlcors")); const X = { pre: preC, present: Array.isArray(b.auto.present) ? b.auto.present.map(x => ctlS(x, 80)).filter(Boolean).slice(0, 300) : null, dual: Array.isArray(b.auto.dual) ? b.auto.dual.map(x => ctlS(x, 80)).filter(Boolean).slice(0, 100) : null, maxPer: b.auto.maxPer, extras: b.auto.extras, size: (s, c) => s.grades.reduce((a, g) => a + (szm.get(c + "|" + g) || 0), 0) };
      const R = ctlObsAuto(pool, want, per, res, keepOthers, busy, one, tm, X); const dualAll = pool.filter(p => p.dual).length || (X.dual || []).length;
      if (b.dry) return json({ ok: true, plan: R.plan, short: R.short, gaps: R.gaps, repeats: R.repeats, resSubj: R.resSubj, extras: R.extras, dualUsed: R.dualUsed, reserveN: R.resN, load: R.load, teachers: pool.length, present: X.present ? X.present.length : pool.length });
      const had = cur.filter(o => want.some(s => s.key === o.id) && Object.values(o.coms || {}).some(a => a.length)); if (had.length && !b.confirm) return json({ error: "confirm", n: had.length }, 409);
      const needOf = c => one.has(String(c)) ? 1 : per;
      await upsert(env, R.plan.map(x => ({ id: "ctlobs/" + x.key, col: "ctlobs", data: { key: x.key, date: x.date, period: x.period, coms: x.coms, reserve: x.reserve, dual: x.dual || [], need: Object.fromEntries(Object.keys(x.coms).map(c => [c, needOf(c)])), by: W.name, at: now, updatedAt: now }, updated_at: now })));
      await ctlLog(env, W, "توزيع الملاحظين", `${dt ? "يوم " + dt + ": " : ""}${R.plan.length} فترة، ${per} لكل لجنة${one.size ? ` (${one.size} لجنة بملاحظ واحد)` : ""}${R.short ? `، نقص ${R.short} في ${R.gaps.length} لجنة` : ""}${R.dualUsed ? `، ${R.dualUsed} معلم بديل عن ملاحظين` : ""}${R.extras ? `، ${R.extras} دعماً إضافياً` : ""}${R.repeats ? `، تكرار ملاحظ في لجنته ${R.repeats}` : "، بلا تكرار للملاحظ في اللجنة نفسها"}`); return json({ ok: true, short: R.short, gaps: R.gaps, repeats: R.repeats, extras: R.extras, dualUsed: R.dualUsed }); }
    /* نقل معلم بين لجنتين (أو إلى/من الاحتياط) داخل فترة واحدة فقط — لا يمس بقية الأيام */
    if (b.move) { const k = ctlS(b.move.slot, 30).replace(/[^\w-]/g, ""); const S1 = slotOf(k); if (!S1) return bad("slot", 404); const O0 = cur.find(o => o.id === k); if (!O0) return bad("nodoc", 404);
      const nm = ctlS(b.move.name, 80), from = ctlS(b.move.from, 40), to = ctlS(b.move.to, 40); const O = { ...O0, coms: Object.fromEntries(Object.entries(O0.coms || {}).map(([c, L]) => [c, [...L]])), reserve: [...(O0.reserve || [])] };
      const place = c => c === "reserve" ? O.reserve : O.coms[c]; if (!nm || from === to || (from !== "reserve" && !S1.coms.includes(from)) || (to !== "reserve" && !S1.coms.includes(to))) return bad("fields");
      const src = place(from) || []; const i = src.findIndex(n => nName(n) === nName(nm)); if (i < 0) return bad("notin", 404); const dst = place(to) || (O.coms[to] = []);
      if (dst.some(n => nName(n) === nName(nm))) return bad("twice", 409); src.splice(i, 1); dst.push(src === O.reserve ? O0.reserve.find(n => nName(n) === nName(nm)) || nm : O0.coms[from].find(n => nName(n) === nName(nm)) || nm);
      if (from === "reserve") O.reserve = src; if (to === "reserve") O.reserve = dst; else O.coms[to] = dst; if (from !== "reserve") O.coms[from] = src;
      await upsert(env, [{ id: "ctlobs/" + k, col: "ctlobs", data: { ...O, id: undefined, by: W.name, updatedAt: now }, updated_at: now }]);
      const lb = c => c === "reserve" ? "الاحتياط" : "لجنة " + ((coms.find(x => x.id === c) || {}).no || ""); await ctlLog(env, W, "نقل ملاحظ", `${nm}: ${lb(from)} ← ${lb(to)} (${k})`); return json({ ok: true }); }
    /* غياب معلم: his places on that day go to the period's reserve first, then to the least-loaded free teacher; each replacement is recorded as «تغطية غياب» */
    if (b.absent) { const nm = ctlS(b.absent.name, 80), date = ctlS(b.absent.date, 10); if (!nm || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("fields"); const duties = await ctlAll(env, "ctlduty"); const pool = ((pool0 && pool0.list) || []);
      const load = new Map(); cur.filter(o => o.id !== "pool").forEach(o => [...Object.values(o.coms || {}).flat(), ...(o.reserve || [])].forEach(n => load.set(nName(n), (load.get(nName(n)) || 0) + 1)));
      const rep2 = [], ups = [], dutyRows = []; for (const S1 of slots.filter(x => x.date === date)) { const o = cur.find(x => x.id === S1.key); if (!o) continue; const O = { ...o, coms: { ...(o.coms || {}) }, reserve: [...(o.reserve || [])] }; let changed = false;
        O.reserve = O.reserve.filter(n => nName(n) !== nName(nm)) ; if (O.reserve.length !== (o.reserve || []).length) changed = true;
        for (const [cid, L] of Object.entries(O.coms)) { const i = L.findIndex(n => nName(n) === nName(nm)); if (i < 0) continue; changed = true; const inSlot = new Set([...Object.values(O.coms).flat(), ...O.reserve].map(nName));
          let by = O.reserve.shift(); if (!by) { const c = pool.filter(x => !x.out && !x.gone && !(x.off || []).includes(date) && nName(x.name) !== nName(nm) && !inSlot.has(nName(x.name)) && !duties.some(d => d.slot === S1.key && nName(d.name) === nName(x.name)) && !(x.subj || []).some(v => S1.subj.includes(v))).sort((a, c2) => (load.get(nName(a.name)) || 0) - (load.get(nName(c2.name)) || 0))[0]; by = c ? c.name : ""; }
          const L2 = [...L]; if (by) L2[i] = by; else L2.splice(i, 1); O.coms[cid] = L2; rep2.push({ slot: S1.key, com: (coms.find(c => c.id === cid) || {}).no, by: by || "—" }); if (by) { load.set(nName(by), (load.get(nName(by)) || 0) + 1); dutyRows.push({ id: "ctlduty/" + ctlId() + dutyRows.length, col: "ctlduty", data: { name: by, kind: "cover", label: CTL_DUTY.cover, slot: S1.key, date, from: S1.from, to: S1.to, place: "لجنة " + ((coms.find(c => c.id === cid) || {}).no || ""), status: "assigned", reason: "بدلاً من " + nm, by: W.name, at: now }, updated_at: now }); } }
        if (changed) ups.push({ id: "ctlobs/" + S1.key, col: "ctlobs", data: { ...O, id: undefined, updatedAt: now }, updated_at: now }); }
      for (const d of duties.filter(d => d.date === date && nName(d.name) === nName(nm) && d.status === "assigned")) dutyRows.push({ id: "ctlduty/" + d.id, col: "ctlduty", data: { ...d, id: undefined, status: "absent" }, updated_at: now });
      const pl = pool.map(x => nName(x.name) === nName(nm) ? { ...x, off: [...new Set([...(x.off || []), date])] } : x); ups.push({ id: "ctlobs/pool", col: "ctlobs", data: { ...(pool0 || {}), id: undefined, list: pl }, updated_at: now });
      await upsert(env, [...ups, ...dutyRows]); await ctlLog(env, W, "غياب معلم وإعادة التوزيع", `${nm} يوم ${date}: ${rep2.map(r => `لجنة ${r.com} ← ${r.by}`).join("، ") || "لا تكليفات"}`); return json({ ok: true, rep: rep2 }); }
    if (b.set) { const k = ctlS(b.set.slot, 30).replace(/[^\w-]/g, ""); const S1 = slotOf(k); if (!S1) return bad("slot", 404); const O = cur.find(o => o.id === k) || { coms: {}, reserve: [] };
      const L = v => [...new Set((Array.isArray(v) ? v : []).map(x => ctlS(x, 80)).filter(Boolean))].slice(0, 6);
      if (b.set.com === "reserve") O.reserve = L(b.set.names); else { const cid = ctlS(b.set.com, 40); if (!S1.coms.includes(cid)) return bad("com"); O.coms = { ...(O.coms || {}), [cid]: L(b.set.names) }; }
      /* the same person twice in one period is refused */
      const all = [...Object.values(O.coms).flat(), ...(O.reserve || [])].map(nName); const dup = all.find((x, i) => all.indexOf(x) !== i); if (dup && !b.force) return json({ error: "twice", name: dup }, 409);
      await ctlPut(env, "ctlobs", k, { key: k, date: S1.date, period: S1.period, coms: O.coms, reserve: O.reserve || [], by: W.name, at: now }); await ctlLog(env, W, "تعديل الملاحظين", `${S1.date} الفترة ${S1.period}`); return json({ ok: true }); }
    if (b.notify) { if (!can("inv", 3)) return deny(); const pool = (pool0 && pool0.list) || []; const C = new Map(coms.map(c => [c.id, c])); const mine = new Map();
      for (const o of cur.filter(o => o.id !== "pool" && o.date >= exToday())) { for (const [cid, L] of Object.entries(o.coms || {})) for (const n of L) { const k = nName(n); if (!mine.has(k)) mine.set(k, { name: n, L: [] }); mine.get(k).L.push(`${o.date} ف${o.period} لجنة ${(C.get(cid) || {}).no || ""}`); } for (const n of o.reserve || []) { const k = nName(n); if (!mine.has(k)) mine.set(k, { name: n, L: [] }); mine.get(k).L.push(`${o.date} ف${o.period} احتياط`); } }
      let sent = 0; for (const { name, L } of mine.values()) { const sig = L.join("|"); await notifyUsers(env, { src: "ctlobs/pool", ev: "obs", sig, key: "ctlobs:" + nName(name) + ":" + sig.length + ":" + L.length, title: "🗂️ جدول الملاحظة في الاختبارات", body: L.slice(0, 8).join(" • ") + (L.length > 8 ? ` • و${L.length - 8} أخرى` : ""), url: "#home", kind: "task" }, { names: [name] }).catch(() => {}); sent++; }
      await ctlLog(env, W, "إشعار الملاحظين", `${sent} ملاحظ`); return json({ ok: true, sent, known: pool.length }); }
    return bad("op"); }

  /* ===== المرحلة 3: سير اللجان — open, attendance, lateness, violations, close (per exam period × committee) ===== */
  if (p === "/api/ctl/att") { if (!can("att", 2)) return deny(); const k = ctlS(b.slot, 30).replace(/[^\w-]/g, ""), cid = ctlS(b.com, 40).replace(/[^\w-]/g, "");
    if (W.coms && W.coms.length && !W.coms.includes(cid)) return deny();
    const [sched, studs, coms] = await Promise.all([ctlAll(env, "ctlsched"), ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom")]); const S1 = ctlSlots(sched, studs, coms).find(s => s.key === k); if (!S1 || !S1.coms.includes(cid)) return bad("slot", 404);
    const mine = studs.filter(s => s.com === cid && !s.ex && S1.grades.includes(String(s.grade)) && gOk(s.grade)); const ids = new Set(mine.map(s => s.id));
    const A = (await getDoc(env, "ctlatt/" + k + "_" + cid).catch(() => null)) || { abs: [], late: [], viol: [] };
    if (A.closeAt && !b.reopen && !can("att", 3)) return json({ error: "closed" }, 409);
    const act = []; if (b.reopen) { if (!can("att", 3)) return deny(); A.closeAt = ""; A.closeBy = ""; act.push("إعادة فتح"); }
    /* opened by mistake: back to «لم تُفتح» (the attendance already entered is kept) */
    if (b.unopen) { if (!can("att", 3)) return deny(); A.openAt = ""; A.openBy = ""; A.closeAt = ""; A.closeBy = ""; act.push("إرجاع إلى «لم تُفتح»"); }
    if (b.open && !A.openAt) { A.openAt = now; A.openBy = W.name; act.push("فتح اللجنة واستلام الأسئلة"); }
    if (Array.isArray(b.abs)) { A.abs = b.abs.filter(x => ids.has(x)); act.push(`الغياب ${A.abs.length}`); }
    if (Array.isArray(b.late)) A.late = b.late.filter(x => ids.has(x) && !A.abs.includes(x));
    if (b.viol) { const v = b.viol; if (v.del) A.viol = (A.viol || []).filter(x => x.id !== v.del); else if (ids.has(v.sid)) { A.viol = [...(A.viol || []), { id: ctlId(), sid: v.sid, type: ctlS(v.type, 60), note: ctlS(v.note, 400), act: ctlS(v.act, 200), by: W.name, at: now }].slice(-50); act.push("مخالفة: " + ctlS(v.type, 60)); } }
    if (b.note !== undefined) A.note = ctlS(b.note, 600); if (b.obs) A.obs = (Array.isArray(b.obs) ? b.obs : []).map(x => ctlS(x, 80)).filter(Boolean).slice(0, 6);
    if (b.close) { if (!A.openAt) { A.openAt = now; A.openBy = W.name; } A.closeAt = now; A.closeBy = W.name; act.push("غلق اللجنة"); }
    A.hist = [...(A.hist || []), ...act.map(a => ({ a, by: W.name, at: now }))].slice(-60);
    await ctlPut(env, "ctlatt", k + "_" + cid, { ...A, key: k, com: cid, date: S1.date, period: S1.period, n: mine.length }); const C = coms.find(c => c.id === cid) || {};
    if (act.length) await ctlLog(env, W, "سير اللجان", `${S1.date} ف${S1.period} لجنة ${C.no}: ${act.join("، ")}`); return json({ ok: true, att: A }); }

  /* ===== المرحلتان 4 و5: أوراق الإجابة والمظاريف ومسار التصحيح — one envelope per exam session × committee ===== */
  if (p === "/api/ctl/env") { if (!can("papers", 2)) return deny(); const sid = ctlS(b.sid, 40).replace(/[^\w-]/g, ""); const S1 = await getDoc(env, "ctlsched/" + sid).catch(() => null); if (!S1) return bad("session", 404); if (!gOk(S1.grade)) return deny();
    const [studs, coms, envs, atts] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlAll(env, "ctlenv"), ctlAll(env, "ctlatt")]); const slot = S1.date + "_" + (S1.period || 1);
    const expect = cid => { const st = studs.filter(s => s.com === cid && !s.ex && String(s.grade) === String(S1.grade)); const A = atts.find(a => a.id === slot + "_" + cid); const abs = A ? (A.abs || []).filter(x => st.some(s => s.id === x)).length : 0; return { n: st.length, abs, present: st.length - abs, closed: !!(A && A.closeAt) }; };
    const targets = (b.bulk ? coms.filter(c => expect(c.id).n > 0) : coms.filter(c => c.id === ctlS(b.com, 40))).map(c => c.id); if (!targets.length) return bad("com", 404);
    const step = CTL_ENVST.findIndex(x => x[0] === b.step); const rows = [], skipped = [];
    for (const cid of targets) { const E = { ...(envs.find(e => e.id === sid + "_" + cid) || { steps: {} }) }; delete E.id; E.steps = { ...(E.steps || {}) }; const X = expect(cid); const C = coms.find(c => c.id === cid) || {};
      if (b.undo) { if (!can("papers", 3)) return deny(); if (step < 0) return bad("step"); const later = CTL_ENVST.slice(step + 1).find(x => E.steps[x[0]]); if (later) return json({ error: "later", need: later[1] }, 409); delete E.steps[CTL_ENVST[step][0]]; if (step === 0) E.recv = null; }
      else if (step >= 0) { if (E.steps[CTL_ENVST[step][0]]) { if (b.bulk || (b.who === undefined && b.note === undefined)) { skipped.push(C.no); continue; } }
        else { const miss = CTL_ENVST.slice(0, step).find(x => !E.steps[x[0]]); if (miss && !(b.force && can("papers", 3))) { if (b.bulk) { skipped.push(C.no); continue; } return json({ error: "order", need: miss[1] }, 409); }
          if (step === 0) { const n = b.bulk ? X.present : parseInt(b.n, 10); if (!(n >= 0)) return bad("count"); if (n !== X.present && !ctlS(b.note, 300) && !b.bulk) return json({ error: "mismatch", present: X.present, n }, 409); E.recv = { n, present: X.present, abs: X.abs, at: now, by: W.name, diff: n - X.present }; }
          E.steps[CTL_ENVST[step][0]] = { at: now, by: W.name, who: ctlS(b.who, 80), forced: b.force ? true : undefined }; }
        if (b.who !== undefined && !b.bulk) E.steps[CTL_ENVST[step][0]] = { ...E.steps[CTL_ENVST[step][0]], who: ctlS(b.who, 80) }; E.holder = ctlS(b.who, 80) || CTL_ENVST[step][2]; }
      if (b.note !== undefined && !b.bulk) E.note = ctlS(b.note, 400);
      E.hist = [...(E.hist || []), { a: step >= 0 ? (b.undo ? "تراجع: " : "") + CTL_ENVST[step][1] : "ملاحظة", by: W.name, at: now, who: ctlS(b.who, 80) }].slice(-60);
      rows.push({ id: "ctlenv/" + sid + "_" + cid, col: "ctlenv", data: { ...E, sid, com: cid, grade: S1.grade, subj: S1.subj, date: S1.date, expect: X.n, updatedAt: now }, updated_at: now }); }
    if (rows.length) await upsert(env, rows); await ctlLog(env, W, "أوراق الإجابة", `${S1.subj} – ${S1.date}: ${step >= 0 ? (b.undo ? "تراجع " : "") + CTL_ENVST[step][1] : "ملاحظة"} (${rows.length} مظروف)${skipped.length ? `، تُرك ${skipped.length}` : ""}`);
    return json({ ok: true, n: rows.length, skipped }); }

  /* ===== المرحلة 6: الأرشيف — a frozen copy of the whole period; starting a new period only from a fresh archive ===== */
  if (p === "/api/ctl/archive") { if (!can("reports", 1)) return deny();
    if (b.list) { const r = await sbRows(env, "col", ["ctlarc"], "id,title:data->>title,at:data->>at,by:data->>by,meta:data->>meta,auto:data->>auto"); return json({ list: r.filter(x => !x.id.includes("~")).map(x => ({ id: x.id.slice(7), title: x.title, at: x.at, by: x.by, auto: x.auto || "", meta: (() => { try { return JSON.parse(x.meta || "{}"); } catch (e) { return {}; } })() })).sort((a, c) => String(c.at).localeCompare(String(a.at))) }); }
    if (b.get) { const id = ctlS(b.get, 40).replace(/[^\w-]/g, ""); const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.ctlarc&id=like.${encodeURIComponent("ctlarc/" + id + "~")}*`); const parts = r.ok ? await r.json() : []; const out = {};
      for (const x of parts) { const d = x.data || {}; out[d.col] = [...(out[d.col] || []), ...(d.rows || [])]; } const M = await getDoc(env, "ctlarc/" + id).catch(() => null); if (!M) return bad("archive", 404); return json({ meta: M, data: out }); }
    if (!can("reports", 3)) return deny();
    /* a frozen copy of everything (used by «أرشفة», and automatically before wiping or restoring) */
    const ARC_COLS = ["ctlsched", "ctlstu", "ctlcom", "ctlroute", "ctlcor", "ctltask", "ctlobs", "ctlatt", "ctlenv", "ctlhall", "ctlmeta", "ctlusr", "ctlduty", "ctlcors"];
    const makeArc = async (title, auto) => { const id = new Date().toISOString().slice(0, 10).replace(/-/g, "") + "_" + ctlId().slice(-5); const D = await Promise.all(ARC_COLS.map(c => ctlAll(env, c))); const rows = []; const meta = {};
      ARC_COLS.forEach((c, i) => { meta[c] = D[i].length; for (let j = 0; j < D[i].length || j === 0; j += 300) rows.push({ id: `ctlarc/${id}~${c}~${j}`, col: "ctlarc", data: { col: c, rows: D[i].slice(j, j + 300) }, updated_at: now }); });
      rows.push({ id: `ctlarc/${id}~ctlcfg~0`, col: "ctlarc", data: { col: "ctlcfg", rows: [cfg] }, updated_at: now }); for (let i = 0; i < rows.length; i += 20) await upsert(env, rows.slice(i, i + 20));
      await ctlPut(env, "ctlarc", id, { title: ctlS(title, 120) || [cfg.title, cfg.term, cfg.year].filter(Boolean).join(" – ") || "نسخة الكنترول", auto: auto || "", at: now, by: W.name, meta: JSON.stringify(meta), cfg: { title: cfg.title, term: cfg.term, year: cfg.year } }); return { id, meta, D }; };
    const wipeCol = async c => { await sb(env, `/rest/v1/app_docs?col=eq.${encodeURIComponent(c)}`, { method: "DELETE" }); };
    if (b.make) { const { id, meta, D } = await makeArc(b.make.title); await ctlLog(env, W, "أرشفة", `نسخة كاملة (${D[1].length} طالب، ${D[0].length} جلسة)`); return json({ ok: true, id, meta }); }
    /* حذف جميع البيانات: never without a fresh full copy first — the copy can be restored */
    if (b.wipe) { if (W.role !== "sys") return deny(); if (b.wipe.confirm !== "حذف جميع البيانات") return json({ error: "confirm" }, 409); const K = b.wipe;
      const { id } = await makeArc("نسخة تلقائية قبل حذف جميع البيانات", "wipe");
      const cols = ["ctlsched", "ctlstu", "ctlcom", "ctlroute", "ctlcor", "ctltask", "ctlobs", "ctlatt", "ctlenv", "ctldv", "ctlmeta", "ctlduty", "ctlcors", "ctlundo", ...(K.keepHalls ? [] : ["ctlhall"]), ...(K.keepCfg ? [] : ["ctlcfg"]), ...(K.keepUsers ? [] : ["ctlusr"])];
      for (const c of cols) await wipeCol(c); await ctlLog(env, W, "حذف جميع بيانات الكنترول", `بعد حفظ نسخة كاملة (${id})${K.keepHalls ? "، أُبقيت القاعات" : ""}${K.keepCfg ? "، أُبقيت الإعدادات" : ""}${K.keepUsers ? "، أُبقي المشرفون" : ""}`); return json({ ok: true, backup: id }); }
    /* استرجاع نسخة: the current state is copied first, then every collection is replaced by the archived one */
    if (b.restore) { if (W.role !== "sys") return deny(); if (b.confirm !== "استرجاع") return json({ error: "confirm" }, 409); const aid = ctlS(b.restore, 40).replace(/[^\w-]/g, ""); const M = await getDoc(env, "ctlarc/" + aid).catch(() => null); if (!M) return bad("archive", 404);
      const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.ctlarc&id=like.${encodeURIComponent("ctlarc/" + aid + "~")}*`); const parts = r.ok ? await r.json() : []; const A = {}; for (const x of parts) { const d = x.data || {}; A[d.col] = [...(A[d.col] || []), ...(d.rows || [])]; }
      if (!Object.keys(A).length) return bad("empty", 409); const { id: bk } = await makeArc("نسخة تلقائية قبل الاسترجاع", "restore");
      for (const c of Object.keys(A)) { if (c === "ctlcfg") { if (A.ctlcfg[0]) await ctlPut(env, "ctlcfg", "main", A.ctlcfg[0]); continue; } if (c === "ctlusr" && !(A[c] || []).length) continue;
        await wipeCol(c); const L = A[c] || []; for (let i = 0; i < L.length; i += 200) await upsert(env, L.slice(i, i + 200).map(x => ({ id: c + "/" + x.id, col: c, data: { ...x, id: undefined }, updated_at: now }))); }
      await ctlLog(env, W, "استرجاع نسخة من الأرشيف", `${M.title} — حُفظت الحالة السابقة في ${bk}`); return json({ ok: true, backup: bk }); }
    if (b.delArc) { if (W.role !== "sys") return deny(); const aid = ctlS(b.delArc, 40).replace(/[^\w-]/g, ""); await sb(env, `/rest/v1/app_docs?id=like.${encodeURIComponent("ctlarc/" + aid + "~")}*`, { method: "DELETE" }); await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("ctlarc/" + aid)}`, { method: "DELETE" }); await ctlLog(env, W, "حذف نسخة من الأرشيف", aid); return json({ ok: true }); }
    if (b.reset) { if (W.role !== "sys") return deny(); const id = ctlS(b.reset.id, 40).replace(/[^\w-]/g, ""); const M = await getDoc(env, "ctlarc/" + id).catch(() => null); if (!M) return bad("archive", 404);
      if (Date.now() - Date.parse(M.at) > 2 * 36e5) return json({ error: "stale" }, 409); if (b.reset.confirm !== "بدء فترة جديدة") return json({ error: "confirm" }, 409);
      const clear = ["ctlsched", "ctlroute", "ctlcor", "ctlobs", "ctlatt", "ctlenv", ...(b.reset.studs ? ["ctlstu"] : [])];
      for (const c of clear) { const ids = (await ctlAll(env, c)).map(r => c + "/" + r.id).filter(x => x !== "ctlobs/pool"); for (let i = 0; i < ids.length; i += 100) await sb(env, `/rest/v1/app_docs?id=in.(${ids.slice(i, i + 100).map(x => '"' + x + '"').join(",")})`, { method: "DELETE" }); }
      for (const k of ["lock", "dist", "cards"]) await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent("ctlmeta/" + k)}`, { method: "DELETE" });
      if (b.reset.tasks) { const T = await ctlAll(env, "ctltask"); for (let i = 0; i < T.length; i += 100) await upsert(env, T.slice(i, i + 100).map(t => ({ id: "ctltask/" + t.id, col: "ctltask", data: { ...t, id: undefined, status: "todo", pct: 0, appr: null, doneAt: "", due: "", hist: [] }, updated_at: now }))); }
      if (!b.reset.studs) { const S = await ctlAll(env, "ctlstu"); for (let i = 0; i < S.length; i += 200) await upsert(env, S.slice(i, i + 200).map(s => ({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, com: "", idx: 0, seat: "", pin: "" }, updated_at: now }))); }
      await ctlLog(env, W, "بدء فترة اختبارات جديدة", `بعد الأرشفة ${id}${b.reset.studs ? " (مع حذف الطلاب)" : ""}`); return json({ ok: true }); }
    return bad("op"); }

  /* ===== المرحلة 6: التحليل الذكي — numbers only (no student names leave the school); Claude when the key is set ===== */
  if (p === "/api/ctl/ai") { if (!can("reports", 1)) return deny(); const sum = b.summary && typeof b.summary === "object" ? JSON.stringify(b.summary).slice(0, 12000) : "";
    const key = env.ANTHROPIC_API_KEY || ""; if (!key || !sum) return json({ engine: "rules" });
    const t = Date.now(), L = (aiRate.get("ctl:" + W.key) || []).filter(x => t - x < 36e5); if (L.length >= 12) return bad("rate", 429); L.push(t); aiRate.set("ctl:" + W.key, L);
    const sys = "أنت مستشار خبير في أعمال الكنترول والاختبارات في المدارس السعودية. تتلقى ملخصاً رقمياً لحالة الكنترول (لا أسماء طلاب). اكتب بالعربية الفصحى المختصرة: 1) تقييم الجاهزية في سطرين، 2) أهم المخاطر مرتبة حسب الأولوية مع السبب من الأرقام، 3) إجراءات عملية محددة لكل خطر ومن المسؤول عنها، 4) ملاحظة عن عدالة توزيع الملاحظين ولجان التصحيح. لا تخترع أرقاماً غير موجودة. استخدم عناوين قصيرة ونقاطاً.";
    try { const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model: env.AI_CLAUDE_MODEL || AI_CLAUDE_DEF, max_tokens: 1800, system: sys, messages: [{ role: "user", content: "ملخص حالة الكنترول:\n" + sum }] }) });
      if (!r.ok) return json({ engine: "rules", err: r.status }); const j = await r.json(); const text = (j.content || []).filter(c => c.type === "text").map(c => c.text).join("\n"); await ctlLog(env, W, "التحليل الذكي", "تحليل بالذكاء الاصطناعي"); return json({ engine: "claude", text }); }
    catch (e) { return json({ engine: "rules" }); } }

  return bad("not found", 404); }

async function handleQN(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const b = await req.json().catch(() => ({})); const now = new Date().toISOString();
  if (p === "/api/qn/board") {             /* the honour board: published stars only, names as the school decided */
    const cfg = await qnCfg(env); if (!cfg.active || cfg.board.on === false) return json({ on: false, title: cfg.title });
    const studs = new Map((await sbRows(env, "col", ["students"], "id,data")).map(r => [r.id.split("/").pop(), r.data || {}]));
    const nm = n => cfg.board.names === "none" ? "طالب من الأندلس" : cfg.board.names === "first" ? String(n || "").split(" ").slice(0, 2).join(" ") : n;
    const stars = (await qnAll(env, "qnnom")).filter(x => x.state === "published" && !x.deleted).map(x => { const s = studs.get(x.sid) || {}; return { id: x._id, name: nm(s.name || x.sname), grade: cfg.board.grade === false ? "" : s.grade || "", title: x.title, tname: x.tname, ach: x.ach || "", stage: x.stage || 0, at: x.publishedAt || x.updatedAt }; })
      .sort((a, b2) => String(b2.at).localeCompare(String(a.at)));
    return json({ on: true, title: cfg.title, stars, stages: cfg.stages, comp: cfg.comp });
  }
  if (!u.fam && u.level < LV.interact) return bad("forbidden", 403);
  const X = await qnCtx(env, u); const R = X.R; const cfg = X.cfg;
  if (!cfg.active && !R.plat) return bad("closed", 403);
  const deny = () => bad("forbidden", 403);
  const stu = sid => { const s = X.byId.get(sid); return s ? { id: s.id, name: s.name, grade: s.grade, g: s.g, sec: s.sec, teachers: s.teachers } : null; };
  /* ----------------------------------------------------------------- everything the caller may see */
  if (p === "/api/qn/me") {
    const [evs, logs, plans, noms, crs, enr, recs] = await Promise.all(["qnev", "qnlog", "qnplan", "qnnom", "qncrs", "qnenr", "qnrec"].map(c => qnAll(env, c)));
    const out = { today: todayKSA(), cycle: qnCycle(cfg), role: { plat: R.plat, sup: R.sup, acad: R.acad, talent: R.talent, staff: R.staff, fam: R.fam, name: R.name, supScope: R.supScope, teacherPub: cfg.teacherPub.some(t => nName(t) === nName(R.name)) } };
    out.cfg = R.plat ? cfg : { ...cfg, supervisors: undefined, academy: undefined, talent: undefined, extra: undefined, exclude: undefined, teacherPub: undefined };
    if (R.fam) {
      const K = [...X.kids].filter(id => X.byId.has(id));
      out.students = K.map(stu);
      out.evs = evs.filter(d => qnEvVisible(X, d)).map(d => { const o = { ...d }; delete o.log; delete o.retNote; return o; });
      out.logs = cfg.logToParents ? logs.filter(d => K.includes(d.sid) && !d.deleted) : [];
      out.plans = plans.filter(d => K.includes(d.sid) && d.state === "approved");
      out.noms = noms.filter(d => K.includes(d.sid) && ["approved", "published"].includes(d.state) && !d.deleted).map(d => ({ _id: d._id, sid: d.sid, title: d.title, tname: d.tname, ach: d.ach, state: d.state, stage: d.stage || 0, publishedAt: d.publishedAt }));
      const myEnr = enr.filter(e => K.includes(e.sid) && !e.deleted);
      out.enr = myEnr.map(e => { const o = { ...e }; delete o.log; return o; });
      out.crs = crs.filter(c => !c.deleted && ["open", "closed"].includes(c.status)).map(c => qnCourseFor(c, myEnr.find(e => e.cid === c._id), R));
      out.recs = recs.filter(d => K.includes(d.sid) && !d.deleted);
      return json(out);
    }
    const vis = sid => R.plat || X.mine.has(sid);
    out.students = X.studs.filter(s => vis(s.id) || R.acad || R.talent).map(s => ({ ...stu(s.id), mine: X.mine.has(s.id) }));
    out.evs = evs.filter(d => qnEvVisible(X, d));
    out.logs = logs.filter(d => (vis(d.sid) && !d.deleted) || (R.plat && d.deleted));
    out.plans = plans.filter(d => vis(d.sid));
    out.noms = noms.filter(d => (R.plat || R.talent || vis(d.sid) || d.tkey === R.tkey) && (!d.deleted || R.plat));
    out.crs = crs.filter(c => !c.deleted || R.plat).map(c => qnCourseFor(c, null, R));
    out.enr = enr.filter(e => R.plat || R.acad || crs.some(c => c._id === e.cid && c.trainer && nName(c.trainer.name) === nName(R.name)));
    out.recs = recs.filter(d => vis(d.sid) && !d.deleted);
    if (R.plat) {
      out.staff = (await sbRows(env, "col", ["accts"], "id,data")).filter(r => (r.data || {}).status === "active" && STAFF_ROLES.includes((r.data || {}).role)).map(r => ({ aid: r.id.split("/").pop(), name: r.data.name || "", role: r.data.role }));
      out.ttTeachers = [...new Set(X.studs.flatMap(s => s.teachers))].sort((a, b2) => a.localeCompare(b2, "ar"));
      out.audit = (await qnAll(env, "qnaud")).sort((a, b2) => String(b2.at).localeCompare(String(a.at))).slice(0, 400);
    }
    return json(out);
  }
  if (R.fam) {                                /* families: enrol a child in a course, answer its tests, send a recitation */
    const sid = String(b.sid || "");
    if (p === "/api/qn/enr/new") {
      if (!X.kids.has(sid)) return deny(); const c = await getDoc(env, "qncrs/" + qnS(b.cid, 60)); if (!c || c.deleted || c.status !== "open") return bad("closed", 409);
      const all = await qnAll(env, "qnenr"); if (all.some(e => e.cid === b.cid && e.sid === sid && !e.deleted && e.state !== "cancelled")) return bad("dup", 409);
      if (c.seats && all.filter(e => e.cid === b.cid && !e.deleted && e.state !== "cancelled").length >= +c.seats) return bad("full", 409);
      const id = qnId(); const fee = Math.max(0, (+c.price || 0) - (+c.disc || 0));
      const e = qnEnrCalc({ cid: b.cid, cname: c.name, sid, sname: qnParName(X, sid), fee, payments: [], att: {}, state: "active", by: "ولي الأمر", at: now, log: [] }, c);
      e.log = qnLog(e, X, "تسجيل من بوابة ولي الأمر"); await qnPut(env, "qnenr", id, e); await qnAudit(env, X, "تسجيل في دورة: " + c.name, "qnenr/" + id, sid);
      await qnNotify(env, { title: "📚 تسجيل جديد في دورة قرآنية", body: `${e.sname} • ${c.name}${fee ? ` • الرسوم ${fee} ريال` : ""}` }, { roles: ["adm"], names: cfg.academy.map(x => x.name) });
      return json({ ok: true, id });
    }
    if (p === "/api/qn/enr/test") {
      const id = qnS(b.id, 60); const e = await getDoc(env, "qnenr/" + id); if (!e || !X.kids.has(e.sid)) return deny();
      const c = await getDoc(env, "qncrs/" + e.cid); const kind = b.kind === "post" ? "post" : "pre"; const Q = (c && c[kind]) || []; if (!Q.length) return bad("no test");
      if (kind === "post" && !["paid", "free", "waived"].includes(e.payState)) return bad("unpaid", 409);
      const A = Array.isArray(b.answers) ? b.answers : []; const right = Q.filter((q, i) => +A[i] === +q.a).length; const sc = Math.round(right / Q.length * 100);
      const d = qnEnrCalc({ ...e, [kind]: sc, [kind + "At"]: now }, c); d.log = qnLog(e, X, kind === "pre" ? "إجابة الاختبار القبلي" : "إجابة الاختبار البعدي", sc + "%");
      await qnPut(env, "qnenr", id, d); return json({ ok: true, score: sc, right, n: Q.length });
    }
    if (p === "/api/qn/rec/save") {
      if (!X.kids.has(sid)) return deny(); const a = b.audio || {}; const hasA = /^[a-f0-9]{16,64}$/.test(String(a.id || ""));
      /* «اقرأ وصحّح»: the automatic word check is kept with the recitation (the audio is optional then) */
      const dr = b.drill && typeof b.drill === "object" ? { mode: qnS(b.drill.mode, 20), acc: Math.max(0, Math.min(100, +b.drill.acc || 0)), n: +b.drill.n || 0, ok: +b.drill.ok || 0,
        errors: (Array.isArray(b.drill.errors) ? b.drill.errors : []).slice(0, 60).map(e => ({ ayah: +e.ayah || 0, word: qnS(e.word, 60), heard: qnS(e.heard, 60), s: e.s === "wrong" ? "wrong" : "miss" })),
        tj: Object.fromEntries(QN_TJG.filter(g => b.drill.tj && b.drill.tj[g] && typeof b.drill.tj[g] === "object").map(g => [g, { n: Math.max(0, Math.min(999, +b.drill.tj[g].n || 0)), ex: (Array.isArray(b.drill.tj[g].ex) ? b.drill.tj[g].ex : []).slice(0, 4).map(x => qnS(x, 40)) }])) } : null;
      if (!hasA && !dr) return bad("audio");
      const id = qnId(); const s = X.byId.get(sid) || {};
      await qnPut(env, "qnrec", id, { sid, sname: s.name, surah: +b.surah || 0, sname2: qnS(b.surahName, 40), from: +b.from || 1, to: +b.to || +b.from || 1, page: +b.page >= 1 && +b.page <= 604 ? +b.page : null, audio: hasA ? { id: a.id, type: qnS(a.type, 60) } : null, drill: dr, note: qnS(b.note, 500), state: "new", by: "ولي الأمر / الطالب", at: now });
      await qnAudit(env, X, "إرسال تلاوة للمعلم", "qnrec/" + id, sid);
      await qnNotify(env, { title: "🎙️ تلاوة جديدة للتقييم", body: `${s.name} • ${qnS(b.surahName, 40)} ${b.from}-${b.to}` }, { names: s.teachers || [] });
      return json({ ok: true, id });
    }
    return deny();
  }
  /* ----------------------------------------------------------------- staff */
  if (p === "/api/qn/ev/save") {
    const id = b.id ? qnS(b.id, 60) : qnId(); const cur = b.id ? await getDoc(env, "qnev/" + id) : null;
    if (b.id && !cur) return bad("not found", 404);
    const sid = cur ? cur.sid : String(b.sid || ""); if (!qnCan(X, sid)) return deny();
    const own = !cur || cur.tkey === R.tkey;
    if (cur && !own && !R.sup) return deny();
    if (cur && !R.plat && own && !["draft", "returned"].includes(cur.state) && !R.sup) return bad("locked", 409);
    if (cur && cur.deleted) return bad("deleted", 409);
    const s = X.byId.get(sid); const e = b.ev || {};
    const scores = {}; for (const a of cfg.axes) for (const it of a.items || []) { const v = (e.scores || {})[it.id]; if (v === "na") scores[it.id] = "na"; else if (v !== undefined && v !== "" && v !== null) scores[it.id] = Math.max(0, Math.min(+it.max || 5, +v || 0)); }
    const SC = qnScore(cfg, scores);
    const prevs = (await qnAll(env, "qnev")).filter(x => x.sid === sid && x._id !== id && !x.deleted && x.state !== "draft" && String(x.date || "") <= String(e.date || now.slice(0, 10))).sort((a, b2) => String(b2.date).localeCompare(String(a.date)));
    const prev = prevs[0];
    const d = { ...(cur || {}), sid, sname: s.name, grade: s.grade, sec: s.sec, kind: ["daily", "weekly", "monthly", "term", "re"].includes(e.kind) ? e.kind : "weekly", date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || "") ? e.date : now.slice(0, 10), period: qnS(e.period, 60),
      scores, ax: SC.ax, pct: SC.pct, level: SC.level, prevPct: prev ? prev.pct : null, prevId: prev ? prev._id : "", growth: prev ? Math.round((SC.pct - prev.pct) * 10) / 10 : null,
      strengths: qnS(e.strengths, 1500), needs: qnS(e.needs, 1500), notes: qnS(e.notes, 2000), recs: qnS(e.recs, 1500), next: qnS(e.next, 800),
      memo: { surah: qnS((e.memo || {}).surah, 60), from: +((e.memo || {}).from) || 0, to: +((e.memo || {}).to) || 0, pages: qnS((e.memo || {}).pages, 30) },
      audio: Array.isArray(e.audio) ? e.audio.filter(a => /^[a-f0-9]{16,64}$/.test(String(a.id || ""))).slice(0, 6).map(a => ({ id: a.id, type: qnS(a.type, 60), name: qnS(a.name, 80) })) : (cur && cur.audio) || [] };
    if (!cur) { d.teacher = R.name; d.tkey = R.tkey; d.createdBy = R.name; d.createdAt = now; d.state = "draft"; }
    let act = cur ? (R.plat && !["draft", "returned"].includes(cur.state) ? "تعديل الإدارة بعد الاعتماد" : "تعديل التقييم") : "إنشاء التقييم";
    let note = null;
    if (b.submit && ["draft", "returned"].includes(d.state)) {
      const tp = cfg.teacherPub.some(t => nName(t) === nName(R.name));
      if (R.plat) { d.state = cfg.autoPub ? "published" : "approved"; d.approvedBy = R.name; d.approvedAt = now; if (d.state === "published") { d.publishedBy = R.name; d.publishedAt = now; } act = "اعتماد الإدارة"; }
      else if (tp) { d.state = "published"; d.publishedBy = R.name; d.publishedAt = now; act = "نشر مباشر (صلاحية ممنوحة من الإدارة)"; }
      else if (R.sup && R.supScope) { d.state = cfg.flow === "sup" ? (cfg.autoPub ? "published" : "approved") : "supok"; d.supBy = R.name; d.supAt = now; act = "اعتماد المشرف"; }
      else { d.state = "submitted"; d.submittedAt = now; act = "إرسال للمشرف"; const sups = qnSupsFor(X, sid);
        note = [{ title: "📖 تقييم قرآني بانتظار الاعتماد", body: `${s.name} • ${R.name}` }, sups.length ? { names: sups } : { roles: ["adm"] }]; }
      if (d.state === "published") note = [{ title: "📖 تقرير ابنكم في «ورتّل القرآن ترتيلاً»", body: `${s.name}: ${d.level} (${d.pct}%)`, url: "#qn-s-" + sid }, { sids: [sid] }];
    }
    d.log = qnLog(cur || {}, X, act, b.note); await qnPut(env, "qnev", id, d); await qnAudit(env, X, act, "qnev/" + id, sid);
    if (note) await qnNotify(env, note[0], note[1]);
    return json({ ok: true, id, state: d.state, pct: d.pct, level: d.level });
  }
  if (p === "/api/qn/ev/act") {
    const id = qnS(b.id, 60); const d = await getDoc(env, "qnev/" + id); if (!d) return bad("not found", 404);
    const act = String(b.act || ""); const sname = d.sname; let st = d.state, lab = "", note = null;
    const inScope = R.plat || (R.sup && X.mine.has(d.sid));
    if (act === "approve") { if (!inScope) return deny();
      if (R.plat) { if (!["submitted", "supok"].includes(d.state)) return bad("state", 409); st = cfg.autoPub ? "published" : "approved"; d.approvedBy = R.name; d.approvedAt = now; lab = "اعتماد الإدارة"; }
      else { if (d.state !== "submitted") return bad("state", 409); st = cfg.flow === "sup" ? (cfg.autoPub ? "published" : "approved") : "supok"; d.supBy = R.name; d.supAt = now; lab = "اعتماد المشرف";
        if (st === "supok") note = [{ title: "📖 تقييم قرآني ينتظر الاعتماد النهائي", body: `${sname} • ${d.teacher}` }, { roles: ["adm"] }]; }
      if (st === "published") { d.publishedBy = R.name; d.publishedAt = now; }
    } else if (act === "return") { if (!inScope || !["submitted", "supok", "approved"].includes(d.state)) return bad("state", 409); st = "returned"; d.retNote = qnS(b.note, 800); lab = "إعادة للمعلم";
      note = [{ title: "↩️ أُعيد تقييم قرآني للتعديل", body: `${sname}: ${qnS(b.note, 120)}` }, { names: [d.teacher] }];
    } else if (act === "publish") { if (!(R.plat || (R.sup && cfg.supPub && X.mine.has(d.sid)))) return deny(); if (!["approved", "hidden"].includes(d.state)) return bad("state", 409); st = "published"; d.publishedBy = R.name; d.publishedAt = now; lab = d.state === "hidden" ? "إعادة إظهار التقرير" : "نشر لولي الأمر";
    } else if (act === "hide") { if (!R.plat || d.state !== "published") return bad("state", 409); st = "hidden"; lab = "إخفاء التقرير المنشور";
    } else if (act === "reopen") { if (!R.plat || !["approved", "published", "hidden", "supok"].includes(d.state)) return bad("state", 409); st = "returned"; d.retNote = qnS(b.note, 800) || "أعادت الإدارة فتح التقييم للتعديل"; lab = "إعادة فتح للتعديل";
      note = [{ title: "✏️ أُعيد فتح تقييم قرآني للتعديل", body: `${sname}` }, { names: [d.teacher] }];
    } else if (act === "delete") { if (!(R.plat || (d.tkey === R.tkey && ["draft", "returned"].includes(d.state)))) return deny(); d.deleted = true; d.deletedBy = R.name; d.deletedAt = now; lab = "حذف (أرشفة)";
    } else if (act === "restore") { if (!R.plat) return deny(); d.deleted = false; lab = "استرجاع من الأرشيف";
    } else return bad("act");
    if (st === "published" && d.state !== "published") note = [{ title: "📖 تقرير ابنكم في «ورتّل القرآن ترتيلاً»", body: `${sname}: ${d.level} (${d.pct}%)`, url: "#qn-s-" + d.sid }, { sids: [d.sid] }];
    d.state = st; d.log = qnLog(d, X, lab, b.note); await qnPut(env, "qnev", id, d); await qnAudit(env, X, lab, "qnev/" + id, d.sid, b.note);
    if (note) await qnNotify(env, note[0], note[1]);
    return json({ ok: true, state: st });
  }
  if (p === "/api/qn/log/save") {
    const id = b.id ? qnS(b.id, 60) : qnId(); const cur = b.id ? await getDoc(env, "qnlog/" + id) : null; const e = b.log || {};
    const sid = cur ? cur.sid : String(b.sid || ""); if (!qnCan(X, sid)) return deny(); if (cur && cur.tkey !== R.tkey && !R.sup) return deny();
    if (b.del) { if (!cur) return bad("not found", 404); const d = { ...cur, deleted: true, deletedBy: R.name, deletedAt: now, log: qnLog(cur, X, "حذف (أرشفة)") }; await qnPut(env, "qnlog", id, d); await qnAudit(env, X, "حذف سجل حفظ", "qnlog/" + id, sid); return json({ ok: true }); }
    if (b.restore) { if (!R.plat || !cur) return deny(); await qnPut(env, "qnlog", id, { ...cur, deleted: false, log: qnLog(cur, X, "استرجاع") }); await qnAudit(env, X, "استرجاع سجل حفظ", "qnlog/" + id, sid); return json({ ok: true }); }
    const s = X.byId.get(sid); const from = Math.max(1, +e.from || 1), to = Math.max(from, +e.to || from);
    const d = { ...(cur || {}), sid, sname: s.name, sec: s.sec, date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || "") ? e.date : now.slice(0, 10), type: e.type === "review" ? "review" : "new", surah: Math.max(1, Math.min(114, +e.surah || 1)), surahName: qnS(e.surahName, 40) || QN_SNAMES[Math.max(0, Math.min(113, (+e.surah || 1) - 1))], from, to, ayahs: Math.max(0, Math.min(400, +e.ayahs || (to - from + 1))),
      mastery: Math.max(0, Math.min(100, +e.mastery || 0)), errors: Math.max(0, Math.min(99, +e.errors || 0)), errNote: qnS(e.errNote, 500), notes: qnS(e.notes, 800), status: ["done", "redo", "review"].includes(e.status) ? e.status : "done" };
    if (!cur) { d.teacher = R.name; d.tkey = R.tkey; d.at = now; }
    d.log = qnLog(cur || {}, X, cur ? "تعديل" : "تسجيل تسميع"); await qnPut(env, "qnlog", id, d); await qnAudit(env, X, (cur ? "تعديل" : "تسجيل") + " تسميع: " + d.surahName + " " + d.from + "-" + d.to, "qnlog/" + id, sid);
    return json({ ok: true, id });
  }
  if (p === "/api/qn/plan/save") {
    const sid = String(b.sid || ""); const per = b.per === "m" ? "m" : "w"; const pid = sid + "_" + per; if (!qnCan(X, sid)) return deny();
    const cur = (await getDoc(env, "qnplan/" + pid)) || {}; const s = X.byId.get(sid);
    if (b.act) { if (!R.sup) return deny(); const st = b.act === "approve" ? "approved" : "returned"; const d = { ...cur, state: st, revBy: R.name, revAt: now, revNote: qnS(b.note, 500), log: qnLog(cur, X, st === "approved" ? "اعتماد الخطة" : "إعادة الخطة", b.note) };
      await qnPut(env, "qnplan", pid, d); await qnAudit(env, X, d.log.slice(-1)[0].act, "qnplan/" + pid, sid);
      if (st === "returned" && cur.by) await qnNotify(env, { title: "↩️ أُعيدت خطة حفظ للتعديل", body: s.name }, { names: [cur.by] });
      return json({ ok: true, state: st }); }
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map(x => ({ type: x.type === "review" ? "review" : "new", surah: Math.max(1, Math.min(114, +x.surah || 1)), surahName: qnS(x.surahName, 40), from: Math.max(1, +x.from || 1), to: Math.max(1, +x.to || +x.from || 1), due: qnS(x.due, 10), note: qnS(x.note, 200) }));
    const auto = !cfg.planApproval || R.sup;
    const d = { ...cur, sid, sname: s.name, per, items, note: qnS(b.note, 800), from: qnS(b.from, 10), to: qnS(b.to, 10), by: R.name, at: now, state: b.submit ? (auto ? "approved" : "pending") : "draft", log: qnLog(cur, X, b.submit ? (auto ? "إعداد الخطة واعتمادها" : "إرسال الخطة للاعتماد") : "حفظ مسودة الخطة") };
    await qnPut(env, "qnplan", pid, d); await qnAudit(env, X, d.log.slice(-1)[0].act, "qnplan/" + pid, sid);
    if (d.state === "pending") { const sups = qnSupsFor(X, sid); await qnNotify(env, { title: "🗓️ خطة حفظ بانتظار الاعتماد", body: `${s.name} • ${R.name}` }, sups.length ? { names: sups } : { roles: ["adm"] }); }
    return json({ ok: true, state: d.state });
  }
  if (p === "/api/qn/nom/save") {         /* teacher → supervisor review → school approval → published on the honour board */
    const id = b.id ? qnS(b.id, 60) : qnId(); const cur = b.id ? await getDoc(env, "qnnom/" + id) : null;
    if (cur) { const act = String(b.act || ""); let st = cur.state, lab = "", note = null; const d = { ...cur };
      if (act === "review") { if (!(R.sup || R.talent) || cur.state !== "nominated") return bad("state", 409); st = "reviewed"; lab = "مراجعة المشرف"; d.revBy = R.name; note = [{ title: "🌟 ترشيح قرآني ينتظر اعتماد الإدارة", body: `${cur.sname} • ${cur.tname}` }, { roles: ["adm"] }]; }
      else if (act === "approve") { if (!R.plat || !["nominated", "reviewed"].includes(cur.state)) return bad("state", 409); st = "approved"; lab = "اعتماد الإدارة"; d.apprBy = R.name; d.apprAt = now; note = [{ title: "🌟 ترشيح ابنكم في نجوم الأندلس القرآنية", body: `${cur.sname}: ${cur.tname}`, url: "#qn" }, { sids: [cur.sid] }]; }
      else if (act === "publish") { if (!R.plat || !["approved", "unpub"].includes(cur.state)) return bad("state", 409); st = "published"; lab = "النشر في لوحة الشرف"; d.publishedAt = now; }
      else if (act === "unpublish") { if (!R.plat || cur.state !== "published") return bad("state", 409); st = "unpub"; lab = "إخفاء من لوحة الشرف"; }
      else if (act === "reject") { if (!(R.plat || R.sup || R.talent)) return deny(); st = "rejected"; lab = "عدم اعتماد الترشيح"; note = [{ title: "ترشيح لم يُعتمد", body: `${cur.sname} • ${cur.tname}: ${qnS(b.note, 100)}` }, { names: [cur.by] }]; }
      else if (act === "stage") { if (!(R.plat || R.talent)) return deny(); d.stage = Math.max(0, Math.min(cfg.stages.length - 1, +b.stage || 0)); lab = "مرحلة المسابقة: " + cfg.stages[d.stage]; if (d.stage > (cur.stage || 0)) note = [{ title: "🏆 تأهل ابنكم في المسابقة القرآنية", body: `${cur.sname}: ${cfg.stages[d.stage]}` }, { sids: [cur.sid] }]; }
      else if (act === "judge") { if (!(R.plat || R.talent)) return deny(); d.judges = { ...(cur.judges || {}), [R.tkey]: { name: R.name, score: Math.max(0, Math.min(100, +b.score || 0)), note: qnS(b.note, 300) } }; const J = Object.values(d.judges); d.jAvg = Math.round(J.reduce((a, j) => a + j.score, 0) / J.length * 10) / 10; lab = "درجة لجنة التحكيم"; }
      else if (act === "ach") { if (!(R.plat || R.talent)) return deny(); d.ach = qnS(b.ach, 300); lab = "تعديل وصف الإنجاز"; }
      else if (act === "delete") { if (!(R.plat || (cur.tkey === R.tkey && cur.state === "nominated"))) return deny(); d.deleted = true; lab = "حذف (أرشفة)"; }
      else if (act === "restore") { if (!R.plat) return deny(); d.deleted = false; lab = "استرجاع"; }
      else return bad("act");
      d.state = st; d.log = qnLog(cur, X, lab, b.note); await qnPut(env, "qnnom", id, d); await qnAudit(env, X, lab + " – " + cur.tname, "qnnom/" + id, cur.sid, b.note);
      if (note) await qnNotify(env, note[0], note[1]); return json({ ok: true, state: st });
    }
    const sid = String(b.sid || ""); if (!(qnCan(X, sid) || R.talent)) return deny(); if (!X.byId.has(sid)) return bad("student");
    const t = cfg.titles.find(x => x.id === b.title) || (b.title === "comp" ? { id: "comp", name: cfg.comp.name || "المسابقة القرآنية السنوية" } : null); if (!t) return bad("title");
    const all = await qnAll(env, "qnnom"); if (all.some(x => x.sid === sid && x.title === t.id && !x.deleted && !["rejected"].includes(x.state) && String(x.period || "") === qnS(b.period, 40))) return bad("dup", 409);
    const s = X.byId.get(sid);
    const d = { sid, sname: s.name, grade: s.grade, sec: s.sec, title: t.id, tname: t.name, reason: qnS(b.reason, 1200), evidence: qnS(b.evidence, 600), metrics: b.metrics && typeof b.metrics === "object" ? { pct: +b.metrics.pct || 0, growth: +b.metrics.growth || 0, ayahs: +b.metrics.ayahs || 0 } : {}, ach: qnS(b.ach || b.reason, 300), period: qnS(b.period, 40),
      state: "nominated", stage: 0, by: R.name, tkey: R.tkey, at: now };
    d.log = qnLog({}, X, "ترشيح"); await qnPut(env, "qnnom", id, d); await qnAudit(env, X, "ترشيح: " + t.name, "qnnom/" + id, sid);
    const sups = qnSupsFor(X, sid); await qnNotify(env, { title: "🌟 ترشيح جديد في نجوم الأندلس القرآنية", body: `${s.name} • ${t.name} • ${R.name}` }, { names: [...sups, ...cfg.talent.map(x => x.name)], ...(sups.length ? {} : { roles: ["adm"] }) });
    return json({ ok: true, id });
  }
  if (p === "/api/qn/rec/review") {
    const id = qnS(b.id, 60); const d = await getDoc(env, "qnrec/" + id); if (!d || !qnCan(X, d.sid)) return deny();
    /* the teacher's judgement of each tajweed rule: 4 متقن • 3 جيد • 2 مقبول • 1 يحتاج تدريب */
    const tr = {}; if (b.tj && b.tj.rules && typeof b.tj.rules === "object") for (const g of QN_TJG) { const v = Math.round(+b.tj.rules[g] || 0); if (v >= 1 && v <= 4) tr[g] = v; }
    const tv = Object.values(tr); const tj = tv.length || (b.tj && b.tj.note) ? { rules: tr, score: tv.length ? Math.round(tv.reduce((x, y) => x + y, 0) / tv.length * 25) : null, note: qnS(b.tj && b.tj.note, 600) } : (d.tj || null);
    const n = { ...d, state: "reviewed", score: Math.max(0, Math.min(100, +b.score || 0)), voice: b.voice === "" || b.voice == null ? null : Math.max(0, Math.min(100, +b.voice || 0)), tj, feedback: qnS(b.feedback, 1200), revBy: R.name, revAt: now };   /* «مختبر الأصوات»: correctness and beauty of voice are separate */
    await qnPut(env, "qnrec", id, n); await qnAudit(env, X, "تقييم تلاوة مرسلة", "qnrec/" + id, d.sid);
    await qnNotify(env, { title: "🎙️ قيّم المعلم تلاوة ابنكم", body: `${d.sname}: ${n.score}%${tj && tj.score != null ? ` • التجويد ${tj.score}%` : ""}`, url: "#qn-mushaf" }, { sids: [d.sid] });
    return json({ ok: true });
  }
  if (p === "/api/qn/rec/save") {          /* a teacher records the student in class */
    const sid = String(b.sid || ""); if (!qnCan(X, sid)) return deny(); const a = b.audio || {}; if (!/^[a-f0-9]{16,64}$/.test(String(a.id || ""))) return bad("audio");
    const id = qnId(); const s = X.byId.get(sid);
    await qnPut(env, "qnrec", id, { sid, sname: s.name, surah: +b.surah || 0, sname2: qnS(b.surahName, 40), from: +b.from || 1, to: +b.to || 1, audio: { id: a.id, type: qnS(a.type, 60) }, note: qnS(b.note, 500), state: "new", by: R.name, at: now });
    await qnAudit(env, X, "رفع تسجيل صوتي للطالب", "qnrec/" + id, sid); return json({ ok: true, id });
  }
  /* ----------------------------------------------------------------- academy */
  if (p === "/api/qn/crs/save") {
    if (!R.acad) return deny(); const id = b.id ? qnS(b.id, 60) : qnId(); const cur = b.id ? (await getDoc(env, "qncrs/" + id)) || {} : {}; const c = b.crs || {};
    if (b.del || b.restore) { if (!R.plat) return deny(); await qnPut(env, "qncrs", id, { ...cur, deleted: !!b.del, log: qnLog(cur, X, b.del ? "حذف (أرشفة)" : "استرجاع") }); await qnAudit(env, X, (b.del ? "حذف دورة: " : "استرجاع دورة: ") + cur.name, "qncrs/" + id); return json({ ok: true }); }
    const Q = L => (Array.isArray(L) ? L : []).slice(0, 40).map(q => ({ q: qnS(q.q, 400), opts: (Array.isArray(q.opts) ? q.opts : []).slice(0, 6).map(o => qnS(o, 200)), a: Math.max(0, +q.a || 0) })).filter(q => q.q && q.opts.length > 1);
    const d = { ...cur, name: qnS(c.name, 140) || "دورة قرآنية", desc: qnS(c.desc, 3000), cat: qnS(c.cat, 60), mode: c.mode === "inperson" ? "inperson" : c.mode === "mixed" ? "mixed" : "online", grades: (Array.isArray(c.grades) ? c.grades : []).map(Number).filter(Boolean),
      price: Math.max(0, +c.price || 0), disc: Math.max(0, +c.disc || 0), offer: qnS(c.offer, 200), dur: qnS(c.dur, 60), seats: Math.max(0, +c.seats || 0), status: ["draft", "open", "closed", "hidden"].includes(c.status) ? c.status : "draft",
      trainer: c.trainer && c.trainer.name ? { name: qnS(c.trainer.name, 100), aid: qnS(c.trainer.aid, 60) } : null, cover: qnS(c.cover, 80),
      sessions: (Array.isArray(c.sessions) ? c.sessions : []).slice(0, 60).map(s => ({ at: qnS(s.at, 20), title: qnS(s.title, 140), link: /^https?:\/\//.test(s.link || "") ? qnS(s.link, 400) : "" })),
      materials: (Array.isArray(c.materials) ? c.materials : []).slice(0, 60).map(m => ({ t: qnS(m.t, 140), type: ["video", "audio", "file", "link"].includes(m.type) ? m.type : "link", url: /^(https?:\/\/|\/_blob\/)/.test(m.url || "") ? qnS(m.url, 400) : "" })).filter(m => m.url),
      pre: Q(c.pre), post: Q(c.post), cert: { att: Math.max(0, Math.min(100, +((c.cert || {}).att) || 75)), post: Math.max(0, Math.min(100, +((c.cert || {}).post) || 60)) } };
    if (!b.id) { d.by = R.name; d.at = now; }
    const opened = d.status === "open" && cur.status !== "open" && !cur.announced; if (opened) d.announced = now;
    d.log = qnLog(cur, X, b.id ? "تعديل الدورة" : "إنشاء الدورة"); await qnPut(env, "qncrs", id, d); await qnAudit(env, X, (b.id ? "تعديل دورة: " : "إنشاء دورة: ") + d.name, "qncrs/" + id);
    if (opened && b.announce !== false) await qnNotify(env, { title: "📚 دورة قرآنية جديدة مفتوحة للتسجيل", body: `${d.name}${d.price ? ` • ${Math.max(0, d.price - d.disc)} ريال` : " • مجانية"}`, url: "#qn-academy" }, d.grades.length ? { roles: ["par"], grades: d.grades.map(g => ["", "الأول", "الثاني", "الثالث"][g] || g) } : { roles: ["par"] });
    return json({ ok: true, id });
  }
  if (p === "/api/qn/enr/new") {
    if (!R.acad) return deny(); const sid = String(b.sid || ""); const c = await getDoc(env, "qncrs/" + qnS(b.cid, 60)); if (!c || !X.byId.has(sid)) return bad("bad");
    const all = await qnAll(env, "qnenr"); if (all.some(e => e.cid === b.cid && e.sid === sid && !e.deleted && e.state !== "cancelled")) return bad("dup", 409);
    const id = qnId(); const fee = Math.max(0, (+c.price || 0) - (+c.disc || 0));
    const e = qnEnrCalc({ cid: b.cid, cname: c.name, sid, sname: qnParName(X, sid), fee, payments: [], att: {}, state: "active", by: R.name, at: now }, c); e.log = qnLog({}, X, "تسجيل من الإدارة");
    await qnPut(env, "qnenr", id, e); await qnAudit(env, X, "تسجيل في دورة: " + c.name, "qnenr/" + id, sid); return json({ ok: true, id });
  }
  if (p === "/api/qn/enr/act") {
    const id = qnS(b.id, 60); const e = await getDoc(env, "qnenr/" + id); if (!e) return bad("not found", 404); const c = (await getDoc(env, "qncrs/" + e.cid)) || {};
    const trainer = c.trainer && nName(c.trainer.name) === nName(R.name); const act = String(b.act || ""); const d = { ...e }; let lab = "", note = null;
    if (!(R.acad || (trainer && ["att", "score", "cert"].includes(act)))) return deny();
    if (act === "pay") { const amt = Math.round((+b.amt || 0) * 100) / 100; if (!(amt > 0)) return bad("amt"); d.payments = [...(e.payments || []), { amt, method: qnS(b.method, 40) || "تحويل بنكي", ref: qnS(b.ref, 80), note: qnS(b.note, 200), at: now, by: R.name }]; lab = `تسجيل سداد ${amt} ريال`; }
    else if (act === "unpay") { d.payments = (e.payments || []).filter((x, i) => i !== +b.i); lab = "حذف دفعة"; }
    else if (act === "fee") { d.fee = Math.max(0, +b.fee || 0); d.discNote = qnS(b.note, 200); lab = `تعديل الرسوم إلى ${d.fee} ريال`; }
    else if (act === "waive") { d.waived = !!b.on; lab = b.on ? "إعفاء من الرسوم" : "إلغاء الإعفاء"; }
    else if (act === "att") { d.att = { ...(e.att || {}), [Math.max(0, +b.i || 0)]: !!b.on }; lab = "تحضير"; }
    else if (act === "score") { if (b.pre != null) d.pre = Math.max(0, Math.min(100, +b.pre)); if (b.post != null) d.post = Math.max(0, Math.min(100, +b.post)); lab = "رصد درجات الاختبار"; }
    else if (act === "cancel") { d.state = "cancelled"; lab = "إلغاء التسجيل"; }
    else if (act === "reactivate") { d.state = "active"; lab = "إعادة تفعيل التسجيل"; }
    else if (act === "cert") { qnEnrCalc(d, c); if (!d.certOk && !(R.plat && b.force)) return bad("cert conditions", 409);
      const n = (await qnAll(env, "qnenr")).filter(x => x.cert).length + 1; d.cert = { no: `QN-${new Date().getFullYear()}-${String(n).padStart(4, "0")}`, at: now, by: R.name }; d.state = "done"; lab = "إصدار الشهادة";
      note = [{ title: "🎓 شهادة إتمام دورة قرآنية", body: `${e.sname}: ${c.name}`, url: "#qn-academy" }, { sids: [e.sid] }]; }
    else return bad("act");
    qnEnrCalc(d, c);
    d.log = qnLog(e, X, lab, b.note); await qnPut(env, "qnenr", id, d); await qnAudit(env, X, lab + " – " + (c.name || ""), "qnenr/" + id, e.sid);
    if (note) await qnNotify(env, note[0], note[1]); return json({ ok: true, enr: d });
  }
  if (p === "/api/qn/remind") {
    if (!(R.plat || R.sup || R.acad)) return deny();
    if (b.kind === "session") { const c = await getDoc(env, "qncrs/" + qnS(b.cid, 60)); if (!c) return bad("bad"); const sids = (await qnAll(env, "qnenr")).filter(e => e.cid === b.cid && e.state === "active" && !e.deleted).map(e => e.sid);
      if (sids.length) await qnNotify(env, { title: "⏰ تذكير بموعد التدريب القرآني", body: `${c.name}: ${qnS(b.text, 200)}`, url: "#qn-academy" }, { sids }); return json({ ok: true, n: sids.length }); }
    const evs = await qnAll(env, "qnev"); const cyc = qnCycle(cfg); const from = cyc.from; const miss = new Map();
    X.studs.filter(s => R.plat || X.mine.has(s.id)).forEach(s => { if (!evs.some(e => e.sid === s.id && !e.deleted && String(e.date) >= from)) (s.teachers || []).forEach(t => { if (!miss.has(t)) miss.set(t, []); miss.get(t).push(s.name); }); });
    for (const [t, L] of miss) await qnNotify(env, { title: "📖 طلاب لم يُقيَّموا بعد في «ورتّل القرآن»", body: `${L.length} طالب في الدورة الحالية (حتى ${cyc.to}): ${L.slice(0, 4).join("، ")}${L.length > 4 ? "…" : ""}` }, { names: [t] });
    await qnAudit(env, X, "إرسال تذكير للمعلمين", "remind"); return json({ ok: true, teachers: miss.size, students: [...miss.values()].reduce((a, L) => a + L.length, 0) });
  }
  if (p === "/api/qn/cfg") {
    if (!R.plat) return deny(); const c = b.cfg || {}; const old = (await getDoc(env, "qncfg/main").catch(() => null)) || {};
    const ppl = L => (Array.isArray(L) ? L : []).slice(0, 60).map(x => ({ aid: qnS(x.aid, 60), name: qnS(x.name, 100), grades: (x.grades || []).map(Number).filter(Boolean), teachers: (x.teachers || []).map(t => qnS(t, 100)).slice(0, 40) })).filter(x => x.name);
    const axes = (Array.isArray(c.axes) ? c.axes : []).slice(0, 12).map(a => ({ id: qnS(a.id, 30).replace(/[^\w-]/g, "") || qnId(), name: qnS(a.name, 80), w: Math.max(0, Math.min(100, +a.w || 0)), items: (Array.isArray(a.items) ? a.items : []).slice(0, 20).map(it => ({ id: qnS(it.id, 30).replace(/[^\w-]/g, "") || qnId(), name: qnS(it.name, 120), max: +it.max === 10 ? 10 : 5 })).filter(it => it.name) })).filter(a => a.name && a.items.length);
    const levels = (Array.isArray(c.levels) ? c.levels : []).slice(0, 8).map(([m, n]) => [Math.max(0, Math.min(100, +m || 0)), qnS(n, 40)]).filter(x => x[1]);
    const titles = (Array.isArray(c.titles) ? c.titles : []).slice(0, 30).map(t => ({ id: qnS(t.id, 30).replace(/[^\w-]/g, "") || qnId(), name: qnS(t.name, 80), crit: qnS(t.crit, 300), on: t.on !== false })).filter(t => t.name);
    const sObj = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).slice(0, 80).map(([k, v]) => [qnS(k, 120), (Array.isArray(v) ? v : []).map(x => qnS(x, 60)).slice(0, 200)]));
    const d = { ...old, active: c.active !== false, title: qnS(c.title, 120) || "وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا", sub: qnS(c.sub, 120), branch: qnS(c.branch, 160), axes: axes.length ? axes : QN_DEF_AXES, levels: levels.length ? levels : QN_DEF_LEVELS, titles: titles.length ? titles : QN_DEF_TITLES,
      stages: (Array.isArray(c.stages) ? c.stages : []).map(s => qnS(s, 60)).filter(Boolean).slice(0, 8), flow: c.flow === "sup" ? "sup" : "admin", autoPub: !!c.autoPub, supPub: !!c.supPub, teacherPub: (Array.isArray(c.teacherPub) ? c.teacherPub : []).map(t => qnS(t, 100)).slice(0, 60), planApproval: c.planApproval !== false,
      supervisors: ppl(c.supervisors), academy: ppl(c.academy), talent: ppl(c.talent), hideTeachers: (Array.isArray(c.hideTeachers) ? c.hideTeachers : []).map(t => qnS(t, 100)).filter(Boolean).slice(0, 100), extra: sObj(c.extra), exclude: sObj(c.exclude), subj: qnS(c.subj, 200) || QN_SUBJ,
      logToParents: c.logToParents !== false, parentMsg: c.parentMsg !== false, remindDays: Math.max(1, Math.min(90, +c.remindDays || 14)),
      board: { on: (c.board || {}).on !== false, names: ["full", "first", "none"].includes((c.board || {}).names) ? c.board.names : "full", grade: (c.board || {}).grade !== false },
      periods: (Array.isArray(c.periods) ? c.periods : []).slice(0, 20).map(x => ({ id: qnS(x.id, 30) || qnId(), name: qnS(x.name, 80), from: qnS(x.from, 10), to: qnS(x.to, 10) })).filter(x => x.name),
      comp: { name: qnS((c.comp || {}).name, 120) || "المسابقة القرآنية السنوية", on: (c.comp || {}).on !== false }, cycle: { type: QN_CYC.includes((c.cycle || {}).type) ? c.cycle.type : "2week", days: Math.max(1, Math.min(120, +((c.cycle || {}).days) || 14)), start: /^\d{4}-\d{2}-\d{2}$/.test((c.cycle || {}).start || "") ? c.cycle.start : "" },
      desc: qnS(c.desc, 300), descPar: qnS(c.descPar, 300), tpl: ["royal", "green", "sand"].includes(c.tpl) ? c.tpl : "royal", font: QN_FONTS.includes(c.font) ? c.font : "Amiri", logoSize: Math.max(48, Math.min(160, +c.logoSize || 96)), bgOp: Math.max(10, Math.min(100, c.bgOp == null ? 45 : +c.bgOp)) };
    await qnPut(env, "qncfg", "main", d); await qnAudit(env, X, "تحديث إعدادات المنظومة", "qncfg/main"); return json({ ok: true });
  }
  return bad("not found", 404);
}

/* ---------- the signed-in person's own profile (top bar): photo + the few fields they may change themselves.
   Name, role, phone and linked children always come from the school's records and cannot be changed here. ---------- */
RULES.push(["uprof", "admin", "admin"]);
const PROF_ROLE = { teacher: "معلم", supervisor: "مشرف تربوي", principal: "مدير المدرسة", deputy: "وكيل المدرسة", admin: "إداري", coordinator: "منسق", staff: "موظف", subjsup: "مشرف تخصصي" };
/* =====================================================================================================
   «المتواجدون الآن»: each signed-in staff page says «I am here» every minute while it is open (here/<feed id>);
   the administration sees who is on the platform now (photo or initials, since when, which section).  admin-only collection.
   ===================================================================================================== */
async function handleHere(req, env, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401); const t = u.tok || {};
  const b = await req.json().catch(() => ({})); const now = Date.now(), iso = new Date(now).toISOString();
  if (p === "/api/here") {
    if (u.fam || u.level < LV.interact || !t.id) return json({ ok: false });
    const key = String(t.id).replace(/[^\w-]/g, "").slice(0, 60); const id = "here/" + key; const cur = (await getDoc(env, id).catch(() => null)) || {};
    if (b.bye) { if (cur.at) await upsert(env, [{ id, col: "here", data: { ...cur, out: iso }, updated_at: iso }]); return json({ ok: true }); }      /* signed out: no longer «now», still in «a little while ago» */
    const last = Date.parse(cur.at || "") || 0; const page = String(b.page || "").replace(/[<>]/g, "").slice(0, 60), dev = b.dev === "m" ? "m" : "d";
    if (now - last < 40e3 && cur.page === page) return json({ ok: true, same: true });          /* at most one write a minute per person */
    let role = cur.role || "", aid = String(t.aid || ""); if (!role || cur.aid !== aid) { const a = aid ? await getDoc(env, "accts/" + aid.replace(/[^\w-]/g, "")).catch(() => null) : null; role = t.r === "admin" ? "الإدارة" : (a && (PROF_ROLE[a.role] || a.role)) || "منسوب المدرسة"; }
    await upsert(env, [{ id, col: "here", data: { n: t.n === "staff" ? "منسوب المدرسة" : String(t.n || "").slice(0, 80), role, aid, admin: u.level >= LV.admin, page, dev, at: iso, since: now - last > 10 * 60e3 ? iso : (cur.since || iso) }, updated_at: iso }]);
    return json({ ok: true }); }
  /* the list: the administration only */
  if (u.level < LV.admin) return bad("forbidden", 403);
  const rows = (await sbRows(env, "col", ["here"], "id,data")).map(r => ({ key: r.id.slice(5), ...(r.data || {}) })).filter(x => x.at && now - Date.parse(x.at) < 30 * 60e3);
  const ph = new Map((await sbRows(env, "id", rows.map(x => "uprof/" + x.key), "id,data")).map(r => [r.id.slice(6), (r.data || {}).photo || ""]));
  const me = String(t.id || "");
  const out = rows.filter(x => x.key !== me).map(x => ({ n: x.n, role: x.role, page: x.page, dev: x.dev, admin: !!x.admin, since: x.since, at: x.out || x.at, on: now - Date.parse(x.at) < 150e3 && !x.out, photo: ph.get(x.key) || "" }))
    .sort((a, c) => (c.on - a.on) || String(c.at).localeCompare(String(a.at)));
  return json({ now, on: out.filter(x => x.on), recent: out.filter(x => !x.on) });
}
async function handleProf(req, env) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  const t = u.tok; if (!t) return bad("forbidden", 403);
  const key = String(t.id || (t.r === "admin" ? "adm_root" : "")).replace(/[^\w-]/g, "").slice(0, 60); if (!key) return bad("no profile", 403);
  const b = await req.json().catch(() => ({})); const id = "uprof/" + key; const cur = (await getDoc(env, id).catch(() => null)) || {};
  let role = "", kids = [], title = "";
  if (t.r === "admin") role = "مدير المنصة";
  else if (t.r === "fam") { const st = new Map((await sbRows(env, "id", (t.sids || []).slice(0, 12).map(x => "students/" + x), "id,data")).map(r => [r.id.split("/").pop(), r.data || {}]));
    kids = (t.sids || []).map(x => st.get(x)).filter(Boolean).map(s => ({ name: s.name || "", grade: s.grade || "" })); role = "ولي أمر / طالب"; }
  else { const a = t.aid ? await getDoc(env, "accts/" + String(t.aid).replace(/[^\w-]/g, "")).catch(() => null) : null; role = (a && (PROF_ROLE[a.role] || a.role)) || (t.r === "sup" ? "قيادة مدرسية" : "منسوب المدرسة"); title = (a && (a.title || a.spec)) || ""; }
  const view = () => ({ name: t.n === "staff" ? "منسوب المدرسة" : (t.n || ""), role, title, kids, photo: cur.photo || "", nick: cur.nick || "", email: cur.email || "", about: cur.about || "", updatedAt: cur.updatedAt || "" });
  if (b.op === "set") {
    const d = { ...cur };
    if (b.photo !== undefined) { const ph = String(b.photo || ""); if (ph && !/^[a-f0-9]{16,64}$/.test(ph)) return bad("photo"); d.photo = ph; }
    if (b.nick !== undefined) d.nick = String(b.nick || "").replace(/[<>]/g, "").trim().slice(0, 40);
    if (b.email !== undefined) { const em = String(b.email || "").trim().slice(0, 100); if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return bad("email"); d.email = em; }
    if (b.about !== undefined) d.about = String(b.about || "").replace(/[<>]/g, "").trim().slice(0, 200);
    const now = new Date().toISOString(); d.updatedAt = now; await upsert(env, [{ id, col: "uprof", data: d, updated_at: now }]); Object.assign(cur, d);
  }
  return json(view());
}

export default {
  async scheduled(ev, env, ctx) { if (env.SUPABASE_SECRET) ctx.waitUntil(runQueue(env).catch(() => {})); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p.startsWith("/_blob/")) return await handleBlob(req, env, ctx, p.slice(7));
      if (p.startsWith("/_mushaf/") && req.method === "GET") return await handleMushaf(req, env, ctx, p);
      if (p === "/sw.js") return new Response(SW_JS, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache", "service-worker-allowed": "/" } });
      if (p === "/manifest.webmanifest") return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json; charset=utf-8" } });
      if (p === "/app-icon.png") return new Response(Uint8Array.from(atob(APP_ICONS["/icon-192.png"]), c => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      if (APP_ICONS[p]) return new Response(Uint8Array.from(atob(APP_ICONS[p]), c => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      if (p === "/api/d1" && req.method === "GET") return new Response(D1_PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      if (p.startsWith("/api/")) {
        if (!env.SUPABASE_SECRET || !env.SUPABASE_URL) return bad("server not configured: add SUPABASE_SECRET", 500);
        if (p === "/api/d1/migrate" && req.method === "POST") return await handleD1(req, env);
        if (p === "/api/card" || p.startsWith("/api/card/")) return await handleCard(req, env, ctx, p);
        if (req.method !== "POST") return bad("method", 405);
        if (p === "/api/q") { if (ctx && Date.now() - lastQueue > 60e3) { lastQueue = Date.now(); ctx.waitUntil(runQueue(env).catch(() => {})); } return await handleQuery(req, env); }
        if (p === "/api/w") return await handleWrite(req, env, ctx);
        if (p.startsWith("/api/push/")) return await handlePush(req, env, ctx, p);
        if (p === "/api/ai") return await handleAI(req, env);
        if (p.startsWith("/api/dup/")) return await handleDup(req, env, ctx, p);
        if (p.startsWith("/api/cv/")) return await handleCV(req, env, ctx, p);
        if (p.startsWith("/api/ex/")) return await handleEX(req, env, ctx, p);
        if (p.startsWith("/api/ss/")) return await handleSS(req, env, ctx, p);
        if (p.startsWith("/api/pln/")) return await handlePln(req, env, ctx, p);
        if (p.startsWith("/api/qn/")) return await handleQN(req, env, ctx, p);
        if (p.startsWith("/api/gb/")) return await handleGB(req, env, ctx, p);
    if (p.startsWith("/api/ctl/")) return await handleCTL(req, env, ctx, p);
    if (p === "/api/ntf/sync") { const u = await who(req, env); if (u.badTok || !(u.tok && u.tok.id)) return json({ removed: 0 }); return json(await ntfValidateFeed(env, String(u.tok.id), await ntfCtx(env))); }
        if (p === "/api/login") return await handleLogin(req, env);
        if (p === "/api/import") return await handleImport(req, env);
        if (p === "/api/acct") return await handleAcct(req, env);
        if (p === "/api/people") return await handlePeople(req, env);
        if (p === "/api/fam") return await handleFam(req, env);
        if (p === "/api/fammsg/reply") return await handleFamReply(req, env, ctx);
        if (p === "/api/chess/register") return await handleChessRegister(req, env);
        if (p === "/api/chess/card") return await handleChessCard(req, env);
        if (p === "/api/extproof") return await handleExtProof(req, env);
        if (p === "/api/pm") return await handlePM(req, env, ctx);
        if (p === "/api/upload") return await handleUpload(req, env);
        if (p === "/api/prof") return await handleProf(req, env);
        if (p === "/api/time") return json({ now: Date.now() });
        if (p === "/api/here" || p === "/api/here/list") return await handleHere(req, env, p);   /* one clock for everyone (Saudi time is computed from it) */
        return bad("not found", 404);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      return bad(String(e && e.message || e).slice(0, 300), 500);
    }
  }
};
