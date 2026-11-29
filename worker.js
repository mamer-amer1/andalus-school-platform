// Andalus School Platform – Cloudflare Worker (API + protection layer)
// Static files come from ./dist; this Worker answers /api/* and /_blob/*.
// Secrets (Cloudflare → Settings → Variables and Secrets): SUPABASE_SECRET, ADMIN_PASSWORD, STAFF_PASSWORD
// Plain var (wrangler.jsonc): SUPABASE_URL

const RULES = [["", "view", "admin"], ["students", "admin", "admin"], ["requests", "admin", "admin"], ["achievements", "admin", "admin"], ["outbox", "admin", "admin"], ["templates", "admin", "admin"], ["secure", "admin", "admin"], ["registrations", "admin", "admin"], ["registrations/{self}", "interact", "interact"], ["practice", "admin", "admin"], ["practice/{self}", "interact", "interact"], ["qzp", "admin", "admin"], ["qzp/{self}", "interact", "interact"], ["roomplay", "view", "admin"], ["roomplay/{self}", "interact", "interact"], ["wpsec", "admin", "admin"], ["wplog", "admin", "admin"], ["wpt", "interact", "admin"], ["wpt/{self}", "interact", "interact"], ["wpsub", "admin", "admin"], ["wpsubcfg", "admin", "admin"], ["wpswap", "admin", "admin"], ["rwpsec", "admin", "admin"], ["rwplog", "admin", "admin"], ["rwpt", "interact", "admin"], ["rwpt/{self}", "interact", "interact"], ["rwpsub", "admin", "admin"], ["rwpsubcfg", "admin", "admin"], ["rwpswap", "admin", "admin"], ["accts", "admin", "admin"], ["acctreq", "admin", "admin"], ["acctreq/{self}", "interact", "interact"], ["commap", "interact", "interact"], ["plans", "view", "interact"], ["pln", "view", "interact"], ["pcfg", "view", "admin"], ["usage", "admin", "admin"], ["usage/{self}", "interact", "interact"], ["calendar", "view", "interact"], ["exams", "view", "interact"], ["rltt", "view", "interact"], ["rllinks", "view", "interact"], ["rlcfg", "view", "interact"], ["rllog", "interact", "interact"], ["rlatt", "admin", "admin"], ["rlatt/{self}", "interact", "interact"], ["gax", "admin", "admin"], ["gar", "admin", "admin"], ["gastu", "admin", "admin"], ["gaplan", "admin", "admin"], ["gacfg", "admin", "admin"], ["gat", "view", "admin"], ["gap", "view", "admin"], ["gaprog", "admin", "admin"], ["gaprog/{self}", "interact", "interact"], ["gaent", "admin", "admin"], ["gaent/{self}", "interact", "interact"], ["ttarch", "admin", "admin"], ["ttlog", "admin", "admin"]];
const LV = { view: 0, interact: 1, admin: 2 };
/* «شطرنج أندلس» lives under chess/… with the rules it had on Claude ("owner" → platform admin). */
const CHESS_RULES = [["", "view", "admin"], ["private", "admin", "admin"], ["members", "admin", "admin"], ["finance", "admin", "admin"], ["roles", "admin", "admin"], ["backups", "admin", "admin"], ["audit", "interact", "admin"], ["incidents", "interact", "admin"], ["requests", "admin", "admin"], ["survey", "admin", "admin"]];
/* official (external) registration reports: each family writes its own; reviews are admin-only (readable by status id) */
/* family contact map: the public directory, and each family's own message thread (staff read and reply) */
RULES.push(["wpsubcfg/sup", "interact", "admin"], ["ntflog", "admin", "admin"], ["cvplan", "admin", "admin"], ["cvisit", "admin", "admin"], ["cvfb", "admin", "admin"], ["cvcfg", "interact", "admin"], ["cvbank", "interact", "admin"]);
RULES.push(["famdir", "view", "interact"], ["fammsg", "admin", "admin"], ["fammsg/{self}", "view", "view"]);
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
const FAM_ONLY = ["wppub", "rwppub"];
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

