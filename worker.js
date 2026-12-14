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
RULES.push(["wpsubcfg/sup", "interact", "admin"], ["ctlcfg", "admin", "admin"], ["ctlsched", "admin", "admin"], ["ctlstu", "admin", "admin"], ["ctlcom", "admin", "admin"], ["ctlroute", "admin", "admin"], ["ctlcor", "admin", "admin"], ["ctltask", "admin", "admin"], ["ctlusr", "admin", "admin"], ["ctllog", "admin", "admin"], ["ctl_del", "admin", "admin"], ["ctlobs", "admin", "admin"], ["ctlatt", "admin", "admin"], ["ctlenv", "admin", "admin"], ["ctlarc", "admin", "admin"], ["ctlhall", "admin", "admin"], ["ctldv", "admin", "admin"], ["ctlmeta", "admin", "admin"], ["here", "admin", "admin"], ["gbex", "admin", "admin"], ["gbex_del", "admin", "admin"], ["gbrem", "admin", "admin"], ["gbtn", "admin", "admin"], ["gbopen", "admin", "admin"], ["ntflog", "admin", "admin"], ["ntfsrc", "admin", "admin"], ["cvplan", "admin", "admin"], ["excfg", "admin", "admin"], ["exev", "admin", "admin"], ["exnom", "admin", "admin"], ["exobj", "admin", "admin"], ["exprize", "admin", "admin"], ["exlog", "admin", "admin"], ["exstate", "admin", "admin"], ["exarch", "admin", "admin"], ["wpss", "admin", "admin"], ["wpsrev", "admin", "admin"], ["expub", "view", "admin"], ["expubc", "admin", "admin"], ["cvisit", "admin", "admin"], ["cvfb", "admin", "admin"], ["cvcfg", "interact", "admin"], ["cvbank", "interact", "admin"]);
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
function applyPaths(base, list) {
  const out = base && typeof base === "object" && !Array.isArray(base) ? JSON.parse(JSON.stringify(base)) : {};
  for (const [path, val] of list) {
    let cur = out;
    for (let i = 0; i < path.length - 1; i++) { const k = path[i]; if (!cur[k] || typeof cur[k] !== "object" || Array.isArray(cur[k])) cur[k] = {}; cur = cur[k]; }
    const last = path[path.length - 1];
    if (val && typeof val === "object" && !Array.isArray(val) && val.$del === 1) delete cur[last]; else cur[last] = val;
  }
  return out;
}
async function patchDoc(env, id, col, list) {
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
      for (const [wk, sids] of Object.entries(sub)) ctx.waitUntil(ssNotifySubmit(env, segs(id)[1], wk, sids, segs(id)[0] === "rwpt").catch(() => {}));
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
e.waitUntil(self.registration.showNotification(d.title||"مدارس الأندلس",{body:d.body||"",icon:"/app-icon.png?v=2",badge:"/app-icon.png?v=2",dir:"rtl",lang:"ar",tag:d.tag||d.id,renotify:false,requireInteraction:d.imp==="urgent",data:{url:d.url||"/"}}));});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.url)||"/",self.location.origin).href.replace(/\\/(#|$)/,"/$1");
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(L=>{for(const c of L){if(c.url.startsWith(self.location.origin)){c.focus();c.navigate?c.navigate(u):0;return;}}return self.clients.openWindow(u);}));});`;
const MANIFEST = JSON.stringify({ name: "منصة مدارس الأندلس الأهلية", short_name: "مدارس الأندلس", start_url: "/#home", scope: "/", display: "standalone", dir: "rtl", lang: "ar", background_color: "#ffffff", theme_color: "#fbfaf6", icons: [{ src: "/app-icon.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" }] });

const APP_ICON = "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";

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
   «مساعد الأندلس الذكي».
   With the secret ANTHROPIC_API_KEY set (wrangler secret put ANTHROPIC_API_KEY) the assistant is Claude (Anthropic), streamed word by word,
   able to read an attached image and to help with real work: writing, lesson preparation, explaining, planning — in addition to
   answering from the platform data the signed-in person is allowed to see. Without the key it falls back to the Cloudflare model.
   Model: env.AI_CLAUDE_MODEL (default claude-sonnet-5-5).                                                                        */
const AI_CLAUDE_DEF = "claude-sonnet-5-5";
const AI_ROLE_AR = { admin: "إداري في المدرسة", staff: "معلم أو موظف في المدرسة", fam: "ولي أمر أو طالب", guest: "زائر غير مسجّل" };
function aiSystem(u, ctx, claude) {
  const role = u.level >= LV.admin ? "admin" : u.level >= LV.interact ? "staff" : u.fam ? "fam" : "guest";
  const help = {
    admin: "ساعد الإدارة في: قراءة مؤشرات المنصة وتحليلها، صياغة التعاميم والإعلانات والخطابات الرسمية ورسائل أولياء الأمور، إعداد خطط ومحاضر اجتماعات وتقارير، اقتراح حلول للمشكلات التربوية والإدارية.",
    staff: "ساعد المعلم في: تحضير الدروس وكتابة الأهداف والأنشطة واستراتيجيات التدريس، إعداد أسئلة اختبارات وأوراق عمل وسلالم تقدير، صياغة رسائل لأولياء الأمور، شرح المفاهيم بطرق متنوعة، تنظيم وقته ومهامه في المنصة.",
    fam: "ساعد ولي الأمر والطالب في: فهم الخطة الأسبوعية والواجبات، شرح الدروس والمفاهيم بأسلوب مبسّط مع أمثلة، وضع خطة مذاكرة، الاستعداد للاختبارات. مع الطالب: علّمه خطوة بخطوة وشجّعه على التفكير، ولا تكتفِ بإعطاء حلّ الواجب جاهزاً.",
    guest: "عرّف الزائر بالمنصة وبالمدرسة وبكيفية الدخول والتسجيل، وأجب عن الأسئلة العامة."
  }[role];
  return `أنت «مساعد الأندلس»، المساعد الذكي لمنصة مدارس الأندلس الأهلية – المرحلة المتوسطة${claude ? "، وتعمل بنموذج Claude من شركة Anthropic" : ""}.
