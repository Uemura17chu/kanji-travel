/* =========================================================
   漢字トラベル：保存・学年・卒業・平日の昼の判定
   ・保存場所は漢字トラベル専用（localStorage の "kanjiTravel_v1"）。
     単語トラベルの保存（成績QR・引っ越しQRのもとになる記録）には、読むことも書くこともしない。
   ・学年の切りかえ・卒業・先生の確認用番号・平日の昼の判定は、単語トラベルと同じ決まり。
   ========================================================= */
(function () {
  // 先生がスマホの入口から確認用番号で入ったとき（そのタブだけ sessionStorage "kt_tp"）は、先生専用の保存場所を使う。
  // 同じ端末の本番の記録（kanjiTravel_v1）には、読むことも書くこともしない（12/17 上村先生）。
  var KEY = (function () { try { if (sessionStorage.getItem("kt_tp") === "1") return "kanjiTravel_teacherPhone_v1"; } catch (e) {} return "kanjiTravel_v1"; })();
  var C = {
    GRADE_START: "04-08",                 // 新しい学年の番号を入れ始める日（始業式）
    WIPE_DATES: {"2027": "2027-03-01", "2028": "2028-03-01", "2029": "2029-03-01"}, // 卒業の年の、記録を消す日
    TEST_NUMS: ["1899", "2899", "3899"],  // 先生の確認用番号（全部の回が開き、平日の昼も止めない）
    KM_PER_OK: 0.1,                       // 正解1問で歩ける距離（km）。上村さんの決定：1問100m（2026-12-16）
    COIN_PER_OK: 1,                       // 練習で正解1問のコイン（単語トラベルの練習と同じ。2026-12-16 上村さん）
    COIN_PER_GAME: 0.5                    // ゲーム（いん石・もぐら）で正解1問のコイン（単語トラベルのゲームと同じ）
  };
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function jst(d) { return new Date((d || new Date()).getTime() + 9 * 3600 * 1000); }   // 端末のタイムゾーンによらず日本時間で判定
  function today(d) { var x = jst(d); return x.getUTCFullYear() + "-" + pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate()); }
  function parseYmd(s) { var a = s.split("-").map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2]) - 9 * 3600 * 1000); }

  /* ---------- 学年（単語トラベルと同じ計算） ---------- */
  var GS = C.GRADE_START.split("-").map(Number);
  function gradeStart(entryYear, g) { return parseYmd((entryYear + g - 1) + "-" + pad(GS[0]) + "-" + pad(GS[1])); }
  function gradeOf(entryYear, date) {
    var d = date || new Date();
    if (d < gradeStart(entryYear, 2)) return 1;
    if (d < gradeStart(entryYear, 3)) return 2;
    return 3;
  }
  function entryYearFor(g, date) {
    var d = jst(date), y = d.getUTCFullYear();
    var base = (date || new Date()) >= parseYmd(y + "-" + pad(GS[0]) + "-" + pad(GS[1])) ? y : y - 1;
    return base - (g - 1);
  }
  function gradYear(e) { return e + 3; }
  function wipeDate(e) {
    var y = String(gradYear(e));
    if (C.WIPE_DATES[y]) return parseYmd(C.WIPE_DATES[y]);
    return parseYmd(y + "-03-01");
  }

  /* ---------- 4けたの番号（学年・組・番号2けた） ---------- */
  function checkNumber(s, needGrade) {
    s = String(s || "").replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }).trim();
    if (!/^\d{4}$/.test(s)) return {ok: false, msg: "4けたの数字で入れてください（例：1415 → 1年4組15番）"};
    var g = +s[0], k = +s[1], n = +s.slice(2);
    if (g < 1 || g > 3) return {ok: false, msg: "最初の数字は学年（1〜3）です"};
    if (k < 1) return {ok: false, msg: "2けため（組）が0になっています"};
    if (n < 1 || n > 99) return {ok: false, msg: "番号（下2けた）は01〜99です"};
    if (needGrade && g !== needGrade) return {ok: false, msg: "今は" + needGrade + "年生の番号（" + needGrade + "から始まる番号）を入れてください"};
    return {ok: true, num: s, g: g, k: k, n: n, label: g + "年" + k + "組" + n + "番"};
  }

  /* ---------- 保存 ---------- */
  function blank() {
    return {v: 1, id: newId(), created: today(), entryYear: 0, nums: {}, name: "",
      km: 0, kcal: 0, ok: 0, ng: 0, coinPend: 0, coins: 0,
      kanji: {},      // 漢字ごとの {o:正解数, x:まちがい数}
      units: {},      // 回ごとの {o, x, best}
      days: {},       // 日ごとの {o, x}
      miss: [],       // 最近まちがえた漢字（先生用QRに入れる）
      wall: [],       // 書いた字の一覧（最新60字、小さな画像）
      arrived: 0};    // 何番目の宿場まで着いたか
  }
  var S = null;
  function load() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) return x; } catch (e) {} return null; }
  /* 12/22 dot さんの指摘：2つの画面（タブ）で同じ記録を開き、それぞれで練習すると、古い画面の保存が、先に保存した正解記録を消してしまう。
     → 保存のたびに版（rev）を1つ進める。保存する前に、保存されている版と、この画面が持っている版がちがえば（ほかの画面が先に保存した）、
       この画面では保存しない（記録を消さない）。かわりに「開き直してください」の案内を出す。開き直すと、最新の記録から続けられる。
       ほかの画面が保存したことは storage の知らせでもすぐ分かるので、そのときも案内を出す（古い画面で続けて練習しても、むだにならないように）。
     ・rev がない今までの記録は 0 として同じに扱う（今までの記録・コイン・QRはそのまま）。新しく登録したときだけは、前の記録の上に作ってよい。 */
  var stale = false, fresh = false, persisted = false;   // persisted：この画面の記録は、保存場所から読んだ／保存したことがある
  function storedRaw() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function isStale() {
    if (stale) return true; if (!S || fresh) return false;
    var st = null; try { st = JSON.parse(storedRaw()); } catch (e) {}
    // 12/22 dot さん（7:0x）：ほかの画面で記録を消したあと、古い画面が保存すると消した記録が復活する → 記録がなくなっていたら、古い画面では保存しない
    if (!st || st.v !== 1) { if (persisted) { stale = true; return true; } return false; }
    if (st.id !== S.id || (+st.rev || 0) !== (+S.rev || 0)) { stale = true; return true; }
    return false;
  }
  function staleNotice() {
    if (typeof document === "undefined" || !document.body || document.getElementById("ktStale")) return;
    var o = document.createElement("div"); o.id = "ktStale";
    o.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(20,20,40,.72);display:flex;align-items:center;justify-content:center;padding:20px";
    o.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:420px;width:100%;padding:22px 20px;text-align:center;font-weight:800;line-height:1.7;color:#222">' +
      '<div style="font-size:22px;margin-bottom:8px">🔄 開き直してください</div>' +
      '<div style="font-size:17px">漢字トラベルを、べつの画面（タブ）でも使っています。<br>記録が消えないように、この画面では保存しません。<br>下のボタンで、最新の記録から続けよう。</div>' +
      '<button id="ktStaleGo" style="margin-top:14px;font-size:19px;font-weight:900;padding:12px 26px;border:0;border-radius:999px;background:#2e7d32;color:#fff">開き直す</button></div>';
    document.body.appendChild(o);
    document.getElementById("ktStaleGo").onclick = function () { location.reload(); };
  }
  if (typeof window !== "undefined") window.addEventListener("storage", function (e) { if (S && (e.key === KEY || e.key === null) && isStale()) staleNotice(); });
  function write0() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) {
      // いっぱいのときは、書いた字の画像を半分にして保存しなおす
      try { S.wall = S.wall.slice(0, 20); localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e2) { return false; } } }
  function save0() {
    if (!S) return false;
    if (isStale()) { staleNotice(); return false; }
    var r0 = +S.rev || 0; S.rev = r0 + 1;
    if (!write0()) { S.rev = r0; return false; }
    fresh = false; persisted = true; return true;
  }
  // 保存のたびに、まだ単語トラベルへ送っていないコインを送る（12/22 上村先生「漢字トラベルのコインをつなぐ」）
  function save() { var ok = save0(); if (ok) { try { sendCoins(); } catch (e) {} } return ok; }

  /* ---------- 単語トラベルへコインを送る（理科・歴史トラベルと同じやり方） ----------
     ・単語トラベルの記録（tangoTravel_v1）には書かない。localStorage "tt_kanji_log" に {w: "入学年-番号", q: 通し番号, b: コイン, t: 時刻} を足すだけ。
       単語トラベルを開くと、同じ番号の分を1回だけポイント通帳（「漢字トラベル」）に入れる。
     ・送った合計は S.coinSent。S.coins との差だけを送る。前からためていたコインも、最初の1回でまとめて送る（1件は2000まで、それより多いときは分ける）。
     ・漢字トラベルの番号（入学年-番号）が、この iPad の単語トラベルの今の番号と同じときだけ送る。ちがうとき・単語トラベルに登録がないときは送らずに取っておく（あとで同じになったら送る）。
     ・ログに書けたあとで、送った印（coinSent）の保存に失敗したら、書いた分をログから消してもとにもどす（二重に入らないように）。
     ・先生がスマホの入口から入ったとき（kt_tp、先生専用の保存場所）は送らない。 */
  var LOG = "tt_kanji_log", sending = false;
  function tangoWho() { try { var t = JSON.parse(localStorage.getItem("tangoTravel_v1")); if (!t || t.v !== 1 || !t.entryYear || !t.nums) return "";
      var g = gradeOf(t.entryYear), n = t.nums[g]; return n ? t.entryYear + "-" + n : ""; } catch (e) { return ""; } }
  function myWho() { if (!S || !S.entryYear) return ""; var n = S.nums[gradeOf(S.entryYear)]; return n ? S.entryYear + "-" + n : ""; }
  function coinsWaiting() { return S ? Math.max(0, Math.floor((+S.coins || 0) - (+S.coinSent || 0))) : 0; }
  function coinLink() { var w = myWho(); return !!w && w === tangoWho() && KEY === "kanjiTravel_v1"; }
  function sendCoins() {
    if (sending || !S || KEY !== "kanjiTravel_v1") return 0;
    if (isStale()) { staleNotice(); return 0; }   // 古い画面からは送らない
    // 12/22 dot さんの指摘：同じ記録を2つのタブで開いていると、どちらも同じ「まだ送っていない分」を送ってしまう。
    // → 送る前に、保存されている最新の「送った合計」を読みなおして大きいほうを使う。さらに、1件ごとに「この記録が送った合計（c）」と
    //   記録の目じるし（r＝S.id）をつけ、単語トラベルは「今まで受けとった合計より大きい分」だけを足す（同じ分が2回届いても1回だけ）。
    try { var st = JSON.parse(localStorage.getItem(KEY)); if (st && st.id === S.id) { if ((+st.coinSent || 0) > (+S.coinSent || 0)) S.coinSent = +st.coinSent; if ((+st.coinSeq || 0) > (+S.coinSeq || 0)) S.coinSeq = +st.coinSeq; } } catch (e) {}
    var who = myWho(), n = coinsWaiting(); if (!who || n <= 0 || who !== tangoWho()) return 0;
    var log; try { log = JSON.parse(localStorage.getItem(LOG)); } catch (e) { log = null; }
    if (!Array.isArray(log)) log = [];
    var maxq = +S.coinSeq || 0; log.forEach(function (e) { if (e && e.w === who && +e.q > maxq) maxq = +e.q; });
    var qs = [], t0 = Date.now(), left = n;
    var cum = +S.coinSent || 0;
    while (left > 0) { var b = Math.min(2000, left); left -= b; cum += b; var q = maxq + qs.length + 1; qs.push(q); log.push({w: who, q: q, b: b, t: t0, r: S.id, c: cum}); }
    if (log.length > 400) { var done = 0; try { var t = JSON.parse(localStorage.getItem("tangoTravel_v1")); if (t && t.kanji && t.kanji.w === who) done = +t.kanji.done || 0; } catch (e) {}
      log = log.filter(function (e) { return !(e && e.w === who && +e.q <= done); }); }
    try { localStorage.setItem(LOG, JSON.stringify(log)); } catch (e) { return 0; }
    var prev = {sent: S.coinSent, seq: S.coinSeq};
    S.coinSent = (+S.coinSent || 0) + n; S.coinSeq = qs[qs.length - 1];
    sending = true; var ok = save0(); sending = false;
    if (!ok) {
      S.coinSent = prev.sent; S.coinSeq = prev.seq;
      try { var l2 = JSON.parse(localStorage.getItem(LOG)); if (Array.isArray(l2)) localStorage.setItem(LOG, JSON.stringify(l2.filter(function (e) { return !(e && e.w === who && qs.indexOf(+e.q) >= 0); }))); } catch (e) {}
      return 0;
    }
    return n;
  }
  function get() {
    if (!S) { S = load(); if (S) persisted = true; if (S && !S.id) { S.id = newId(); fresh = true; save0(); } if (S) { try { sendCoins(); } catch (e) {} } }   // 開いたときも、まだ送っていない分を送る
    return S;
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function clearAll() { try { localStorage.removeItem(KEY); } catch (e) {} S = null; stale = false; persisted = false; }

  function grade() { var s = get(); return s && s.entryYear ? gradeOf(s.entryYear) : 0; }
  function curNum() { var s = get(), g = grade(); return s && s.nums[g] ? s.nums[g] : ""; }
  function needNumber() { var s = get(); if (!s || !s.entryYear) return 1; var g = grade(); return s.nums[g] ? 0 : g; }
  function register(num, name) {
    var r = checkNumber(num); if (!r.ok) return r;
    name = String(name || "").trim();
    if (!name && C.TEST_NUMS.indexOf(r.num) < 0) return {ok: false, msg: "名前を入れてください"};
    S = blank(); stale = false; fresh = true; S.entryYear = entryYearFor(r.g); S.nums[r.g] = r.num; S.name = name || "先生（確認用）";
    save(); return r;
  }
  function setGradeNumber(num) {
    var g = grade(), r = checkNumber(num, g); if (!r.ok) return r;
    S.nums[g] = r.num; save(); return r;
  }
  function isTester() { var n = curNum() || (function () { var s = get(); if (!s) return ""; for (var g in s.nums) return s.nums[g]; return ""; })(); return C.TEST_NUMS.indexOf(n) >= 0; }

  /* ---------- 卒業（単語トラベルと同じ） ---------- */
  // "final"：1月25日から（自分で消せる）／"farewell"：消す日から（開いたら消す）／"fresh"：4月1日以降の古い記録
  function lifecycle() {
    var s = get(); if (!s || !s.entryYear) return "";
    var now = new Date(), gy = gradYear(s.entryYear);
    if (now >= parseYmd(gy + "-04-01")) return "fresh";
    if (now >= wipeDate(s.entryYear)) return "farewell";
    if (now >= parseYmd(gy + "-01-25")) return "final";
    return "";
  }

  /* ---------- 平日の昼（8:30〜15:40）はゲームを止める（単語トラベルと同じ決まり） ---------- */
  var LOCK_FROM = 8 * 60 + 30, LOCK_TO = 15 * 60 + 40;
  var OPEN = [["12-24", "01-10"], ["03-24", "04-08"], ["07-20", "08-25"]];   // 冬・春・夏休みは一日中できる
  var HOLI_FALLBACK = ["2026-01-01","2026-01-12","2026-02-11","2026-02-23","2026-03-20","2026-04-29","2026-05-03","2026-05-04","2026-05-05","2026-05-06","2026-07-20","2026-08-11","2026-09-21","2026-09-22","2026-09-23","2026-10-12","2026-11-03","2026-11-23",
    "2027-01-01","2027-01-11","2027-02-11","2027-02-23","2027-03-21","2027-03-22","2027-04-29","2027-05-03","2027-05-04","2027-05-05","2027-07-19","2027-08-11","2027-09-20","2027-09-23","2027-10-11","2027-11-03","2027-11-23"];
  var HOLI_KEY = "tt_holidays_v1";   // 祝日の一覧は単語トラベルと共通（祝日の一覧だけで、学習の記録ではない）
  function holidays() {
    var set = {}; HOLI_FALLBACK.forEach(function (d) { set[d] = 1; });
    try { var c = JSON.parse(localStorage.getItem(HOLI_KEY)); if (c && c.days) Object.keys(c.days).forEach(function (d) { set[d] = 1; }); } catch (e) {}
    return set;
  }
  try {
    var hc = JSON.parse(localStorage.getItem(HOLI_KEY) || "null"), td = new Date().toDateString();
    if (!(hc && hc.at === td) && window.fetch) {
      fetch("https://holidays-jp.github.io/api/v1/date.json", {cache: "no-store"}).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (j && typeof j === "object" && Object.keys(j).length > 5) { try { localStorage.setItem(HOLI_KEY, JSON.stringify({at: td, days: j})); } catch (e) {} }
      }).catch(function () {});
    }
  } catch (e) {}
  function quiet(d) {
    if (isTester()) return false;
    var x = jst(d); var wd = x.getUTCDay(); if (wd === 0 || wd === 6) return false;
    var md = pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate());
    for (var i = 0; i < OPEN.length; i++) { var a = OPEN[i][0], b = OPEN[i][1]; if (a <= b ? (md >= a && md <= b) : (md >= a || md <= b)) return false; }
    if (holidays()[x.getUTCFullYear() + "-" + md]) return false;
    var m = x.getUTCHours() * 60 + x.getUTCMinutes();
    return m >= LOCK_FROM && m < LOCK_TO;
  }
  function vacation(d) {   // 長期休みの名前（なければ ""）
    var x = jst(d), md = pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate());
    if (md >= "12-24" || md <= "01-10") return "冬休み";
    if (md >= "03-24" && md <= "04-08") return "春休み";
    if (md >= "07-20" && md <= "08-25") return "夏休み";
    return "";
  }

  /* ---------- 記録 ---------- */
  // 1問答えたとき。ok:正解か、u:回、k:漢字、walk:旅を進めるか
  function record(ok, u, k, game) {
    var s = get(); if (!s) return 0;
    var d = today();
    s.days[d] = s.days[d] || {o: 0, x: 0};
    s.units[u] = s.units[u] || {o: 0, x: 0};
    s.kanji[k] = s.kanji[k] || {o: 0, x: 0};
    if (ok) { s.ok++; s.days[d].o++; s.units[u].o++; s.kanji[k].o++; s.km = Math.round((s.km + C.KM_PER_OK) * 10) / 10; s.coinPend += game ? C.COIN_PER_GAME : C.COIN_PER_OK;
      var c = Math.floor(s.coinPend + 1e-9); if (c > 0) { s.coins += c; s.coinPend -= c; } }
    else { s.ng++; s.days[d].x++; s.units[u].x++; s.kanji[k].x++;
      s.miss = [k].concat(s.miss.filter(function (m) { return m !== k; })).slice(0, 30); }
    var keys = Object.keys(s.days).sort(); while (keys.length > 120) delete s.days[keys.shift()];
    save(); return ok ? C.KM_PER_OK : 0;
  }
  function addWall(img, k, ok) {
    var s = get(); if (!s) return;
    s.wall.unshift({img: img, k: k, ok: ok ? 1 : 0, d: today()});
    if (s.wall.length > 60) s.wall.length = 60;
    save();
  }
  // 漢字を「覚えた」：正解が3回以上で、正解がまちがいより多い
  function mastered(k) { var s = get(), x = s && s.kanji[k]; return !!x && x.o >= 3 && x.o > x.x; }

  window.KT = {C: C, KEY: KEY, today: today, parseYmd: parseYmd, jst: jst, checkNumber: checkNumber, gradeOf: gradeOf, entryYearFor: entryYearFor,
    get: get, save: save, sendCoins: sendCoins, isStale: isStale, coinsWaiting: coinsWaiting, coinLink: coinLink, clearAll: clearAll, grade: grade, curNum: curNum, needNumber: needNumber, register: register, setGradeNumber: setGradeNumber,
    isTester: isTester, lifecycle: lifecycle, quiet: quiet, vacation: vacation, record: record, addWall: addWall, mastered: mastered};
})();
