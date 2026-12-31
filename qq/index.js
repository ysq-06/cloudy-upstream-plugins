// Cloudy upstream-compatible QQ Music plugin (v1.3.1)

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const MUSICU_URL = "https://u.y.qq.com/cgi-bin/musicu.fcg";
const STREAM_URL = "https://u.y.qq.com/cgi-bin/musicu.fcg";
const LYRIC_URL = "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg";
const DISS_URL = "https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_bydissid.fcg";
const PROFILE_URL = "https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg";
const WX_APPID = "wx48db31d50e334801";
const WX_REDIRECT_URI = "https://y.qq.com/portal/wx_redirect.html?login_type=2&surl=https://y.qq.com/";
const WX_CONNECT_URL = "https://open.weixin.qq.com/connect/qrconnect";
const WX_POLL_URL = "https://lp.open.weixin.qq.com/connect/l/qrconnect";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(code, message) {
  const err = new Error(message);
  if (code) err.code = code;
  return err;
}

function extractHost(rawUrl) {
  const m = String(rawUrl || "").trim().match(/^https?:\/\/([^/:?#]+)/i);
  return m && m[1] ? m[1].toLowerCase() : "";
}

function withSizeSentinel(url) {
  const u = String(url || "").trim();
  if (!u || /\{size\}|%7bsize%7d/i.test(u)) return u;
  return u + (u.indexOf("?") >= 0 ? "&_={size}" : "?_={size}");
}

function normalizeQQImageUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (u.startsWith("//")) u = "https:" + u;
  if (/^http:\/\//i.test(u)) u = "https://" + u.slice(7);
  if (!/^https?:\/\//i.test(u)) return "";
  u = u.replace(/%7bsize%7d|\{SIZE\}/gi, "{size}");
  if (/^https:\/\/y\.gtimg\.cn\//i.test(u)) {
    u = u.replace(/T002R\d+x\d+M000/i, "T002R800x800M000");
    u = u.replace(/T001R\d+x\d+M000/i, "T001R500x500M000");
  }
  return withSizeSentinel(u);
}

function orderSipByAvoid(sips, avoid) {
  const list = [];
  for (let i = 0; i < sips.length; i++) {
    const s = String(sips[i] || "").trim();
    if (s && /^https?:\/\//i.test(s)) list.push(s);
  }
  if (list.length === 0) list.push("https://isure.stream.qqmusic.qq.com/");
  const avoided = {};
  if (Array.isArray(avoid)) {
    for (let i = 0; i < avoid.length; i++) {
      const h = String(avoid[i] || "").trim().toLowerCase();
      if (h) avoided[h] = true;
    }
  }
  const preferred = [];
  const fallback = [];
  for (let i = 0; i < list.length; i++) {
    const h = extractHost(list[i]);
    if (h && avoided[h]) fallback.push(list[i]);
    else preferred.push(list[i]);
  }
  return preferred.concat(fallback);
}

const QUALITY_PROFILES = {
  hires: [
    { prefix: "AI00", ext: "flac", q: "hires", type: "flac" },
    { prefix: "F000", ext: "flac", q: "lossless", type: "flac" },
    { prefix: "M800", ext: "mp3", q: "high", type: "mp3" },
    { prefix: "M500", ext: "mp3", q: "standard", type: "mp3" },
    { prefix: "C400", ext: "m4a", q: "standard", type: "m4a", windowsOnly: true }
  ],
  lossless: [
    { prefix: "F000", ext: "flac", q: "lossless", type: "flac" },
    { prefix: "M800", ext: "mp3", q: "high", type: "mp3" },
    { prefix: "M500", ext: "mp3", q: "standard", type: "mp3" },
    { prefix: "C400", ext: "m4a", q: "standard", type: "m4a", windowsOnly: true }
  ],
  high: [
    { prefix: "M800", ext: "mp3", q: "high", type: "mp3" },
    { prefix: "M500", ext: "mp3", q: "standard", type: "mp3" },
    { prefix: "C400", ext: "m4a", q: "standard", type: "m4a", windowsOnly: true }
  ],
  standard: [
    { prefix: "M500", ext: "mp3", q: "standard", type: "mp3" },
    { prefix: "C400", ext: "m4a", q: "standard", type: "m4a", windowsOnly: true }
  ]
};

const ZZC_PART1_INDEXES = [23, 14, 6, 36, 16, 7, 19];
const ZZC_PART2_INDEXES = [16, 1, 32, 12, 19, 27, 8, 5];
const ZZC_SCRAMBLE = [89, 39, 179, 150, 218, 82, 58, 252, 177, 52, 186, 123, 120, 64, 242, 133, 143, 161, 121, 179];

function encodeUtf8Bytes(str) {
  const s = String(str || "");
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      const low = s.charCodeAt(++i);
      const cp = 0x10000 + (((code - 0xd800) << 10) | (low - 0xdc00));
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function sha1HexUpper(str) {
  const bytes = encodeUtf8Bytes(str);
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Array(80);
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;

  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) {
        f = ((b & c) | ((~b) & d)) >>> 0;
        k = 0x5a827999;
      } else if (i < 40) {
        f = (b ^ c ^ d) >>> 0;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = ((b & c) | (b & d) | (c & d)) >>> 0;
        k = 0x8f1bbcdc;
      } else {
        f = (b ^ c ^ d) >>> 0;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }
  const hex = (n) => ("00000000" + n.toString(16)).slice(-8);
  return (hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4)).toUpperCase();
}

function zzcSign(payload) {
  const h = sha1HexUpper(payload);
  let p1 = "";
  for (let i = 0; i < ZZC_PART1_INDEXES.length; i++) p1 += h.charAt(ZZC_PART1_INDEXES[i]);
  let p2 = "";
  for (let i = 0; i < ZZC_PART2_INDEXES.length; i++) p2 += h.charAt(ZZC_PART2_INDEXES[i]);
  const raw = new Array(ZZC_SCRAMBLE.length);
  for (let i = 0; i < ZZC_SCRAMBLE.length; i++) {
    raw[i] = ZZC_SCRAMBLE[i] ^ parseInt(h.slice(i * 2, i * 2 + 2), 16);
  }
  const enc = bytesToBase64(raw).replace(/[/\\+=]/g, "");
  return ("zzc" + p1 + enc + p2).toLowerCase();
}

function extractCredentials(cookie) {
  const rawUin = parseCookieField(cookie, "uin")
    || parseCookieField(cookie, "qqmusic_uin")
    || parseCookieField(cookie, "p_uin")
    || parseCookieField(cookie, "wxuin");
  const uin = cleanNumericQQ(rawUin) || "0";
  const key = parseCookieField(cookie, "qqmusic_key") || parseCookieField(cookie, "qm_keyst");
  const loginType = parseCookieField(cookie, "tmeLoginType");
  return { uin, key, loginType };
}

function buildVkeyCookie(creds) {
  if (!creds || !creds.key || !creds.uin || creds.uin === "0") return "";
  let out = "uin=o" + creds.uin + "; qqmusic_uin=o" + creds.uin + "; qm_keyst=" + creds.key + "; qqmusic_key=" + creds.key;
  if (creds.loginType) out += "; tmeLoginType=" + creds.loginType;
  return out;
}

function isEncryptedOrTrialPurl(purl) {
  const s = String(purl || "").trim();
  if (!s) return true;
  const upper = s.toUpperCase();
  if (upper.indexOf("RS01") >= 0 || upper.indexOf("RS02") >= 0) return true;
  return /\.(?:mflac|mgg|qmc\w*)(?:$|\?)/i.test(s);
}

function inferStreamType(purl, fallbackType) {
  const path = String(purl || "").split("?")[0].split("#")[0].toLowerCase();
  if (path.endsWith(".flac")) return "flac";
  if (path.endsWith(".mp3")) return "mp3";
  if (path.endsWith(".m4a")) return "m4a";
  if (path.endsWith(".ogg")) return "ogg";
  return fallbackType || "mp3";
}

async function isPlainFlac(url, signal) {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Referer": "https://y.qq.com/",
        "User-Agent": UA,
        "Range": "bytes=0-3"
      },
      signal
    });
    if (res.status !== 200 && res.status !== 206) return false;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    return bytes.length >= 4 && bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43;
  } catch (e) {
    if (signal && signal.aborted) throw e;
    return false;
  }
}

const B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64Utf8(input) {
  if (!input || typeof input !== "string") return "";
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = B64_ALPHA.indexOf(clean.charAt(i));
    const c2 = B64_ALPHA.indexOf(clean.charAt(i + 1));
    const ch3 = clean.charAt(i + 2);
    const ch4 = clean.charAt(i + 3);
    const c3 = ch3 === "=" ? -1 : B64_ALPHA.indexOf(ch3);
    const c4 = ch4 === "=" ? -1 : B64_ALPHA.indexOf(ch4);
    if (c1 < 0 || c2 < 0) break;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
  }
  let pct = "";
  for (let i = 0; i < bytes.length; i++) {
    pct += "%" + ("00" + bytes[i].toString(16)).slice(-2);
  }
  try {
    return decodeURIComponent(pct);
  } catch (_) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    return out;
  }
}