// ---------- Supabase ----------
async function sb(env, path, init = {}) {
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
async function sbRows(env, field, values, select) {
  const out = [];
  for (let i = 0; i < values.length; i += 60) {
    const part = values.slice(i, i + 60);
    const r = await sb(env, `/rest/v1/app_docs?select=${select}&${field}=in.${encodeURIComponent(quoteIn(part))}`);
    if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
    out.push(...(await r.json()));
  }
  return out;
}
/* the same query, but the database reply is passed through as text: no parsing on the server
   (parsing large replies is what used up the CPU allowance of the free plan) */
async function sbRaw(env, field, values, select) {
  const parts = [];
  for (let i = 0; i < values.length; i += 60) {
    const part = values.slice(i, i + 60);
    const r = await sb(env, `/rest/v1/app_docs?select=${select}&${field}=in.${encodeURIComponent(quoteIn(part))}`);
    if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
    const t = (await r.text()).trim(); if (t.length > 2) parts.push(t.slice(1, -1));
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
  const raw = { d: "", c: "" };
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
    const meta = await safeRows("col", fullCols, "id,col,updated_at");
    const agg = new Map(fullCols.map(c => [c, { n: 0, mx: "" }]));
    meta.forEach(r => { const a = agg.get(r.col); if (!a || !rowOK(r)) return; a.n++; const t = String(r.updated_at || ""); if (t > a.mx) a.mx = t; });
    const need = fullCols.filter(c => {
      if (res.failed.includes(c)) return false;
      if (top(c) === "chess") return true;
      const a = agg.get(c); const v = a.n + "|" + a.mx; res.ver["c:" + c] = v;
      if (have["c:" + c] === v) { res.same.push("c:" + c); return false; } return true; });
    if (need.length) {
      /* collections readable as a whole: passed through as text, one per request */
      const fl = need.filter(c => fast.has(c));
      if (fl.length) { try { raw.c = await sbRaw(env, "col", fl, "id,col,data"); res.rcols = fl; } catch (e) { fl.forEach(c => res.failed.push(c)); res.err = String(e && e.message || e).slice(0, 160); } }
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
  if (!raw.d && !raw.c) return json(res);
  const head = "{" + (raw.d ? `"rd":${raw.d},` : "") + (raw.c ? `"rc":${raw.c},` : "");
  return new Response(head + JSON.stringify(res).slice(1), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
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
  if (b.op === "delete") {
    const r = await sb(env, `/rest/v1/app_docs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!r.ok) return bad("db " + r.status, 502);
    return json({ ok: true });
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
  if (segs(id)[0] === "cvisit" && data) delete data.force;
  if (segs(id)[0] === "fammsg" && u.level < LV.admin) {
    const old = (await getDoc(env, id)) || {}; const ot = Array.isArray(old.thread) ? old.thread : []; const nt = Array.isArray(data && data.thread) ? data.thread : [];
    const seen = new Set(ot.map(m => JSON.stringify(m)));
    const newOnes = nt.filter(m => !seen.has(JSON.stringify(m)));
    if (newOnes.length > 5 || newOnes.some(m => !m || m.from !== "fam" || m.by || m.byPid || String(m.text || "").length > 1500)) return bad("forbidden", 403);
    data.thread = [...ot, ...newOnes.map(m => ({ from: "fam", to: String(m.to || ""), toName: String(m.toName || ""), about: String(m.about || ""), text: String(m.text || ""), at: new Date().toISOString() }))].slice(-200);
  }
  await upsert(env, [{ id, col, data, updated_at: new Date().toISOString() }]);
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
const STAFF_ROLES = ["teacher", "supervisor", "principal", "deputy", "admin", "coordinator", "staff"];
const LEAD_ROLES = ["supervisor", "deputy", "principal"];
async function handleAcct(req, env) {
  const b = await req.json().catch(() => ({}));
  await new Promise(r => setTimeout(r, 300));
  const code = normDigits(b.code || "").replace(/\s/g, "");
  if (!code) return bad("code", 401);
  let ok = false, name = "", lead = false, aid = "";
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
    if (hit) { ok = true; name = hit.name || ""; lead = LEAD_ROLES.includes(hit.role) || LEAD_ROLES.includes(hit.rk); }
  }
  if (!ok) return bad("not staff", 401);
  const r = lead ? "sup" : "staff";
  const pid = "a_" + (await sha256hex("pid|" + intlPhone(b.phone || ""))).slice(0, 24);
  const token = await makeToken(env, { r, n: name, id: pid, aid, exp: Date.now() + 30 * 864e5 });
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
async function handleFam(req, env) {
  const b = await req.json().catch(() => ({}));
  await new Promise(r => setTimeout(r, 300));
  const ph = intlPhone(b.phone || ""); const code = normDigits(b.code || "").replace(/\D/g, "");
  if (!/^9665\d{8}$/.test(ph) || !code) return bad("bad", 401);
  const fam = await famOf(env, ph, code);
  if (!fam.sids.length) return bad("not found", 401);
  const token = await makeToken(env, { r: "fam", n: fam.kids.map(k => k.name.split(/\s+/)[0]).join(" و"), id: "f_" + (await sha256hex("fam|" + ph)).slice(0, 24), sids: fam.sids, secs: fam.secs, exp: Date.now() + 30 * 864e5 });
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
  if (msg.key && !(await claimOnce(env, "srv/sent/" + (await sha256hex(msg.key)).slice(0, 40)))) return { dup: true, n: 0 };
  const R = await resolveTo(env, to); const keys = [...R.keys()]; const now = new Date().toISOString();
  const item = { id: (msg.key ? (await sha256hex(msg.key)).slice(0, 16) : Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), title: String(msg.title || "").slice(0, 120), body: String(msg.body || "").slice(0, 400), url: msg.url || "#", kind: msg.kind || "info", imp: msg.imp || "normal", at: now, exp: String(msg.exp || addD(todayKSA(), 7)).slice(0, 10) };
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
  if (msg.log !== false) await upsert(env, [{ id: "ntflog/" + (msg.logId || ("a_" + item.id + "_" + Date.now().toString(36))), col: "ntflog", data: { title: item.title, body: item.body, url: item.url, kind: item.kind, imp: item.imp, auto: !msg.logId, by: msg.by || "تلقائي", state: "sent", createdAt: msg.createdAt || now, sentAt: now, n: keys.length, pushed, failed, devices: devs, names: [...R.values()].filter(Boolean).slice(0, 300) }, updated_at: now }]).catch(() => {});
  return { n: keys.length, pushed, failed };
}
/* automatic, targeted notifications when the school publishes something (each one sent only once) */
const AUD_ROLE = { par: "par", stu: "stu", tea: "tea", adm: "adm", "أولياء الأمور": "par", "الطلاب": "stu", "المعلمون": "tea", "الإدارة": "adm" };
async function autoNotify(env, id, d, u) {
  try {
    const s = segs(id), t = s[0]; if (!d) return;
    if (t === "announcements" && d.sealed) { await notifyUsers(env, { key: "ann:" + id, title: "📋 تعميم جديد", body: "صدر تعميم جديد للمعلمين. افتح المنصة للاطلاع عليه.", url: "#circ", kind: "circ" }, { roles: ["tea"] }); return; }
    const today = todayKSA(), day = x => String(x || "").slice(0, 10);
    if (t === "announcements" && ((d.end && day(d.end) < today) || (d.start && day(d.start) < addD(today, -7)))) return;   // old / finished: no notice
    if (t === "calendar" && day(d.end || d.start) && day(d.end || d.start) < today) return;
    if ((t === "wppub" || t === "rwppub") && d.publishedAt && Date.parse(d.publishedAt) < Date.now() - 3 * 864e5) return;
    if (t === "wpsub" && d.date && day(d.date) < today) return;
    if (t === "announcements" && (d.status === "pub" || d.published) && (!d.start || Date.parse(d.start) <= Date.now() + 6e4)) {
      const aud = (d.aud || []).map(a => AUD_ROLE[a]).filter(Boolean); const circ = aud.length && !aud.some(a => a === "par" || a === "stu");
      await notifyUsers(env, { key: "ann:" + id, title: (circ ? "📋 تعميم جديد: " : "📣 إعلان جديد: ") + (d.title || ""), body: String(d.body || "").slice(0, 160), url: circ ? "#circ" : "#ann", kind: circ ? "circ" : "ann", imp: d.urgent ? "urgent" : "normal", exp: day(d.end) || addD(today, 14) }, { roles: aud.length ? aud : ["par", "stu"], grades: d.grades || [], secs: d.secs || [] });
    }
    /* agenda: saving or importing events sends nothing (an imported agenda would flood families);
       only an event added or moved to the next two days is announced now. The rest come as ONE reminder
       the day before (see calendarDigest). */
    if (t === "calendar" && d.published && !d.sealed && d.title && day(d.start) >= today && day(d.start) <= addD(today, 1)) {
      const aud = (d.aud || []).map(a => AUD_ROLE[a]).filter(Boolean);
      await notifyUsers(env, { key: "cal:" + id + ":" + d.start, title: "📆 موعد في الأجندة: " + d.title, body: (d.start || "") + (d.time ? " • " + d.time : ""), url: "#cal", kind: "cal", exp: day(d.end || d.start) || addD(today, 7) }, { roles: aud.length ? aud : ["par", "stu", "tea"], grades: d.grades || [] });
    }
    if ((t === "wppub" || t === "rwppub") && !d.hidden && d.sec) {
      await notifyUsers(env, { key: "wp:" + id, title: "📅 نُشرت الخطة الأسبوعية", body: "خطة الأسبوع " + (d.wk || "") + " لفصل ابنك متاحة الآن، مع الواجبات والاختبارات.", url: "#wp", kind: "plan", exp: addD(today, 7) }, { secs: [d.sec] });
    }
    if (t === "wpsub" && Array.isArray(d.items)) {
      for (const it of d.items) { if (!it.sub || it.status === "cancelled" || it.status === "unassigned") continue;
        await notifyUsers(env, { key: "sub:" + d.date + ":" + it.id + ":" + it.sub, title: "⏱️ حصة انتظار مسندة إليك", body: `${d.date} • الحصة ${(+it.p || 0) + 1} • ${it.s || ""} (${it.sec || ""})`, url: "#subs", kind: "sub", imp: "high", exp: day(d.date) || addD(today, 2) }, { names: [it.subName || it.sub] }); }
    }
    if (t === "fammsg" && Array.isArray(d.thread) && d.thread.length) {
      const last = d.thread[d.thread.length - 1];
      if (last.from === "school" && d.phone) await notifyUsers(env, { key: "msg:" + id + ":" + d.thread.length, title: "✉️ رد من المدرسة", body: String(last.text || "").slice(0, 160), url: "#cmap", kind: "msg", exp: addD(today, 30) }, { keys: [await famKey(d.phone)] });
      if (last.from === "fam") { const dir = last.to ? await getDoc(env, "commap/" + last.to).catch(() => null) : null;
        await notifyUsers(env, { key: "fmsg:" + id + ":" + d.thread.length, title: "✉️ رسالة من " + (d.name || "ولي أمر"), body: String(last.text || "").slice(0, 160), url: "#cmap-dir", kind: "msg" }, dir && dir.phone ? { phones: [dir.phone] } : last.toName ? { names: [String(last.toName)] } : { roles: ["adm"] }); }
    }
    if (t === "pln" && d.teacher && d.status && ["returned", "approved", "assigned"].includes(d.status)) {
      await notifyUsers(env, { key: "pln:" + id + ":" + d.status, title: d.status === "approved" ? "✅ اعتُمدت خطتك" : d.status === "returned" ? "↩️ أُعيدت خطتك للتعديل" : "🧩 مهمة جديدة مسندة إليك", body: String(d.title || d.kind || ""), url: d.kind === "review" ? "#rev" : "#tsk", kind: "task", imp: d.status === "returned" ? "high" : "normal", exp: addD(today, 30) }, { names: [d.teacher] });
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
async function runQueue(env) {
  await calendarDigest(env).catch(() => {});
  await cvDaily(env).catch(() => {});
  const rows = await sbRows(env, "col", ["ntflog"], "id,data");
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
e.waitUntil(self.registration.showNotification(d.title||"مدارس الأندلس",{body:d.body||"",icon:"/app-icon.png",badge:"/app-icon.png",dir:"rtl",lang:"ar",tag:d.tag||d.id,renotify:false,requireInteraction:d.imp==="urgent",data:{url:d.url||"/"}}));});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.url)||"/",self.location.origin).href.replace(/\\/(#|$)/,"/$1");
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(L=>{for(const c of L){if(c.url.startsWith(self.location.origin)){c.focus();c.navigate?c.navigate(u):0;return;}}return self.clients.openWindow(u);}));});`;
const MANIFEST = JSON.stringify({ name: "منصة مدارس الأندلس الأهلية", short_name: "مدارس الأندلس", start_url: "/#home", scope: "/", display: "standalone", dir: "rtl", lang: "ar", background_color: "#ffffff", theme_color: "#17347e", icons: [{ src: "/app-icon.png", sizes: "164x164", type: "image/png", purpose: "any" }] });

const APP_ICON = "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";

/* =====================================================================================
   Smart assistant: answers ONLY from the platform's data that the signed-in account may see.
   The server gathers that data itself (same permission rules as the pages), then asks the model.
   ===================================================================================== */
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const aiRate = new Map();
const DAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"];
const todayKSA = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const addD = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function annSees(a, roles, secs, grades) {
  const aud = (a.aud || []).map(x => AUD_ROLE[x]).filter(Boolean); if (aud.length && !aud.some(r => roles.includes(r))) return false;
  if (roles.includes("adm")) return true;
  if ((a.secs || []).length && secs.length && !a.secs.some(x => secs.includes(String(x).replace(/\s*\/\s*/, "-")))) return false;
  if ((a.grades || []).length && grades.length && !a.grades.some(g => grades.includes(gradeNo(g)))) return false; return true; }
async function aiContext(env, u) {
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
  return out.join("\n\n").slice(0, 14000);
}
async function handleAI(req, env) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (!env.AI) return bad("noai", 503);
  const key = (u.tok && u.tok.id) || u.uid || "anon"; const now = Date.now(); const L = (aiRate.get(key) || []).filter(x => now - x < 36e5); if (L.length >= 40) return bad("rate", 429); L.push(now); aiRate.set(key, L);
  const b = await req.json().catch(() => ({})); const q = String(b.q || "").slice(0, 800).trim(); if (!q) return bad("empty");
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 1200) }));
  const ctx = await aiContext(env, u);
  const sys = `أنت «مساعد الأندلس»، المساعد الذكي لمنصة مدارس الأندلس الأهلية (المرحلة المتوسطة).
قواعد صارمة:
- أجب فقط من «بيانات المنصة» أدناه. لا تخترع أسماء أو تواريخ أو أرقاماً. إن لم تجد الجواب فقل بوضوح: «هذه المعلومة غير متوفرة لديّ في المنصة» واقترح الصفحة المناسبة.
- البيانات أدناه هي كل ما يحق لهذا المستخدم رؤيته؛ لا تذكر وجود بيانات أخرى ولا تحاول الوصول إليها.
- أجب بلغة السؤال (العربية افتراضياً)، باختصار ووضوح، ونظّم بنقاط عند الحاجة. افهم العامية.
- عند الإشارة إلى صفحة أضف رابطها بصيغة [اسم الصفحة](#الرمز) مثل [الخطة الأسبوعية](#wp).
- يمكنك التلخيص واقتراح إجراءات مناسبة بناءً على البيانات.
اليوم ${todayKSA()}.

بيانات المنصة:
${ctx}`;
  try {
    const r = await env.AI.run(AI_MODEL, { messages: [{ role: "system", content: sys }, ...hist, { role: "user", content: q }], max_tokens: 900, temperature: 0.2 });
    return json({ answer: String((r && (r.response || r.result || "")) || "").trim() || "لم أتمكن من صياغة إجابة. أعد صياغة السؤال." });
  } catch (e) { return bad("ai " + String(e && e.message || e).slice(0, 120), 502); }
}

/* =====================================================================================
   Class visits (الزيارات الصفية): plans + visits are administration data. A teacher receives ONLY
   the visits where they are the visited teacher or a visitor — filtered here, on the server — and the
   report text only when the administration allowed it. Teachers act through /api/cv/* only.
   ===================================================================================== */
const CV_REP_FIELDS = ["goal", "strengths", "practices", "dev", "recs", "plan", "rating", "extra", "files", "domains", "ev", "score", "obs", "rubric", "learned", "applied"];
const CV_OBJ = ["domains", "ev", "applied"];
const cvIsMe = (p, u) => {   /* p = {aid, key, name} stored on the visit */
  const aid = (u.tok && u.tok.aid) || "", pid = u.pid || "", name = nName((u.tok && u.tok.n) || "");
  if (p.aid) return !!aid && aid === p.aid || (!aid && !!pid && p.key === pid);
  if (p.key) return !!pid && p.key === pid;
  return !!name && nName(p.name) === name;           // only when that person had no account at publishing time
};
const cvMeIs = (v, u) => ({ t: cvIsMe({ aid: v.teacherAid, key: v.teacherKey, name: v.teacher }, u), vis: (v.visitors || []).some(x => cvIsMe({ aid: x.aid, key: x.key, name: x.name }, u)) });
const cvRepVisible = v => { const r = v.report || {}; const pv = v.privacy || "approved";
  if (pv === "never") return false; if (pv === "always") return r.state === "submitted" || r.state === "approved"; return r.state === "approved"; };
async function cvFor(env, u) {
  const rows = await sbRows(env, "col", ["cvisit"], "id,data"); const out = [];
  for (const r of rows) { const v = r.data || {}; if (!v.pub) continue; const me = cvMeIs(v, u); if (!me.t && !me.vis) continue;
    const d = { ...v }; delete d.log; delete d.adminNote; delete d.notes;
    if (!me.vis && !cvRepVisible(v)) { d.report = { state: v.report && v.report.state && v.report.state !== "none" ? "hidden" : "none" }; delete d.actions; if (d.meet) d.meet = { at: d.meet.at, place: d.meet.place }; delete d.reportHist; }
    delete d.signHist;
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
async function handleCV(req, env, ctx, p) {
  const u = await who(req, env); if (u.badTok) return bad("session", 401);
  if (u.level < LV.interact) return bad("forbidden", 403);
  const b = await req.json().catch(() => ({})); const [X, err] = await cvLoad(env, b, u); if (err) return err;
  const { id, v, me } = X; const now = new Date().toISOString(); let data = null, note = null;
  if (p === "/api/cv/report") {
    if (!me.vis && !me.adm) return bad("forbidden", 403);
    if (v.status === "cancelled") return bad("cancelled", 409);
    const cur = v.report || {};
    if (cur.state === "approved" && !me.adm) {      /* after approval a visitor may only record how the practice was applied later */
      if (!b.report || !b.report.applied) return bad("locked", 409);
      const data2 = { ...v, report: { ...cur, applied: b.report.applied }, log: cvLog(v, u, "تحديث تطبيق الممارسات المكتسبة") };
      await upsert(env, [{ id, col: "cvisit", data: data2, updated_at: now }]); return json({ ok: true });
    }
    const rep = { ...cur }; for (const k of CV_REP_FIELDS) if (b.report && b.report[k] !== undefined) rep[k] = k === "files" ? (Array.isArray(b.report.files) ? b.report.files.slice(0, 12).map(f => ({ id: String(f.id || "").slice(0, 80), name: String(f.name || "").slice(0, 120), type: String(f.type || "").slice(0, 60) })) : []) : CV_OBJ.includes(k) ? (b.report[k] && typeof b.report[k] === "object" && JSON.stringify(b.report[k]).length < 20000 ? b.report[k] : {}) : String(b.report[k] ?? "").slice(0, 4000);
    rep.by = (u.tok && u.tok.n) || rep.by || ""; rep.updatedAt = now;
    if (b.submit) { rep.state = v.needApproval === false ? "approved" : "submitted"; rep.submittedAt = now; if (rep.state === "approved") rep.approvedAt = now; } else if (!rep.state || rep.state === "none" || rep.state === "returned") rep.state = "draft";
    data = { ...v, report: rep, status: v.status === "scheduled" || v.status === "postponed" ? "done" : v.status, log: cvLog(v, u, b.submit ? "رفع التقرير" : "حفظ مسودة التقرير") };
    note = b.submit ? { title: "📝 رُفع تقرير زيارة صفية", body: `${v.teacher} • ${v.subj || ""} • ${v.date}`, to: { roles: ["adm"] } } : null;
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
  if (note && ctx) ctx.waitUntil(notifyUsers(env, { key: "cvn:" + id + ":" + note.title + ":" + now, ...note, url: "#cv", kind: "task", exp: addD(todayKSA(), 14), log: false }, note.to).catch(() => {}));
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
    await notifyUsers(env, { key: `cv:${id}:${d.date}:${d.p}:t`, title: "📋 زيارة صفية مجدولة لك", body: `${when} • ${d.subj || ""} ${d.secLabel || ""} • الزائر: ${(d.visitors || []).map(x => x.name).join(" و")}`, url: "#cv", kind: "task", exp: d.date }, { keys: tk, names: tk.length ? [] : [d.teacher] });
    await notifyUsers(env, { key: `cv:${id}:${d.date}:${d.p}:v`, title: "👁️ زيارة صفية مسندة إليك", body: `${when} • ${d.teacher} • ${d.subj || ""} ${d.secLabel || ""}`, url: "#cv", kind: "task", exp: d.date }, { keys: vk, names: vk.length ? [] : (d.visitors || []).map(x => x.name) });
  }
  if (d.status === "cancelled") await notifyUsers(env, { key: `cvx:${id}`, title: "🚫 أُلغيت زيارة صفية", body: when + (d.cancelReason ? " • " + d.cancelReason : ""), url: "#cv", kind: "task", exp: addD(today, 3) }, { keys: [...tk, ...vk], names: [d.teacher, ...(d.visitors || []).map(x => x.name)] });
  if (d.bankReq && !d.consent) await notifyUsers(env, { key: `cvbank:${id}`, title: "🌟 ممارستك المتميزة مرشحة لبنك الممارسات", body: "وافق على نشرها للزملاء من «زياراتي الصفية».", url: "#cv", kind: "task", exp: addD(today, 14) }, { keys: tk, names: tk.length ? [] : [d.teacher] });
  if (d.meet && d.meet.at && !d.meet.docAt) await notifyUsers(env, { key: `cvmeet:${id}:${d.meet.at}`, title: "🗣️ لقاء ما بعد الزيارة", body: `${d.meet.at} • ${d.meet.place || ""}`, url: "#cv", kind: "task", exp: addD(today, 14) }, { keys: [...tk, ...vk], names: [d.teacher, ...(d.visitors || []).map(x => x.name)] });
  if (d.signReq !== false && cvRepVisible(d) && !(d.sign && d.sign.at))
    await notifyUsers(env, { key: `cvsign:${id}`, title: "✍️ تقرير زيارتك الصفية بانتظار اطلاعك وتوقيعك", body: when, url: "#cv", kind: "task", imp: "high", exp: addD(today, 14) }, { keys: tk, names: tk.length ? [] : [d.teacher] });
}
/* daily (afternoon): remind tomorrow's visits, ask today's visitors for their report, flag late reports */
async function cvDaily(env) {
  const now = new Date(Date.now() + 3 * 36e5); if (now.getUTCHours() < 14) return;
  const today = todayKSA(), tom = addD(today, 1);
  /* no single daily claim: each notice has its own once-only key, and a run sends at most a few new ones,
     so a large school is served over several 5-minute runs instead of one long (and fragile) run */
  let budget = 6; const send = async (msg, to) => { if (budget <= 0) return; const r = await notifyUsers(env, msg, to); if (!r.dup) budget--; };
  const V = (await sbRows(env, "col", ["cvisit"], "id,data")).map(r => ({ id: r.id, ...(r.data || {}) })).filter(v => v.pub && v.status !== "cancelled");
  for (const v of V.filter(v => v.date === tom)) { const ks = await cvKeys(env, [{ aid: v.teacherAid, key: v.teacherKey }, ...(v.visitors || []).map(x => ({ aid: x.aid, key: x.key }))]);
    await send({ key: "cvrem:" + v.id + ":" + v.date, title: "⏰ تذكير: زيارة صفية غداً", body: `${v.dayName || ""} ${v.date} • الحصة ${v.pName || ""} • ${v.teacher} • ${v.subj || ""}`, url: "#cv", kind: "task", exp: v.date }, { keys: ks, names: ks.length ? [] : [v.teacher, ...(v.visitors || []).map(x => x.name)] }); }
  for (const v of V.filter(v => v.date === today && !(v.report && ["submitted", "approved"].includes(v.report.state)))) { const ks = await cvKeys(env, (v.visitors || []).map(x => ({ aid: x.aid, key: x.key })));
    await send({ key: "cvdone:" + v.id, title: "📝 ارفع تقرير زيارة اليوم", body: `${v.teacher} • ${v.subj || ""} • الحصة ${v.pName || ""}`, url: "#cv", kind: "task", imp: "high", exp: addD(today, 7) }, { keys: ks, names: ks.length ? [] : (v.visitors || []).map(x => x.name) }); }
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
  if (u.level < LV.interact) return bad("forbidden", 403);
  const type = (req.headers.get("content-type") || "application/octet-stream").slice(0, 100);
  if (u.level < LV.admin && !/^(image\/(png|jpe?g|webp|gif|heic)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.[\w.]+|vnd\.ms-(excel|powerpoint)))$/i.test(type)) return bad("type", 415);
  const buf = await req.arrayBuffer();
  if (buf.byteLength > (u.level < LV.admin ? 10 : 15) * 1024 * 1024) return bad("too_large", 413);
  const u8 = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");
  await putAsset(env, id, type, btoa(s));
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

export default {
  async scheduled(ev, env, ctx) { if (env.SUPABASE_SECRET) ctx.waitUntil(runQueue(env).catch(() => {})); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p.startsWith("/_blob/")) return await handleBlob(req, env, ctx, p.slice(7));
      if (p === "/sw.js") return new Response(SW_JS, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache", "service-worker-allowed": "/" } });
      if (p === "/manifest.webmanifest") return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json; charset=utf-8" } });
      if (p === "/app-icon.png") return new Response(Uint8Array.from(atob(APP_ICON), c => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      if (p.startsWith("/api/")) {
        if (!env.SUPABASE_SECRET || !env.SUPABASE_URL) return bad("server not configured: add SUPABASE_SECRET", 500);
        if (req.method !== "POST") return bad("method", 405);
        if (p === "/api/q") { if (ctx && Date.now() - lastQueue > 60e3) { lastQueue = Date.now(); ctx.waitUntil(runQueue(env).catch(() => {})); } return await handleQuery(req, env); }
        if (p === "/api/w") return await handleWrite(req, env, ctx);
        if (p.startsWith("/api/push/")) return await handlePush(req, env, ctx, p);
        if (p === "/api/ai") return await handleAI(req, env);
        if (p.startsWith("/api/cv/")) return await handleCV(req, env, ctx, p);
        if (p === "/api/login") return await handleLogin(req, env);
        if (p === "/api/import") return await handleImport(req, env);
        if (p === "/api/acct") return await handleAcct(req, env);
        if (p === "/api/people") return await handlePeople(req, env);
        if (p === "/api/fam") return await handleFam(req, env);
        if (p === "/api/fammsg/reply") return await handleFamReply(req, env, ctx);
        if (p === "/api/chess/register") return await handleChessRegister(req, env);
        if (p === "/api/chess/card") return await handleChessCard(req, env);
        if (p === "/api/extproof") return await handleExtProof(req, env);
        if (p === "/api/upload") return await handleUpload(req, env);
        return bad("not found", 404);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      return bad(String(e && e.message || e).slice(0, 300), 500);
    }
  }
};