المستخدم الآن: ${AI_ROLE_AR[role]}${u.tok && u.tok.n ? " – " + u.tok.n : ""}. اليوم ${todayKSA()}.

كيف تعمل:
- أنت مساعد حقيقي ومتمكّن، لست محرّك بحث في المنصة فقط. ${help}
- أجب عن الأسئلة العامة (اللغة العربية، الرياضيات، العلوم، الإنجليزية، الدراسات الاجتماعية، المهارات الرقمية، التربية، الكتابة…) من معرفتك بدقة ووضوح.
- معلومات المنصة والمدرسة (أسماء، خطط، مواعيد، أرقام، مهام، طلاب) تؤخذ فقط من «بيانات المنصة» أدناه. لا تخترع منها شيئاً. إن لم تجدها فقل ذلك بوضوح ودُلّ على الصفحة المناسبة.
- البيانات أدناه هي كل ما يحق لهذا المستخدم رؤيته. لا تذكر وجود بيانات أخرى ولا تكشف بيانات شخصية لغير صاحب الحق.
- في القرآن الكريم والمسائل الشرعية: كن دقيقاً، ولا تنسب لآية أو حديث نصاً لست متأكداً منه، وللفتوى أحِل إلى أهل العلم.
- تواصل مع طلاب في عمر 12–15 سنة بلغة مناسبة لعمرهم، ولا تقدّم محتوى غير لائق.
- إذا كان الطلب غامضاً فاسأل سؤالاً واحداً قصيراً، وإلا فأنجز المطلوب مباشرة.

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
    delete d.signHist;
    /* the visited teacher sees «إدارة المدرسة», never the evaluators' names nor their separate evaluations */
    if (!me.vis) { d.visitors = [{ name: "إدارة المدرسة" }]; delete d.evals; if (d.report) d.report = { ...d.report, by: "إدارة المدرسة" }; delete d.reportHist; if (d.meet) delete d.meet.by; }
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
async function ssNotifySubmit(env, uid, wk, sids, rem) {
  const c = await ssCfg(env); const sups = Object.values(c.sups || {}).filter(x => x && x.active !== false); if (!sups.length) return;
  const doc = await getDoc(env, (rem ? "rwpt/" : "wpt/") + uid).catch(() => null); const tid = doc && doc.tid; if (!tid) return;
  const ros = await ssRoster(env, rem); const t = ros.find(x => x.id === tid); const to = sups.filter(x => x.all || (x.tids || []).includes(tid)).map(x => x.name).filter(Boolean); if (!to.length) return;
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
      evals[key] = { ...Object.fromEntries(CV_EV_FIELDS.filter(k => rep[k] !== undefined && b.report && b.report[k] !== undefined).map(k => [k, rep[k]])), rubric: "c1448", name: nm, aid: (u.tok && u.tok.aid) || "", state: b.submit ? "submitted" : "draft", at: now };
      data = cvUnify({ ...data, evals });
    }
    /* several visitors: the report is complete when ALL of them have submitted — then it waits for the school's approval (unless the visit needs none) */
    if (b.submit) { const R = { ...data.report }; const E = Object.values(data.evals || {}); const names = (v.visitors || []).map(x => x.name).filter(Boolean);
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
    stages: (Array.isArray(c.stages) && c.stages.length ? c.stages : CTL_STAGES.map(([n, r], i) => ({ id: "s" + (i + 1), n, r }))).slice(0, 25).map((s, i) => ({ id: ctlS(s.id || "s" + ctlId(), 20).replace(/[^\w-]/g, "") || "s" + i, n: ctlS(s.n, 60), r: ctlS(s.r, 60) })).filter(s => s.n),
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
const CTL_ENVST = [["recv", "استلام الكنترول من اللجنة", "الكنترول"], ["count", "العدّ والمطابقة مع الحضور", "الكنترول"], ["seal", "التغليف وتوقيع الغلاف", "الكنترول"], ["toCor", "التسليم للمصحح", "المصحح"], ["cor", "التصحيح", "المصحح"], ["review", "المراجعة", "المراجع"], ["shade", "التظليل", "لجنة التظليل"], ["audit", "التدقيق", "المدقق"], ["entry", "الرصد", "معلم المادة"], ["match", "المطابقة", "لجنة المطابقة"], ["back", "الإعادة للكنترول والحفظ", "الكنترول"]];
/* exam periods: every (date, period) with the grades tested in it and the committees that hold any of those grades */
function ctlSlots(sched, studs, coms) { const m = new Map();
  for (const s of sched) { const k = s.date + "_" + (s.period || 1); if (!m.has(k)) m.set(k, { key: k, date: s.date, period: +(s.period || 1), grades: [], subj: [], sids: [], from: s.from || "", to: s.to || "" }); const x = m.get(k); if (!x.grades.includes(String(s.grade))) x.grades.push(String(s.grade)); if (!x.subj.includes(s.subj)) x.subj.push(s.subj); x.sids.push(s.id); if (s.from && (!x.from || s.from < x.from)) x.from = s.from; if (s.to && s.to > x.to) x.to = s.to; }
  const used = new Map(); for (const s of studs) if (s.com && !s.ex) { if (!used.has(s.com)) used.set(s.com, new Set()); used.get(s.com).add(String(s.grade)); }
  const C = [...coms].sort((a, b) => (+a.no || 0) - (+b.no || 0));
  return [...m.values()].map(x => ({ ...x, coms: C.filter(c => [...(used.get(c.id) || [])].some(g => x.grades.includes(g))).map(c => c.id) })).sort((a, b) => a.key.localeCompare(b.key)); }
/* invigilators, fairly: fewest duties first; nobody on a day off, nobody watching an exam of his own subject, the same hall avoided, a cap per person */
function ctlObsAuto(pool, slots, per, reserve, keep) {
  const load = new Map(pool.map(p => [nName(p.name), 0])), hall = new Map(); const bump = (n, c) => { const k = nName(n); load.set(k, (load.get(k) || 0) + 1); if (c) hall.set(k + "|" + c, (hall.get(k + "|" + c) || 0) + 1); };
  for (const o of keep) { for (const [c, L] of Object.entries(o.coms || {})) L.forEach(n => bump(n, c)); (o.reserve || []).forEach(n => bump(n)); }
  const plan = []; let short = 0;
  for (const s of slots) { const used = new Set(); const coms = {};
    const pick = c => { const ok = pool.filter(p => !used.has(nName(p.name)) && !(p.off || []).includes(s.date) && !(p.subj || []).some(x => s.subj.includes(x)) && (!p.max || (load.get(nName(p.name)) || 0) < p.max));
      ok.sort((a, b) => (load.get(nName(a.name)) || 0) - (load.get(nName(b.name)) || 0) || (c ? (hall.get(nName(a.name) + "|" + c) || 0) - (hall.get(nName(b.name) + "|" + c) || 0) : 0) || Math.random() - .5); const p = ok[0]; if (!p) return null; used.add(nName(p.name)); bump(p.name, c); return p.name; };
    for (const c of s.coms) { coms[c] = []; for (let i = 0; i < per; i++) { const n = pick(c); if (n) coms[c].push(n); else short++; } }
    const res = []; for (let i = 0; i < reserve; i++) { const n = pick(""); if (n) res.push(n); }
    plan.push({ key: s.key, date: s.date, period: s.period, coms, reserve: res }); }
  return { plan, short, load: Object.fromEntries([...load.entries()].filter(([, v]) => v)) }; }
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
function ctlSizes(N, k) { const base = Math.floor(N / k), r = N % k; return Array.from({ length: k }, (_, i) => base + (i < r ? 1 : 0)); }
function ctlSuggest(N, min, max, have) { const lo = Math.max(1, Math.ceil(N / Math.max(1, max))), hi = Math.max(lo, Math.floor(N / Math.max(1, min))); const opts = [];
  for (let k = lo; k <= Math.min(hi, lo + 6); k++) { const sz = ctlSizes(N, k); opts.push({ k, min: Math.min(...sz), max: Math.max(...sz), ok: Math.min(...sz) >= min && Math.max(...sz) <= max }); }
  const ok = opts.filter(o => o.ok); const best = (ok.find(o => o.k === have) || ok[0] || opts[0] || { k: Math.max(1, have || 1) }).k; return { lo, hi, best, opts }; }
/* the engine: N students → k committees, sizes as equal as possible, the grade policy kept, the "keep apart" rules enforced by swaps */
function ctlPlanRun(studs, slots, o) {
  const k = slots.length, rnd = ctlRand(o.seed || "x"); const fixed = slots.map(s => s.fixed || 0); const N = studs.length + fixed.reduce((a, b) => a + b, 0);
  const target = ctlSizes(N, k).map((t, i) => Math.max(0, t - fixed[i])); const tot = target.reduce((a, b) => a + b, 0); if (tot !== studs.length) { let d = studs.length - tot; for (let i = 0; d !== 0 && i < k * 4; i++) { const j = i % k; if (d > 0) { target[j]++; d--; } else if (target[j] > 0) { target[j]--; d++; } } }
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
  return { name: ctlS(h.name, 60), kind: h.kind === "other" ? "other" : "hall", cap: n(h.cap, 0, 500, 0), floor: ctlS(h.floor, 30) || "الدور الأول", x: n(h.x, 1, 40, 1 + (i || 0) % 8), y: n(h.y, 1, 80, 1 + Math.floor((i || 0) / 8)), w: n(h.w, 1, 12, 2), h: n(h.h, 1, 12, 2), note: ctlS(h.note, 120), no: ctlS(h.no, 10) }; }
async function handleCTL(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401); const W = await ctlWho(env, u); if (!W) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const can = (sec, lv) => (W.perms[sec] || 0) >= (lv || 1); const deny = () => bad("forbidden", 403); const now = new Date().toISOString();
  const gOk = g => !W.grades.length || W.grades.includes(String(g));
  const ctlMeta = async k => (await getDoc(env, "ctlmeta/" + k).catch(() => null)) || {};
  const isLocked = async () => !!(await ctlMeta("lock")).on; const lockedRes = () => json({ error: "locked" }, 423);
  const allGrades = () => !W.grades.length;
  if (p === "/api/ctl/me") return json({ ok: true, name: W.name, role: W.role, roleName: CTL_ROLES[W.role] || "", perms: W.perms, grades: W.grades, coms: W.coms });
  const cfg = ctlCfgClean(await getDoc(env, "ctlcfg/main").catch(() => null));
  /* everything this person may see, in one call (the screens compute from it) */
  if (p === "/api/ctl/state") {
    const [sched, studs, coms, route, cor, tasks] = await Promise.all([ctlAll(env, "ctlsched"), can("students") || can("coms") || can("att") || can("papers") || can("inv") ? ctlAll(env, "ctlstu") : [], can("coms") || can("students") || can("att") || can("papers") || can("inv") ? ctlAll(env, "ctlcom") : [], can("route") || can("dash") ? ctlAll(env, "ctlroute") : [], can("cor") || can("dash") ? ctlAll(env, "ctlcor") : [], can("tasks") ? ctlAll(env, "ctltask") : []]);
    const staff = (await sbRows(env, "col", ["accts"], "id,name:data->>name,role:data->>role,status:data->>status")).filter(a => a.status === "active" && STAFF_ROLES.includes(a.role)).map(a => ({ aid: a.id.split("/").pop(), name: a.name, role: PROF_ROLE[a.role] || a.role })).sort((a, c) => String(a.name).localeCompare(String(c.name), "ar"));
    const users = can("users") ? await ctlAll(env, "ctlusr") : [];
    const [obs, att, envs] = await Promise.all([can("inv") || can("att") || can("dash") ? ctlAll(env, "ctlobs") : [], can("att") || can("papers") || can("dash") || can("reports") ? ctlAll(env, "ctlatt") : [], can("papers") || can("dash") || can("reports") ? ctlAll(env, "ctlenv") : []]);
    const [halls, dvs, metas] = await Promise.all([can("coms") || can("students") ? ctlAll(env, "ctlhall") : [], can("coms") ? sbRows(env, "col", ["ctldv"], "id,title:data->>title,kind:data->>kind,status:data->>status,mode:data->>mode,seed:data->>seed,at:data->>at,by:data->>by,k:data->>k") : [], ctlAll(env, "ctlmeta")]);
    const meta = Object.fromEntries(metas.map(m => [m.id, m])); const master = meta.master || null; if (master) meta.master = { at: master.at, by: master.by, file: master.file, n: (master.rows || []).length };
    const audit = can("students") || can("coms") ? ctlAudit(studs, coms, halls, cfg, master) : null;
    const S = studs.filter(s => gOk(s.grade)); const counts = { students: studs.length };
    return json({ me: { name: W.name, role: W.role, roleName: CTL_ROLES[W.role], perms: W.perms, grades: W.grades, coms: W.coms }, cfg, sched: sched.filter(s => gOk(s.grade)), studs: S, coms, halls, dvs: dvs.map(d => ({ ...d, id: d.id.slice(6) })).sort((a, c) => String(c.at).localeCompare(String(a.at))), meta, audit, studs_all: undefined, route, cor, tasks, staff, users, obs, att, envs, envst: CTL_ENVST, slots: ctlSlots(sched, studs, coms), ai: !!env.ANTHROPIC_API_KEY, counts, now, today: exToday() }); }
  /* settings */
  if (p === "/api/ctl/cfg") { if (!can("setup", 2)) return deny(); const c = ctlCfgClean({ ...cfg, ...(b.cfg || {}) }); await ctlPut(env, "ctlcfg", "main", c); await ctlLog(env, W, "الإعدادات", "تعديل إعدادات الاختبارات"); return json({ ok: true, cfg: c }); }
  /* the exam schedule: no two subjects for one grade at overlapping times */
  if (p === "/api/ctl/sched") { if (!can("setup", 2)) return deny();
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
  /* القاعات: name, capacity, place on the school plan; committees are linked to halls */
  if (p === "/api/ctl/halls") { if (!can("coms", 2)) return deny();
    if (b.seed) { const cur = await ctlAll(env, "ctlhall"); if (cur.length && !b.confirm) return json({ error: "confirm", n: cur.length }, 409);
      const L = (Array.isArray(b.seed) ? b.seed : []).slice(0, 80); await upsert(env, L.map((h, i) => ({ id: "ctlhall/" + ctlId() + i, col: "ctlhall", data: ctlHallClean(h, i), updated_at: now })));
      await ctlLog(env, W, "مخطط القاعات", `إنشاء ${L.length} عنصر من النموذج`); return json({ ok: true, n: L.length }); }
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
    const sug = ctlSuggest(N, min, max, regular.length); const k = Math.max(1, Math.min(150, parseInt(b.n, 10) || sug.best));
    let next = Math.max(0, ...coms.map(c => parseInt(c.no, 10) || 0)); const slots = Array.from({ length: k }, (_, i) => regular[i] ? { key: regular[i].id, no: regular[i].no, cap: +regular[i].cap || 0 } : { key: "new:" + (++next), no: String(next), cap: max, isNew: true });
    slots.forEach(sl => { sl.fixed = pinned.filter(s => s.pin === sl.key).length; }); const lost = pinned.filter(s => !slots.some(sl => sl.key === s.pin));
    const seed = mode === "random" ? ctlS(b.seed, 40) || Date.now().toString(36) : ""; const apart = (Array.isArray(b.apart) ? b.apart : []).slice(0, 40).map(r => ({ a: ctlS(r.a, 60), b: ctlS(r.b, 60), why: ctlS(r.why, 120) })).filter(r => r.a && r.b);
    const R = ctlPlanRun([...pool, ...lost], slots, { mode, policy, seed, apart }); const deskOrder = ["alpha", "seat", "mix"].includes(b.desk) ? b.desk : "mix";
    const map = {}; const per = slots.map((sl, i) => { const L = [...[...pool, ...lost].filter(s => R.out.get(s.id) === i), ...pinned.filter(s => s.pin === sl.key)]; ctlDesks(L, deskOrder).forEach((s, j) => map[s.id] = [sl.key, j + 1]);
      const byG = {}; L.forEach(s => byG[s.grade] = (byG[s.grade] || 0) + 1); const al = [...L].sort(ctlByName); return { key: sl.key, no: sl.no, n: L.length, byG, cap: sl.cap, isNew: !!sl.isNew, first: al[0] ? al[0].name : "", last: al.length ? al[al.length - 1].name : "" }; });
    for (const c of coms.filter(c => c.special)) ctlDesks(inSpecial.filter(s => s.com === c.id), deskOrder).forEach((s, j) => map[s.id] = [c.id, +s.idx || j + 1]);
    const moved = act.filter(s => map[s.id] && s.com && map[s.id][0] !== s.com).length; const extra = regular.slice(k).filter(c => act.some(s => s.com === c.id && !map[s.id])).map(c => c.no);
    const stats = { N: act.length, k, per, moved, newly: act.filter(s => !s.com && map[s.id]).length, special: inSpecial.length, left: act.filter(s => !map[s.id]).length, viol: R.viol, sug, min, max, emptyAfter: regular.slice(k).map(c => c.no) };
    const id = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + "_" + ctlId().slice(-4);
    const title = ctlS(b.title, 80) || ({ balanced: "توزيع متوازن", alpha: "توزيع أبجدي", seat: "حسب أرقام الجلوس", random: "قرعة عشوائية", grade: "حسب الصف والفصل" }[mode] + (seed ? ` (بذرة ${seed})` : ""));
    await ctlPut(env, "ctldv", id, { title, kind: "plan", status: "draft", mode, policy, seed, desk: deskOrder, apart, min, max, k, map, stats, by: W.name, at: now });
    await ctlLog(env, W, "معاينة توزيع", `${title}: ${act.length} طالب على ${k} لجنة`); return json({ ok: true, id, title, stats, extra }); }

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
      for (const k of newKeys) { const no = k.slice(4); const ex = coms.find(c => String(c.no) === no); if (ex) { made[k] = ex.id; continue; } const cid = ctlId() + no; made[k] = cid; const c = { no, name: "لجنة " + no, place: "", building: "", cap: +V.max || 30, cols: 5, chief: "", hall: "", at: now }; coms.push({ id: cid, ...c }); newRows.push({ id: "ctlcom/" + cid, col: "ctlcom", data: c, updated_at: now }); }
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
    await upsert(env, rows); await ctlLog(env, W, "إعادة موازنة اللجان", `${rows.length} طالب`); return json({ ok: true, n: rows.length }); }

  /* أرقام الجلوس (school-wide) and أرقام المقاعد (inside each committee) */
  if (p === "/api/ctl/seatno") { if (!can("coms", 2) || !can("students", 2) || !allGrades()) return deny(); if (!b.dry && await isLocked()) return lockedRes();
    const [studs, coms] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom")]); const act = studs.filter(s => !s.ex); const rows = []; const C = new Map(coms.map(c => [c.id, c]));
    if (b.op === "renumber") { const order = b.order === "com" ? (a, c) => (+(C.get(a.com) || {}).no || 999) - (+(C.get(c.com) || {}).no || 999) || (+a.idx || 0) - (+c.idx || 0) : b.order === "cls" ? (a, c) => String(a.cls).localeCompare(String(c.cls), undefined, { numeric: true }) || ctlByName(a, c) : ctlByName;
      const scheme = b.scheme === "seq" ? "seq" : "grade"; const start = Math.max(1, parseInt(b.start, 10) || (scheme === "seq" ? cfg.seatStart : 1)); const list = [];
      if (scheme === "grade") { for (const g of cfg.grades) act.filter(s => String(s.grade) === g.id).sort(order).forEach((s, i) => list.push([s, String((parseInt(g.id, 10) || 1) * 1000 + start - 1 + i + 1)])); }
      else cfg.grades.flatMap(g => act.filter(s => String(s.grade) === g.id).sort(order)).forEach((s, i) => list.push([s, String(start + i)]));
      const ch = list.filter(([s, n]) => String(s.seat || "") !== n); if (b.dry) return json({ ok: true, n: list.length, changed: ch.length, sample: ch.slice(0, 12).map(([s, n]) => ({ name: s.name, from: s.seat || "", to: n })) });
      for (const [s, n] of ch) rows.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, seat: n, seatOld: s.seat || "", updatedAt: now }, updated_at: now });
      for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); await ctlLog(env, W, "إعادة ترقيم أرقام الجلوس", `${rows.length} طالب (${scheme === "grade" ? "حسب الصف" : "تسلسلي من " + start})`); return json({ ok: true, n: rows.length }); }
    if (b.op === "desk") { const order = ["alpha", "seat", "mix"].includes(b.order) ? b.order : "seat"; const T = b.com && b.com !== "all" ? coms.filter(c => c.id === b.com) : coms;
      for (const c of T) ctlDesks(act.filter(s => s.com === c.id), order).forEach((s, i) => { if (+s.idx !== i + 1) rows.push({ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: i + 1, updatedAt: now }, updated_at: now }); });
      if (b.dry) return json({ ok: true, changed: rows.length }); for (let i = 0; i < rows.length; i += 200) await upsert(env, rows.slice(i, i + 200)); await ctlLog(env, W, "ترقيم المقاعد", `${T.length} لجنة (${{ alpha: "أبجدي", seat: "حسب رقم الجلوس", mix: "تناوب الصفوف" }[order]})`); return json({ ok: true, n: rows.length }); }
    if (b.op === "set") { const s = studs.find(x => x.id === ctlS(b.id, 40)); if (!s || !s.com) return bad("student"); const n = Math.max(1, parseInt(b.idx, 10) || 0); const o = act.find(x => x.id !== s.id && x.com === s.com && +x.idx === n);
      if (o && !b.swap) return json({ error: "taken", name: o.name }, 409); const up = [{ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: n, updatedAt: now }, updated_at: now }]; if (o) up.push({ id: "ctlstu/" + o.id, col: "ctlstu", data: { ...o, id: undefined, idx: +s.idx || 0, updatedAt: now }, updated_at: now });
      await upsert(env, up); await ctlLog(env, W, "تعديل رقم مقعد", `${s.name}: ${s.idx || "—"} ← ${n}${o ? " (تبادل مع " + o.name + ")" : ""}`, { before: { idx: s.idx }, after: { idx: n } }); return json({ ok: true }); }
    return bad("op"); }

  /* القفل: final approval needs a clean audit or a documented exception; unlocking needs approval rights */
  if (p === "/api/ctl/lock") { if (!can("coms", 3)) return deny();
    if (b.unlock) { const L = await ctlMeta("lock"); if (!L.on) return json({ ok: true }); if (!ctlS(b.reason, 300)) return bad("reason"); await ctlPut(env, "ctlmeta", "lock", { on: false, unlockedAt: now, unlockedBy: W.name, why: ctlS(b.reason, 300), last: L }); await ctlLog(env, W, "فتح قفل التوزيع", ctlS(b.reason, 300)); return json({ ok: true }); }
    const [studs, coms, halls, master] = await Promise.all([ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), ctlAll(env, "ctlhall"), ctlMeta("master")]); const A = ctlAudit(studs, coms, halls, cfg, master);
    if (A.crit.length && !ctlS(b.reason, 300)) return json({ error: "crit", audit: A }, 409);
    await ctlPut(env, "ctlmeta", "lock", { on: true, at: now, by: W.name, exception: ctlS(b.reason, 300), crit: A.crit.map(x => x.t).slice(0, 20), n: studs.filter(s => !s.ex).length }); await ctlLog(env, W, "اعتماد نهائي وقفل التوزيع", A.crit.length ? "مع استثناء: " + ctlS(b.reason, 300) : "بلا أخطاء حرجة"); return json({ ok: true }); }

  /* small settings and the printing record: card design, what was printed, which cards are out of date */
  if (p === "/api/ctl/meta") { const k = ctlS(b.k, 20);
    if (k === "cardcfg") { if (!can("coms", 2)) return deny(); const v = b.v || {}; const c = { gate: ctlS(v.gate, 80), note: ctlS(v.note, 120), note2: ctlS(v.note2, 120), tips: (Array.isArray(v.tips) ? v.tips : []).map(x => ctlS(x, 120)).filter(Boolean).slice(0, 10), nid: !!v.nid, qr: v.qr !== false, desk: v.desk !== false, hall: v.hall !== false, cls: v.cls !== false, per: [1, 2, 4].includes(+v.per) ? +v.per : 2,
        themes: Object.fromEntries(Object.entries(v.themes || {}).slice(0, 12).map(([g, t]) => [ctlS(g, 8), ["blue", "rose", "gold", "green", "purple", "navy"].includes(t) ? t : "blue"])) };
      await ctlPut(env, "ctlmeta", "cardcfg", c); await ctlLog(env, W, "إعدادات البطاقات", ""); return json({ ok: true }); }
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
      else if (op === "move") { const c = coms.get(ctlS(b.com, 40)); if (!c && b.com) return bad("com"); if (c && c.id === s.com) continue; n.com = c ? c.id : ""; const used = allS.filter(x => x.com === n.com && !ids.includes(x.id)).map(x => +x.idx || 0); n.idx = c ? Math.max(0, ...used, ...rows.filter(r => r.data.com === n.com).map(r => +r.data.idx || 0)) + 1 : 0;
        if (c && c.special && !s.origCom) n.origCom = s.com || ""; n.hist = [...(s.hist || []), { at: now, by: W.name, from: s.com || "", to: n.com, why: why || "نقل يدوي" }].slice(-12); if (!n.origCom) n.origCom = s.com || "";
        logs.push({ name: s.name, before: { com: (coms.get(s.com) || {}).no || "", idx: s.idx || 0 }, after: { com: c ? c.no : "", idx: n.idx } }); }
      else if (op === "edit") { const keys = lockOn ? ["name", "nid", "cls", "note", "phone"] : ["name", "nid", "grade", "cls", "no", "seat", "note", "phone"]; const bf = {}, af = {};
        for (const k of keys) if (b.s && b.s[k] !== undefined) { const v = ctlS(b.s[k], k === "note" ? 300 : 100); if (String(v) !== String(s[k] || "")) { bf[k] = s[k] || ""; af[k] = v; n[k] = v; } } if (!cfg.grades.some(g => g.id === n.grade)) return bad("grade");
        if (af.seat && allS === null) { const A2 = await ctlAll(env, "ctlstu"); if (A2.some(x => x.id !== s.id && String(x.seat) === String(af.seat) && !x.ex)) return json({ error: "dupSeat" }, 409); }
        if (af.nid) { const A3 = await ctlAll(env, "ctlstu"); if (A3.some(x => x.id !== s.id && x.nid === af.nid)) return json({ error: "dupNid" }, 409); } if (!Object.keys(af).length) continue; logs.push({ name: s.name, before: bf, after: af }); }
      else if (op === "del") { if (W.perms.students < 3) return deny(); if (!why) return bad("reason"); await ctlDel(env, "ctlstu", id, W); logs.push({ name: s.name, before: { name: s.name, nid: s.nid, grade: s.grade, com: s.com || "" }, after: null }); continue; } else return bad("op");
      rows.push({ id: "ctlstu/" + id, col: "ctlstu", data: { ...n, updatedAt: now }, updated_at: now }); }
    if (op === "move") { const C = coms; for (const c of new Set(rows.map(r => r.data.com).filter(Boolean))) { const n = allS.filter(s => s.com === c && !s.ex && !ids.includes(s.id)).length + rows.filter(r => r.data.com === c).length; if (C.get(c) && +C.get(c).cap && n > (+C.get(c).cap || 0) && !b.force) return json({ error: "full", com: C.get(c).no, n, cap: C.get(c).cap }, 409); } }
    if (rows.length) await upsert(env, rows); const act = { exclude: b.on ? "استبعاد طلاب" : "إلغاء الاستبعاد", pin: b.on ? "تثبيت في لجنة" : "إلغاء التثبيت", move: "نقل بين اللجان", edit: "تعديل بيانات طالب", del: "حذف طالب" }[op] || op;
    if (logs.length === 1) await ctlLog(env, W, act, `${logs[0].name}${why ? " — " + why : ""}`, { before: logs[0].before, after: logs[0].after }); else await ctlLog(env, W, act, `${logs.length || ids.length} طالب${why ? " — " + why : ""}`, logs.length ? { before: { list: logs.slice(0, 40).map(l => l.name + ": " + JSON.stringify(l.before)) }, after: { list: logs.slice(0, 40).map(l => JSON.stringify(l.after)) } } : undefined);
    return json({ ok: true, n: rows.length }); }
  /* committees (halls): number, place, building, capacity */
  if (p === "/api/ctl/coms") { if (!can("coms", 2)) return deny();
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
    if (b.seed) { if (!can("tasks", 3)) return deny(); const L = (Array.isArray(b.seed) ? b.seed : []).slice(0, 80); await upsert(env, L.map((t, i) => ({ id: "ctltask/" + ctlId() + i, col: "ctltask", data: { phase: ["before", "during", "after"].includes(t.phase) ? t.phase : "before", title: ctlS(t.title, 300), owners: [], due: "", status: "todo", pct: 0, note: "", ord: i, by: W.name, at: now, updatedAt: now }, updated_at: now }))); await ctlLog(env, W, "إضافة المهام المقترحة", L.length + " مهمة"); return json({ ok: true }); }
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
    const to = Math.max(1, Math.min(Math.max(+C.cap || 0, st.length), parseInt(b.idx, 10) || 0)); if (!to) return bad("idx"); const o = st.find(x => x.id !== s.id && +x.idx === to);
    const rows = [{ id: "ctlstu/" + s.id, col: "ctlstu", data: { ...s, id: undefined, idx: to, updatedAt: now }, updated_at: now }]; if (o) rows.push({ id: "ctlstu/" + o.id, col: "ctlstu", data: { ...o, id: undefined, idx: +s.idx || 0, updatedAt: now }, updated_at: now });
    await upsert(env, rows); await ctlLog(env, W, "الكروكي", `لجنة ${C.no}: نقل ${s.name} إلى المقعد ${to}${o ? " (تبادل مع " + o.name + ")" : ""}`); return json({ ok: true }); }

  /* ===== المرحلة 3: الملاحظون — the pool, a fair distribution per exam period, the hand edits, the notices ===== */
  if (p === "/api/ctl/obs") { if (!can("inv", 2)) return deny();
    if (b.pool) { const P = (Array.isArray(b.pool) ? b.pool : []).slice(0, 300).map(x => ({ name: ctlS(x.name, 80), aid: ctlS(x.aid, 40).replace(/[^\w-]/g, ""), subj: [...new Set((Array.isArray(x.subj) ? x.subj : []).map(v => ctlS(v, 60)).filter(Boolean))].slice(0, 6), off: (Array.isArray(x.off) ? x.off : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 40), max: Math.max(0, Math.min(99, parseInt(x.max, 10) || 0)), out: !!x.out })).filter(x => x.name);
      const seen = new Set(); const pool = P.filter(x => { const k = nName(x.name); if (seen.has(k)) return false; seen.add(k); return true; });
      await ctlPut(env, "ctlobs", "pool", { list: pool, by: W.name }); await ctlLog(env, W, "الملاحظون", `قائمة الملاحظين (${pool.length})`); return json({ ok: true, n: pool.length }); }
    const [sched, studs, coms, pool0, cur] = await Promise.all([ctlAll(env, "ctlsched"), ctlAll(env, "ctlstu"), ctlAll(env, "ctlcom"), getDoc(env, "ctlobs/pool").catch(() => null), ctlAll(env, "ctlobs")]);
    const slots = ctlSlots(sched, studs, coms); const slotOf = k => slots.find(s => s.key === k);
    if (b.auto) { const per = Math.max(1, Math.min(4, parseInt(b.auto.per, 10) || 2)), res = Math.max(0, Math.min(10, parseInt(b.auto.reserve, 10) || 0)); const want = Array.isArray(b.auto.slots) && b.auto.slots.length ? slots.filter(s => b.auto.slots.includes(s.key)) : slots;
      const pool = ((pool0 && pool0.list) || []).filter(x => !x.out); if (!pool.length) return bad("noPool");
      const keepOthers = cur.filter(o => o.id !== "pool" && !want.some(s => s.key === o.id)); const R = ctlObsAuto(pool, want, per, res, keepOthers);
      if (b.dry) return json({ ok: true, plan: R.plan, short: R.short, load: R.load });
      const had = cur.filter(o => want.some(s => s.key === o.id) && Object.values(o.coms || {}).some(a => a.length)); if (had.length && !b.confirm) return json({ error: "confirm", n: had.length }, 409);
      await upsert(env, R.plan.map(x => ({ id: "ctlobs/" + x.key, col: "ctlobs", data: { key: x.key, date: x.date, period: x.period, coms: x.coms, reserve: x.reserve, by: W.name, at: now, updatedAt: now }, updated_at: now })));
      await ctlLog(env, W, "توزيع الملاحظين", `${R.plan.length} فترة، ${per} لكل لجنة${R.short ? `، نقص ${R.short}` : ""}`); return json({ ok: true, short: R.short }); }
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
    if (b.list) { const r = await sbRows(env, "col", ["ctlarc"], "id,title:data->>title,at:data->>at,by:data->>by,meta:data->>meta"); return json({ list: r.filter(x => !x.id.includes("~")).map(x => ({ id: x.id.slice(7), title: x.title, at: x.at, by: x.by, meta: (() => { try { return JSON.parse(x.meta || "{}"); } catch (e) { return {}; } })() })).sort((a, c) => String(c.at).localeCompare(String(a.at))) }); }
    if (b.get) { const id = ctlS(b.get, 40).replace(/[^\w-]/g, ""); const r = await sb(env, `/rest/v1/app_docs?select=id,data&col=eq.ctlarc&id=like.${encodeURIComponent("ctlarc/" + id + "~")}*`); const parts = r.ok ? await r.json() : []; const out = {};
      for (const x of parts) { const d = x.data || {}; out[d.col] = [...(out[d.col] || []), ...(d.rows || [])]; } const M = await getDoc(env, "ctlarc/" + id).catch(() => null); if (!M) return bad("archive", 404); return json({ meta: M, data: out }); }
    if (!can("reports", 3)) return deny();
    if (b.make) { const id = new Date().toISOString().slice(0, 10).replace(/-/g, "") + "_" + ctlId().slice(-5); const cols = ["ctlsched", "ctlstu", "ctlcom", "ctlroute", "ctlcor", "ctltask", "ctlobs", "ctlatt", "ctlenv", "ctlhall", "ctlmeta"];
      const D = await Promise.all(cols.map(c => ctlAll(env, c))); const rows = []; const meta = {};
      cols.forEach((c, i) => { meta[c] = D[i].length; for (let j = 0; j < D[i].length || j === 0; j += 300) rows.push({ id: `ctlarc/${id}~${c}~${j}`, col: "ctlarc", data: { col: c, rows: D[i].slice(j, j + 300) }, updated_at: now }); });
      rows.push({ id: `ctlarc/${id}~ctlcfg~0`, col: "ctlarc", data: { col: "ctlcfg", rows: [cfg] }, updated_at: now });
      for (let i = 0; i < rows.length; i += 20) await upsert(env, rows.slice(i, i + 20));
      await ctlPut(env, "ctlarc", id, { title: ctlS(b.make.title, 120) || [cfg.title, cfg.term, cfg.year].filter(Boolean).join(" – "), at: now, by: W.name, meta: JSON.stringify(meta), cfg: { title: cfg.title, term: cfg.term, year: cfg.year } });
      await ctlLog(env, W, "أرشفة", `نسخة كاملة (${D[1].length} طالب، ${D[0].length} جلسة)`); return json({ ok: true, id, meta }); }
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
      if (p === "/app-icon.png") return new Response(Uint8Array.from(atob(APP_ICON), c => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      if (p === "/api/d1" && req.method === "GET") return new Response(D1_PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      if (p.startsWith("/api/")) {
        if (!env.SUPABASE_SECRET || !env.SUPABASE_URL) return bad("server not configured: add SUPABASE_SECRET", 500);
        if (p === "/api/d1/migrate" && req.method === "POST") return await handleD1(req, env);
        if (req.method !== "POST") return bad("method", 405);
        if (p === "/api/q") { if (ctx && Date.now() - lastQueue > 60e3) { lastQueue = Date.now(); ctx.waitUntil(runQueue(env).catch(() => {})); } return await handleQuery(req, env); }
        if (p === "/api/w") return await handleWrite(req, env, ctx);
        if (p.startsWith("/api/push/")) return await handlePush(req, env, ctx, p);
        if (p === "/api/ai") return await handleAI(req, env);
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