function toQuery(params) {
  const parts = [];
  for (const k of Object.keys(params)) {
    const v = params[k];
    if (v !== undefined && v !== null) {
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    }
  }
  return parts.join("&");
}

let ignoredSettingCookie = "";

async function getCookie() {
  try {
    if (host.secrets && typeof host.secrets.get === "function") {
      const sec = await host.secrets.get("cookie");
      if (sec && String(sec).trim()) return String(sec).trim();
    }
  } catch (_) {}
  try {
    if (host.storage && typeof host.storage.get === "function") {
      const st = await host.storage.get("cookie");
      if (st && String(st).trim()) return String(st).trim();
    }
  } catch (_) {}
  try {
    const s = await host.setting("cookie");
    const settingVal = s ? String(s).trim() : "";
    if (settingVal) {
      let ignored = ignoredSettingCookie;
      if (!ignored && host.storage && typeof host.storage.get === "function") {
        try {
          const storedIgnored = await host.storage.get("qq_ignored_cookie");
          if (storedIgnored) {
            ignored = String(storedIgnored).trim();
            ignoredSettingCookie = ignored;
          }
        } catch (_) {}
      }
      if (!ignored || settingVal !== ignored) {
        return settingVal;
      }
    }
  } catch (_) {}
  return "";
}

function emitAccountChanged() {
  if (host.emit && typeof host.emit === "function") {
    try { host.emit("accountChanged", null); } catch (_) {}
  }
}

async function saveCookie(cookie) {
  const val = String(cookie || "").trim();
  if (val) {
    ignoredSettingCookie = "";
    if (host.storage && typeof host.storage.remove === "function") {
      try { await host.storage.remove("qq_ignored_cookie"); } catch (_) {}
    }
  }
  if (host.secrets && typeof host.secrets.set === "function") {
    try {
      await host.secrets.set("cookie", val);
      // Do not leave a plaintext copy in plugin storage when secrets works.
      if (host.storage && typeof host.storage.remove === "function") {
        try { await host.storage.remove("cookie"); } catch (_) {}
      }
      return;
    } catch (_) {}
  }
  if (host.storage && typeof host.storage.set === "function") {
    try { await host.storage.set("cookie", val); } catch (_) {}
  }
}

function parseCookieField(cookie, key) {
  if (!cookie) return "";
  const segs = cookie.split(";");
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i].trim();
    const eq = seg.indexOf("=");
    if (eq <= 0) continue;
    if (seg.slice(0, eq).trim() === key) {
      return seg.slice(eq + 1).trim();
    }
  }
  return "";
}

function buildHeaders(cookie, extra) {
  const h = {
    "Referer": "https://y.qq.com/",
    "Origin": "https://y.qq.com",
    "User-Agent": UA
  };
  if (cookie) h["Cookie"] = cookie;
  if (extra) {
    for (const k of Object.keys(extra)) h[k] = extra[k];
  }
  return h;
}

async function musicu(payload, signal, url, extraComm) {
  const cookie = await getCookie();
  const rawUin = parseCookieField(cookie, "uin") || parseCookieField(cookie, "wxuin") || "0";
  const uin = rawUin.replace(/^o0*/i, "") || "0";
  const authst = parseCookieField(cookie, "qqmusic_key") || parseCookieField(cookie, "qm_keyst");
  const comm = Object.assign({
    ct: "19",
    cv: "1859",
    uin: uin,
    format: "json",
    inCharset: "utf-8",
    outCharset: "utf-8"
  }, extraComm || {});
  if (authst && !comm.authst) {
    comm.authst = authst;
  }
  const body = Object.assign({ comm }, payload);
  const res = await fetch(url || MUSICU_URL, {
    method: "POST",
    headers: buildHeaders(cookie, { "Content-Type": "application/json" }),
    body: JSON.stringify(body),
    signal
  });
  if (!res.ok) {
    throw new Error("QQ API HTTP " + res.status);
  }
  return await res.json();
}

function coverUrl(albumMid, albumPmid) {
  const key = String(albumPmid || albumMid || "").trim();
  if (!key) return "";
  return withSizeSentinel("https://y.gtimg.cn/music/photo_new/T002R800x800M000" + key + ".jpg");
}

function mapTrack(item) {
  if (!item) return null;
  const mid = String(item.mid || item.songmid || "").trim();
  if (!mid) return null;
  const mediaMid = String((item.file && (item.file.media_mid || item.file.mediaMid)) || item.strMediaMid || "").trim();
  const compositeId = mediaMid && mediaMid !== mid ? mid + "|" + mediaMid : mid;
  const singerList = Array.isArray(item.singer) ? item.singer : [];
  const artists = singerList
    .filter((s) => s && s.name)
    .map((s) => ({ id: s.mid ? String(s.mid) : undefined, name: String(s.name) }));
  const albumObj = item.album || {};
  const albumMid = albumObj.mid || item.albummid || "";
  const albumPmid = albumObj.pmid || item.album_pmid || "";
  const albumName = albumObj.name || item.albumname || "";
  const intervalSec = Number(item.interval || 0);
  const img = coverUrl(albumMid, albumPmid) || normalizeQQImageUrl(item.albumPic || item.pic || "");
  return {
    id: compositeId,
    name: String(item.name || item.title || item.songname || ""),
    artists,
    album: {
      id: albumMid ? String(albumMid) : undefined,
      name: String(albumName),
      imageUrl: img
    },
    duration: intervalSec > 0 ? Math.round(intervalSec * 1000) : 0
  };
}

function parseTrackId(id) {
  const raw = String(id || "").trim();
  const idx = raw.indexOf("|");
  if (idx >= 0) {
    return { songmid: raw.slice(0, idx), mediaMid: raw.slice(idx + 1) || raw.slice(0, idx) };
  }
  return { songmid: raw, mediaMid: raw };
}

function cleanNumericQQ(uin) {
  return String(uin || "").trim().replace(/^o/i, "").replace(/^0+/, "");
}

function defaultQQAvatar(uin) {
  const clean = cleanNumericQQ(uin);
  if (!/^\d{5,11}$/.test(clean)) return "";
  return normalizeQQImageUrl("https://q1.qlogo.cn/g?b=qq&nk=" + clean + "&s=100");
}

function normalizeQQAvatar(raw) {
  return normalizeQQImageUrl(raw);
}

function hash33(str) {
  let seed = 5381;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    seed = ((seed << 5) + seed + s.charCodeAt(i)) & 0x7fffffff;
  }
  return seed;
}

function firstNonEmpty() {
  for (let i = 0; i < arguments.length; i++) {
    const s = String(arguments[i] || "").trim();
    if (s) return s;
  }
  return "";
}

let lastProfileAttemptUin = "";

