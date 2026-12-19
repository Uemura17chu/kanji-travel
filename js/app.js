/* =========================================================
   漢字トラベル 本体（1年版）
   ・iPad で使う（スマホは不可）。先生の確認用に、パソコンでも開ける
   ・単語トラベルの保存（成績QR・引っ越しQR）には一切ふれない。保存は KT（kt-core.js）だけ
   ========================================================= */
(function () {
  var $ = function (id) { return document.getElementById(id); }, app = $("app");
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); };
  var ua = navigator.userAgent;
  var isIPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isPhone = /iPhone|iPod|Android.+Mobile/.test(ua);
  var G1 = window.KT_G1, ROUTE = window.KT_ROUTE;
  var TANGO_COIN_URL = "https://uemura17chu.github.io/Tango-test/tango_travel/#coin";
  var SET_N = 10;   // 1回の練習の問題数

  /* ---------- 出題データ ---------- */
  var ITEMS = G1.items.map(function (a) { return {u: a[0], k: a[1], w: a[2], i: a[3], y: a[4], on: !!a[5]}; });
  var KYU = window.KT_KYU || {levels: [], items: []};   // 級別漢字チャレンジ（回の番号はマイナス：10級=-10 … 準2級=-21、2級=-2）
  KYU.items.forEach(function (a) { ITEMS.push({u: a[0], k: a[1], w: a[2], i: a[3], y: a[4], on: !!a[5]}); });
  function kyuLevel(u) { return KYU.levels.filter(function (l) { return l.u === u; })[0]; }
  // この本のカテゴリー別（回の番号：本の章=1001〜1029、追加された常用漢字=1101〜1114）
  var BOOK = window.KT_BOOK || [], BOOKL = [];
  (function () {
    var first = {};   // 字ごとに、問題のもと（1年の字は1年の問題、それ以外は常用漢字表の例）
    ITEMS.forEach(function (x) { if (x.u > 0 && x.u < 1000) (first[x.k] = first[x.k] || []).push(x); });
    ITEMS.forEach(function (x) { if (x.u < 0 && !first[x.k]) (first[x.k] = first[x.k] || []).push(x); });
    BOOK.forEach(function (sec) { sec.lessons.forEach(function (L) {
      L.sec = sec.name; BOOKL.push(L);
      L.kanji.split("").forEach(function (k) { (first[k] || []).forEach(function (x) { ITEMS.push({u: L.u, k: x.k, w: x.w, i: x.i, y: x.y, on: x.on}); }); });
    }); });
  })();
  function bookLesson(u) { return BOOKL.filter(function (L) { return L.u === u; })[0]; }
  function unitName(u) { if (u < 0) return (kyuLevel(u) || {}).name + "の漢字"; if (u >= 1000) { var L = bookLesson(u); return L ? L.label : ""; } return "第" + u + "回"; }
  // 出題の分け方：1年は「教科書の単元別」から始めて、ボタンで「この本のカテゴリー別」に変えられる。2・3年は最初から本のカテゴリー別
  function viewMode() { var g = KT.grade() || 1, s = KT.get(); if (g >= 2) return "book"; return (s && s.view === "book") ? "book" : "text"; }
  function unitItems(u) { return ITEMS.filter(function (x) { return x.u === u; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // 語の後ろの送りがな（例：駆ける → ける）
  function tail(it) { var t = ""; for (var j = it.i + 1; j < it.w.length; j++) { var c = it.w[j]; if (c >= "ぁ" && c <= "ゖ") t += c; else break; } return t; }
  // 1回分の問題：まだ覚えていない字を先に、1字1問ずつ
  function makeSet(u, n) {
    var its = unitItems(u), byK = {};
    its.forEach(function (x) { (byK[x.k] = byK[x.k] || []).push(x); });
    var ks = shuffle(Object.keys(byK));
    ks.sort(function (a, b) { return (KT.mastered(a) ? 1 : 0) - (KT.mastered(b) ? 1 : 0); });
    var out = ks.slice(0, n).map(function (k) { return shuffle(byK[k])[0]; });
    return shuffle(out);
  }
  // 語の中で読みが変わる形も正解にする（ひつ→ひっ、かく→がく、ひ→び・ぴ）
  var DAK = {"か":"が","き":"ぎ","く":"ぐ","け":"げ","こ":"ご","さ":"ざ","し":"じ","す":"ず","せ":"ぜ","そ":"ぞ","た":"だ","ち":"ぢ","つ":"づ","て":"で","と":"ど","は":"ば","ひ":"び","ふ":"ぶ","へ":"べ","ほ":"ぼ"};
  var HAN = {"は":"ぱ","ひ":"ぴ","ふ":"ぷ","へ":"ぺ","ほ":"ぽ"};
  function yomiOK(it) {
    var y = it.y, out = [y], f = y[0], l = y[y.length - 1];
    if (it.i > 0 && DAK[f]) out.push(DAK[f] + y.slice(1));
    if (it.i > 0 && HAN[f]) out.push(HAN[f] + y.slice(1));
    if ("つちくき".indexOf(l) >= 0 && it.i < it.w.length - 1) out.push(y.slice(0, -1) + "っ");
    return out;
  }
  function hira(s) { return String(s || "").replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/\s/g, ""); }
  // 表示：漢字の部分を読みにした語（書く問題）／漢字の部分を目立たせた語（読む問題）
  function wordAsYomi(it) { return esc(it.w.slice(0, it.i)) + '<span class="tgt">' + esc(it.y) + '</span>' + esc(it.w.slice(it.i + 1)); }
  // 書く問題の例文（ことばの、書かせる字のところを ひらがな・太字・下線 にする）。例文は js/sent-g1.js（ことば → 例文）
  var SENT = window.KT_SENT || {};
  function sentenceHTML(it) {
    var s = SENT[it.w]; if (!s) return "";
    var p = s.indexOf(it.w); if (p < 0) return "";
    return '<div class="exs">' + esc(s.slice(0, p)) + esc(it.w.slice(0, it.i)) + '<b class="exq">' + esc(it.y) + '</b>' + esc(it.w.slice(it.i + 1)) + esc(s.slice(p + it.w.length)) + '</div>';
  }
  function wordAsKanji(it) { return esc(it.w.slice(0, it.i)) + '<span class="tgt">' + esc(it.k) + '</span>' + esc(it.w.slice(it.i + 1)); }

  /* ---------- 旅 ---------- */
  function trip(g) { var s = KT.get(); s.trip = s.trip || {}; s.trip[g] = s.trip[g] || {km: 0, arrived: 0}; return s.trip[g]; }
  function stops(g) { return ROUTE[String(g)].stops; }
  // 各宿場に着くまでの合計km（船は0km、距離が調査中の区間は仮に10km）
  function marks(g) {
    var st = stops(g), acc = 0, out = [];
    st.forEach(function (s, i) {
      if (i > 0) { var k = s.boat || s.kind === "start" ? 0 : (typeof s.km === "number" ? s.km : (s.kind === "ending" || s.kind === "modern" ? 0 : 10)); acc += k; }
      out.push(Math.round(acc * 10) / 10);
    });
    return out;
  }
  function walk(km) {   // 進んだ距離を足し、新しく着いた宿場の番号の一覧を返す
    var g = KT.grade() || 1, t = trip(g), m = marks(g), st = stops(g), got = [];
    t.km = Math.round((t.km + km) * 10) / 10;
    while (t.arrived + 1 < st.length && t.km >= m[t.arrived + 1]) { t.arrived++; got.push(t.arrived); }
    KT.save(); return got;
  }
  function imgTag(s, cls) {
    return '<div class="' + (cls || "stimg") + '"><img src="' + esc(s.img) + '?v=kt-art-1216" alt="" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'noimg\')"><span class="ph">' +
      (s.boat ? "⛵" : s.kind === "bus" ? "🚌" : s.kind === "goal" ? "🏁" : s.kind === "ending" ? "🌅" : "🏯") + '<br><small>イラスト準備中</small></span></div>';
  }
  function stationInfo(s, nextKm) {
    var h = '<div class="sname">' + esc(s.name) + ' <small>（' + esc(s.yomi) + '）</small></div><div class="hint">' + esc(s.place) + (s.from_nihonbashi ? '　日本橋から ' + esc(s.from_nihonbashi) : '') + '</div>';
    if (s.to_here && typeof s.km === "number") h += '<div class="facts"><span>🚶 前の宿場から ' + esc(s.to_here) + '（約' + s.km + 'km）</span>' +
      (s.boat ? '<span>⛵ ここまでは船。歩かないので 0kcal</span>' : '<span>⏱ 歩いて約' + Math.floor(s.walk_min / 60) + '時間' + (s.walk_min % 60) + '分</span><span>🔥 約' + s.kcal + 'kcal（おにぎり約' + s.onigiri + '個分）</span>') + '</div>';
    if (s.meibutsu) h += '<div class="fact">🍡 名物：' + esc(s.meibutsu) + '</div>';
    if (s.midokoro) h += '<div class="fact">📍 見どころ：' + esc(s.midokoro) + '</div>';
    if (s.mame) h += '<div class="fact">💡 ' + esc(s.mame) + '</div>';
    return h;
  }

  /* ---------- 画面の部品 ---------- */
  // 単語トラベル・英文法トラベル（同じサイト）へのリンク。どの画面からも、単語トラベルに戻れるようにする
  var TANGO_URL = "https://uemura17chu.github.io/Tango-test/tango_travel/", GRAM_URL = TANGO_URL + "eibunpo/index.html";
  var toTango = '<a class="chip tango" href="' + TANGO_URL + '">← 単語トラベルへ戻る</a>';
  function bar(t, back) {
    var s = KT.get();
    return '<div class="bar">' + (back ? '<button class="back" id="bk">← もどる</button>' : '') + '<div class="t">' + t + '</div>' + '<button class="chip tango" id="travels">🧳 ほかのトラベルへ</button>' +
      (s ? '<button class="chip coin" id="coin" title="コイン">🪙 ' + s.coins + '</button>' : '') + '</div>';
  }
  function wire(back) {
    if ($("bk")) $("bk").onclick = back || home;
    if ($("coin")) $("coin").onclick = coinInfo;
    if ($("travels")) $("travels").onclick = travels;
  }
  // 12/19 上村先生：上のほうには「ほかのトラベルへ」1つだけ。押すと単語・英文法・理科が並ぶ（今いる漢字はのせない）
  var RIKA_URL = "https://uemura17chu.github.io/rika-travel/";
  var RIKA_OPEN = true;   // 12/19：理科トラベルを生徒にも開く（第1話から）。止めるときは false
  function travels() {
    var m = document.createElement("div"); m.className = "modal";
    m.innerHTML = '<div class="mbox"><div class="h1">🧳 ほかのトラベル</div>' +
      '<a class="btn gold linkbtn" href="' + TANGO_URL + '">✈️ 単語トラベル</a>' +
      '<a class="btn linkbtn" style="background:#2f7fd8;color:#fff" href="' + GRAM_URL + '">📘 英文法トラベル</a>' +
      '<button class="btn" id="tvRika" style="background:#2f9e62;color:#fff">🔬 理科トラベル<small style="display:block;font-size:13px;opacity:.9">' + (KT.isTester() ? "先生の確認用：中を見る" : RIKA_OPEN ? "第1話がはじまったよ" : "準備中") + '</small></button>' +
      '<button class="btn gray" id="tvBack">もどる</button></div>';
    document.body.appendChild(m);
    var close = function () { document.removeEventListener("keydown", key); m.remove(); try { if ($("travels")) $("travels").focus(); } catch (e) {} };
    var key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    m.querySelector("#tvBack").onclick = close;
    m.querySelector("#tvRika").onclick = function () {
      if (RIKA_OPEN || KT.isTester()) { location.href = RIKA_URL; return; }   // 12/19 から生徒も中へ。先生の確認用番号はいつでも
      m.querySelector(".mbox").innerHTML = '<div class="h1">🔬 理科トラベル</div><p style="font-weight:800">理科トラベル・準備中</p><p class="hint">もうすぐ始まります。楽しみに待っていてね。</p><button class="btn gray" id="tvBack2">もどる</button>';
      m.querySelector("#tvBack2").onclick = close;
    };
  }
  function modal(html, onclose) {
    var m = document.createElement("div"); m.className = "modal"; m.innerHTML = '<div class="mbox">' + html + '<button class="btn" id="mok">OK</button></div>';
    document.body.appendChild(m);
    m.querySelector("#mok").onclick = function () { m.remove(); if (onclose) onclose(); };
  }
  function coinInfo() {
    var s = KT.get();
    modal('<div class="h1">🪙 コイン ' + s.coins + '</div><p>練習で正解1問 1コイン、いん石・もぐらたたきは正解1問 0.5コイン。漫画で字を書くと 1コイン（その話の1回目だけ）。</p>' +
      '<p class="hint">漢字トラベルのコインは、ここにたまっていきます。単語トラベルのコインといっしょに使えるようにする準備をしています。使えるようになったら、たまった分は全部、単語トラベルに入ります。</p>' +
      '<a class="btn gold" href="' + TANGO_COIN_URL + '">単語トラベルのコイン交換所を開く</a>');
  }
  function phone() {
    app.innerHTML = '<div class="card center" style="margin-top:40px"><div class="h1">📱 漢字トラベルは、スマホではできません</div><p class="hint" style="font-size:17px">学校の <b>iPad</b> で開いてね。</p></div>' +
      '<div class="card center" style="margin-top:28px"><div class="hint">先生用（確認用番号で、漢字トラベル全体を試せます。記録は先生用に別に保存）</div>' +
      '<input id="tpNum" class="inp" inputmode="numeric" maxlength="4" placeholder="確認用番号" autocomplete="off">' +
      '<button class="btn gray" id="tpGo">開く</button><div class="res" id="tpRes"></div></div>';
    $("tpGo").onclick = function () {
      if (KT.C.TEST_NUMS.indexOf(($("tpNum").value || "").trim()) < 0) { $("tpRes").className = "res ng"; $("tpRes").textContent = "番号がちがいます"; return; }
      try { sessionStorage.setItem("kt_tp", "1"); sessionStorage.setItem("kt_tp_num", ($("tpNum").value || "").trim()); } catch (e) { $("tpRes").className = "res ng"; $("tpRes").textContent = "このブラウザでは開けません"; return; }
      location.reload();   // 先生専用の保存場所に切りかえて、漢字トラベル全体を開き直す
    };
  }

  /* ---------- 学年ごとの公開（2026-12-19 上村先生） ----------
     当面は1年生（東海道）だけ。2年生・3年生は、登録済みでも新しく入れても「準備中」を出して、旅・練習・ゲームには進めない。
     先生の確認用番号（1899・2899・3899）は例外で、今までどおり開ける。
     準備中の画面では何も保存しない（記録・番号・コインはそのまま）。再開は先生の指示があってから、学年ごとに OPEN_GRADES に足す。 */
  var OPEN_GRADES = {1: 1};
  function gradeClosed(g) { return g >= 1 && !OPEN_GRADES[g] && !KT.isTester(); }
  function closedScreen(g, had) {
    app.innerHTML = '<div class="bar"><div class="t"></div>' + toTango + '</div><div class="logoK">✍️ 漢字トラベル</div><div class="card center">' +
      '<div class="h1">🚧 準備中</div><p style="font-size:19px;font-weight:900;margin:12px 0">' + g + '年生の漢字トラベルは準備中です</p>' +
      '<p class="hint">始まったら、先生からお知らせします。' + (had ? '今までの記録とコインは、そのまま残っています。' : '') + '</p></div>';
  }

  /* ---------- 登録 ---------- */
  function regScreen(msg) {
    app.innerHTML = '<div class="bar"><div class="t"></div>' + toTango + '</div><div class="logoK">✍️ 漢字トラベル</div><div class="card"><div class="h1">はじめに</div>' +
      '<p>4けたの番号と名前を入れてね。<br><small class="hint">例：1年4組15番 → <b>1415</b></small></p>' +
      '<input id="num" class="inp" inputmode="numeric" maxlength="4" placeholder="4けたの番号" autocomplete="off">' +
      '<input id="nm" class="inp" placeholder="名前" autocomplete="off">' +
      '<div class="err">' + esc(msg || "") + '</div><button class="btn" id="go">つぎへ</button>' +
      '<p class="hint">この番号と名前は、国語の先生に見せるQRにだけ入ります。単語トラベルとは別に保存します。</p></div>';
    $("go").onclick = function () {
      var r = KT.checkNumber($("num").value), nm = $("nm").value.trim();
      if (!r.ok) return regScreen(r.msg);
      if (!OPEN_GRADES[r.g] && KT.C.TEST_NUMS.indexOf(r.num) < 0) return closedScreen(r.g, false);   // 2・3年生は登録もしない
      if (!nm && KT.C.TEST_NUMS.indexOf(r.num) < 0) return regScreen("名前を入れてください");
      var tg = tangoNumFor(r.g); if (tg && tg !== r.num && KT.C.TEST_NUMS.indexOf(r.num) < 0) return regScreen("単語トラベルの番号と同じ番号を入れてね（単語トラベルで入れた番号とちがいます）");
      app.innerHTML = '<div class="card center"><div class="h1">これでいい？</div><div class="big">' + r.label + '</div><div class="big">' + esc(nm || "先生（確認用）") + '</div>' +
        '<p class="hint">一度決めると、自分では変えられません。まちがえたときは先生に言ってね。</p><button class="btn" id="yes">はい</button><button class="btn gray" id="no">入れなおす</button></div>';
      $("no").onclick = function () { regScreen(); };
      $("yes").onclick = function () { var x = KT.register(r.num, nm); if (!x.ok) return regScreen(x.msg); opening(); };
    };
  }
  function newGradeScreen(msg) {
    var g = KT.grade();
    app.innerHTML = '<div class="card"><div class="h1">🌸 ' + g + '年生になったね！</div><p>新しい4けたの番号を入れてね（' + g + 'から始まる番号）。</p>' +
      '<input id="num" class="inp" inputmode="numeric" maxlength="4"><div class="err">' + esc(msg || "") + '</div><button class="btn" id="go">決定</button>' +
      '<p class="hint">今までの旅と記録は、そのまま引きつぎます。</p></div>';
    $("go").onclick = function () { var c = KT.checkNumber($("num").value, g), tg = c.ok ? tangoNumFor(g) : ""; if (tg && tg !== c.num && !KT.isTester() && KT.C.TEST_NUMS.indexOf(c.num) < 0) return newGradeScreen("単語トラベルの番号と同じ番号を入れてね（単語トラベルで入れた番号とちがいます）"); var r = KT.setGradeNumber($("num").value); if (!r.ok) return newGradeScreen(r.msg); opening(); };
  }
  // 夜行バスで日本橋へ（各学年の最初）
  function opening() {
    if (gradeClosed(KT.grade())) return closedScreen(KT.grade(), true);
    var g = KT.grade() || 1, st = stops(g), t = trip(g);
    if (t.started) return home();
    t.started = 1; KT.save();
    app.innerHTML = bar("✍️ 漢字トラベル") + '<div class="card">' + imgTag(st[0]) + stationInfo(st[0]) + '<button class="btn" id="go">夜行バスに乗る 🚌</button></div>';
    wire();
    $("go").onclick = function () {
      t.arrived = 1; KT.save();
      app.innerHTML = bar("✍️ 漢字トラベル") + '<div class="card">' + imgTag(st[1]) + stationInfo(st[1]) +
        '<p class="story">バスを降りると……まわりは江戸時代！<br>' + esc(ROUTE[String(g)].title) + 'の旅がはじまります。漢字を1問正解するごとに、100m進めます。</p><button class="btn" id="go2">旅をはじめる</button></div>';
      wire(); $("go2").onclick = home;
    };
  }

  /* ---------- ホーム ---------- */
  function recommend() {
    var list = viewMode() === "book" ? BOOKL.map(function (L) { return {u: L.u, k: L.kanji}; }) : G1.units.map(function (un) { return {u: un.n, k: un.kanji}; });
    for (var i = 0; i < list.length; i++) {
      var ks = list[i].k.split(""), m = ks.filter(KT.mastered).length;
      if (m < ks.length * 0.8) return list[i].u;
    }
    return list[0].u;
  }
  function unitTitle(u) { if (u >= 1000) { var L = bookLesson(u); return L ? L.title : ""; } return G1.units[u - 1].title; }
  function home() {
    if (gradeClosed(KT.grade())) return closedScreen(KT.grade(), true);
    var s = KT.get(), g = KT.grade() || 1, st = stops(g), t = trip(g), m = marks(g);
    var cur = st[t.arrived], nxt = st[t.arrived + 1];
    var left = nxt ? Math.max(0, Math.round((m[t.arrived + 1] - t.km) * 10) / 10) : 0;
    var rec = recommend(), num = KT.curNum();
    var h = bar("✍️ 漢字トラベル") + '<div class="who">' + esc(num) + '　' + esc(s.name) + (KT.isTester() ? '　<span class="chip">先生の確認用</span>' : '') + '</div>';
    h += '<div class="card trip">' + imgTag(cur) + '<div class="tinfo"><div class="now">いま：<b>' + esc(cur.name) + '</b>（' + (t.arrived) + '番目）</div>' +
      (nxt ? '<div class="prog"><div style="width:' + Math.max(0, Math.min(100, Math.round(100 * (t.km - m[t.arrived]) / Math.max(0.1, m[t.arrived + 1] - m[t.arrived])))) + '%"></div></div><div class="hint">次の「' + esc(nxt.name) + '」まで あと ' + left + 'km（あと' + Math.ceil(Math.round(left / KT.C.KM_PER_OK * 1000) / 1000) + '問正解）</div>' : '<div class="hint">ゴール！</div>') +
      '<div class="hint">歩いた距離 ' + t.km + 'km　正解 ' + s.ok + '問</div><button class="btn gray small" id="info">この宿場のこと</button></div></div>';   // 12/19 上村先生：絵は半分の大きさ、右に今の旅のようす（すき間をつくらない）
    var mp = (g === 1 && s.manga && s.manga["1"]) ? s.manga["1"].pend.length : 0;
    if (mp) h += '<button class="btn" id="mpend" style="background:#e0405a">📖 漫画のつづきを読む（' + mp + '話）</button>';
    h += '<button class="btn gold" id="rec">⭐ おすすめ：' + esc(unitName(rec)) + ' ' + esc(unitTitle(rec)) + '</button>';
    var vac = KT.vacation();
    if (vac) h += missionCard(vac);
    var lc = KT.lifecycle();
    if (lc === "final" && g === 3) h += '<div class="card"><b>🎓 卒業の準備</b><p class="hint">3月1日に記録は消えます。先生にQRを見せ終わったら、自分で消すこともできます。</p><button class="btn gray small" id="wipe">記録を消す</button></div>';
    var vm = viewMode();
    function ubtn(u, lab, title, kanji) {
      var ks = kanji.split(""), mm = ks.filter(KT.mastered).length;
      return '<button class="unit' + (u === rec ? ' rec' : '') + '" data-u="' + u + '"><span class="un">' + esc(lab) + '</span><span class="ut">' + esc(title) + '</span><span class="um">' + mm + '/' + ks.length + '</span></button>';
    }
    if (g === 1) h += '<div class="viewsw"><button class="' + (vm === "text" ? "on" : "") + '" id="vText">📘 教科書の単元別</button><button class="' + (vm === "book" ? "on" : "") + '" id="vBook">📗 本のカテゴリー別</button></div>';
    if (vm === "text") {
      // 教科書の単元別（1年だけ）
      h += '<div class="sec">1年の漢字（教科書の単元別・36回・420字）</div>';
      var prevBig = "";
      G1.units.forEach(function (un) {
        if (un.big !== prevBig) { h += '<div class="bigu">' + esc(un.big) + '</div>'; prevBig = un.big; }
        h += ubtn(un.n, "第" + un.n + "回", un.title, un.kanji);
      });
    } else {
      // この本のカテゴリー別
      BOOK.forEach(function (sec) {
        var n = 0; sec.lessons.forEach(function (L) { n += L.kanji.length; });
        h += '<div class="sec">' + esc(sec.name) + '（' + n + '字）</div>';
        sec.lessons.forEach(function (L) { h += ubtn(L.u, L.label, L.title, L.kanji); });
      });
    }
    h += '<div class="sec">そのほか</div><div class="homegrid2">' +
      '<button class="btn gray" id="album">🗾 旅のアルバム</button><button class="btn gray" id="wall">🖼 書いた字の一覧</button>' +
      '<button class="btn gray" id="qr">📱 国語の先生に見せるQR</button><button class="btn gray" id="kyu">🏅 級別漢字チャレンジ</button>' +
      '<a class="btn gray linkbtn" href="' + GRAM_URL + '">📘 英文法トラベル</a><a class="btn gray linkbtn" href="' + TANGO_URL + '">✈️ 単語トラベル</a>' +
      (teacherOK() ? '<button class="btn gray" id="teacherPreview">先生確認用</button>' : '') + '</div>' +
      '<p class="hint center src">読みは文化庁「常用漢字表」と文部科学省「音訓の小・中・高等学校段階別割り振り表」によります。<br>手書きの読み取り：<a href="https://github.com/asdfjkl/kanjicanvas" target="_blank" rel="noopener">KanjiCanvas</a>（MIT License）</p>';
    app.innerHTML = h; wire();
    $("info").onclick = function () { modal(imgTag(cur) + stationInfo(cur)); };
    if ($("mget")) $("mget").onclick = function () { missionGet(vac); home(); };
    if ($("mpend")) $("mpend").onclick = function () { var n = mstate().pend[0], e = MANGA.filter(function (x) { return x.n === n; })[0]; if (e) manga(e, home); };
    $("rec").onclick = function () { unit(rec); };
    Array.prototype.forEach.call(document.querySelectorAll(".unit"), function (b) { b.onclick = function () { unit(+b.getAttribute("data-u")); }; });
    if ($("vText")) $("vText").onclick = function () { s.view = "text"; KT.save(); home(); };
    if ($("vBook")) $("vBook").onclick = function () { s.view = "book"; KT.save(); home(); };
    $("album").onclick = album; $("wall").onclick = wall; $("qr").onclick = qrScreen;
    $("kyu").onclick = kyuHome;
    if ($("teacherPreview")) $("teacherPreview").onclick = teacherPreview;
    if ($("wipe")) $("wipe").onclick = function () { if (confirm("漢字トラベルの記録を全部消します。いいですか？（単語トラベルの記録は消えません）")) { KT.clearAll(); boot(); } };
  }


  /* 漫画のセリフ：絵の上に重ねる（js/manga-g1-bubbles.js。位置は絵に対する％なので、iPadでもスマホでもずれない） */
  function bubblesHTML(n) {
    var L = (window.KT_BUB_G1 || {})[n]; if (!L || !L.length) return "";
    return '<div class="mbubs">' + L.map(function (b) {
      return '<div class="mbub ' + (b[4] === "n" ? "nar" : "say") + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + '%">' + esc(b[3]) + '</div>';
    }).join("") + '</div>';
  }
  /* ---------- 先生確認用：画像と漫画を閲覧するだけ ---------- */
  // 先生確認用は、どの端末でも使える（12/17 上村先生）。
  // ・iPad・パソコン：確認用番号（1899・2899・3899）で入ったときだけ、ホームのいちばん下に「先生確認用」。生徒には出ない。
  // ・スマホ：生徒は今までどおり使えない。「スマホではできません」の下の先生用入口で確認用番号を入れると、
  //   そのタブだけ先生モード（sessionStorage "kt_tp"）。保存は先生専用の場所（kanjiTravel_teacherPhone_v1）で、
  //   練習・ゲーム・旅と漫画・級別チャレンジなど全部を試せる。同じ端末の本番の記録には触れない。
  // ※画面に出すかどうかの切りかえで、パスワードのような守りではない。
  var tpOK = false; try { tpOK = sessionStorage.getItem("kt_tp") === "1"; } catch (e) {}
  function onPhone() { return isPhone && !isIPad; }
  function teacherOK() { return (!onPhone() || tpOK) && KT.isTester(); }
  function tpHome() { return (onPhone() && !tpOK) ? phone() : home(); }
  function teacherPreview() {
    if (!teacherOK()) return tpHome();
    app.innerHTML = bar("先生確認用", true) +
      '<p class="hint">進み具合にかかわらず、宿場町と漫画を確認できます。</p>' +
      '<div class="homegrid2"><button class="btn gray" id="teacherStops">🗾 宿場町のイラスト</button>' +
      '<button class="btn gray" id="teacherManga">📖 漫画</button></div>';
    wire(tpHome);
    $("teacherStops").onclick = function () { teacherGallery(false); };
    $("teacherManga").onclick = function () { teacherGallery(true); };
  }
  // 一覧 → 1枚ずつの画面。漫画はページ全体（いちばん下の書く枠まで）が見えるように、切らずに全体を表示する（12/17 上村先生）
  var TP_V = "?view=" + Date.now();
  function teacherCards(comics) {
    if (comics) return MANGA.map(function (e) {
      return { label: "第" + e.n + "話　" + e.place + "「" + e.title + "」", path: "manga/g1/g1_m" + ("0" + e.n).slice(-2) + ".webp", episode: e, sec: "中学1年　東海道" };
    });
    var out = [];
    ["1", "2", "3"].forEach(function (g) {
      stops(g).forEach(function (s, i) { out.push({ label: i + ". " + s.name, path: s.img, stop: s, sec: "中学" + g + "年　" + ROUTE[g].title }); });
    });
    return out;
  }
  function tpImg(x, cls, lazy) {
    return '<div class="' + cls + '"><img ' + (lazy ? 'loading="lazy" ' : '') + 'src="' + esc(x.path + TP_V) + '" alt="' + esc(x.label) +
      '" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'noimg\')"><span class="ph">準備中</span></div>';
  }
  function teacherGallery(comics) {
    if (!teacherOK()) return tpHome();
    var cards = teacherCards(comics), html = bar(comics ? "漫画の確認" : "宿場町のイラスト確認", true), last = "";
    html += '<p class="hint">' + (comics ? "絵が未完成の回は「準備中」ですが、お話は読めます。押すと1話ずつ大きく見られます。" : "押すと1枚ずつ大きく見られます。") + '</p>';
    cards.forEach(function (x, i) {
      if (x.sec !== last) { html += (last ? '</div>' : '') + '<div class="sec">' + esc(x.sec) + '</div><div class="alb' + (comics ? ' tall' : '') + '">'; last = x.sec; }
      html += '<button class="ac" data-preview="' + i + '">' + tpImg(x, "athumb" + (comics ? " tall" : ""), true) + '<div>' + esc(x.label) + '</div></button>';
    });
    app.innerHTML = html + '</div>';
    wire(teacherPreview);
    Array.prototype.forEach.call(app.querySelectorAll("[data-preview]"), function (b) {
      b.onclick = function () { teacherView(comics, +b.getAttribute("data-preview")); };
    });
  }
  function teacherView(comics, i) {
    if (!teacherOK()) return tpHome();
    var cards = teacherCards(comics), n = cards.length;
    i = (i + n) % n;
    var x = cards[i], e = x.episode;
    app.innerHTML = bar((i + 1) + " / " + n + "　" + esc(x.label), true) +
      '<div class="tpnav"><button class="btn gray small" id="tpPrev">← 前</button><button class="btn gray small" id="tpNext">次 →</button></div>' +
      (comics ? tpImg(x, "tpview tall", false).replace(/<\/div>$/, bubblesHTML(e.n) + "</div>") : tpImg(x, "tpview", false)) +
      '<div class="card">' + (e
        ? '<div class="h1">' + esc(x.label) + '</div><p>' + esc(e.text) + '</p><p>書く字：<b>' + esc(e.k) + '</b>（' + esc(e.where) + '）</p>' +
          (e.hist ? '<p class="hint">歴史メモ：' + esc(e.hist) + '</p>' : '')
        : stationInfo(x.stop)) + '</div>';
    wire(function () { teacherGallery(comics); });
    $("tpPrev").onclick = function () { teacherView(comics, i - 1); };
    $("tpNext").onclick = function () { teacherView(comics, i + 1); };
    var sx = null, box = app.querySelector(".tpview");   // 指で左右にすべらせても前後へ
    box.addEventListener("touchstart", function (ev) { sx = ev.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (ev) {
      if (sx == null) return; var dx = ev.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 60) teacherView(comics, dx < 0 ? i + 1 : i - 1);
    });
    window.scrollTo(0, 0);
  }

  /* ---------- 回のページ ---------- */
  function unit(u) {
    var L = u < 0 ? kyuLevel(u) : null, B = u >= 1000 ? bookLesson(u) : null;
    var un = L ? {big: "🏅 級別漢字チャレンジ", title: L.name + "の漢字（" + L.kanji.length + "字）", kanji: L.kanji} : B ? {big: "📗 " + B.sec + "　" + B.label, title: B.title, kanji: B.kanji} : G1.units[u - 1], ks = un.kanji.split(""), q = KT.quiet();
    var h = bar(unitName(u), true) + '<div class="card"><div class="hint">' + esc(un.big) + '</div><div class="h1">' + esc(un.title) + '</div>' +
      (function () { var mm = ks.filter(KT.mastered).length; return '<div class="prog"><div style="width:' + Math.round(100 * mm / ks.length) + '%"></div></div><p class="hint">この中の漢字 ' + ks.length + '字のうち、覚えた字 ' + mm + '字（3回以上正解すると「覚えた」になります）。どの字が出るかは、練習を始めてからのお楽しみ。</p>'; })() + '</div>' +
      '<div class="modes"><button class="mode" data-m="write">✍️<b>書く</b><small>読みを見て、指で書く</small></button>' +
      '<button class="mode" data-m="read">⌨️<b>読む</b><small>キーボードで読みを打つ</small></button>' +
      '<button class="mode" data-m="readhand">✍️<b>読む（手書き）</b><small>ひらがなを指で書く</small></button>' +
      '<button class="mode' + (q ? ' lock' : '') + '" data-m="meteor">☄️<b>いん石</b><small>正しい読みでいん石をこわす</small></button>' +
      '<button class="mode' + (q ? ' lock' : '') + '" data-m="mole">🐹<b>もぐらたたき</b><small>読みに合う漢字をたたく</small></button></div>';
    app.innerHTML = h; wire(u < 0 ? kyuHome : home);
    Array.prototype.forEach.call(document.querySelectorAll(".mode"), function (b) {
      b.onclick = function () {
        var m = b.getAttribute("data-m");
        if ((m === "meteor" || m === "mole") && KT.quiet()) return modal('<p>平日の昼間（8時30分〜15時40分）は、ゲームはできません。放課後や土日・祝日に遊んでね。<br>「書く」「読む」はいつでもできます。</p>');
        var set = makeSet(u, SET_N);
        ({write: writeQ, read: readQ, readhand: readHand, meteor: meteor, mole: mole})[m](u, set, 0, []);
      };
    });
  }

  /* ---------- 結果と旅の進み ---------- */
  function after(ok, it, game) { var km = KT.record(ok, it.u, it.k, game); return km ? walk(km) : []; }
  function result(u, log, again) {
    var n = log.filter(function (x) { return x.ok; }).length;
    var h = bar("けっか", true) + '<div class="card center"><div class="h1">' + n + ' / ' + log.length + ' 問 せいかい！</div><p>' + (Math.round(n * KT.C.KM_PER_OK * 10) / 10) + 'km 進みました。</p>' +
      '<div class="rlist">' + log.map(function (x) { return '<div class="' + (x.ok ? "o" : "x") + '">' + (x.ok ? "⭕" : "✖") + ' ' + esc(x.it.w) + '（' + esc(x.it.y) + '）</div>'; }).join("") + '</div></div>' +
      '<button class="btn" id="again">もう一度</button><button class="btn gray" id="back">' + esc(unitName(u)) + 'にもどる</button>';
    app.innerHTML = h; wire(function () { unit(u); });
    $("again").onclick = again; $("back").onclick = function () { unit(u); };
    var got = [], t = trip(KT.grade() || 1);
    log.forEach(function (x) { if (x.got && !x.shown) got = got.concat(x.got); });
    if (got.length) showArrivals(got);
  }
  function arrive(list, i, fin) {
    if (i >= list.length) return fin && fin();
    var g = KT.grade() || 1, s = stops(g)[list[i]];
    var title = s.kind === "goal" ? "🏁 ゴール！" : s.kind === "ending" ? "🌅 旅のおわり" : s.boat ? "⛵ 船に乗った！" : "🏯 着いた！";
    modal('<div class="h1">' + title + '</div>' + imgTag(s) + stationInfo(s), function () { arrive(list, i + 1, fin); });
  }

  /* ---------- 級別漢字チャレンジ（級ごとの漢字を、書く・読むで練習） ---------- */
  function kyuHome() {
    var h = bar("🏅 級別漢字チャレンジ", true) + '<div class="card"><p class="hint">級ごとの漢字を練習できます。中学校で習う漢字は、おもに4級・3級・準2級・2級に入っています。小学校の漢字（10級〜5級）のふく習もできます。</p></div><div class="kyulist">';
    KYU.levels.slice().reverse().forEach(function (l) {
      var ks = l.kanji.split(""), mm = ks.filter(KT.mastered).length;
      h += '<button class="unit kyu" data-u="' + l.u + '"><b>' + esc(l.name) + '</b><small>' + ks.length + '字</small><div class="prog"><div style="width:' + Math.round(100 * mm / ks.length) + '%"></div></div><small>覚えた ' + mm + '字</small></button>';
    });
    app.innerHTML = h + '</div>'; wire();
    Array.prototype.forEach.call(document.querySelectorAll(".unit.kyu"), function (b) { b.onclick = function () { unit(+b.getAttribute("data-u")); }; });
  }

  /* ---------- 長期休みのミッション（冬休み・春休み・夏休み） ---------- */
  // 1日に20問正解するとミッション達成。その日のうちに「受けとる」で10コイン。休みのあいだに10日達成すると、完走ボーナス100コイン。
  var MS_DAY = 20, MS_COIN = 10, MS_DAYS = 10, MS_BONUS = 100;
  function msKey(vac) { var d = KT.today(), y = +d.slice(0, 4); if (vac === "冬休み" && d.slice(5, 7) === "01") y--; return y + vac; }
  function msState(vac) { var s = KT.get(); s.ms = s.ms || {}; var k = msKey(vac); s.ms[k] = s.ms[k] || {days: {}, bonus: 0}; return s.ms[k]; }
  function missionCard(vac) {
    var m = msState(vac), d = KT.today(), o = (KT.get().days[d] || {o: 0}).o, n = Object.keys(m.days).length, got = !!m.days[d];
    var h = '<div class="card mission"><b>🎒 ' + vac + 'のミッション</b>' +
      '<div class="hint">1日に ' + MS_DAY + '問 正解しよう（どの回でも、書く・読むどちらでもOK）。達成すると 🪙' + MS_COIN + '。' + MS_DAYS + '日達成すると、完走ボーナス 🪙' + MS_BONUS + '！</div>' +
      '<div class="prog"><div style="width:' + Math.min(100, Math.round(100 * o / MS_DAY)) + '%"></div></div>' +
      '<div class="hint">今日 ' + Math.min(o, MS_DAY) + ' / ' + MS_DAY + '問　｜　達成した日 ' + n + ' / ' + MS_DAYS + '日' + (m.bonus ? '　🏅 完走！' : '') + '</div>';
    if (got) h += '<div class="hint" style="color:#22a06b;font-weight:700">✅ 今日のミッションは達成ずみ</div>';
    else if (o >= MS_DAY) h += '<button class="btn gold" id="mget">🎉 今日のミッション達成！ 🪙' + MS_COIN + ' 受けとる</button>';
    return h + '</div>';
  }
  function missionGet(vac) {
    var m = msState(vac), d = KT.today(), s = KT.get(), o = (s.days[d] || {o: 0}).o;
    if (m.days[d] || o < MS_DAY) return;
    m.days[d] = 1; s.coins += MS_COIN; var msg = vac + 'のミッション達成！ 🪙+' + MS_COIN;
    if (!m.bonus && Object.keys(m.days).length >= MS_DAYS) { m.bonus = 1; s.coins += MS_BONUS; msg += '<br>🏅 ' + MS_DAYS + '日達成！ 完走ボーナス 🪙+' + MS_BONUS; }
    KT.save(); modal('<div class="h1">🎒 ' + msg + '</div>');
  }

  /* ---------- 書くと進む漫画（宿場に着いた瞬間、前ぶれなしに全画面で出る） ---------- */
  var MANGA = window.KT_MANGA_G1 || [];
  var LEAD = {A: "はると", B: "れんと", C: "ひなた", D: "みさき", E: "みなみ"};   // 5人の名前（12/17 上村先生）：A 紺パーカー／B 眼鏡／C ポニーテール／D 紫パーカー／E お団子
  var EXTRA = {"羽": {w: "一羽", i: 1, y: "わ"}};   // 1年の420字にない字（例外）の読み
  function mstate() { var s = KT.get(); s.manga = s.manga || {}; var g = String(KT.grade() || 1); s.manga[g] = s.manga[g] || {done: {}, pend: []}; return s.manga[g]; }
  function epForStop(idx) { var g = KT.grade() || 1; if (g !== 1) return null; var n = idx - 1; return MANGA.filter(function (e) { return e.n === n; })[0] || null; }
  function epItem(e) {
    if (EXTRA[e.k]) { var x = EXTRA[e.k]; return {u: 0, k: e.k, w: x.w, i: x.i, y: x.y}; }
    var c = ITEMS.filter(function (x) { return x.k === e.k; });
    c.sort(function (a, b) { return (b.w.length > 1 ? 1 : 0) - (a.w.length > 1 ? 1 : 0); });   // 1字だけの語より、ことばの形を優先
    return c.length ? c[0] : {u: 0, k: e.k, w: e.k, i: 0, y: "？"};
  }
  function choices(e) {   // 「見つけて書く回」：正しい字と、まぎらわしい字を3つ並べる（タップでは正解にしない）
    var pool = ITEMS.filter(function (x) { return x.k !== e.k; }).map(function (x) { return x.k; });
    var o = shuffle(pool.filter(function (k, i) { return pool.indexOf(k) === i; })).slice(0, 2);
    return shuffle(o.concat([e.k]));
  }
  function mangaQueue(list, done) {   // 着いた宿場の漫画を順に出して、最後に done
    var i = 0;
    (function next() {
      if (i >= list.length) return done && done();
      var e = epForStop(list[i++]); if (!e) return next();
      manga(e, next);
    })();
  }
  function manga(e, done) {
    var st = mstate(), it = epItem(e), find = e.n % 5 === 0, miss = 0, finished = false;
    var who = e.lead === "全員" ? "みんな" : LEAD[e.lead] || "仲間";
    var mask = function (s) { return esc(s).split(esc(e.k)).join("○"); };
    var ov = document.createElement("div"); ov.className = "manga";
    var num = ("0" + e.n).slice(-2);
    ov.innerHTML = '<div class="mtop"><span class="mno">第' + e.n + '話　' + esc(e.place) + '</span><button class="mstop" id="mstop">途中でやめる</button></div>' +
      '<div class="mttl">' + mask(e.title) + '</div>' +
      '<div class="mimg" id="mimg"><img id="mpic" src="manga/g1/g1_m' + num + '.webp?v=kt-art-1216" alt="">' + bubblesHTML(e.n) + '<div class="mph">🎨 漫画の絵は準備中</div></div>' +
      '<div class="mtxt">' + mask(e.text.replace(/生徒が/g, "きみが")) + '</div>' +
      '<div class="mwrite"><div class="ex">' + mask(e.where) + 'に、色のついた読みの字を書こう</div><div class="word">' + wordAsYomi(it) + '</div>' +
      (find ? '<div class="mfind">この中に、書く字があるよ。見つけて、自分で書こう<div>' + choices(e).map(function (k) { return '<span>' + esc(k) + '</span>'; }).join("") + '</div></div>' : '') +
      '<div id="mpadHere"></div><div class="res" id="mres"></div>' +
      '<div class="row" style="justify-content:center"><button class="btn gray small" style="width:auto;padding:11px 22px" id="mundo">↩ 1画もどす</button>' +
      '<button class="btn gray small" style="width:auto;padding:11px 22px" id="mclr">🧽 ぜんぶ消す</button></div>' +
      '<button class="btn" id="mgo">書けた！</button></div>';
    document.body.appendChild(ov); ov.scrollTop = 0;
    // 書く枠：絵があれば、絵の中の白いところ（凧・札など）に重ねる。絵がまだなら、下にふつうの枠を出す
    var pad = document.createElement("div"); pad.className = "pad"; pad.id = "mpad"; pad.innerHTML = '<div class="ghost" id="ghost"></div>';
    var cv = document.createElement("canvas"); cv.id = "mkc";
    var pic = ov.querySelector("#mpic"), box = ov.querySelector("#mimg"), placed = false;
    function place(onPic) {
      if (placed || !ov.isConnected) return; placed = true;
      if (onPic) {
        var P = e.pad || {x: 0.5, y: 0.76, s: 0.46};   // 絵の幅に対する割合（中心x・中心y・一辺）
        pad.classList.add("onpic"); pad.style.left = (P.x - P.s / 2) * 100 + "%"; pad.style.width = P.s * 100 + "%";
        pad.style.top = "calc(" + (P.y * 100) + "% - " + (P.s / 2) * 100 + "cqw)";
        box.appendChild(pad);
      } else { box.classList.add("noimg"); ov.querySelector("#mpadHere").appendChild(pad); }
      pad.appendChild(cv);
      var w = Math.round(pad.getBoundingClientRect().width) || 300; cv.width = w; cv.height = w;
      KanjiCanvas.init("mkc"); onStrokeEnd("mkc", autoChk);
      pad.querySelector(".ghost").style.fontSize = Math.round(w * 0.78) + "px";
      if (onPic) setTimeout(function () { pad.scrollIntoView({block: "center"}); }, 900);   // まず絵を見せてから、書くところへ
    }
    function autoChk() { if (!finished && placed && kanjiAutoOK("mkc", e.k)) go.onclick(); }
    if (pic.complete && pic.naturalWidth) place(true); else { pic.onload = function () { place(true); }; pic.onerror = function () { pic.style.display = "none"; place(false); }; }
    function clear() { if (placed) KanjiCanvas.erase("mkc"); }
    ov.querySelector("#mundo").onclick = function () { if (placed) KanjiCanvas.deleteLast("mkc"); };
    ov.querySelector("#mclr").onclick = clear;
    function close() { ov.remove(); if (done) done(); }
    ov.querySelector("#mstop").onclick = function () {   // 先生に「やめなさい」と言われたら、すぐやめられる。宿場とコインは消えない
      if (finished) return close();
      if (st.pend.indexOf(e.n) < 0) st.pend.push(e.n); KT.save(); close();
    };
    var res = ov.querySelector("#mres"), go = ov.querySelector("#mgo");
    go.onclick = function () {
      if (finished) return close();
      var pat = placed ? (KanjiCanvas["recordedPattern_mkc"] || []) : [];
      if (!pat.length) { res.className = "res ng"; res.textContent = "まだ書いていないよ"; return; }
      var cands = String(KanjiCanvas.recognize("mkc") || "").trim().split(/\s+/).filter(Boolean);
      var r = cands.indexOf(e.k), ok = r >= 0 && r < 3;
      if (!ok) {
        miss++; clear();
        if (miss === 1) { res.className = "res ng"; res.textContent = "「ちょっと待って！」" + who + "が止めた。もう一回書いてみよう"; }
        else { res.className = "res ng"; res.innerHTML = "まちがえていいんだよ。うすい字をお手本にして、もう一回書こう"; ov.querySelector("#ghost").textContent = e.k; }
        return;
      }
      finished = true;
      var first = !st.done[e.n]; st.done[e.n] = 1;
      var pi = st.pend.indexOf(e.n); if (pi >= 0) st.pend.splice(pi, 1);
      var s = KT.get(); if (first) { s.coins += 1; }
      KT.save();
      KT.addWall(small(cv), e.k, true);
      res.className = "res ok";
      res.innerHTML = "⭕ 書けた！ お話が先へ進むよ" + (first ? "（🪙 +1）" : "") + (e.hist ? '<div class="mhist">📜 ほんとうにあった話：' + esc(e.hist) + '</div>' : "");
      go.textContent = "つぎへ"; ov.querySelector("#mstop").textContent = "とじる";
      res.scrollIntoView({block: "center"});
    };
  }
  function showArrivals(got, after) { if (!got || !got.length) return after && after(); mangaQueue(got, function () { arrive(got, 0, after); }); }

  /* ---------- 書き終わったら自動で○（12/16 上村先生：いちいち「こたえる」を押さなくていいように） ----------
     1画書くたびに読み取り、正しい字になったら、その場で○にする。まちがいは自動では×にしない（書いている途中かもしれないので）。 */
  var REFN = null;
  function refN(k, n) {
    if (!REFN) {
      REFN = Object.create(null);
      (KanjiCanvas.refPatterns || []).forEach(function (r) {
        if (!REFN[r[0]]) REFN[r[0]] = Object.create(null);
        REFN[r[0]][r[1]] = true;
      });
    }
    return !!(REFN[k] && REFN[k][n]);
  }
  function strokesOf(id) { return (KanjiCanvas["recordedPattern_" + id] || []).filter(function (s) { return s && s.length; }).length; }
  function kanjiAutoOK(id, k) {
    var n = strokesOf(id);
    if (!n || !refN(k, n)) return false;  // 手本と同じ画数のときだけ。手本がない字は手動でこたえられる
    var c = String(KanjiCanvas.recognize(id) || "").trim().split(/\s+/);
    return c[0] === k;
  }
  function onStrokeEnd(id, fn) {
    var cv = document.getElementById(id); if (!cv) return;
    var t = null;
    function cancel() { clearTimeout(t); t = null; }
    function go() {
      cancel();
      t = setTimeout(function () {
        t = null;
        if (cv.isConnected && document.getElementById(id) === cv) fn();
      }, 60);
    }
    cv.addEventListener("mousedown", cancel); cv.addEventListener("touchstart", cancel);
    cv.addEventListener("touchcancel", cancel);
    cv.addEventListener("mouseup", go); cv.addEventListener("touchend", go);
  }

  /* ---------- 読む（手書き）：読みを、ひらがなで1字ずつ指で書く ---------- */
  var SMALL = {"ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "っ": "つ", "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "ゎ": "わ"};
  function big(c) { return SMALL[c] || c; }
  // ひらがなの読み取り：書いた形を71字の手本とくらべ、近い順に並べる（KanjiCanvasの漢字用の判定は、画数の少ないひらがなが苦手なため）
  function resamp(s, n) {
    if (s.length < 2) { var o = []; for (var q = 0; q < n; q++) o.push(s[0]); return o; }
    var L = [0]; for (var i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
    var T = L[L.length - 1] || 1, out = [], j = 0;
    for (var k = 0; k < n; k++) {
      var d = T * k / (n - 1); while (j < L.length - 2 && L[j + 1] < d) j++;
      var t = (d - L[j]) / ((L[j + 1] - L[j]) || 1), a = s[j], b = s[j + 1];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }
  function normStrokes(S) {
    var xs = [], ys = []; S.forEach(function (s) { s.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var mx = Math.min.apply(null, xs), Mx = Math.max.apply(null, xs), my = Math.min.apply(null, ys), My = Math.max.apply(null, ys);
    var sc = Math.max(Mx - mx, My - my) || 1, cx = (Mx + mx) / 2, cy = (My + my) / 2;
    return S.map(function (s) { return resamp(s, 16).map(function (p) { return [(p[0] - cx) / sc, (p[1] - cy) / sc]; }); });
  }
  function hiraDist(A, B) {
    var n = Math.min(A.length, B.length), d = 0;
    for (var i = 0; i < n; i++) for (var k = 0; k < 16; k++) d += Math.hypot(A[i][k][0] - B[i][k][0], A[i][k][1] - B[i][k][1]);
    return d / (n * 16) + 0.25 * Math.abs(A.length - B.length);
  }
  function hiraRank(id) {
    var raw = (KanjiCanvas["recordedPattern_" + id] || []).map(function (s) { return s.map(function (p) { return [p[0], p[1]]; }); }).filter(function (s) { return s.length; });
    if (!raw.length) return [];
    var A = normStrokes(raw), H = window.KT_HIRA_STROKES || {};
    return Object.keys(H).map(function (c) { return [c, hiraDist(A, H[c])]; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  function readHand(u, set, i, log) {
    if (i >= set.length) return result(u, log, function () { readHand(u, makeSet(u, SET_N), 0, []); });
    var it = set[i], ys = it.y.split(""), pos = 0, got = [], done = false;
    app.innerHTML = bar("✍️ 読む（手書き）　" + (i + 1) + " / " + set.length, true) +
      '<div class="card"><div class="ex">色のついた漢字の読みを、ひらがなで1字ずつ書こう</div><div class="word">' + wordAsKanji(it) + '</div>' +
      '<div class="slots" id="slots">' + ys.map(function (c, j) { return '<span id="sl' + j + '"' + (j ? '' : ' class="now"') + '></span>'; }).join("") + '</div>' +
      '<div class="hint" style="text-align:center">小さい「っ・ゃ・ゅ・ょ」も、ふつうの大きさで書いてOK。正しく書けたら、自動で次の字へ進むよ</div>' +
      '<div class="pad" id="pad"></div><div class="res" id="res"></div>' +
      '<div class="row" style="justify-content:center"><button class="btn gray small" style="width:auto;padding:11px 22px" id="undo">↩ 1画もどす</button>' +
      '<button class="btn gray small" style="width:auto;padding:11px 22px" id="clr">🧽 ぜんぶ消す</button></div>' +
      '<button class="btn" id="go">この字でOK → 次の字</button><button class="btn gray small" id="skip">わからない（答えを見る）</button></div>';
    wire(function () { unit(u); });
    var pad = $("pad"), w = Math.round(pad.getBoundingClientRect().width) || 300;
    pad.innerHTML = '<canvas id="kc" width="' + w + '" height="' + w + '"></canvas>';
    KanjiCanvas.init("kc");
    $("undo").onclick = function () { KanjiCanvas.deleteLast("kc"); };
    $("clr").onclick = function () { KanjiCanvas.erase("kc"); };
    function finish(gaveUp) {
      if (done) return; done = true;
      var ok = !gaveUp && got.length === ys.length && got.every(function (c, j) { return c; });
      var r = after(ok, it); log.push({it: it, ok: ok, got: r, shown: !!r.length});
      if (r.length) setTimeout(function () { showArrivals(r); }, 700);
      $("res").className = "res " + (ok ? "ok" : "ng");
      $("res").innerHTML = ok ? "⭕ せいかい！「" + esc(it.w) + "」" : "読みは「" + esc(it.y) + "」（" + esc(it.w) + "）";
      $("go").textContent = "つぎへ"; $("go").onclick = function () { readHand(u, set, i + 1, log); };
      $("skip").classList.add("hide");
    }
    $("go").onclick = function () {
      if (done) return;
      var pat = KanjiCanvas["recordedPattern_kc"] || [];
      if (!pat.length) { $("res").className = "res ng"; $("res").textContent = "まだ書いていないよ"; return; }
      var c = hiraRank("kc"), want = big(ys[pos]);
      var r = c.map(big).indexOf(want), hit = r >= 0 && r < 3;   // 候補の上位3つに入れば○
      got[pos] = hit;
      $("sl" + pos).textContent = hit ? ys[pos] : (c[0] || "？"); $("sl" + pos).className = hit ? "o" : "x";
      KanjiCanvas.erase("kc"); $("res").textContent = "";
      pos++;
      if (pos >= ys.length) return finish(false);
      $("sl" + pos).className = "now";
      if (pos === ys.length - 1) $("go").textContent = "この字でOK → こたえる";
    };
    $("skip").onclick = function () { finish(true); };
    onStrokeEnd("kc", function () {   // ひらがな：手本と同じ画数で、いちばん近い字が正しい字なら、自動で次の字へ
      if (done) return;
      var want = big(ys[pos]), H = window.KT_HIRA_STROKES || {};
      if (!H[want] || strokesOf("kc") !== H[want].length) return;
      if (hiraRank("kc")[0] === want) $("go").onclick();
    });
  }

  /* ---------- 書く（指で書く） ---------- */
  function writeQ(u, set, i, log) {
    if (i >= set.length) return result(u, log, function () { writeQ(u, makeSet(u, SET_N), 0, []); });
    var it = set[i];
    app.innerHTML = bar("✍️ 書く　" + (i + 1) + " / " + set.length, true) +
      '<div class="card"><div class="ex">色のついた読みを、漢字で書こう</div><div class="word">' + wordAsYomi(it) + '</div>' + sentenceHTML(it) +
      '<div class="pad" id="pad"></div><div class="hint center">正しく書けたら、自動で⭕になるよ</div><div class="cand" id="cand"></div><div class="res" id="res"></div>' +
      '<div class="row" style="justify-content:center"><button class="btn gray small" style="width:auto;padding:11px 22px" id="undo">↩ 1画もどす</button>' +
      '<button class="btn gray small" style="width:auto;padding:11px 22px" id="clr">🧽 ぜんぶ消す</button></div>' +
      '<button class="btn" id="go">書けたけど⭕にならないとき → こたえる</button><button class="btn gray small" id="skip">わからない（答えを見る）</button></div>';
    wire(function () { unit(u); });
    var pad = $("pad"), w = Math.round(pad.getBoundingClientRect().width) || 300;
    pad.innerHTML = '<canvas id="kc" width="' + w + '" height="' + w + '"></canvas>';
    KanjiCanvas.init("kc");
    $("undo").onclick = function () { KanjiCanvas.deleteLast("kc"); };
    $("clr").onclick = function () { KanjiCanvas.erase("kc"); $("res").textContent = ""; $("cand").textContent = ""; };
    var done = false;
    function judge(gaveUp) {
      if (done) return;
      var pat = KanjiCanvas["recordedPattern_kc"] || [];
      if (!gaveUp && !pat.length) { $("res").className = "res ng"; $("res").textContent = "まだ書いていないよ"; return; }
      done = true;
      var img = small($("kc"));
      var cands = gaveUp ? [] : String(KanjiCanvas.recognize("kc") || "").trim().split(/\s+/).filter(Boolean);
      var rank = cands.indexOf(it.k), ok = !gaveUp && rank >= 0 && rank < 3;   // 候補の上位3つに正解が入れば○
      if (!gaveUp) KT.addWall(img, it.k, ok);
      var got = after(ok, it);
      log.push({it: it, ok: ok, got: got, shown: !!got.length});
      if (got.length) setTimeout(function () { showArrivals(got); }, 700);   // 練習の途中でも、着いた瞬間に漫画が出る
      $("res").className = "res " + (ok ? "ok" : "ng");
      $("res").innerHTML = ok ? "⭕ せいかい！「" + esc(it.w) + "」" : "正しい字は「<span class='bigk'>" + esc(it.k) + "</span>」（" + esc(it.w) + "）";
      $("go").textContent = "つぎへ"; $("go").onclick = function () { writeQ(u, set, i + 1, log); };
      $("skip").classList.add("hide");
    }
    $("go").onclick = function () { judge(false); };
    $("skip").onclick = function () { judge(true); };
    onStrokeEnd("kc", function () { if (!done && kanjiAutoOK("kc", it.k)) judge(false); });
  }
  function small(cv) {   // 書いた字を小さな画像にする（書いた字の一覧用）
    try { var c = document.createElement("canvas"); c.width = c.height = 96; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 96, 96); x.drawImage(cv, 0, 0, 96, 96); return c.toDataURL("image/png"); } catch (e) { return ""; }
  }

  /* ---------- 読む（キーボード） ---------- */
  function readQ(u, set, i, log) {
    if (i >= set.length) return result(u, log, function () { readQ(u, makeSet(u, SET_N), 0, []); });
    var it = set[i];
    app.innerHTML = bar("⌨️ 読む　" + (i + 1) + " / " + set.length, true) +
      '<div class="card"><div class="ex">色のついた漢字の読みを、ひらがなで打とう</div><div class="word">' + wordAsKanji(it) + '</div>' +
      '<input id="ans" class="inp big" lang="ja" autocomplete="off" autocapitalize="off" placeholder="よみ（ひらがな）"><div class="res" id="res"></div>' +
      '<button class="btn" id="go">こたえる</button><button class="btn gray small" id="skip">わからない（答えを見る）</button></div>';
    wire(function () { unit(u); });
    var inp = $("ans"), done = false; setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    function judge(gaveUp) {
      if (done) return;
      var a = hira(inp.value);
      if (!gaveUp && !a) { $("res").className = "res ng"; $("res").textContent = "まだ打っていないよ"; return; }
      done = true;
      var ok = !gaveUp && (yomiOK(it).indexOf(a) >= 0 || a === it.y + tail(it));   // 「駆ける」なら「か」でも「かける」でも○
      var got = after(ok, it); log.push({it: it, ok: ok, got: got, shown: !!got.length});
      if (got.length) setTimeout(function () { showArrivals(got); }, 700);
      $("res").className = "res " + (ok ? "ok" : "ng");
      $("res").innerHTML = ok ? "⭕ せいかい！" : "読みは「<b>" + esc(it.y) + "</b>」（" + esc(it.w) + "）";
      $("go").textContent = "つぎへ"; $("go").onclick = function () { readQ(u, set, i + 1, log); };
      $("skip").classList.add("hide");
    }
    $("go").onclick = function () { done ? null : judge(false); };
    $("skip").onclick = function () { judge(true); };
    inp.onkeydown = function (e) { if (e.key === "Enter" && !e.isComposing) { if (done) $("go").click(); else judge(false); } };
    // 正しい読みが打てたら、「こたえる」を押さなくても⭕にして、少しして次の問題へ（12/17 上村先生）。まちがいのときは今までどおりボタンで。
    function autoOK() {
      if (done) return;
      var a = hira(inp.value);
      if (!a || !(yomiOK(it).indexOf(a) >= 0 || a === it.y + tail(it))) return;
      judge(false);
      try { inp.blur(); } catch (e) {}
      var last = log[log.length - 1]; if (last && last.got && last.got.length) return;   // 宿場に着いた・漫画が出るときは、今までどおり「つぎへ」で
      setTimeout(function () { if (document.getElementById("ans") === inp) readQ(u, set, i + 1, log); }, 900);
    }
    // 日本語入力で変換中（未確定）のあいだは採点しない。確定したあとにだけ判定する（12/17 dot確認：未確定の「か」で採点されないように）
    var composing = false;
    inp.addEventListener("compositionstart", function () { composing = true; });
    inp.addEventListener("compositionend", function () { composing = false; setTimeout(autoOK, 0); });
    inp.addEventListener("input", function (e) { if (composing || (e && e.isComposing)) return; autoOK(); });
  }

  /* ---------- いん石（読みを選ぶ） ---------- */
  function readingChoices(it) {
    var pool = {}; ITEMS.forEach(function (x) { if (x.u === it.u && x.y !== it.y) pool[x.y] = 1; });
    var others = shuffle(Object.keys(pool));
    if (others.length < 3) ITEMS.forEach(function (x) { if (x.y !== it.y && others.indexOf(x.y) < 0 && others.length < 3) others.push(x.y); });
    return shuffle([it.y].concat(others.slice(0, 3)));
  }
  function meteor(u, set, i, log) {
    if (i >= set.length) return result(u, log, function () { meteor(u, makeSet(u, SET_N), 0, []); });
    var it = set[i], ch = readingChoices(it), over = false;
    app.innerHTML = bar("☄️ いん石　" + (i + 1) + " / " + set.length, true) +
      '<div class="sky" id="sky"><div class="met" id="met">☄️<div class="mw">' + wordAsKanji(it) + '</div></div><div class="ground">🏘🏠🏡🏠🏘</div></div>' +
      '<div class="choices4">' + ch.map(function (c) { return '<button class="ch" data-c="' + esc(c) + '">' + esc(c) + '</button>'; }).join("") + '</div><div class="res" id="res"></div>';
    wire(function () { over = true; unit(u); });
    var y = 0, T0 = Date.now(), DUR = 9000;
    function tick() {
      if (over) return;
      var p = (Date.now() - T0) / DUR; $("met").style.top = Math.min(78, p * 78) + "%";
      if (p >= 1) return finish(false, true);
      requestAnimationFrame(tick);
    }
    function finish(ok, crash) {
      if (over) return; over = true;
      var got = after(ok, it, true); log.push({it: it, ok: ok, got: got});
      $("met").innerHTML = ok ? "💥" : "🔥";
      $("res").className = "res " + (ok ? "ok" : "ng");
      $("res").innerHTML = ok ? "⭕ こわした！" : (crash ? "落ちてきた！" : "ちがうよ。") + "読みは「<b>" + esc(it.y) + "</b>」（" + esc(it.w) + "）";
      setTimeout(function () { if (document.getElementById("sky")) meteor(u, set, i + 1, log); }, ok ? 900 : 2200);
    }
    Array.prototype.forEach.call(document.querySelectorAll(".ch"), function (b) { b.onclick = function () { finish(b.getAttribute("data-c") === it.y, false); }; });
    requestAnimationFrame(tick);
  }

  /* ---------- もぐらたたき（読みに合う漢字をたたく） ---------- */
  function mole(u, set, i, log) {
    if (i >= set.length) return result(u, log, function () { mole(u, makeSet(u, SET_N), 0, []); });
    var it = set[i], over = false;
    var source = u < 0 ? kyuLevel(u) : u >= 1000 ? bookLesson(u) : G1.units[u - 1];
    var ks = source.kanji.split("").filter(function (k) { return k !== it.k; });
    var cand = shuffle([it.k].concat(shuffle(ks).slice(0, 5)));
    app.innerHTML = bar("🐹 もぐらたたき　" + (i + 1) + " / " + set.length, true) +
      '<div class="card center"><div class="ex">この読みの漢字のモグラをたたこう</div><div class="word">' + wordAsYomi(it) + '</div></div>' +
      '<div class="holes">' + cand.map(function (k, j) { return '<button class="hole" data-k="' + esc(k) + '" id="h' + j + '"><span class="mol">' + esc(k) + '</span></button>'; }).join("") + '</div><div class="res" id="res"></div>';
    wire(function () { over = true; unit(u); });
    // モグラが順に顔を出す
    var up = 0, timer = setInterval(function () {
      if (over || !document.getElementById("h0")) return clearInterval(timer);
      Array.prototype.forEach.call(document.querySelectorAll(".hole"), function (h) { h.classList.remove("up"); });
      var pick = shuffle(cand.map(function (_, j) { return j; })).slice(0, 3);
      if (pick.indexOf(cand.indexOf(it.k)) < 0 && (up++ % 2)) pick[0] = cand.indexOf(it.k);
      pick.forEach(function (j) { var h = $("h" + j); if (h) h.classList.add("up"); });
    }, 1300);
    Array.prototype.forEach.call(document.querySelectorAll(".hole"), function (b) {
      b.onclick = function () {
        if (over || !b.classList.contains("up")) return;
        over = true; clearInterval(timer);
        var ok = b.getAttribute("data-k") === it.k, got = after(ok, it, true); log.push({it: it, ok: ok, got: got});
        b.classList.add(ok ? "hit" : "miss");
        $("res").className = "res " + (ok ? "ok" : "ng");
        $("res").innerHTML = ok ? "⭕ せいかい！「" + esc(it.w) + "」" : "ちがうよ。正しい字は「<b>" + esc(it.k) + "</b>」（" + esc(it.w) + "）";
        setTimeout(function () { if (document.getElementById("h0")) mole(u, set, i + 1, log); }, ok ? 900 : 2200);
      };
    });
  }

  /* ---------- 旅のアルバム ---------- */
  function album() {
    var g = KT.grade() || 1, st = stops(g), t = trip(g), all = KT.isTester();
    app.innerHTML = bar("🗾 旅のアルバム（" + esc(ROUTE[String(g)].title) + "）", true) + '<div class="alb">' +
      st.map(function (s, i) { return (i <= t.arrived || all) ? '<button class="ac" data-i="' + i + '">' + imgTag(s, "athumb") + '<div>' + i + '. ' + esc(s.name) + '</div></button>' : '<div class="ac lockd"><div class="athumb noimg"><span class="ph">？</span></div><div>' + i + '. ？？？</div></div>'; }).join("") + '</div>';
    wire();
    Array.prototype.forEach.call(document.querySelectorAll(".ac[data-i]"), function (b) { b.onclick = function () { var s = st[+b.getAttribute("data-i")]; modal(imgTag(s) + stationInfo(s)); }; });
  }

  /* ---------- 書いた字の一覧（先生がその場で見る） ---------- */
  function wall() {
    var s = KT.get();
    app.innerHTML = bar("🖼 書いた字の一覧", true) + '<div class="card"><p class="hint">字の形（とめ・はね・はらい）は、この一覧を国語の先生が見て確かめます。新しい順に60字まで残ります。</p><div class="wall">' +
      (s.wall.length ? s.wall.map(function (x) { return '<div><img src="' + x.img + '" alt=""><div class="' + (x.ok ? "o" : "x") + '">' + (x.ok ? "⭕ " : "✖ ") + esc(x.k) + '</div><small class="hint">' + esc(x.d.slice(5).replace("-", "/")) + '</small></div>'; }).join("") : '<p>まだありません。「✍️ 書く」で書いた字がここに並びます。</p>') + '</div></div>';
    wire();
  }

  /* ---------- 国語の先生に見せるQR（単語トラベルの成績QRとは別） ---------- */
  function qrText() {
    var s = KT.get(), u = [];
    for (var n = 1; n <= 36; n++) { var x = s.units[n]; if (x && (x.o || x.x)) u.push(n + ":" + x.o + "-" + x.x); }
    var m = 0; G1.units.forEach(function (un) { un.kanji.split("").forEach(function (k) { if (KT.mastered(k)) m++; }); });
    // KT1|番号|名前|日付|正解|まちがい|覚えた字数|回ごとの正解-まちがい|最近まちがえた字
    return ["KT1", KT.curNum(), s.name.replace(/\|/g, " "), KT.today(), s.ok, s.ng, m, u.join(","), s.miss.slice(0, 20).join("")].join("|");
  }
  function qrScreen() {
    if (KT.isTester()) return modal('<p>先生の確認用番号では、QRは出しません。</p>');
    var txt = qrText(), html = "";
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      var q = qrcode(0, "M"); q.addData(txt, "Byte"); q.make();
      html = q.createSvgTag({cellSize: 5, margin: 4, scalable: true});
    } catch (e) { html = '<p class="err">QRを作れませんでした</p>'; }
    var s = KT.get();
    app.innerHTML = bar("📱 国語の先生に見せるQR", true) + '<div class="card center"><div class="who">' + esc(KT.curNum()) + '　' + esc(s.name) + '</div><div class="qrbox">' + html + '</div>' +
      '<p class="hint">国語の先生のiPadで、この画面を読み取ってもらってね。<br>単語トラベルの成績QRとは別のQRです。</p><p>正解 ' + s.ok + '問　まちがい ' + s.ng + '問</p></div>';
    wire();
  }

  /* ---------- 起動 ---------- */
  function boot() {
    if (isPhone && !isIPad) {
      if (!tpOK) return phone();
      // スマホの先生モード：先生専用の保存場所（kt-core.js）に、確認用番号で登録して始める
      var tn = ""; try { tn = sessionStorage.getItem("kt_tp_num") || ""; } catch (e) {}
      if (KT.C.TEST_NUMS.indexOf(tn) < 0) { try { sessionStorage.removeItem("kt_tp"); } catch (e) {} return phone(); }
      if (!KT.get() || KT.curNum() !== tn) { var rr = KT.register(tn, "先生（スマホ確認用）"); if (!rr.ok) return phone(); }
      return opening();
    }
    var lc = KT.lifecycle();
    if (lc === "farewell" || lc === "fresh") {
      KT.clearAll();
      if (lc === "farewell") {
        app.innerHTML = '<div class="card center">' + imgTag(stops(3)[stops(3).length - 1]) + '<div class="h1">3年間おつかれさま！</div><p>漢字トラベルの記録は、これで消えました。</p><button class="btn" id="ok">OK</button></div>';
        return ($("ok").onclick = function () { regScreen(); });
      }
    }
    var s = KT.get();
    if (s && gradeClosed(KT.grade())) return closedScreen(KT.grade(), true);   // 進級前の番号入れ・番号合わせ・番号を直すQRより先に判定（何も書きかえない）
    var fx = /#fix=(\d{4})-(\d{4})$/.exec(location.hash);
    if (fx) { history.replaceState(null, "", location.href.split("#")[0]); if (s) return fixScreen(fx[1], fx[2]); }
    if (!s) return regScreen();
    if (KT.needNumber()) return newGradeScreen();
    var sc = syncCheck();
    if (sc.act === "fix") return numFixed(sc.tn);
    if (sc.act === "teacher") return numMismatch(sc.tn);
    opening();
  }
  /* 単語トラベルの番号とちがうとき（2026-12-19 上村先生・第4版）
     同じiPadの単語トラベル（localStorage "tangoTravel_v1"）の、今の学年の番号と名前を読むだけ（書きこまない）。
     ・単語側が「今の学年の有効な番号」→ 漢字側の番号を自動で合わせ、一度だけ知らせる（名前はちがってもよい：12/19 00:42 上村先生）。
     ・単語側の番号が別の学年・無効 → 自動では変えず「先生のところに来てください」。
     ・単語側が先生の確認用番号・未登録、漢字側が確認用番号 → 何もしない。
     ・先生の「番号を直すQR」で直した番号（qrFix）は、自動で合わせない（先生の訂正を取り消さない）。
     ・保存に失敗したら元の番号に戻し、「合わせました」は出さない。
     登録・新しい学年の番号を入れるときは、単語側に同じ学年の有効な生徒番号があるときだけ、ちがう番号をはねる。 */
  function tangoRaw() { try { var t = JSON.parse(localStorage.getItem("tangoTravel_v1")); return t && t.v === 1 ? t : null; } catch (e) { return null; } }
  // 登録・進級で使う：単語側のその学年の「有効な生徒番号」。なければ ""（今までどおり自由に入れられる）
  function tangoNumFor(g) {
    var t = tangoRaw(); if (!t || !t.nums || !g || !t.nums[g]) return "";
    var tn = String(t.nums[g]); if (KT.C.TEST_NUMS.indexOf(tn) >= 0) return "";
    return KT.checkNumber(tn, g).ok ? tn : "";
  }
  function syncCheck() {
    var s = KT.get(), g = KT.grade(), cur = KT.curNum(), t = tangoRaw();
    if (!s || !g || !cur || KT.isTester() || !t || !t.nums || !t.nums[g]) return {act: "none"};
    var tn = String(t.nums[g]);
    if (tn === cur || KT.C.TEST_NUMS.indexOf(tn) >= 0) return {act: "none"};
    if (s.qrFix && s.qrFix[g] === cur) return {act: "none"};
    if (!KT.checkNumber(tn, g).ok) return {act: "teacher", tn: tn};
    return {act: "fix", tn: tn};
  }
  function numFixed(tn) {
    var s = KT.get(), g = KT.grade(), old = KT.curNum(), a = KT.checkNumber(old), b = KT.checkNumber(tn);
    s.nums[g] = tn;
    if (!KT.save()) { s.nums[g] = old; return opening(); }   // 保存できなかったら元のまま。知らせも出さない
    app.innerHTML = '<div class="card center"><div class="h1">番号を単語トラベルに合わせました</div>' +
      '<p><b>' + esc(a.ok ? a.label : old) + '（' + esc(old) + '）</b> → <b>' + esc(b.ok ? b.label : tn) + '（' + esc(tn) + '）</b><br>' + esc(s.name) + 'さんの漢字の記録は、そのまま引きつぎます。</p>' +
      '<button class="btn" id="ok">OK</button></div>';
    $("ok").onclick = boot;
  }
  function numMismatch(tn) {
    var s = KT.get(), cur = KT.curNum(), a = KT.checkNumber(cur), b = KT.checkNumber(tn), t = tangoRaw();
    app.innerHTML = '<div class="bar"><div class="t"></div>' + toTango + '</div><div class="card center"><div class="h1">先生のところに来てください</div>' +
      '<p>単語トラベルの番号が読めないため、漢字トラベルの番号を合わせられません。</p>' +
      '<p>漢字トラベル：<b>' + esc(a.ok ? a.label : cur) + '（' + esc(cur) + '）</b>　' + esc(s.name) + '<br>単語トラベル：<b>' + esc(b.ok ? b.label : tn) + '（' + esc(tn) + '）</b>　' + esc(t && t.name || "") + '</p>' +
      '<p class="hint">このiPadを持って、先生に見せてね。今までの漢字の記録は消えません。</p></div>';
  }
  // 先生の「番号を直すQR」から来たとき：今の番号が「まちがった番号」と同じなら、確認して直す（記録はそのまま）
  function fixScreen(w, r) {
    var s = KT.get(), g = KT.grade(), cur = KT.curNum(), chk = KT.checkNumber(r, g);
    if (cur !== w || !chk.ok) {
      app.innerHTML = '<div class="card center"><div class="h1">番号を直すQR</div><p>このiPadの番号（' + esc(cur || "なし") + '）は、QRの番号（' + esc(w) + '）とちがうので、直しませんでした。</p><button class="btn" id="ok">OK</button></div>';
      return ($("ok").onclick = boot);
    }
    app.innerHTML = '<div class="card center"><div class="h1">番号を直します</div><p><b>' + esc(w) + '</b> → <b>' + esc(chk.label) + '（' + esc(r) + '）</b><br>' + esc(s.name) + 'さんの記録はそのままです。</p>' +
      '<button class="btn" id="yes">直す</button><button class="btn gray" id="no">やめる</button></div>';
    $("yes").onclick = function () {
      var old = s.nums[g], oq = s.qrFix ? s.qrFix[g] : undefined;
      s.nums[g] = r; s.qrFix = s.qrFix || {}; s.qrFix[g] = r;   // 先生が直した番号は、自動で合わせない
      if (!KT.save()) { s.nums[g] = old; if (oq === undefined) delete s.qrFix[g]; else s.qrFix[g] = oq;
        app.innerHTML = '<div class="card center"><div class="h1">保存できませんでした</div><p>番号は直っていません。もう一度ためしてください。</p><button class="btn" id="ok">OK</button></div>'; return ($("ok").onclick = boot); }
      boot();
    };
    $("no").onclick = boot;
  }
  boot();
})();