async function fetchAndCacheQQProfile(cookie, uin, key, signal) {
  const clean = cleanNumericQQ(uin);
  if (!clean) return { nick: "", avatar: "" };
  let nick = "";
  let avatar = "";
  const lowerKey = String(key || "").toLowerCase();
  const skipNetwork = !key || key.length < 8 || lowerKey.indexOf("mock") >= 0 || lowerKey.indexOf("test") >= 0 || lowerKey.indexOf("fixture") >= 0;
  if (!skipNetwork) {
    const gtk = hash33(key);
    // Tier 1: modern musicu GetLoginUserInfo
    try {
      const res = await fetch(MUSICU_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": UA, "Referer": "https://y.qq.com/", "Cookie": cookie },
        body: JSON.stringify({
          comm: { uin: clean, authst: key, format: "json", ct: 24, cv: 4747474, g_tk: gtk },
          req_0: { module: "music.UserInfo.userInfoServer", method: "GetLoginUserInfo", param: {} }
        }),
        signal
      });
      if (res.ok) {
        const data = await res.json();
        const req0 = data && data.req_0;
        if (Number(data && data.code) === 0 && req0 && Number(req0.code) === 0 && req0.data) {
          const d = req0.data;
          const info = d.info || {};
          const creator = d.creator || {};
          const n = firstNonEmpty(info.nick, d.nick, d.nickname, creator.nick);
          if (n && n !== clean) nick = n;
          avatar = normalizeQQAvatar(firstNonEmpty(info.logo, info.headurl, info.headpic, d.logo, d.headurl, d.headpic, creator.headpic, creator.headurl));
        }
      }
    } catch (_) {}

    // Tier 2: legacy profile homepage CGI with reqfrom/reqtype/g_tk
    if (!nick || !avatar) {
      try {
        const res = await fetch(
          PROFILE_URL + "?format=json&inCharset=utf8&outCharset=utf-8&cid=205360838&reqfrom=1&reqtype=0&g_tk=" + gtk + "&userid=" + encodeURIComponent(clean),
          {
            method: "GET",
            headers: { "User-Agent": UA, "Referer": "https://y.qq.com/", "Cookie": cookie },
            signal
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (Number(data && data.code) === 0) {
            const creator = data && data.data && data.data.creator;
            if (creator) {
              if (!nick) {
                const n = firstNonEmpty(creator.nick);
                if (n && n !== clean) nick = n;
              }
              if (!avatar) {
                avatar = normalizeQQAvatar(firstNonEmpty(creator.headpic, creator.headurl));
              }
            }
          }
        }
      } catch (_) {}
    }

    // Tier 3: creator info from user's own playlist
    if (!nick) {
      try {
        const plRes = await fetch(MUSICU_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", "User-Agent": UA, "Referer": "https://y.qq.com/", "Cookie": cookie },
          body: JSON.stringify({
            comm: { uin: clean, authst: key, format: "json", ct: 24, cv: 0 },
            req_0: { module: "music.musicasset.PlaylistBaseRead", method: "GetPlaylistByUin", param: { uin: clean } }
          }),
          signal
        });
        if (plRes.ok) {
          const plData = await plRes.json();
          const list = plData && plData.req_0 && plData.req_0.data && plData.req_0.data.v_playlist;
          if (Array.isArray(list)) {
            let tid = 0;
            for (const item of list) {
              if (!item.invalid && item.tid > 0 && Number(item.dirId) === 201) {
                tid = item.tid;
                break;
              }
            }
            if (!tid) {
              for (const item of list) {
                if (!item.invalid && item.tid > 0) {
                  tid = item.tid;
                  break;
                }
              }
            }
            if (tid > 0) {
              const infoRes = await fetch(MUSICU_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json", "User-Agent": UA, "Referer": "https://y.qq.com/", "Cookie": cookie },
                body: JSON.stringify({
                  comm: { ct: 24, cv: 0 },
                  req_1: {
                    module: "music.srfDissInfo.aiDissInfo",
                    method: "uniform_get_Dissinfo",
                    param: { disstid: tid, enc_host_uin: "", tag: 1, userinfo: 1, song_begin: 0, song_num: 1 }
                  }
                }),
                signal
              });
              if (infoRes.ok) {
                const infoData = await infoRes.json();
                const creator = infoData && infoData.req_1 && infoData.req_1.data && infoData.req_1.data.dirinfo && infoData.req_1.data.dirinfo.creator;
                if (creator) {
                  const n = firstNonEmpty(creator.nick);
                  if (n && n !== clean) nick = n;
                  if (!avatar) avatar = normalizeQQAvatar(firstNonEmpty(creator.headurl, creator.headpic));
                }
              }
            }
          }
        }
      } catch (_) {}
    }
  }
  if (!avatar) avatar = defaultQQAvatar(clean);
  if (host.storage && typeof host.storage.set === "function") {
    if (nick) {
      try { await host.storage.set("qq_nick", nick); } catch (_) {}
    }
    if (avatar) {
      try { await host.storage.set("qq_avatar", avatar); } catch (_) {}
    }
  }
  return { nick, avatar };
}

export async function account(arg) {
  const signal = arg && arg.signal;
  const cookie = await getCookie();
  if (!cookie) return null;
  const uin = parseCookieField(cookie, "uin") || parseCookieField(cookie, "p_uin") || parseCookieField(cookie, "wxuin");
  const key = parseCookieField(cookie, "qqmusic_key") || parseCookieField(cookie, "qm_keyst");
  if (!uin && !key) return null;
  const cleanUin = cleanNumericQQ(uin);
  let nick = "";
  let avatar = "";
  let storedUin = "";
  try {
    if (host.storage && typeof host.storage.get === "function") {
      storedUin = String((await host.storage.get("qq_profile_uin")) || "").trim();
      if (!storedUin || storedUin === cleanUin) {
        const savedNick = await host.storage.get("qq_nick");
        if (savedNick && String(savedNick).trim()) nick = String(savedNick).trim();
        const savedAvatar = await host.storage.get("qq_avatar");
        if (savedAvatar && String(savedAvatar).trim()) avatar = normalizeQQAvatar(savedAvatar);
      }
    }
  } catch (_) {}
  if ((!nick || !avatar) && cleanUin && lastProfileAttemptUin !== cleanUin) {
    lastProfileAttemptUin = cleanUin;
    const prof = await fetchAndCacheQQProfile(cookie, cleanUin, key, signal);
    if (prof.nick) nick = prof.nick;
    if (prof.avatar) avatar = prof.avatar;
    if (host.storage && typeof host.storage.set === "function") {
      try { await host.storage.set("qq_profile_uin", cleanUin); } catch (_) {}
    }
  }
  if (!avatar) avatar = defaultQQAvatar(cleanUin);
  return {
    id: String(cleanUin || uin || "qq_cookie"),
    name: nick || (cleanUin ? "QQ " + cleanUin : "已配置 Cookie"),
    imageUrl: avatar || undefined
  };
}

let bgLoginGen = 0;
let lastLoginStatus = "";

async function setLoginStatus(msg) {
  const text = String(msg || "").trim();
  lastLoginStatus = text;
  if (host.storage && typeof host.storage.set === "function") {
    try { await host.storage.set("qq_login_status", text); } catch (_) {}
  }
}

async function getLoginStatus() {
  if (host.storage && typeof host.storage.get === "function") {
    try {
      const saved = await host.storage.get("qq_login_status");
      if (saved && String(saved).trim()) return String(saved).trim();
    } catch (_) {}
  }
  return lastLoginStatus;
}

async function fetchWeChatUUID(signal) {
  const connectQs = toQuery({
    appid: WX_APPID,
    redirect_uri: WX_REDIRECT_URI,
    response_type: "code",
    scope: "snsapi_login",
    state: "STATE",
    href: "https://y.qq.com/mediastyle/music_v17/src/css/popup_wechat.css"
  });
  const pageRes = await fetch(WX_CONNECT_URL + "?" + connectQs + "#wechat_redirect", {
    method: "GET",
    headers: { "User-Agent": UA },
    signal
  });
  if (!pageRes.ok) {
    throw new Error("获取微信登录二维码失败: HTTP " + pageRes.status);
  }
  const pageHtml = await pageRes.text();
  const uuidMatch = pageHtml.match(/uuid=([a-zA-Z0-9_-]+)"/);
  const uuid = uuidMatch && uuidMatch[1] ? String(uuidMatch[1]).trim() : "";
  if (!uuid) {
    throw new Error("未能从微信登录页解析二维码 uuid");
  }
  return uuid;
}

async function pollWeChatQR(uuid, signal, gen) {
  let last = "";
  const deadline = Date.now() + 180 * 1000;
  while (Date.now() < deadline) {
    if (gen !== bgLoginGen || (signal && signal.aborted)) {
      throw new Error("登录已取消");
    }
    const pollParams = { uuid, _: String(Date.now()) };
    if (last) pollParams.last = last;
    let pollText = "";
    try {
      const pollRes = await fetch(WX_POLL_URL + "?" + toQuery(pollParams), {
        method: "GET",
        headers: {
          "Referer": "https://open.weixin.qq.com/",
          "User-Agent": UA
        },
        signal
      });
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
      if (!pollRes.ok) {
        await sleep(500);
        if (gen !== bgLoginGen || (signal && signal.aborted)) {
          throw new Error("登录已取消");
        }
        continue;
      }
      pollText = await pollRes.text();
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
    } catch (e) {
      if (gen !== bgLoginGen || (signal && signal.aborted) || (e && e.name === "AbortError")) {
        throw e;
      }
      await sleep(500);
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
      continue;
    }

    const m = pollText.match(/window\.wx_errcode=(\d+);\s*window\.wx_code='([^']*)'/);
    if (!m) {
      await sleep(300);
      continue;
    }
    const errcode = m[1];
    const wxCode = m[2];
    if (errcode === "408") {
      await sleep(300);
      continue;
    }
    if (errcode === "404") {
      last = "404";
      await setLoginStatus("微信已扫码，等待手机端确认");
      if (!(signal && signal.aborted)) {
        host.signInPrompt({ scanned: true, text: "已扫码，请在微信点击确认登录" });
      }
      continue;
    }
    if (errcode === "402") {
      const msg = "微信登录二维码已过期，请重新扫码";
      await setLoginStatus("微信扫码登录失败：" + msg);
      throw new Error(msg);
    }
    if (errcode === "403") {
      const msg = "已在手机端取消登录";
      await setLoginStatus("微信扫码登录失败：" + msg);
      throw new Error(msg);
    }
    if (errcode === "405") {
      if (!wxCode) {
        const msg = "微信扫码成功但未返回授权码";
        await setLoginStatus("微信扫码登录失败：" + msg);
        throw new Error(msg);
      }
      const exRes = await fetch(MUSICU_URL, {
        method: "POST",
        headers: {
          "Referer": "https://y.qq.com/",
          "Origin": "https://y.qq.com",
          "User-Agent": UA,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          comm: { ct: 24, cv: 0, tmeLoginType: 1 },
          req: {
            module: "music.login.LoginServer",
            method: "Login",
            param: { code: wxCode, strAppid: WX_APPID }
          }
        }),
        signal
      });
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
      if (!exRes.ok) {
        const msg = "QQ 音乐登录交换凭据失败: HTTP " + exRes.status;
        await setLoginStatus("微信扫码登录失败：" + msg);
        throw new Error(msg);
      }
      const out = await exRes.json();
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
      if (!out || Number(out.code) !== 0 || !out.req || Number(out.req.code) !== 0) {
        const c1 = out && out.code !== undefined ? out.code : "?";
        const c2 = out && out.req && out.req.code !== undefined ? out.req.code : "?";
        const msg = "QQ 音乐扫码登录失败 (" + c1 + "/" + c2 + ")";
        await setLoginStatus("微信扫码登录失败：" + msg);
        throw new Error(msg);
      }
      const d = out.req.data || {};
      const id = String(d.musicid || d.uin || "").trim();
      const musickey = String(d.musickey || "").trim();
      const loginType = d.loginType !== undefined && d.loginType !== null ? Number(d.loginType) : 1;
      const nick = firstNonEmpty(d.nick, d.nickname, d.str_nick);
      let avatar = normalizeQQAvatar(firstNonEmpty(d.headurl, d.headpic, d.logo)) || defaultQQAvatar(id);
      if (!id || id === "0" || !musickey) {
        const msg = "QQ 音乐登录未返回有效密钥";
        await setLoginStatus("微信扫码登录失败：" + msg);
        throw new Error(msg);
      }
      const cookieStr = "uin=o" + cleanNumericQQ(id) + "; qqmusic_uin=o" + cleanNumericQQ(id) + "; qm_keyst=" + musickey + "; qqmusic_key=" + musickey + "; tmeLoginType=" + loginType;
      if (gen !== bgLoginGen || (signal && signal.aborted)) {
        throw new Error("登录已取消");
      }
      await saveCookie(cookieStr);
      lastProfileAttemptUin = cleanNumericQQ(id);
      if (host.storage && typeof host.storage.remove === "function") {
        try { await host.storage.remove("qq_nick"); } catch (_) {}
        try { await host.storage.remove("qq_avatar"); } catch (_) {}
      }
      if (host.storage && typeof host.storage.set === "function") {
        try { await host.storage.set("qq_profile_uin", cleanNumericQQ(id)); } catch (_) {}
        if (nick) {
          try { await host.storage.set("qq_nick", nick); } catch (_) {}
        }
        if (avatar) {
          try { await host.storage.set("qq_avatar", avatar); } catch (_) {}
        }
      }
      if (!nick || !avatar) {
        const prof = await fetchAndCacheQQProfile(cookieStr, id, musickey, signal);
        if (!nick && prof.nick) d.nick = prof.nick;
        if (!avatar && prof.avatar) avatar = prof.avatar;
      }
      const displayName = nick || d.nick || ("QQ " + id);
      await setLoginStatus("已登录：" + displayName + " [微信扫码]");
      emitAccountChanged();
      return { id, name: displayName, imageUrl: avatar || undefined };
    }
  }
  const timeoutMsg = "微信登录二维码已超时，请重新扫码";
  await setLoginStatus("微信扫码登录失败：" + timeoutMsg);
  throw new Error(timeoutMsg);
}

async function signInByWeb(signal) {
  if (signal && signal.aborted) {
    throw new Error("登录已取消");
  }
  const startedAt = Date.now();
  await setLoginStatus("正在打开 QQ 音乐网页登录窗口...");
  if (!(signal && signal.aborted)) {
    host.signInPrompt({
      text: "请在弹出的 QQ 音乐网页窗口中扫码登录（支持 QQ / 微信扫码）"
    });
  }
  try {
    const res = await host.webSignIn({
      url: "https://y.qq.com/",
      cookiesOf: "https://u.y.qq.com/",
      until: ["qqmusic_key"],
      userAgent: UA
    });
    if (!res || !res.cookie) {
      throw new Error("未获取到 QQ 音乐登录 Cookie");
    }
    await saveCookie(res.cookie);
    lastProfileAttemptUin = "";
    if (host.storage && typeof host.storage.remove === "function") {
      try { await host.storage.remove("qq_nick"); } catch (_) {}
      try { await host.storage.remove("qq_avatar"); } catch (_) {}
    }
    const acct = (await account({ signal })) || { id: "qq", name: "QQ 音乐已登录" };
    const elapsed = Date.now() - startedAt;
    await setLoginStatus("已登录：" + acct.name + (elapsed < 2000 ? " [网页窗口复用已有会话]" : " [网页窗口登录]"));
    emitAccountChanged();
    return acct;
  } catch (e) {
    const msg = (e && e.message) ? String(e.message) : String(e || "未知错误");
    await setLoginStatus("网页窗口登录失败：" + msg);
    throw e;
  }
}

const QQ_APPID = "100497308";
const QQ_PTLOGIN_HOST = "https://xui.ptlogin2.qq.com";
const QQ_CHECK_SIG_HOST = "ssl.ptlogin2.graph.qq.com";
const QQ_LOGIN_JUMP_URL = "https://graph.qq.com/oauth2.0/login_jump";
const QQ_AUTHORIZE_URL = "https://graph.qq.com/oauth2.0/authorize";
const QQ_REDIRECT_URL = "https://y.qq.com/portal/wx_redirect.html";

function hash33Seed(str, seed) {
  let h = seed | 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 33) + str.charCodeAt(i)) & 0x7fffffff;
  }
  return h;
}

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function bytesToBase64(bytes) {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const a = bytes[i];
    const b = i + 1 < len ? bytes[i + 1] : 0;
    const c = i + 2 < len ? bytes[i + 2] : 0;
    const triplet = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(triplet >> 18) & 63];
    out += B64_CHARS[(triplet >> 12) & 63];
    out += i + 1 < len ? B64_CHARS[(triplet >> 6) & 63] : "=";
    out += i + 2 < len ? B64_CHARS[triplet & 63] : "=";
  }
  return out;
}

function randomHex(byteLen) {
  const arr = new Uint8Array(byteLen);
  if (typeof crypto !== "undefined" && crypto && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < byteLen; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  let hex = "";
  for (let i = 0; i < byteLen; i++) hex += ("0" + arr[i].toString(16)).slice(-2);
  return hex;
}

function randomUUID() {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  arr[6] = (arr[6] & 0x0f) | 0x40;
  arr[8] = (arr[8] & 0x3f) | 0x80;
  let hex = "";
  for (let i = 0; i < 16; i++) hex += ("0" + arr[i].toString(16)).slice(-2);
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}

function getSetCookieList(res) {
  if (!res || !res.headers) return [];
  if (typeof res.headers.getSetCookie === "function") {
    try {
      const list = res.headers.getSetCookie();
      if (Array.isArray(list)) return list;
    } catch (_) {}
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

function parseSetCookiesMap(res, targetDomain) {
  const list = getSetCookieList(res);
  const values = {};
  const explicit = {};
  const want = String(targetDomain || "").toLowerCase().replace(/^\./, "");
  for (let i = 0; i < list.length; i++) {
    const line = String(list[i] || "");
    const parts = line.split(";");
    const kv = String(parts[0] || "").trim();
    const eq = kv.indexOf("=");
    if (eq <= 0) continue;
    const name = kv.slice(0, eq).trim();
    const val = kv.slice(eq + 1).trim();
    let domain = "";
    let expired = false;
    for (let j = 1; j < parts.length; j++) {
      const attr = String(parts[j] || "").trim();
      const lower = attr.toLowerCase();
      if (lower.startsWith("domain=")) {
        domain = attr.slice(7).trim().toLowerCase().replace(/^\./, "");
      } else if (lower.startsWith("max-age=")) {
        const age = Number(attr.slice(8).trim());
        if (!isNaN(age) && age < 0) expired = true;
      }
    }
    if (want && domain && domain !== want && !want.endsWith("." + domain)) {
      continue;
    }
    if (domain && domain === want) {
      explicit[name] = true;
      if (expired || !val) delete values[name];
      else values[name] = val;
    } else if (!explicit[name] && !expired && val) {
      values[name] = val;
    }
  }
  return values;
}

function isExpectedTarget(raw, expectedPrefix) {
  const s = String(raw || "").trim();
  if (!s || s.indexOf("#") >= 0) return false;
  const q = s.indexOf("?");
  const base = q >= 0 ? s.slice(0, q) : s;
  return base === expectedPrefix;
}

function extractQueryParam(rawUrl, key) {
  const q = String(rawUrl || "").indexOf("?");
  if (q < 0) return "";
  const query = String(rawUrl).slice(q + 1).split("#")[0];
  const pairs = query.split("&");
  for (let i = 0; i < pairs.length; i++) {
    const eq = pairs[i].indexOf("=");
    if (eq <= 0) continue;
    const k = decodeURIComponent(pairs[i].slice(0, eq));
    if (k === key) return decodeURIComponent(pairs[i].slice(eq + 1).replace(/\+/g, " "));
  }
  return "";
}

async function fetchQQPtQR(signal) {
  const url = QQ_PTLOGIN_HOST + "/ssl/ptqrshow?" + toQuery({
    appid: "716027609",
    e: "2",
    l: "M",
    s: "3",
    d: "72",
    v: "4",
    t: String(Math.random()),
    daid: "383",
    pt_3rd_aid: QQ_APPID,
    u1: QQ_LOGIN_JUMP_URL
  });
  const res = await fetch(url, {
    method: "GET",
    headers: { "User-Agent": UA },
    signal
  });
  if (!res.ok) throw new Error("获取 QQ 二维码失败: HTTP " + res.status);
  const cookies = parseSetCookiesMap(res, "xui.ptlogin2.qq.com");
  const qrsig = cookies.qrsig || "";
  if (!qrsig) throw new Error("QQ 登录响应缺少 qrsig");
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
    throw new Error("QQ 登录二维码图片无效");
  }
  return {
    qrsig,
    qrImage: "data:image/png;base64," + bytesToBase64(bytes)
  };
}

async function qqAuthorize(sigUrl, signal) {
  if (!isExpectedTarget(sigUrl, "https://" + QQ_CHECK_SIG_HOST + "/check_sig")) {
    throw new Error("QQ 登录跳转地址无效 (check_sig)");
  }
  const r1 = await fetch(sigUrl, {
    method: "GET",
    redirect: "manual",
    headers: { "User-Agent": UA },
    signal
  });
  if (r1.status !== 302) throw new Error("QQ check_sig HTTP " + r1.status);
  const jumpUrl = r1.headers.get("location") || "";
  if (!isExpectedTarget(jumpUrl, QQ_LOGIN_JUMP_URL)) {
    throw new Error("QQ 登录跳转地址无效 (login_jump)");
  }
  const gCookies = parseSetCookiesMap(r1, "graph.qq.com");
  const pUin = gCookies.p_uin || "";
  const pSkey = gCookies.p_skey || "";
  const ptOAuthToken = gCookies.pt_oauth_token || "";
  if (!pUin || !pSkey || !ptOAuthToken) {
    throw new Error("QQ 授权缺少登录凭据 (p_uin/p_skey/pt_oauth_token)");
  }
  const cookie = "p_uin=" + pUin + "; p_skey=" + pSkey + "; pt_oauth_token=" + ptOAuthToken;
  const r2 = await fetch(jumpUrl, {
    method: "GET",
    redirect: "manual",
    headers: { "User-Agent": UA, "Cookie": cookie },
    signal
  });
  if (r2.status !== 200) throw new Error("QQ login_jump HTTP " + r2.status);
  const state = randomHex(16);
  const form = toQuery({
    response_type: "code",
    client_id: QQ_APPID,
    redirect_uri: QQ_REDIRECT_URL + "?login_type=1&surl=https://y.qq.com/",
    scope: "get_user_info,get_app_friends",
    state,
    switch: "",
    from_ptlogin: "1",
    src: "1",
    update_auth: "1",
    openapi: "1010_1030",
    g_tk: String(hash33Seed(pSkey, 5381)),
    auth_time: String(Date.now()),
    ui: randomUUID()
  });
  const r3 = await fetch(QQ_AUTHORIZE_URL, {
    method: "POST",
    redirect: "manual",
    headers: {
      "User-Agent": UA,
      "Cookie": cookie,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: form,
    signal
  });
  if (r3.status !== 302) throw new Error("QQ authorize HTTP " + r3.status);
  const redir = r3.headers.get("location") || "";
  if (!isExpectedTarget(redir, QQ_REDIRECT_URL)) {
    throw new Error("QQ 登录跳转地址无效 (authorize)");
  }
  const gotState = extractQueryParam(redir, "state");
  const code = extractQueryParam(redir, "code");
  if (gotState !== state || !/^[0-9a-fA-F]{32}$/.test(code)) {
    throw new Error("QQ 授权码或状态无效");
  }
  return code;
}

async function finishQQExchange(channelLabel, comm, reqObj, defaultLoginType, signal, gen) {
  const exRes = await fetch(MUSICU_URL, {
    method: "POST",
    headers: {
      "Referer": "https://y.qq.com/",
      "Origin": "https://y.qq.com",
      "User-Agent": UA,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ comm, req: reqObj }),
    signal
  });
  if (gen !== bgLoginGen || (signal && signal.aborted)) throw new Error("登录已取消");
  if (!exRes.ok) {
    const msg = "QQ 音乐登录交换凭据失败: HTTP " + exRes.status;
    await setLoginStatus(channelLabel + "失败：" + msg);
    throw new Error(msg);
  }
  const out = await exRes.json();
  if (gen !== bgLoginGen || (signal && signal.aborted)) throw new Error("登录已取消");
  if (!out || Number(out.code) !== 0 || !out.req || Number(out.req.code) !== 0) {
    const c1 = out && out.code !== undefined ? out.code : "?";
    const c2 = out && out.req && out.req.code !== undefined ? out.req.code : "?";
    const msg = "QQ 音乐扫码登录失败 (" + c1 + "/" + c2 + ")";
    await setLoginStatus(channelLabel + "失败：" + msg);
    throw new Error(msg);
  }
  const d = out.req.data || {};
  const id = String(d.musicid || d.uin || "").trim();
  const musickey = String(d.musickey || "").trim();
  const loginType = d.loginType !== undefined && d.loginType !== null ? Number(d.loginType) : defaultLoginType;
  let nick = firstNonEmpty(d.nick, d.nickname, d.str_nick);
  let avatar = normalizeQQAvatar(firstNonEmpty(d.headurl, d.headpic, d.logo)) || defaultQQAvatar(id);
  if (!id || id === "0" || !musickey) {
    const msg = "QQ 音乐登录未返回有效密钥";
    await setLoginStatus(channelLabel + "失败：" + msg);
    throw new Error(msg);
  }
  const cookieStr = "uin=o" + cleanNumericQQ(id) + "; qqmusic_uin=o" + cleanNumericQQ(id) + "; qm_keyst=" + musickey + "; qqmusic_key=" + musickey + "; tmeLoginType=" + loginType;
  if (gen !== bgLoginGen || (signal && signal.aborted)) throw new Error("登录已取消");
  await saveCookie(cookieStr);
  lastProfileAttemptUin = cleanNumericQQ(id);
  if (host.storage && typeof host.storage.remove === "function") {
    try { await host.storage.remove("qq_nick"); } catch (_) {}
    try { await host.storage.remove("qq_avatar"); } catch (_) {}
  }
  if (host.storage && typeof host.storage.set === "function") {
    try { await host.storage.set("qq_profile_uin", cleanNumericQQ(id)); } catch (_) {}
    if (nick) {
      try { await host.storage.set("qq_nick", nick); } catch (_) {}
    }
    if (avatar) {
      try { await host.storage.set("qq_avatar", avatar); } catch (_) {}
    }
  }
  if (!nick || !avatar) {
    const prof = await fetchAndCacheQQProfile(cookieStr, id, musickey, signal);
    if (!nick && prof.nick) nick = prof.nick;
    if (!avatar && prof.avatar) avatar = prof.avatar;
  }
  const displayName = nick || ("QQ " + id);
  await setLoginStatus("已登录：" + displayName + " [" + channelLabel + "]");
  emitAccountChanged();
  return { id, name: displayName, imageUrl: avatar || undefined };
}

async function pollQQPtQR(qrsig, signal, gen) {
  const deadline = Date.now() + 120000;
  const ptqrtoken = String(hash33Seed(qrsig, 0));
  while (Date.now() < deadline) {
    if (gen !== bgLoginGen || (signal && signal.aborted)) throw new Error("登录已取消");
    let pollText = "";
    try {
      const url = QQ_PTLOGIN_HOST + "/ssl/ptqrlogin?" + toQuery({
        u1: QQ_LOGIN_JUMP_URL,
        from_ui: "1",
        aid: "716027609",
        daid: "383",
        pt_3rd_aid: QQ_APPID,
        ptqrtoken
      });
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "User-Agent": UA,
          "Cookie": "qrsig=" + qrsig
        },
        signal
      });
      if (gen !== bgLoginGen || (signal && signal.aborted)) throw new Error("登录已取消");
      if (!res.ok) {
        await sleep(1000);
        continue;
      }
      pollText = await res.text();
    } catch (e) {
      if (gen !== bgLoginGen || (signal && signal.aborted) || (e && e.name === "AbortError")) {
        throw e;
      }
      await sleep(1000);
      continue;
    }
    const m = pollText.match(/^\s*ptuiCB\(\s*'(\d+)'\s*,\s*'[^']*'\s*,\s*'([^']*)'/);
    if (!m) {
      await sleep(1000);
      continue;
    }
    const code = m[1];
    if (code === "66") {
      await sleep(1500);
      continue;
    }
    if (code === "67") {
      await setLoginStatus("QQ 已扫码，等待手机端确认");
      if (!(signal && signal.aborted)) {
        host.signInPrompt({ scanned: true, text: "已扫码，请在手机 QQ 点击确认登录" });
      }
      await sleep(1500);
      continue;
    }
    if (code === "65") {
      const msg = "QQ 登录二维码已过期，请重新扫码";
      await setLoginStatus("QQ 扫码登录失败：" + msg);
      throw new Error(msg);
    }
    if (code === "0") {
      const oauthCode = await qqAuthorize(m[2], signal);
      return await finishQQExchange(
        "QQ 扫码",
        { ct: 24, cv: 0, g_tk: 5381, platform: "yqq" },
        { module: "QQConnectLogin.LoginServer", method: "QQLogin", param: { code: oauthCode } },
        0,
        signal,
        gen
      );
    }
    await sleep(1000);
  }
  const timeoutMsg = "QQ 登录二维码已超时，请重新扫码";
  await setLoginStatus("QQ 扫码登录失败：" + timeoutMsg);
  throw new Error(timeoutMsg);
}

export async function signIn(arg) {
  const signal = arg && arg.signal;
  const gen = ++bgLoginGen;
  let mode = String((arg && arg.method) || "qq").trim().toLowerCase();
  if (mode === "web") {
    return await signInByWeb(signal);
  }
  if (mode === "wechat") {
    let uuid = "";
    try {
      uuid = await fetchWeChatUUID(signal);
    } catch (e) {
      const msg = (e && e.message) ? String(e.message) : String(e || "未知错误");
      await setLoginStatus("微信扫码登录失败：" + msg);
      throw e;
    }
    await setLoginStatus("等待微信扫码（请在弹窗中扫码确认）");
    if (!(signal && signal.aborted)) {
      host.signInPrompt({
        qr: "https://open.weixin.qq.com/connect/confirm?uuid=" + uuid,
        text: "请使用微信扫码登录 QQ 音乐"
      });
    }
    return await pollWeChatQR(uuid, signal, gen);
  }
  let qrSession = null;
  try {
    qrSession = await fetchQQPtQR(signal);
  } catch (e) {
    const msg = (e && e.message) ? String(e.message) : String(e || "未知错误");
    await setLoginStatus("QQ 扫码登录失败：" + msg);
    throw e;
  }
  await setLoginStatus("等待 QQ 扫码（请在弹窗中扫码确认）");
  if (!(signal && signal.aborted)) {
    host.signInPrompt({
      qrImage: qrSession.qrImage,
      text: "请使用手机 QQ 扫码登录 QQ 音乐"
    });
  }
  return await pollQQPtQR(qrSession.qrsig, signal, gen);
}

export async function signOut() {
  ++bgLoginGen;
  if (host.secrets && typeof host.secrets.remove === "function") {
    try { await host.secrets.remove("cookie"); } catch (_) {}
  }
  if (host.storage && typeof host.storage.remove === "function") {
    lastProfileAttemptUin = "";
    try { await host.storage.remove("cookie"); } catch (_) {}
    try { await host.storage.remove("qq_nick"); } catch (_) {}
    try { await host.storage.remove("qq_avatar"); } catch (_) {}
    try { await host.storage.remove("qq_profile_uin"); } catch (_) {}
  }
  try {
    const s = await host.setting("cookie");
    const settingVal = s ? String(s).trim() : "";
    if (settingVal) {
      ignoredSettingCookie = settingVal;
      if (host.storage && typeof host.storage.set === "function") {
        try { await host.storage.set("qq_ignored_cookie", settingVal); } catch (_) {}
      }
    }
  } catch (_) {}
  await setLoginStatus("已退出登录并清除 Cookie");
  emitAccountChanged();
}

export async function action({ key, signal }) {
  if (key === "checkStatus") {
    const acct = await account({ signal });
    const cookie = await getCookie();
    const creds = extractCredentials(cookie);
    const status = await getLoginStatus();
    if (!cookie) {
      return "当前未登录" + (status ? " · " + status : "，可点击上方「登录」或填写 Cookie");
    }
    if (!creds.key || creds.uin === "0") {
      return "Cookie 不完整：缺少 " + (creds.uin === "0" ? "uin" : "qqmusic_key") + (status ? " · " + status : "");
    }
    let pingInfo = "";
    try {
      const gtk = hash33(creds.key);
      const res = await fetch(MUSICU_URL, {
        method: "POST",
        headers: buildHeaders(buildVkeyCookie(creds) || cookie, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          comm: { uin: creds.uin, authst: creds.key, format: "json", ct: 24, cv: 4747474, g_tk: gtk },
          req_0: { module: "music.UserInfo.userInfoServer", method: "GetLoginUserInfo", param: {} }
        }),
        signal
      });
      if (res.ok) {
        const data = await res.json();
        const code = data && data.req_0 ? Number(data.req_0.code) : -1;
        if (code === 0) pingInfo = " · 会话有效";
        else if (code === 1000) pingInfo = " · 登录凭据已失效（code 1000），请重新扫码登录";
        else pingInfo = " · 校验返回 code " + code;
      }
    } catch (_) {}
    const who = acct ? (acct.name + "（ID: " + acct.id + "）") : ("QQ " + creds.uin);
    return "已登录：" + who + pingInfo + (status ? " · " + status : "");
  }
  return "";
}

export async function setSetting({ key, value, signal }) {
  if (key === "checkStatus") {
    return;
  }
  if (key === "cookie") {
    const val = String(value || "").trim();
    if (val) {
      await saveCookie(val);
      lastProfileAttemptUin = "";
      if (host.storage && typeof host.storage.remove === "function") {
        try { await host.storage.remove("qq_nick"); } catch (_) {}
        try { await host.storage.remove("qq_avatar"); } catch (_) {}
        try { await host.storage.remove("qq_profile_uin"); } catch (_) {}
      }
      const uin = parseCookieField(val, "uin") || parseCookieField(val, "p_uin") || parseCookieField(val, "wxuin");
      const k = parseCookieField(val, "qqmusic_key") || parseCookieField(val, "qm_keyst");
      if (uin && k) {
        const cleanUin = cleanNumericQQ(uin);
        lastProfileAttemptUin = cleanUin;
        const prof = await fetchAndCacheQQProfile(val, cleanUin, k, signal);
        if (host.storage && typeof host.storage.set === "function" && cleanUin) {
          try { await host.storage.set("qq_profile_uin", cleanUin); } catch (_) {}
        }
        const displayName = prof.nick || ("QQ " + cleanUin);
        await setLoginStatus("已登录：" + displayName + " [手动 Cookie]");
      } else {
        await setLoginStatus("已保存 Cookie，但缺少 uin 或 qqmusic_key");
      }
      emitAccountChanged();
    } else {
      await signOut();
    }
  }
}

function artistCoverUrl(singerMid) {
  if (!singerMid) return "";
  return withSizeSentinel("https://y.gtimg.cn/music/photo_new/T001R500x500M000" + singerMid + ".jpg");
}

function searchId() {
  return String(Math.floor(Math.random() * 9000000000) + 1000000000);
}

export async function search({ query, kind, limit, offset, signal }) {
  const q = String(query || "").trim();
  if (!q) return { tracks: [], total: 0, more: false };
  const rawLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
  const off = Math.max(0, Number(offset) || 0);
  const cookie = await getCookie();
  const haveLogin = Boolean(parseCookieField(cookie, "uin") && (parseCookieField(cookie, "qqmusic_key") || parseCookieField(cookie, "qm_keyst")));

  const isArtist = kind === "artist" || kind === "artists";
  const isAlbum = kind === "album" || kind === "albums";
  const isPlaylist = kind === "playlist" || kind === "playlists";
  const isTracks = !isArtist && !isAlbum && !isPlaylist;
  const searchType = isArtist ? 1 : isAlbum ? 2 : isPlaylist ? 3 : 0;

  async function queryMode(useDesktop) {
    const num = useDesktop ? (isTracks ? rawLimit : Math.min(rawLimit, 30)) : Math.min(rawLimit, 30);
    const pageNum = Math.floor(off / num) + 1;
    const reqType = !useDesktop && isTracks ? 7 : searchType;
    let body = null;
    let meta = null;
    if (useDesktop) {
      const data = await musicu({
        "music.search.SearchCgiService": {
          module: "music.search.SearchCgiService",
          method: "DoSearchForQQMusicDesktop",
          param: {
            search_type: reqType,
            query: q,
            page_num: pageNum,
            num_per_page: num,
            grp: 1
          }
        }
      }, signal);
      const node = data && data["music.search.SearchCgiService"];
      if (!node || (node.code !== undefined && node.code !== 0)) return null;
      body = node.data && node.data.body;
      meta = node.data && node.data.meta;
    } else {
      const liteRes = await fetch(MUSICU_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "okhttp/3.14.9",
          "Cookie": "tmeLoginType=-1"
        },
        body: JSON.stringify({
          comm: {
            ct: 11,
            cv: "1003006",
            v: "1003006",
            tmeAppID: "qqmusiclight",
            nettype: "NETWORK_WIFI",
            udid: "0",
            uid: "0"
          },
          req: {
            module: "music.search.SearchCgiService",
            method: "DoSearchForQQMusicLite",
            param: {
              search_id: searchId(),
              remoteplace: "search.android.keyboard",
              query: q,
              search_type: reqType,
              num_per_page: num,
              page_num: pageNum,
              highlight: 0,
              nqc_flag: 0,
              page_id: 1,
              grp: 1
            }
          }
        }),
        signal
      });
      if (!liteRes.ok) return null;
      const liteData = await liteRes.json();
      const node = liteData && liteData.req;
      if (!node || (node.code !== undefined && node.code !== 0)) return null;
      body = node.data && node.data.body;
      meta = node.data && node.data.meta;
    }
    if (!body) return null;

    if (isArtist) {
      const raw = body.singer && Array.isArray(body.singer.list) ? body.singer.list : (Array.isArray(body.singer) ? body.singer : []);
      const artists = raw
        .filter((s) => s && (s.singerMID || s.singer_mid || s.mid) && (s.singerName || s.singer_name || s.name))
        .map((s) => {
          const mid = String(s.singerMID || s.singer_mid || s.mid);
          return {
            id: mid,
            name: String(s.singerName || s.singer_name || s.name),
            imageUrl: normalizeQQImageUrl(s.singerPic || s.singer_pic || "") || artistCoverUrl(mid),
            trackCount: Number(s.songNum || s.song_num || 0)
          };
        });
      const total = Number((meta && meta.sum) || (off + artists.length));
      return { artists, total, more: raw.length >= num };
    }
    if (isAlbum) {
      const raw = body.album && Array.isArray(body.album.list) ? body.album.list : (Array.isArray(body.item_album) ? body.item_album : []);
      const albums = raw
        .filter((al) => al && (al.albumMID || al.album_mid || al.mid) && (al.albumName || al.album_name || al.name))
        .map((al) => {
          const mid = String(al.albumMID || al.album_mid || al.mid);
          const pmid = String(al.albumPMID || al.album_pmid || al.pmid || "");
          const sName = String(al.singerName || al.singer_name || (Array.isArray(al.singer_list) && al.singer_list[0] && al.singer_list[0].name) || "");
          const sMid = String(al.singerMID || al.singer_mid || (Array.isArray(al.singer_list) && al.singer_list[0] && al.singer_list[0].mid) || "");
          return {
            id: mid,
            name: String(al.albumName || al.album_name || al.name),
            imageUrl: normalizeQQImageUrl(al.albumPic || al.album_pic || "") || coverUrl(mid, pmid),
            artists: sName ? [{ id: sMid, name: sName }] : [],
            released: String(al.publicTime || al.public_time || "")
          };
        });
      const total = Number((meta && meta.sum) || (off + albums.length));
      return { albums, total, more: raw.length >= num };
    }
    if (isPlaylist) {
      const raw = body.songlist && Array.isArray(body.songlist.list) ? body.songlist.list : (Array.isArray(body.item_songlist) ? body.item_songlist : []);
      const playlists = raw
        .filter((pl) => pl && (pl.dissid || pl.id) && (pl.dissname || pl.name))
        .map((pl) => ({
          id: String(pl.dissid || pl.id),
          name: String(pl.dissname || pl.name),
          imageUrl: normalizeQQImageUrl(pl.imgurl || pl.picurl || ""),
          owner: String((pl.creator && (pl.creator.name || pl.creator.nick)) || ""),
          trackCount: Number(pl.song_count || pl.songnum || 0)
        }));
      const total = Number((meta && meta.sum) || (off + playlists.length));
      return { playlists, total, more: raw.length >= num };
    }

    const list = body.song && Array.isArray(body.song.list) ? body.song.list : (Array.isArray(body.item_song) ? body.item_song : []);
    const tracks = [];
    for (let i = 0; i < list.length; i++) {
      const t = mapTrack(list[i]);
      if (t) tracks.push(t);
    }
    const total = Number((meta && meta.sum) || (off + tracks.length));
    return {
      tracks,
      total,
      more: off + tracks.length < total || list.length >= num
    };
  }

  function hasItems(res) {
    if (!res) return false;
    return (res.tracks && res.tracks.length > 0) ||
      (res.artists && res.artists.length > 0) ||
      (res.albums && res.albums.length > 0) ||
      (res.playlists && res.playlists.length > 0);
  }

  const primaryDesktop = haveLogin || !isTracks;
  try {
    const first = await queryMode(primaryDesktop);
    if (hasItems(first)) return first;
  } catch (_) {}
  try {
    const second = await queryMode(!primaryDesktop);
    if (second) return second;
  } catch (_) {}
  return { tracks: [], artists: [], albums: [], playlists: [], total: 0, more: false };
}

export async function suggest({ query, signal }) {
  const q = String(query || "").trim();
  if (!q) return [];
  const data = await musicu({
    "music.smartbox.SmartboxCgi": {
      module: "music.smartbox.SmartboxCgi",
      method: "GetSmartBoxResult",
      param: {
        search_key: q,
        search_id: String(Date.now())
      }
    }
  }, signal);

  const res = data && data["music.smartbox.SmartboxCgi"] && data["music.smartbox.SmartboxCgi"].data;
  const seen = {};
  const out = [];
  const buckets = [
    res && res.song && res.song.itemlist,
    res && res.singer && res.singer.itemlist,
    res && res.album && res.album.itemlist
  ];
  for (let b = 0; b < buckets.length; b++) {
    const items = buckets[b];
    if (!Array.isArray(items)) continue;
    for (let i = 0; i < items.length; i++) {
      const name = items[i] && items[i].name ? String(items[i].name).trim() : "";
      if (name && !seen[name]) {
        seen[name] = true;
        out.push(name);
      }
    }
  }
  return out.slice(0, 12);
}

export async function stream({ id, quality, avoid, signal }) {
  const { songmid, mediaMid } = parseTrackId(id);
  if (!songmid) throw fail("noStream", "缺少歌曲 ID");
  let targetQ = String(quality || "").toLowerCase();
  const profile = QUALITY_PROFILES[targetQ] || QUALITY_PROFILES.high;
  const cookie = await getCookie();
  const creds = extractCredentials(cookie);
  const vkeyCookie = buildVkeyCookie(creds);
  const guid = String(Math.floor(Math.random() * 9000000000) + 1000000000);
  const isNonWindows = Boolean(host.platform && host.platform !== "windows");
  let authExpired = false;

  for (let i = 0; i < profile.length; i++) {
    const spec = profile[i];
    if (spec.windowsOnly && isNonWindows) continue;
    const filename = spec.prefix + songmid + mediaMid + "." + spec.ext;
    const comm = { uin: creds.uin, format: "json", ct: 24, cv: 0 };
    if (creds.key) comm.authst = creds.key;
    const payload = {
      comm,
      req_0: {
        module: "vkey.GetVkeyServer",
        method: "CgiGetVkey",
        param: {
          guid,
          songmid: [songmid],
          songtype: [0],
          uin: creds.uin,
          loginflag: 1,
          platform: "20",
          filename: [filename]
        }
      }
    };
    const raw = JSON.stringify(payload);
    const sig = zzcSign(raw);
    const reqUrl = STREAM_URL + "?" + toQuery({
      sign: sig,
      format: "json",
      inCharset: "utf8",
      outCharset: "utf-8",
      data: raw
    });
    const reqHeaders = { "Referer": "https://y.qq.com/", "User-Agent": UA };
    if (vkeyCookie) reqHeaders["Cookie"] = vkeyCookie;
    const res = await fetch(reqUrl, {
      method: "GET",
      headers: reqHeaders,
      signal
    });
    if (!res.ok) continue;
    const data = await res.json();
    if (Number(data && data.code) === 1000 || (data && data.req_0 && Number(data.req_0.code) === 1000)) {
      authExpired = true;
      break;
    }
    const info = data && data.req_0 && data.req_0.data && Array.isArray(data.req_0.data.midurlinfo) ? data.req_0.data.midurlinfo[0] : null;
    const rawSips = data && data.req_0 && data.req_0.data && Array.isArray(data.req_0.data.sip) ? data.req_0.data.sip : [];
    const sips = orderSipByAvoid(rawSips, avoid);
    const purl = info && info.purl ? String(info.purl).trim() : "";
    if (!purl || isEncryptedOrTrialPurl(purl)) continue;
    const actualType = inferStreamType(purl, spec.type);
    if (actualType === "m4a" && isNonWindows) continue;
    const outQuality = actualType === "flac"
      ? spec.q
      : (actualType === "mp3" && spec.prefix === "M800" ? "high" : "standard");

    for (let j = 0; j < sips.length; j++) {
      const base = sips[j].endsWith("/") ? sips[j] : sips[j] + "/";
      const fullUrl = base + purl.replace(/^\/+/, "");
      if (actualType === "flac") {
        const plain = await isPlainFlac(fullUrl, signal);
        if (!plain) continue;
      }
      return {
        url: fullUrl,
        type: actualType,
        quality: outQuality,
        headers: {
          "Referer": "https://y.qq.com/",
          "User-Agent": UA
        }
      };
    }
  }
  if (!creds.key || creds.uin === "0") {
    throw fail("signIn", "请先登录 QQ 音乐账号（绿钻 VIP 曲目需要登录）");
  }
  if (authExpired) {
    throw fail("signIn", "QQ 音乐登录凭据已失效（code 1000），请重新扫码登录");
  }
  throw fail("noCopyright", "QQ 音乐未返回可播放的完整音频地址（请确认当前账号绿钻状态及登录未过期）");
}

export async function lyrics({ id, signal }) {
  const { songmid } = parseTrackId(id);
  if (!songmid) return { lrc: "", translation: "" };
  const cookie = await getCookie();
  const qs = toQuery({
    songmid,
    g_tk: "5381",
    format: "json",
    inCharset: "utf8",
    outCharset: "utf-8",
    nobase64: "0"
  });
  const res = await fetch(LYRIC_URL + "?" + qs, {
    method: "GET",
    headers: buildHeaders(cookie),
    signal
  });
  if (!res.ok) return { lrc: "", translation: "" };
  const data = await res.json();
  return {
    lrc: data && data.lyric ? decodeBase64Utf8(String(data.lyric)) : "",
    translation: data && data.trans ? decodeBase64Utf8(String(data.trans)) : ""
  };
}

export async function playlist({ id, signal }) {
  const rawId = String(id || "").trim();
  const m = rawId.match(/(\d{5,})/);
  const disstid = m ? m[1] : rawId;
  if (!disstid) throw fail("unavailable", "歌单 ID 无效");
  const numericId = /^\d+$/.test(disstid) && Number.isSafeInteger(Number(disstid)) ? Number(disstid) : disstid;

  // Primary: modern musicu uniform_get_Dissinfo (legacy fcg_ucc_getcdinfo_bydissid returns 404).
  try {
    const uData = await musicu({
      req_1: {
        module: "music.srfDissInfo.aiDissInfo",
        method: "uniform_get_Dissinfo",
        param: {
          disstid: numericId,
          enc_host_uin: "",
          tag: 1,
          userinfo: 1,
          song_begin: 0,
          song_num: 500
        }
      }
    }, signal, MUSICU_URL, { ct: 24, cv: 0 });
    const req1 = uData && uData.req_1;
    const plData = req1 && Number(req1.code) === 0 && req1.data;
    if (plData) {
      const di = plData.dirinfo || {};
      const songlist = Array.isArray(plData.songlist) ? plData.songlist : [];
      const tracks = [];
      for (let i = 0; i < songlist.length; i++) {
        const t = mapTrack(songlist[i]);
        if (t) tracks.push(t);
      }
      if (tracks.length > 0 || di.title) {
        const cover = normalizeQQImageUrl(di.picurl || di.logo || "") || (tracks[0] && tracks[0].album && tracks[0].album.imageUrl) || "";
        return {
          id: String(di.id || disstid),
          name: String(di.title || di.dissname || ""),
          imageUrl: cover,
          owner: String((di.creator && (di.creator.nick || di.creator.name)) || ""),
          tracks
        };
      }
    }
  } catch (e) {
    if (signal && signal.aborted) throw e;
  }

  // Fallback: legacy CGI endpoint.
  const cookie = await getCookie();
  const qs = toQuery({
    type: "1",
    json: "1",
    utf8: "1",
    onlysong: "0",
    new_format: "1",
    disstid,
    format: "json",
    inCharset: "utf8",
    outCharset: "utf-8"
  });
  const res = await fetch(DISS_URL + "?" + qs, {
    method: "GET",
    headers: buildHeaders(cookie, { "Referer": "https://y.qq.com/n/ryqq/playlist/" + disstid }),
    signal
  });
  if (!res.ok) throw fail("unavailable", "获取 QQ 歌单失败: HTTP " + res.status);
  const data = await res.json();
  const cd = data && Array.isArray(data.cdlist) && data.cdlist[0];
  if (!cd) throw fail("unavailable", "歌单不存在或无权访问");
  const songlist = Array.isArray(cd.songlist) ? cd.songlist : [];
  const tracks = [];
  for (let i = 0; i < songlist.length; i++) {
    const t = mapTrack(songlist[i]);
    if (t) tracks.push(t);
  }
  return {
    id: String(cd.disstid || disstid),
    name: String(cd.dissname || ""),
    imageUrl: normalizeQQImageUrl(cd.logo || "") || (tracks[0] && tracks[0].album && tracks[0].album.imageUrl) || "",
    owner: String(cd.nickname || ""),
    tracks
  };
}

export async function artist({ id, signal }) {
  const mid = String(id || "").trim();
  if (!mid) throw new Error("歌手 ID 无效");
  const data = await musicu({
    req: {
      module: "musichall.song_list_server",
      method: "GetSingerSongList",
      param: {
        singerMid: mid,
        order: 1,
        num: 50,
        begin: 0
      }
    }
  }, signal);
  const node = data && data.req && data.req.data;
  const raw = (node && Array.isArray(node.songList)) ? node.songList : [];
  const tracks = [];
  let name = "";
  for (let i = 0; i < raw.length; i++) {
    const t = mapTrack(raw[i] && raw[i].songInfo);
    if (t) {
      if (!name && t.artists && t.artists[0] && t.artists[0].name) name = t.artists[0].name;
      tracks.push(t);
    }
  }
  return {
    artist: {
      id: mid,
      name: name || mid,
      imageUrl: artistCoverUrl(mid),
      trackCount: Number((node && node.totalNum) || tracks.length)
    },
    tracks
  };
}

export async function album({ id, signal }) {
  const mid = String(id || "").trim();
  if (!mid) throw new Error("专辑 ID 无效");
  const data = await musicu({
    req: {
      module: "music.musichallAlbum.AlbumSongList",
      method: "GetAlbumSongList",
      param: {
        albumMid: mid,
        begin: 0,
        num: 100,
        order: 2
      }
    }
  }, signal);
  const node = data && data.req && data.req.data;
  const raw = (node && Array.isArray(node.songList)) ? node.songList : [];
  const tracks = [];
  let albumName = "";
  let albumPmid = "";
  let singerName = "";
  for (let i = 0; i < raw.length; i++) {
    const songInfo = raw[i] && raw[i].songInfo;
    if (!albumPmid && songInfo && songInfo.album && songInfo.album.pmid) {
      albumPmid = String(songInfo.album.pmid);
    }
    const t = mapTrack(songInfo);
    if (t) {
      if (!albumName && t.album && t.album.name) albumName = t.album.name;
      if (!singerName && t.artists && t.artists[0] && t.artists[0].name) singerName = t.artists[0].name;
      tracks.push(t);
    }
  }
  return {
    album: {
      id: mid,
      name: albumName || mid,
      imageUrl: coverUrl(mid, albumPmid),
      artists: singerName ? [{ name: singerName }] : [],
      trackCount: tracks.length
    },
    tracks
  };
}
