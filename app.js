/* 蛋仔单词 · 六年级下册英语单词闯关  (vanilla JS, 无依赖) */
(function () {
  'use strict';

  var DATA = window.WORDS;
  var BANKS = DATA.banks;
  var KEY = 'eggword.v1';

  // ------------------------------------------------------------------ 工具
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  var shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  // ------------------------------------------------------------------ 存档
  function defaults() {
    return { bank: 'pep2012', name: '珈妮', prog: {}, balance: 0, ledger: [], pending: null, pin: '8888', rate: 1, sfx: true, music: true, wrong: {}, days: {}, badges: {}, flags: {}, goal: null, allBest: {}, reads: {}, family: {}, liked: 0, arcade: {} };
  }
  var S;
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && typeof o === 'object') {
        var d = defaults();
        for (var k in d) if (o[k] === undefined) o[k] = d[k];
        return o;
      }
    } catch (e) {}
    return defaults();
  }
  S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  function bank() {
    for (var i = 0; i < BANKS.length; i++) if (BANKS[i].id === S.bank) return BANKS[i];
    return BANKS[0];
  }
  function unitOf(id) {
    var b = bank();
    for (var i = 0; i < b.units.length; i++) if (b.units[i].id === id) return b.units[i];
    return null;
  }
  function unitName(u) {
    return 'Unit ' + u.no + (u.title ? ' ' + esc(u.title) : (u.theme ? ' · ' + esc(u.theme) : ''));
  }
  function prog(u) {
    var k = S.bank + ':' + u.id;
    if (!S.prog[k]) S.prog[k] = { learned: 0, pass: false, stars: 0, best: 0, rewarded: false };
    return S.prog[k];
  }

  // ------------------------------------------------------------------ 打卡 · 错词 · 成就
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function logDay(words, quizzes) {
    var k = dayKey();
    if (!S.days[k]) S.days[k] = { w: 0, q: 0 };
    S.days[k].w = (S.days[k].w || 0) + (words || 0);
    S.days[k].q = (S.days[k].q || 0) + (quizzes || 0);
    save();
  }
  function todayWords() { var t = S.days[dayKey()]; return t ? (t.w || 0) : 0; }
  function streak() {
    var n = 0, d = new Date();
    if (!S.days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (S.days[dayKey(d)] && n < 400) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function addWrong(uid, w) {
    if (!uid || !w) return;
    var k = S.bank + ':' + uid + ':' + w.id;
    if (!S.wrong[k]) S.wrong[k] = { c: 0, u: uid, w: w.id };
    S.wrong[k].c++;
    save();
  }
  function hitWrong(uid, w) {
    if (!uid || !w) return;
    var k = S.bank + ':' + uid + ':' + w.id;
    if (S.wrong[k]) { S.wrong[k].c--; if (S.wrong[k].c <= 0) delete S.wrong[k]; save(); }
  }
  function wrongList() {
    var out = [];
    Object.keys(S.wrong).forEach(function (k) {
      var seg = k.split(':');
      if (seg[0] !== S.bank) return;
      var rec = S.wrong[k];
      var u = unitOf(rec.u); if (!u) return;
      var w = null;
      u.words.forEach(function (x) { if (x.id === rec.w) w = x; });
      if (w) out.push({ w: w, u: u, c: rec.c });
    });
    out.sort(function (x, y) { return y.c - x.c; });
    return out;
  }
  function wrongCount() { return wrongList().length; }

  var BADGES = [
    { id: 'first_pass', icon: '🏁', name: '第一次通关', desc: '通过任意一个单元' },
    { id: 'perfect', icon: '💯', name: '十全十美', desc: '单元过关 10 题全对' },
    { id: 'streak3', icon: '🔥', name: '连续打卡 3 天', desc: '连续 3 天来学单词' },
    { id: 'all_learn', icon: '📚', name: '全书学完', desc: '整册单词都学一遍' },
    { id: 'stars9', icon: '⭐', name: '九星达人', desc: '累计拿到 9 颗星' },
    { id: 'rich10', icon: '💰', name: '小富翁', desc: '存钱罐攒到 10 元' },
    { id: 'all_pass', icon: '🎯', name: '全能蛋仔', desc: '整册大挑战 20 题过 16' }
  ];
  function checkBadges() {
    var got = [];
    function unlock(id) { if (!S.badges[id]) { S.badges[id] = Date.now(); got.push(id); } }
    var b = bank(), passed = 0, stars = 0, allLearned = true;
    b.units.forEach(function (u) {
      var p = prog(u);
      if (p.pass) passed++;
      stars += p.stars || 0;
      if (p.learned < u.words.length) allLearned = false;
    });
    if (passed > 0) unlock('first_pass');
    if (S.flags && S.flags.perfect) unlock('perfect');
    if (streak() >= 3) unlock('streak3');
    if (allLearned) unlock('all_learn');
    if (stars >= 9) unlock('stars9');
    if ((S.balance || 0) >= 10) unlock('rich10');
    if (S.flags && S.flags.allPass) unlock('all_pass');
    if (got.length) save();
    return got;
  }
  function badgeNames(ids) {
    return ids.map(function (id) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i].icon + ' ' + BADGES[i].name; return ''; }).filter(Boolean);
  }

  // ------------------------------------------------------------------ 读音对比（录自己的读音，和标准对比）
  var REC = { w: null, state: 'idle', url: null, stream: null, chunks: [], err: null, prev: null }
  var mediaRec = null;

  function recOpen(wid) {
    var w = null;
    bank().units.forEach(function (u) { u.words.forEach(function (x) { if (x.id === wid) w = x; }); });
    if (!w) return;
    recStop(true);
    REC = { w: w, state: 'idle', url: null, stream: null, chunks: [], err: null, prev: V };
    V = { name: 'rec', u: V.u, tab: V.tab };
    render();
    speak(w.en);
  }
  function recClose() {
    recStop(true);
    if (REC.url) { try { URL.revokeObjectURL(REC.url); } catch (e) {} }
    V = REC.prev || { name: 'home', u: null, tab: 'learn' };
    REC.state = 'idle'; REC.url = null;
    render();
  }
  function recStop(silent) {
    try { if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop(); } catch (e) {}
    mediaRec = null;
    try { if (REC.stream) REC.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    REC.stream = null;
  }
  function recToggle() {
    if (REC.state === 'recording') { REC.state = 'stopping'; recStop(); render(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      REC.err = '这台设备/浏览器不支持录音（要用 https 打开才行）'; render(); return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      REC.stream = stream;
      var mime = '', cands = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
      for (var i = 0; i < cands.length; i++) if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; }
      var mr;
      try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { REC.err = '录音启动失败：' + (e.message || e); REC.state = 'idle'; render(); return; }
      mediaRec = mr; REC.chunks = [];
      mr.ondataavailable = function (e) { if (e.data && e.data.size) REC.chunks.push(e.data); };
      mr.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (REC.chunks.length) {
          var blob = new Blob(REC.chunks, { type: mime || 'audio/mp4' });
          if (REC.url) { try { URL.revokeObjectURL(REC.url); } catch (e) {} }
          REC.url = URL.createObjectURL(blob);
          REC.state = 'recorded'; REC.err = null;
        } else { REC.state = 'idle'; }
        if (V.name === 'rec') render();
      };
      try { mr.start(); } catch (e) { REC.err = '录音启动失败'; render(); return; }
      REC.state = 'recording'; REC.err = null; render();
    }).catch(function (e) {
      REC.err = (e && e.name === 'NotAllowedError') ? '没拿到麦克风权限：请在浏览器设置里允许使用麦克风' : ('麦克风打不开：' + ((e && e.message) || e));
      REC.state = 'idle'; render();
    });
  }
  function recPlayMine() {
    if (!REC.url) return;
    try { new Audio(REC.url).play(); } catch (e) {}
  }
  function recCompare() {
    if (!REC.url) return;
    speakThen(REC.w.en, function () { setTimeout(recPlayMine, 250); });
  }
  function recRate(kind) {
    if (!REC.w) return;
    S.reads = S.reads || {};
    var k = REC.w.id;
    if (!S.reads[k]) S.reads[k] = { good: 0, bad: 0 };
    S.reads[k][kind === 'good' ? 'good' : 'bad']++;
    save();
    toast(kind === 'good' ? '👍 像！读得真好' : '🤔 再听一遍标准，多练几次就好');
    if (kind === 'good') sfx('ok'); else sfx('tap');
  }

  function viewRec() {
    var w = REC.w; if (!w) return viewHome();
    var recording = REC.state === 'recording';
    var has = !!(REC.url && REC.state === 'recorded');
    var rr = (S.reads || {})[w.id] || { good: 0, bad: 0 };
    return '' +
      '<div class="qmeta"><div class="back" data-act="recClose">←</div>' +
        '<div class="grow b" style="font-size:18px">🎤 读音对比</div>' +
        (rr.good ? '<div class="chip y">👍 ×' + rr.good + '</div>' : '') +
      '</div>' +
      '<div class="wordcard pop">' +
        '<div class="emoji">' + w.emoji + '</div>' +
        '<div class="en">' + esc(w.en) + '</div>' +
        '<div class="ipa">' + esc(w.ipa) + '</div>' +
        '<div class="zh">' + esc(w.zh) + '</div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="small b">① 先听标准读音</div>' +
        '<button class="btn mt8" data-act="recSay">🔊 听标准</button>' +
        '<div class="small b mt16">② 读一遍，录下来</div>' +
        '<button class="btn mt8 ' + (recording ? 'pink' : 'ghost') + '" data-act="recToggle">' +
          (recording ? '⏺ 录音中… 点一下停' : (has ? '🎤 再录一次' : '🎤 开始录音')) + '</button>' +
        '<div class="small b mt16">③ 标准读 → 我的 → 对比</div>' +
        '<div class="row mt8">' +
          '<button class="btn ghost" data-act="recPlay" ' + (has ? '' : 'disabled') + '>▶️ 听我的</button>' +
          '<button class="btn mint" data-act="recCompare" ' + (has ? '' : 'disabled') + '>🔁 对比播放</button>' +
        '</div>' +
        (has ? '<div class="mt16"><div class="small b">④ 像不像？自己评一评</div><div class="row mt8">' +
          '<button class="btn" data-act="recRate" data-arg="good">😀 像！</button>' +
          '<button class="btn ghost" data-act="recRate" data-arg="bad">🤔 再练练</button></div></div>' : '') +
        (REC.err ? '<div class="small mt12" style="color:#ff5d5d">' + esc(REC.err) + '</div>' : '') +
      '</div>' +
      '<div class="center small muted mt12">录音只存在这台手机上，不会上传 · 读的时候离麦克风近一点</div>';
  }

  // ------------------------------------------------------------------ 朗读
  // 两层发音：① 在线真人发音（有道词典音频，清晰自然）② 系统 TTS 兜底（断网也能读）
  var voices = [];
  var hasTTS = ('speechSynthesis' in window);
  function loadVoices() {
    if (!hasTTS) return;
    try { voices = speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); }); } catch (e) { voices = []; }
  }
  loadVoices();
  if (hasTTS) { speechSynthesis.onvoiceschanged = loadVoices; }

  var SAY = { el: null, seq: 0 };
  function sayUrl(text) { return 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&type=2'; }
  function sayEl() {
    if (!SAY.el) {
      try { SAY.el = new Audio(); SAY.el.preload = 'auto'; } catch (e) { SAY.el = null; }
    }
    return SAY.el;
  }
  function ttsSpeak(text, slow, done) {
    if (!hasTTS) { if (done) done(); return; }
    var fin = false;
    function end() { if (fin) return; fin = true; if (done) setTimeout(done, 120); }
    try {
      speechSynthesis.cancel();
      loadVoices();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      u.rate = (slow ? 0.55 : 0.88) * (S.rate || 1);
      u.pitch = 1.05;
      var v = null, i;
      for (i = 0; i < voices.length; i++) if (/en-GB/i.test(voices[i].lang)) { v = voices[i]; break; }
      if (!v) for (i = 0; i < voices.length; i++) if (/en-US/i.test(voices[i].lang)) { v = voices[i]; break; }
      if (!v && voices.length) v = voices[0];
      if (v) u.voice = v;
      u.onend = end; u.onerror = end;
      speechSynthesis.speak(u);
      setTimeout(end, Math.max(1200, text.length * 110 + 900));
    } catch (e) { end(); }
  }
  function stopSay() {
    SAY.seq++;
    try { if (SAY.el) SAY.el.pause(); } catch (e) {}
    try { if (hasTTS) speechSynthesis.cancel(); } catch (e) {}
  }
  // 朗读入口：speak(text[, slow][, cb])
  function speak(text, slow, cb) {
    if (typeof slow === 'function') { cb = slow; slow = false; }
    if (!text) { if (cb) cb(); return; }
    stopSay();
    var seq = SAY.seq, ended = false, fell = false;
    function fin() { if (ended) return; ended = true; if (cb) setTimeout(cb, 120); }
    function fallback() { if (fell || seq !== SAY.seq) return; fell = true; ttsSpeak(text, slow, fin); }
    if (navigator.onLine !== false) {
      var a = sayEl();
      if (a) {
        var started = false;
        a.onplaying = function () { if (seq === SAY.seq) started = true; };
        a.onended = function () { if (seq === SAY.seq) fin(); };
        a.onerror = function () { if (seq !== SAY.seq) return; if (!started) fallback(); else fin(); };
        try {
          a.pause();
          a.src = sayUrl(text);
          try { a.playbackRate = slow ? 0.7 : 1; } catch (e2) {}
          var pr = a.play();
          if (pr && pr.catch) pr.catch(function () { if (!started) fallback(); });
          setTimeout(function () { if (seq === SAY.seq && !started) { try { a.pause(); } catch (e3) {} fallback(); } }, 2500);
          setTimeout(function () { if (seq === SAY.seq) fin(); }, 15000);
          return;
        } catch (e4) {}
      }
    }
    ttsSpeak(text, slow, fin);
  }
  function speakThen(text, cb) { speak(text, false, cb); }
  // iOS 需要一次用户手势来解锁语音 + 音频元素
  document.addEventListener('pointerdown', function unlock() {
    try {
      var a = sayEl();
      if (a) { a.src = 'data:audio/mp4;base64,AAAAGGZ0eXBtcDQyAAAAAG1wNDJpc29t'; try { var p0 = a.play(); if (p0 && p0.catch) p0.catch(function () {}); } catch (e) {} }
    } catch (e) {}
    if (hasTTS) {
      try {
        var u = new SpeechSynthesisUtterance(' ');
        u.volume = 0.01; u.rate = 2;
        speechSynthesis.speak(u);
      } catch (e) {}
    }
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });

  // ------------------------------------------------------------------ 音效 + 游戏音乐（全部 WebAudio 合成，不占流量、离线可用）
  var ac = null;
  function getAC() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    return ac;
  }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  // 通用音符：freq 频率(Hz)，t 起始时刻，dur 时长，type 波形，gain 音量，dest 目标节点，slideTo 滑音终点
  function note(freq, t, dur, type, gain, dest, slideTo) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.18, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || ac.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  var NOISE = null;
  function noiseSrc() {
    if (!NOISE) {
      var n = (ac.sampleRate * 0.5) | 0; NOISE = ac.createBuffer(1, n, ac.sampleRate);
      var d = NOISE.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = ac.createBufferSource(); s.buffer = NOISE; return s;
  }
  // 噪声打击：中心频率 freq、时长 dur、音量 gain；hp=true 用高通（镲片）
  function noise(t, dur, gain, freq, q, dest, hp) {
    var s = noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = hp ? 'highpass' : 'bandpass'; f.frequency.value = freq || 1800; if (q) f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || ac.destination);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function kick(t, g, dest) {
    var o = ac.createOscillator(), gn = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    gn.gain.setValueAtTime(g || 0.5, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(gn); gn.connect(dest || ac.destination); o.start(t); o.stop(t + 0.16);
  }
  function snare(t, g, dest) { noise(t, 0.09, g || 0.2, 1900, 0.8, dest); note(220, t, 0.05, 'triangle', 0.08, dest); }
  function hat(t, g, open, dest) { noise(t, open ? 0.12 : 0.035, g || 0.05, 7500, 0.6, dest, true); }

  function sfx(kind, arg) {
    if (!S.sfx) return;
    try {
      getAC();
      var t = ac.currentTime;
      if (kind === 'ok') { note(880, t, 0.12, 'triangle', 0.16); note(1320, t + 0.08, 0.16, 'triangle', 0.14); }
      else if (kind === 'no') { note(220, t, 0.18, 'sawtooth', 0.1); note(160, t + 0.1, 0.22, 'sawtooth', 0.1); }
      else if (kind === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { note(f, t + i * 0.1, 0.25, 'triangle', 0.16); }); note(1568, t + 0.4, 0.45, 'sine', 0.1); }
      else if (kind === 'tap') { note(660, t, 0.06, 'square', 0.06); }
      else if (kind === 'tick') { note(1046, t, 0.05, 'square', 0.07); }
      // 抓到蛋仔：五声音阶越抓越高 + 气泡“啵” + 星星叮
      else if (kind === 'hit') {
        var sc = [0, 2, 4, 7, 9, 12, 14, 16], k = Math.min(arg || 0, sc.length - 1), f = 523.25 * Math.pow(2, sc[k] / 12);
        noise(t, 0.06, 0.26, 1600, 1.1);
        note(f, t, 0.1, 'triangle', 0.2, null, f * 1.5);
        note(f * 2, t + 0.05, 0.2, 'sine', 0.11);
        note(f * 3, t + 0.11, 0.16, 'sine', 0.06);
      }
      // 点空了：轻轻的“噗”
      else if (kind === 'miss') { note(196, t, 0.07, 'sine', 0.07, null, 130); }
      // 蛋仔探头：小水泡
      else if (kind === 'up') { note(740, t, 0.05, 'sine', 0.045, null, 990); }
    } catch (e) {}
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} }

  // ------------------------------------------------------------------ 抓蛋仔 BGM（蛋仔派对风：欢快蹦跳的合成小曲，130 BPM，8 小节循环）
  var MUS = { on: false, timer: 0, step: 0, next: 0, master: null };
  var BGM_STEP = 60 / 130 / 2;                               // 一个八分音符的时长
  var MUS_ROOTS = [48, 48, 45, 41, 48, 43, 41, 48];          // 和弦根音 C C Am F C G F C
  var MUS_MEL = [
    76, 79, 84, 79, 76, 79, 81, 79,
    76, 79, 84, 79, 76, 74, 72, 0,
    69, 72, 76, 72, 69, 72, 74, 76,
    77, 81, 84, 81, 77, 76, 74, 72,
    76, 79, 84, 79, 76, 79, 81, 79,
    74, 79, 83, 79, 74, 79, 81, 83,
    77, 81, 84, 81, 79, 83, 86, 83,
    84, 79, 76, 72, 76, 79, 84, 0
  ];
  function musStep(s, t) {
    var bar = (s / 8) | 0, k = s % 8, root = MUS_ROOTS[bar], M = MUS.master;
    if (k === 0 || k === 4) kick(t, 0.42, M);
    if (k === 2 || k === 6) snare(t, 0.16, M);
    hat(t, k % 2 ? 0.07 : 0.035, false, M);
    // 贝斯：蹦蹦跳跳
    if (k === 0) note(mtof(root), t, 0.2, 'triangle', 0.3, M);
    if (k === 3) note(mtof(root + 7), t, 0.11, 'triangle', 0.2, M);
    if (k === 4) note(mtof(root), t, 0.18, 'triangle', 0.26, M);
    if (k === 6) note(mtof(root + 12), t, 0.12, 'triangle', 0.2, M);
    // 弱拍和弦“嗒”
    if (k === 1 || k === 5) { [0, 4, 7].forEach(function (iv) { note(mtof(root + 12 + iv), t, 0.08, 'square', 0.028, M); }); }
    // 主旋律：三角波 + 高八度轻声
    var mn = MUS_MEL[s];
    if (mn) { note(mtof(mn), t, 0.19, 'triangle', 0.12, M); note(mtof(mn + 12), t, 0.1, 'sine', 0.035, M); }
    // 循环末尾小过门
    if (s === 62) note(mtof(86), t, 0.08, 'triangle', 0.12, M);
    if (s === 63) { snare(t, 0.2, M); note(mtof(88), t, 0.1, 'triangle', 0.12, M); }
  }
  function musSchedule() {
    if (!MUS.on) return;
    try {
      var now = ac.currentTime;
      while (MUS.next < now + 0.22) {
        musStep(MUS.step, MUS.next);
        MUS.step = (MUS.step + 1) % 64;
        MUS.next += BGM_STEP;
      }
    } catch (e) {}
  }
  function musStart() {
    if (MUS.on || !S.sfx || S.music === false) return;
    try {
      getAC();
      if (!MUS.master) { MUS.master = ac.createGain(); MUS.master.gain.value = 0.0001; MUS.master.connect(ac.destination); }
      MUS.master.gain.cancelScheduledValues(ac.currentTime);
      MUS.master.gain.setValueAtTime(0.0001, ac.currentTime);
      MUS.master.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + 0.35);
      MUS.on = true; MUS.step = 0; MUS.next = ac.currentTime + 0.06;
      MUS.timer = setInterval(musSchedule, 45);
      musSchedule();
    } catch (e) {}
  }
  function musStop() {
    if (!MUS.on) return;
    MUS.on = false;
    if (MUS.timer) { clearInterval(MUS.timer); MUS.timer = 0; }
    try {
      MUS.master.gain.cancelScheduledValues(ac.currentTime);
      MUS.master.gain.setTargetAtTime(0.0001, ac.currentTime, 0.1);
    } catch (e) {}
  }

  // ------------------------------------------------------------------ 提示 / 彩带
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 1900);
  }
  function confetti(n) {
    var colors = ['#ffc93c', '#7c5cff', '#ff7eb6', '#2fd39b', '#ff5d5d'];
    for (var i = 0; i < (n || 40); i++) {
      (function (i) {
        var d = document.createElement('div');
        d.className = 'confetti';
        d.style.left = Math.random() * 100 + 'vw';
        d.style.background = colors[i % colors.length];
        d.style.animationDuration = (1.1 + Math.random() * 1.1) + 's';
        d.style.animationDelay = (Math.random() * 0.35) + 's';
        d.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
        document.body.appendChild(d);
        setTimeout(function () { d.remove(); }, 2600);
      })(i);
    }
  }

  // ------------------------------------------------------------------ 蛋小黑
  var MASCOT_SRC = { happy: 'img/danxiaohei.png', wow: 'img/danxiaohuang.png', sad: 'img/cry.png' };
  function mascot(mood, extra) {
    mood = mood || 'happy';
    var src = MASCOT_SRC[mood] || MASCOT_SRC.happy;
    return '<img class="egg ' + (extra || '') + '" src="' + src + '" alt="蛋仔" draggable="false">';
  }

  // ------------------------------------------------------------------ 哥哥的话（首页那张卡 = 第 6 位鼓励者）
  function broCard(kind, fixed) {
    var gf = fam('hong') || PEOPLE[5];
    var arr = kind === 'pass' ? gf.pass : kind === 'fail' ? gf.fail : gf.say;
    var line = fixed || arr[Math.floor(Date.now() / 86400000) % arr.length];
    return '<div class="card mt12" style="background:#eef7ff;padding:12px 14px">' +
      '<div class="row" style="gap:10px">' +
        '<img class="avatar sm" src="' + gf.img + '" alt="">' +
        '<div class="grow"><div class="small b">' + esc(gf.name) + '</div>' +
        '<div class="small muted">' + esc(line) + '</div></div>' +
      '</div></div>';
  }

  // ------------------------------------------------------------------ 鼓励者（默认 6 只蛋仔；家长模式可一键换成家人）
  var PEOPLE = [
    { id: 'hei', name: '蛋小黑', img: 'img/chars/egg_hei.png',
      say: ['别怕难，蛋小黑陪你一个一个拿下！', '读错了没关系，再大声读一遍。', '我跑得快，但我会等你——慢慢来。', '每天 10 分钟，你就能超过昨天的自己。'],
      pass: ['太棒了！蛋小黑给你竖个大拇指 👍', '这一单元过了，厉害厉害！'],
      fail: ['没关系，蛋小黑陪你再看一遍。', '就差一点点，再来一次就好。'],
      kin: { name: '妈妈', img: 'img/mama.jpg',
        say: ['这一单元的单词不难，妈妈相信你！', '读错了没关系，再大声读一遍。', '妈妈陪你把这个单元拿下！', '每天 10 分钟，你就是最棒的。'],
        pass: ['太棒了！妈妈为你骄傲 🌟', '这一单元过了，妈妈给你点个大大的赞！'],
        fail: ['没关系，妈妈陪你再看一遍。', '就差一点点，再来一次就好。'] } },
    { id: 'huang', name: '蛋小黄', img: 'img/chars/egg_huang.png',
      say: ['冲鸭！这一单元我们一起滚过去！', '读大声一点，我在旁边给你打拍子 🥁', '单词就像滚雪球，越滚越熟！', '今天会 5 个，明天就会 10 个。'],
      pass: ['哇哦！你过啦，蛋小黄开心得转圈圈 🎉', '太厉害了，给你一个大大的拥抱！'],
      fail: ['哎哟差一点点，再来一次肯定行！', '别急，蛋小黄陪你重新来过～'],
      kin: { name: '爷爷', img: 'img/yeye.jpg',
        say: ['单词要一个一个过，急不得。', '谁都是从不会到会的，慢慢来。', '认真读，读出声，记得牢。', '把这一单元拿下，爷爷给你点赞。'],
        pass: ['好！有出息，爷爷给你竖大拇指 👍', '干得漂亮，这一单元过关了！'],
        fail: ['别急，慢慢来，爷爷相信你。', '错了不要紧，记牢就是收获。'] } },
    { id: 'fen', name: '蛋小粉', img: 'img/chars/egg_fen.png',
      say: ['单词要一点一点记，像糖果一颗一颗吃 🍬', '慢慢读，读出声，记得更牢哦。', '这一单元不难的，我陪你。', '你已经很努力了，我看得见。'],
      pass: ['好棒好棒！蛋小粉给你撒糖 🌸', '过关啦，你的努力有回报了！'],
      fail: ['不要难过，我们再来一次就好。', '错一个改一个，慢慢就都会了。'],
      kin: { name: '奶奶', img: 'img/nainai.jpg',
        say: ['乖孙，读得真好听，奶奶爱听。', '慢慢读，奶奶在这儿陪着你。', '背会一个是一个，不着急。', '奶奶给你加油，你肯定行。'],
        pass: ['真棒！奶奶晚上给你做好吃的 🍲', '我的乖孙最厉害了！'],
        fail: ['没事没事，明天再来，奶奶等着你。', '累了就歇会儿，奶奶不催你。'] } },
    { id: 'lan', name: '蛋小蓝', img: 'img/chars/egg_lan.png',
      say: ['深呼吸——我们一个一个词来。', '读错了不要紧，再听一遍，再读一遍。', '把这一单元拿下，蛋小蓝帮你数着。', '安静地学 10 分钟，胜过着急地学 1 小时。'],
      pass: ['稳稳的！这一单元完成得很好 ✅', '做得漂亮，继续稳稳向前。'],
      fail: ['没事，我们回头再理一遍。', '这次当练习，下次一定过。'],
      kin: { name: '姥姥', img: 'img/laolao.jpg',
        say: ['姥姥给你加油，一个一个来。', '读得响一点儿，姥姥听着高兴。', '学习要扎实，这一单元别落下。', '你认真的样子最好看。'],
        pass: ['真棒！姥姥喜欢你这样的劲头 🌺', '过关啦，姥姥给你鼓掌！'],
        fail: ['不要紧，姥姥陪你再学一遍。', '再来一次，姥姥相信你。'] } },
    { id: 'lv', name: '蛋小绿', img: 'img/chars/egg_lv.png',
      say: ['像小草一样，每天长高一点点 🌱', '这一单元就快被你拿下了，加油！', '读一读，背一背，单词就住进脑子里啦。', '别急，慢慢来才最快。'],
      pass: ['绿啦！过关成功，蛋小绿给你鼓掌 👏', '真厉害，明天再接再厉！'],
      fail: ['没关系，种子发芽也要时间，再来一次。', '别泄气，我陪着你。'],
      kin: { name: '姥爷（好朋友的）', img: 'img/laoye.jpg',
        say: ['姥爷听说了，你学得很好，继续加油！', '学习不怕慢，就怕站，你已经在走了。', '每天进步一点点，就是了不起。', '背单词就像走路，一步一个脚印。'],
        pass: ['好孩子，真不简单，姥爷为你高兴 👍', '通关啦，姥爷替你开心！'],
        fail: ['别气馁，姥爷看好你。', '再来一次，你可以的。'] } },
    { id: 'hong', name: '蛋小红', img: 'img/chars/egg_hong.png',
      say: ['这一单元的单词，我们比一比谁记得快！', '加油！冲刺的时候到了 🔥', '别怕错，错了才知道哪里要补。', '每天进步一点点，就往前一大步。'],
      pass: ['漂亮！这一单元拿下，我给你记一分 🏆', '好样的，下一单元继续冲！'],
      fail: ['这次当热身，下一次稳稳过。', '差一点就到了，再来！'],
      kin: { name: '哥哥 珈恒', img: 'img/gege.jpg',
        say: ['这一单元的单词我都未必背得比你熟。', '哥相信你，加油！', '慢慢来，哥陪着你。', '背完这一单元，哥请你喝奶茶 🧋'],
        pass: ['通关啦！这单元我都没你背得熟，厉害 👍', '漂亮，下一单元继续冲！'],
        fail: ['别灰心，错的词哥陪你再看一遍。', '这次当热身，下一次稳过。'] } }
  ];
  function seat(id) {
    for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].id === id) return PEOPLE[i];
    return null;
  }
  // 小朋友头像 / 爸爸头像：默认也是蛋仔，家长模式可换回家人照片
  function kidImg() { return S.kidImg || 'img/chars/egg_huang.png'; }
  function dadImg() { return S.dadImg || 'img/chars/egg_hei.png'; }
  // 取某一位“当前生效”的鼓励者：默认蛋仔；S.family[id].kind === 'family' 时换成家人预设；name/img 可单独覆盖
  function fam(id) {
    var p = seat(id);
    if (!p) return null;
    var o = (S.family || {})[id] || {};
    var base = (o.kind === 'family' && p.kin) ? p.kin : p;
    return { id: p.id, name: o.name || base.name, img: o.img || base.img, say: base.say, pass: base.pass, fail: base.fail, kind: (o.kind === 'family' ? 'family' : 'egg') };
  }
  function unitPerson(u) {
    var bi = 0;
    for (var k = 0; k < BANKS.length; k++) if (BANKS[k].id === S.bank) bi = k;
    return PEOPLE[((u.no - 1) + bi) % PEOPLE.length];
  }
  function personCard(p, kind, fixed) {
    var f = fam(p.id) || p;
    var arr = kind === 'pass' ? f.pass : kind === 'fail' ? f.fail : f.say;
    var line = fixed || arr[Math.floor(Date.now() / 86400000) % arr.length];
    return '<div class="card mt12" style="background:#eef7ff;padding:12px 14px">' +
      '<div class="row" style="gap:10px">' +
        '<img class="avatar sm" src="' + f.img + '" alt="">' +
        '<div class="grow"><div class="small b">' + esc(f.name) + '</div>' +
        '<div class="small muted">' + esc(line) + '</div></div>' +
      '</div></div>';
  }

  // ------------------------------------------------------------------ 奖励小游戏复用组件（数独 / 华容道 / 记忆翻牌）
  var SD = null, SLP = null, MEM = null;
  function arcHead(title, right) {
    return '<div class="qmeta"><div class="back" data-act="closeReward">←</div>' +
      '<div class="grow b">' + title + '</div>' + (right || '') + '</div>';
  }

  // ---- 数独 4×4 ----
  function sdShuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sdGen() {
    var g = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
    function swapR(r1, r2) { for (var c = 0; c < 4; c++) { var t = g[r1 * 4 + c]; g[r1 * 4 + c] = g[r2 * 4 + c]; g[r2 * 4 + c] = t; } }
    function swapC(c1, c2) { for (var r = 0; r < 4; r++) { var t = g[r * 4 + c1]; g[r * 4 + c1] = g[r * 4 + c2]; g[r * 4 + c2] = t; } }
    if (Math.random() < 0.5) { swapR(0, 2); swapR(1, 3); }
    if (Math.random() < 0.5) swapR(0, 1);
    if (Math.random() < 0.5) swapR(2, 3);
    if (Math.random() < 0.5) { swapC(0, 2); swapC(1, 3); }
    if (Math.random() < 0.5) swapC(0, 1);
    if (Math.random() < 0.5) swapC(2, 3);
    var m = sdShuffle([1, 2, 3, 4]);
    return g.map(function (v) { return m[v - 1]; });
  }
  function sdOk(g, i, v) {
    var r = (i / 4) | 0, c = i % 4, k;
    for (k = 0; k < 4; k++) if (g[r * 4 + k] === v || g[k * 4 + c] === v) return false;
    var br = r < 2 ? 0 : 2, bc = c < 2 ? 0 : 2;
    for (var rr = br; rr < br + 2; rr++) for (var cc = bc; cc < bc + 2; cc++) if (g[rr * 4 + cc] === v) return false;
    return true;
  }
  function sdCount(g, limit) {
    var i = g.indexOf(0); if (i < 0) return 1;
    var n = 0;
    for (var v = 1; v <= 4; v++) {
      if (sdOk(g, i, v)) { g[i] = v; n += sdCount(g, limit - n); g[i] = 0; if (n >= limit) break; }
    }
    return n;
  }
  function sdNew(n) {
    var want = n || 6;
    var sol = sdGen(), puz = sol.slice(), removed = 0;
    var idx = sdShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    for (var k = 0; k < idx.length && removed < want; k++) {
      var i = idx[k], old = puz[i];
      puz[i] = 0;
      if (sdCount(puz.slice(), 2) === 1) removed++; else puz[i] = old;
    }
    SD = { sol: sol, init: puz.slice(), g: puz.slice(), fixed: puz.map(function (v) { return v !== 0; }), sel: -1, hints: 0, done: false };
  }
  function sdConf(g) {
    var bad = g.map(function () { return false; });
    for (var i = 0; i < 16; i++) {
      if (!g[i]) continue;
      var ri = (i / 4) | 0, ci = i % 4;
      for (var j = i + 1; j < 16; j++) {
        if (g[j] !== g[i]) continue;
        var rj = (j / 4) | 0, cj = j % 4;
        if (ri === rj || ci === cj || (((ri / 2) | 0) === ((rj / 2) | 0) && ((ci / 2) | 0) === ((cj / 2) | 0))) { bad[i] = true; bad[j] = true; }
      }
    }
    return bad;
  }
  function sdAny() { return sdConf(SD.g).some(function (x) { return x; }); }
  function sdCheck() {
    if (SD.g.indexOf(0) >= 0 || sdAny()) return false;
    SD.done = true;
    S.arcade = S.arcade || {}; S.arcade.sudoku = (S.arcade.sudoku || 0) + 1; save();
    gameWin();
    return true;
  }
  function viewSudoku() {
    if (!SD) sdNew(6);
    var bad = sdConf(SD.g), cells = '', blanks = 0;
    for (var i = 0; i < 16; i++) {
      var r = (i / 4) | 0, c = i % 4, cls = 'sdc';
      if (!SD.g[i]) blanks++;
      if (SD.fixed[i]) cls += ' fix';
      if (i === SD.sel) cls += ' sel';
      if (bad[i]) cls += ' bad';
      if (SD.sel >= 0 && i !== SD.sel) {
        var sr = (SD.sel / 4) | 0, sc = SD.sel % 4;
        if (r === sr || c === sc || (((r / 2) | 0) === ((sr / 2) | 0) && ((c / 2) | 0) === ((sc / 2) | 0))) cls += ' peer';
      }
      cells += '<button class="' + cls + '" data-act="sdCell" data-arg="' + i + '">' + (SD.g[i] || '') + '</button>';
    }
    var keys = '';
    for (var n = 1; n <= 4; n++) keys += '<button class="btn sdk" data-act="sdNum" data-arg="' + n + '">' + n + '</button>';
    return arcHead('🔢 蛋仔数独', '<div class="chip y">剩 ' + blanks + ' 格</div>') +
      '<div class="small muted center" style="margin-bottom:10px">每行、每列、每个 2×2 小格里 1–4 都不能重复</div>' +
      '<div class="sudoku">' + cells + '</div>' +
      (SD.done
        ? '<div class="card center pop mt12" style="background:#e9fff2"><div style="font-size:20px;font-weight:900">🎉 数独完成！</div>' +
          '<div class="small muted mt8">' + (SD.hints ? '用了 ' + SD.hints + ' 次提示' : '一次提示都没用，真棒！') + '</div>' +
          '<button class="btn mint mt12" data-act="sdNew">再来一题</button></div>'
        : '<div class="sdkeys">' + keys + '</div>' +
          '<div class="row mt12" style="gap:8px">' +
            '<button class="btn ghost" style="flex:1;min-width:0;font-size:14px" data-act="sdErase">🧽 擦掉</button>' +
            '<button class="btn ghost" style="flex:1;min-width:0;font-size:14px" data-act="sdHint">💡 提示</button>' +
            '<button class="btn ghost" style="flex:1;min-width:0;font-size:14px" data-act="sdReset">🔄 重来</button>' +
          '</div>' +
          '<div class="center small muted mt8">先点一个空格，再点下面的数字</div>');
  }

  // ---- 华容道 3×3（数字滑块）----
  var SLP_COL = ['#ffd9e8', '#d9ecff', '#dcffe4', '#fff1c4', '#e8dcff', '#ffe0cf', '#d6f7f4', '#f2f2f7'];
  function slpNbrs(i) { var r = (i / 3) | 0, c = i % 3, o = []; if (r > 0) o.push(i - 3); if (r < 2) o.push(i + 3); if (c > 0) o.push(i - 1); if (c < 2) o.push(i + 1); return o; }
  function slpSolved() { for (var i = 0; i < 8; i++) if (SLP.t[i] !== i + 1) return false; return SLP.t[8] === 0; }
  function slpNew(n) {
    var steps = n || 40;
    var t = [1, 2, 3, 4, 5, 6, 7, 8, 0], b = 8, prev = -1;
    for (var k = 0; k < steps; k++) {
      var nb = slpNbrs(b).filter(function (x) { return x !== prev; });
      var nx = nb[Math.floor(Math.random() * nb.length)];
      t[b] = t[nx]; t[nx] = 0; prev = b; b = nx;
    }
    SLP = { t: t, moves: 0, done: false };
    if (slpSolved()) slpNew();
  }
  function viewSlide() {
    if (!SLP) slpNew();
    var cells = '';
    for (var i = 0; i < 9; i++) {
      var v = SLP.t[i];
      cells += v === 0 ? '<div class="slt blank"></div>'
        : '<button class="slt" style="background:' + SLP_COL[v - 1] + '" data-act="slpTap" data-arg="' + i + '">' + v + '</button>';
    }
    return arcHead('🧩 蛋仔华容道', '<div class="chip y">' + SLP.moves + ' 步</div>') +
      '<div class="small muted center" style="margin-bottom:10px">点空格旁边的数字，它就会滑过去<br>目标：1 2 3 ／ 4 5 6 ／ 7 8 ⬜</div>' +
      '<div class="slidep">' + cells + '</div>' +
      (SLP.done
        ? '<div class="card center pop mt12" style="background:#e9fff2"><div style="font-size:20px;font-weight:900">🎉 拼好啦！</div>' +
          '<div class="small muted mt8">一共用了 ' + SLP.moves + ' 步</div><button class="btn mint mt12" data-act="slpNew">再来一次</button></div>'
        : '<div class="row mt12"><button class="btn ghost" style="flex:1" data-act="slpNew">🔀 重新打乱</button></div>');
  }

  // ---- 记忆翻牌 4×4 ----
  var MEM_EMOJI = ['🥚', '🐣', '🌈', '⭐', '🍬', '🎈', '🍭', '🧁', '🦄', '🐠', '🍩', '🎁'];
  function memNew() {
    var arr = MEM_EMOJI.concat(MEM_EMOJI);
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    MEM = { c: arr.map(function (e) { return { e: e, open: false, done: false }; }), flip: [], lock: false, moves: 0, done: false };
  }
  function viewMemory() {
    if (!MEM) memNew();
    var cells = '';
    for (var i = 0; i < MEM.c.length; i++) {
      var c = MEM.c[i];
      cells += '<button class="mc' + (c.done ? ' done' : c.open ? ' open' : '') + '" data-act="memTap" data-arg="' + i + '">' + ((c.open || c.done) ? c.e : '?') + '</button>';
    }
    return arcHead('🃏 记忆翻牌', '<div class="chip y">' + MEM.moves + ' 步</div>') +
      '<div class="small muted center" style="margin-bottom:10px">翻开两张一样的就配对成功，12 对全翻完就赢</div>' +
      '<div class="memg">' + cells + '</div>' +
      (MEM.done
        ? '<div class="card center pop mt12" style="background:#e9fff2"><div style="font-size:20px;font-weight:900">🎉 全部配对成功！</div>' +
          '<div class="small muted mt8">一共用了 ' + MEM.moves + ' 步</div><button class="btn mint mt12" data-act="memNew">再来一局</button></div>'
        : '<div class="row mt12"><button class="btn ghost" style="flex:1" data-act="memNew">🔀 重新开始</button></div>');
  }

  // ------------------------------------------------------------------ 视图状态
  var V = { name: 'home', u: null, tab: 'learn' };
  var G = null;     // 学习 / 答题 / 奖励 的临时状态
  var parentOk = false;
  var pinBuf = '';

  function go(name, arg) {
    V = { name: name, u: arg || V.u, tab: V.tab };
    render();
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ 渲染
  function render() {
    var scr = document.getElementById('screen');
    var tabbar = document.getElementById('tabbar');
    var html = '', showTab = true;
    switch (V.name) {
      case 'home': html = viewHome(); break;
      case 'piggy': html = viewPiggy(); break;
      case 'settings': html = viewSettings(); break;
      case 'unit': html = viewUnit(); showTab = false; break;
      case 'learn': html = viewLearn(); showTab = false; break;
      case 'quiz': html = viewQuiz(); showTab = false; break;
      case 'result': html = viewResult(); showTab = false; break;
      case 'reward': html = viewReward(); showTab = false; break;
      case 'wrong': html = viewWrong(); showTab = false; break;
      case 'badges': html = viewBadges(); showTab = false; break;
      case 'rec': html = viewRec(); showTab = false; break;
      case 'parent': html = viewParent(); showTab = false; break;
      default: html = viewHome();
    }
    scr.innerHTML = html;
    if (!(V.name === 'reward' && RG && RG.state === 'playing')) musStop();
    scr.classList.toggle('notab', !showTab);
    tabbar.classList.toggle('hidden', !showTab);
    if (showTab) tabbar.innerHTML = '<div class="inner">' +
      tabItem('home', '🏠', '学习') + tabItem('piggy', '💰', '存钱罐') + tabItem('settings', '⚙️', '设置') + '</div>';
    if (V.name === 'settings') renderLikes();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) musStop(); });
  function tabItem(id, ic, label) {
    return '<button class="tab ' + (V.name === id ? 'on' : '') + '" data-act="go" data-arg="' + id + '">' +
      '<span class="ic">' + ic + '</span>' + label + '</button>';
  }

  // ------------------------------------------------------------------ 首页
  function viewHome() {
    var b = bank();
    var doneCount = 0, totalStars = 0;
    b.units.forEach(function (u) { var p = prog(u); if (p.pass) doneCount++; totalStars += p.stars || 0; });
    return '' +
      '<div class="hero">' +
        '<img class="avatar" src="' + kidImg() + '" alt="">' +
        '<div class="grow">' +
          '<h1>蛋仔单词</h1>' +
          '<div class="small muted">' + esc(b.tag) + ' · ' + esc(b.name.replace('人教版初中英语 · ', '').replace('人教PEP 六年级下册', '六年级下册')) + '</div>' +
        '</div>' +
        '<div class="chip y" data-act="go" data-arg="piggy">💰 ¥' + S.balance + '</div>' +
      '</div>' +
      '<div class="card" style="background:#fff6cc">' +
        '<div class="row">' +
          '<div style="width:74px;flex:none">' + mascot('happy', 'bob') + '</div>' +
          '<div class="grow">' +
            '<div class="b" style="font-size:17px">Hi，' + esc(S.name || '珈妮') + '！今天我陪你背单词！</div>' +
            '<div class="small muted mt8">已通关 <b>' + doneCount + '/' + b.units.length + '</b> 个单元 · 星星 <b>' + totalStars + '</b> ⭐</div>' +
            '<div class="small muted mt8">🔥 连续打卡 <b>' + streak() + '</b> 天 · 今日 <b>' + todayWords() + '</b> 词</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      broCard('home') +
      '<div class="duo mt12">' +
        '<div class="mini" data-act="openWrong"><span class="ic">🔁</span><div><div class="tt">错词本</div><div class="ss">' + wrongCount() + ' 个词待复习</div></div></div>' +
        '<div class="mini" data-act="openBadges"><span class="ic">🏅</span><div><div class="tt">成就</div><div class="ss">' + Object.keys(S.badges).length + '/' + BADGES.length + ' 已解锁</div></div></div>' +
      '</div>' +
      '<div class="mini mt12" data-act="startAll">' +
        '<span class="ic">🎯</span>' +
        '<div class="grow"><div class="tt">整册大挑战 · 20 题</div>' +
        '<div class="ss">整册单词混着考 · 最高 ' + ((S.allBest || {})[S.bank] || 0) + ' / 20</div></div>' +
        '<span style="font-size:20px">›</span>' +
      '</div>' +
      '<div class="units">' + b.units.map(unitCard).join('') + '</div>' +
      '<div class="center small muted mt16">学 → 练 → 过关 → 领 5 元零花钱 🎁</div>';
  }

  function unitCard(u) {
    var p = prog(u);
    var n = u.words.length;
    var pct = Math.round((p.learned / n) * 100);
    var stars = p.pass ? ('⭐'.repeat(p.stars) + '☆'.repeat(3 - p.stars)) : '';
    return '<div class="unit ' + (p.pass ? 'done' : '') + '" data-act="openUnit" data-arg="' + u.id + '">' +
      (p.rewarded ? '<div class="badge">已领奖励</div>' : '') +
      '<div class="no">' + u.no + '</div>' +
      '<div class="grow">' +
        '<div class="tt">' + unitName(u) + '</div>' +
        '<div class="tm">' + (u.title && u.theme ? (esc(u.theme) + ' · ') : '') + n + ' 词</div>' +
        '<div class="prog"><div class="bar"><i style="width:' + pct + '%"></i></div>' +
          '<span class="small b">' + p.learned + '/' + n + '</span>' +
          '<span class="stars">' + stars + '</span></div>' +
      '</div>' +
      '</div>';
  }

  // ------------------------------------------------------------------ 单元页
  function viewUnit() {
    var u = unitOf(V.u); if (!u) return viewHome();
    var p = prog(u);
    var body = '';
    if (V.tab === 'learn') body = unitLearnTab(u, p);
    else if (V.tab === 'play') body = unitPlayTab(u);
    else body = unitTestTab(u, p);
    return '' +
      '<div class="row" style="margin-bottom:12px">' +
        '<div class="back" data-act="go" data-arg="home">←</div>' +
        '<div class="grow"><div class="b" style="font-size:18px">' + unitName(u) + '</div>' +
        '<div class="small muted">' + ((u.title && u.theme) ? esc(u.theme) : (u.words.length + ' 个单词')) + '</div></div>' +
      '</div>' +
      personCard(unitPerson(u), 'say') +
      '<div class="seg mt12">' +
        segBtn('learn', '📖 学单词', 'learn') + segBtn('play', '🎮 练一练', 'play') + segBtn('test', '🏆 过关', 'test') +
      '</div>' +
      '<div class="mt16">' + body + '</div>';
  }
  function segBtn(tab, label, cur) {
    return '<button class="' + (tab === cur ? 'on' : '') + '" data-act="setTab" data-arg="' + tab + '">' + label + '</button>';
  }

  function unitLearnTab(u, p) {
    var pct = Math.round((p.learned / u.words.length) * 100);
    return '' +
      '<div class="card">' +
        '<div class="between"><div><div class="b">学习进度</div>' +
        '<div class="small muted">已经学了 ' + p.learned + ' / ' + u.words.length + ' 个词</div></div>' +
        '<div class="chip y">' + pct + '%</div></div>' +
        '<div class="bar mt12"><i style="width:' + pct + '%"></i></div>' +
        '<button class="btn mt16" data-act="startLearn">▶ 开始卡片学习</button>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">📋 本单元单词表</div>' +
        '<div class="small muted">点一下就能听读音</div>' +
        '<div class="mt12">' + u.words.map(function (w) {
          return '<div class="led" style="margin-bottom:8px" data-act="say" data-arg="' + esc(w.en) + '">' +
            '<span style="font-size:22px">' + w.emoji + '</span>' +
            '<span class="grow"><b>' + esc(w.en) + '</b>' + (w.ipa ? ' <span class="small muted">' + esc(w.ipa) + '</span>' : '') + '<br><span class="small muted">' + esc(w.zh) + '</span></span>' +
            '<span style="font-size:18px;margin-right:10px" data-act="recWord" data-arg="' + esc(w.id) + '">🎤</span>' +
            '<span style="font-size:18px">🔊</span></div>';
        }).join('') + '</div>' +
      '</div>';
  }

  function unitPlayTab(u) {
    return '' +
      '<div class="card">' +
        '<div class="b">🎮 三个小游戏，边玩边记</div>' +
        '<div class="small muted mt8">每局 8 道题，答错会告诉你正确答案。</div>' +
      '</div>' +
      '<div class="units mt12">' +
        playCard('listen', '🎧', '听音选词', '听读音，选出你听到的单词', '#ffe9f5') +
        playCard('zh2en', '🀄', '中文选英文', '看中文，选出对应的英文', '#e9f6ff') +
        playCard('spell', '⌨️', '拼写高手', '把打乱的字母/单词拼回正确顺序', '#f0ffe9') +
      '</div>';
  }
  function playCard(mode, ic, title, desc, bg) {
    return '<div class="unit" style="background:' + bg + '" data-act="startPlay" data-arg="' + mode + '">' +
      '<div class="no" style="background:#fff">' + ic + '</div>' +
      '<div class="grow"><div class="tt">' + title + '</div><div class="tm">' + desc + '</div></div>' +
      '<div style="font-size:20px">▶</div></div>';
  }

  function unitTestTab(u, p) {
    var locked = p.learned < Math.ceil(u.words.length * 0.5);
    return '' +
      '<div class="card">' +
        '<div class="row"><div style="width:62px;flex:none">' + mascot(p.pass ? 'happy' : 'happy', 'bob') + '</div>' +
        '<div class="grow"><div class="b">单元过关测试</div>' +
        '<div class="small muted">10 道题，答对 8 题就通关！</div></div></div>' +
        '<div class="mt12 small">' +
          '<div>🎧 听音选词　🀄 中英互选　⌨️ 拼写</div>' +
          '<div class="mt8 muted">通关奖励：🎲 随机小游戏 → 5 元零花钱券</div>' +
        '</div>' +
        (p.pass ? '<div class="chip y mt12">已通关 · 最好成绩 ' + p.best + '/10 ' + '⭐'.repeat(p.stars) + '</div>' : '') +
        (locked ? '<div class="chip mt12">先把单词学一半再来哦（' + p.learned + '/' + u.words.length + '）</div>' : '') +
        '<button class="btn purple mt16" data-act="startQuiz" ' + (locked ? 'disabled' : '') + '>' +
          (p.pass ? '再考一次' : '开始过关 →') + '</button>' +
        (p.pass ? '<button class="btn pink mt12" data-act="openReward">🎁 去领 5 元奖励</button>' : '') +
      '</div>';
  }

  // ------------------------------------------------------------------ 卡片学习
  function startLearn() {
    G = { i: 0 };
    V.name = 'learn';
    render();
    autoSay();
  }
  function viewLearn() {
    var u = unitOf(V.u); var w = u.words[G.i];
    var p = prog(u);
    if (G.i + 1 > p.learned) { p.learned = G.i + 1; save(); }
    var isLast = G.i === u.words.length - 1;
    return '' +
      '<div class="qmeta">' +
        '<div class="back" data-act="setTab" data-arg="learn">←</div>' +
        '<div class="grow"><div class="bar"><i style="width:' + Math.round((G.i + 1) / u.words.length * 100) + '%"></i></div></div>' +
        '<div class="chip">' + (G.i + 1) + '/' + u.words.length + '</div>' +
      '</div>' +
      '<div class="wordcard pop">' +
        '<div class="emoji">' + w.emoji + '</div>' +
        '<div class="en">' + esc(w.en) + '</div>' +
        '<div class="ipa">' + esc(w.ipa) + '</div>' +
        '<div class="zh">' + esc(w.zh) + '</div>' +
        (w.eg ? '<div class="eg"><div>' + esc(w.eg) + '</div><div class="small muted mt8">' + esc(w.egzh) + '</div></div>' : '') +
        '<div class="speak">' +
          '<button class="btn" data-act="say" data-arg="' + esc(w.en) + '">🔊 听一听</button>' +
          '<button class="btn ghost" data-act="saySlow" data-arg="' + esc(w.en) + '">🐢 慢速</button>' +
          '<button class="btn ghost" data-act="recWord" data-arg="' + esc(w.id) + '">🎤 跟读</button>' +
        '</div>' +
      '</div>' +
      '<div class="row mt16">' +
        '<button class="btn ghost" data-act="prevWord" ' + (G.i === 0 ? 'disabled' : '') + '>← 上一个</button>' +
        (isLast
          ? '<button class="btn mint" data-act="finishLearn">学完啦 🎉</button>'
          : '<button class="btn" data-act="nextWord">下一个 →</button>') +
      '</div>' +
      '<div class="center small muted mt12">跟着读一遍，再点「下一个」</div>';
  }
  function autoSay() {
    var u = unitOf(V.u);
    if (!u || !G) return;
    var w = u.words[G.i];
    setTimeout(function () { speak(w.en); }, 160);
  }

  // ------------------------------------------------------------------ 出题
  function buildQ(w, kind, u) {
    var others = u.words.filter(function (x) { return x.id !== w.id; });
    var dist = shuffle(others).slice(0, 3);
    if (kind === 'listen') {
      return { kind: 'listen', w: w, options: shuffle([w.en].concat(dist.map(function (x) { return x.en; }))), ans: w.en, field: 'en' };
    }
    if (kind === 'zh2en') {
      return { kind: 'zh2en', w: w, options: shuffle([w.en].concat(dist.map(function (x) { return x.en; }))), ans: w.en, field: 'en' };
    }
    if (kind === 'en2zh') {
      var zh = [w.zh];
      dist.forEach(function (x) { if (zh.indexOf(x.zh) < 0) zh.push(x.zh); });
      return { kind: 'en2zh', w: w, options: shuffle(zh), ans: w.zh, field: 'zh' };
    }
    // spell
    var isWords = /\s/.test(w.en.trim());
    var tokens;
    if (isWords) {
      tokens = w.en.trim().split(/\s+/).map(function (s) { return s.toLowerCase(); });
    } else {
      tokens = w.en.toLowerCase().replace(/[^a-z]/g, '').split('');
    }
    return {
      kind: 'spell', w: w, tokens: shuffle(tokens),
      ansTokens: isWords ? w.en.trim().split(/\s+/).map(function (s) { return s.toLowerCase(); }) : w.en.toLowerCase().replace(/[^a-z]/g, '').split(''),
      mode: isWords ? 'words' : 'letters',
      built: []
    };
  }

  function makeQs(u, n, kinds) {
    var pool = shuffle(u.words);
    var qs = [];
    function one(w) { var q = buildQ(w, pick(kinds), u); q.uid = u.id; return q; }
    for (var i = 0; i < pool.length && qs.length < n; i++) qs.push(one(pool[i]));
    while (qs.length < n && pool.length) qs.push(one(pick(pool)));
    return qs.slice(0, n);
  }

  function startWrongQuiz() {
    var list = wrongList();
    if (!list.length) { toast('错词本是空的，去练一练就有了'); return; }
    var kinds = ['zh2en', 'en2zh', 'listen', 'spell'];
    var pool = shuffle(list), qs = [];
    for (var i = 0; i < 8; i++) {
      var it = pool[i % pool.length];
      var q = buildQ(it.w, pick(kinds), it.u);
      q.uid = it.u.id;
      qs.push(q);
    }
    G = { unit: bank().units[0], mode: 'wrong', qs: qs, i: 0, correct: 0, wrong: [], state: 'ask', picked: null, fb: null };
    V.name = 'quiz';
    render();
    if (qs[0].kind === 'listen') setTimeout(function () { speak(qs[0].w.en); }, 250);
  }
  function startAllQuiz() {
    var b = bank(), pool = [];
    b.units.forEach(function (u) { u.words.forEach(function (w) { pool.push({ w: w, u: u }); }); });
    pool = shuffle(pool);
    var kinds = ['listen', 'zh2en', 'en2zh', 'spell'], qs = [], n = Math.min(20, pool.length);
    for (var i = 0; i < n; i++) {
      var q = buildQ(pool[i].w, pick(kinds), pool[i].u);
      q.uid = pool[i].u.id; qs.push(q);
    }
    G = { unit: { id: 'all', no: 0, title: '', theme: '', words: [] }, mode: 'all', qs: qs, i: 0, correct: 0, wrong: [], state: 'ask', picked: null, fb: null };
    V.name = 'quiz';
    render();
    if (qs[0].kind === 'listen') setTimeout(function () { speak(qs[0].w.en); }, 250);
  }
  function startQuiz(mode) {
    var u = unitOf(V.u);
    var n = mode === 'quiz' ? 10 : 8;
    var kinds = mode === 'quiz' ? ['listen', 'zh2en', 'en2zh', 'spell']
      : mode === 'listen' ? ['listen']
      : mode === 'zh2en' ? ['zh2en']
      : ['spell'];
    G = { unit: u, mode: mode, qs: makeQs(u, n, kinds), i: 0, correct: 0, wrong: [], state: 'ask', picked: null, fb: null };
    V.name = 'quiz';
    render();
    if (G.qs[0].kind === 'listen') setTimeout(function () { speak(G.qs[0].w.en); }, 250);
  }

  function viewQuiz() {
    var q = G.qs[G.i];
    var head = '' +
      '<div class="qmeta">' +
        '<div class="back" data-act="quizExit">←</div>' +
        '<div class="grow"><div class="bar"><i style="width:' + Math.round(G.i / G.qs.length * 100) + '%"></i></div></div>' +
        '<div class="chip">' + (G.i + 1) + '/' + G.qs.length + '</div>' +
      '</div>';

    var card = '', opts = '';

    if (q.kind === 'spell') {
      var slots = '';
      for (var s = 0; s < q.tokens.length; s++) {
        if (s < q.built.length) {
          slots += '<div class="slot" data-act="unbuild" data-arg="' + s + '">' + esc(q.tokens[q.built[s]]) + '</div>';
        } else {
          slots += '<div class="slot empty">' + (q.mode === 'letters' ? '_' : '___') + '</div>';
        }
      }
      var chips = q.tokens.map(function (t, i) {
        var used = q.built.indexOf(i) >= 0;
        return '<button class="chip-l ' + (used ? 'used' : '') + '" data-act="build" data-arg="' + i + '">' + esc(t) + '</button>';
      }).join('');
      card = '<div class="qcard">' +
        '<div class="qtitle">拼出这个单词</div>' +
        '<div class="qmain" style="font-size:24px">' + q.w.emoji + ' ' + esc(q.w.zh) + '</div>' +
        '<div class="mt12"><button class="btn sm" data-act="say" data-arg="' + esc(q.w.en) + '">🔊 再听一次</button></div>' +
        '</div>' +
        '<div class="slots">' + slots + '</div>' +
        '<div class="chips">' + chips + '</div>' +
        '<button class="btn purple mt16" data-act="checkSpell" ' + (q.built.length === q.tokens.length ? '' : 'disabled') + '>确定 ✓</button>';
      return head + card + (G.state === 'feedback' ? feedbackHtml() : '');
    }

    if (q.kind === 'listen') {
      card = '<div class="qcard">' +
        '<div class="qtitle">听一听，选出你听到的单词</div>' +
        '<div class="mt12"><button class="btn" style="min-height:74px;font-size:28px" data-act="say" data-arg="' + esc(q.w.en) + '">🔊</button></div>' +
        '<div class="small muted mt8">听不清？多点几下，或者用 🐢 慢速</div>' +
        '<div class="mt8"><button class="btn sm ghost" data-act="saySlow" data-arg="' + esc(q.w.en) + '">🐢 慢速</button></div>' +
        '</div>';
    } else if (q.kind === 'zh2en') {
      card = '<div class="qcard">' +
        '<div class="qtitle">选出正确的英文</div>' +
        '<div class="qzh">' + esc(q.w.zh) + '</div>' +
        '</div>';
    } else {
      card = '<div class="qcard">' +
        '<div class="qtitle">选出正确的中文意思</div>' +
        '<div class="qmain">' + q.w.emoji + ' ' + esc(q.w.en) + '</div>' +
        '<div class="ipa" style="color:#7c5cff;font-weight:700">' + esc(q.w.ipa) + '</div>' +
        '<div class="mt8"><button class="btn sm" data-act="say" data-arg="' + esc(q.w.en) + '">🔊 听读音</button></div>' +
        '</div>';
    }

    opts = '<div class="opts">' + q.options.map(function (o, i) {
      var cls = 'opt';
      if (G.state === 'feedback') {
        if (o === q.ans) cls += ' right';
        else if (i === G.picked) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-act="answer" data-arg="' + i + '">' +
        '<span class="k">' + 'ABCD'[i] + '</span><span class="grow">' + esc(o) + '</span></button>';
    }).join('') + '</div>';

    return head + card + opts + (G.state === 'feedback' ? feedbackHtml() : '');
  }

  function feedbackHtml() {
    if (G.fb === 'ok') return '<div class="center mt16"><span class="chip" style="background:#d9fbee">✅ 太棒了！</span></div>';
    var q = G.qs[G.i];
    return '<div class="center mt16"><span class="chip" style="background:#ffe3e3">❌ 正确答案：' + esc(q.w.en) + ' · ' + esc(q.w.zh) + '</span></div>';
  }

  // ------------------------------------------------------------------ 答题交互
  function answer(idx) {
    if (G.state !== 'ask') return;
    var q = G.qs[G.i];
    var chosen = q.options[idx];
    G.picked = idx;
    G.state = 'feedback';
    if (chosen === q.ans) {
      G.correct++; G.fb = 'ok'; sfx('ok'); buzz();
      hitWrong(q.uid, q.w);
      speak(q.w.en);
    } else {
      G.fb = 'no'; sfx('no'); G.wrong.push(q.w.en);
      addWrong(q.uid, q.w);
    }
    render();
    setTimeout(nextQuestion, 1100);
  }
  function checkSpell() {
    if (G.state !== 'ask') return;
    var q = G.qs[G.i];
    if (q.built.length !== q.tokens.length) return;
    var got = q.built.map(function (i) { return q.tokens[i]; }).join(q.mode === 'letters' ? '' : ' ');
    var want = q.ansTokens.join(q.mode === 'letters' ? '' : ' ');
    G.state = 'feedback';
    if (got === want) {
      G.correct++; G.fb = 'ok'; sfx('ok'); buzz(); hitWrong(q.uid, q.w); speak(q.w.en);
    } else {
      G.fb = 'no'; sfx('no'); G.wrong.push(q.w.en); addWrong(q.uid, q.w); speak(q.w.en);
    }
    render();
    setTimeout(nextQuestion, 1200);
  }
  function nextQuestion() {
    if (G.i + 1 >= G.qs.length) { finishQuiz(); return; }
    G.i++; G.state = 'ask'; G.picked = null; G.fb = null;
    var q = G.qs[G.i];
    if (q.kind === 'spell') q.built = [];
    render();
    if (q.kind === 'listen') setTimeout(function () { speak(q.w.en); }, 250);
  }

  function finishQuiz() {
    var u = G.unit, p = prog(u);
    var total = G.qs.length, n = G.correct;
    var passed = (G.mode === 'quiz' || G.mode === 'all') && n >= Math.ceil(total * 0.8);
    var stars = n === total ? 3 : n >= total - 1 ? 2 : n >= Math.ceil(total * 0.8) ? 1 : 0;
    if (G.mode === 'quiz') {
      if (n > p.best) p.best = n;
      if (passed) { p.pass = true; if (stars > p.stars) p.stars = stars; }
      save();
    }
    if (G.mode === 'all') {
      S.allBest = S.allBest || {};
      if (n > (S.allBest[S.bank] || 0)) S.allBest[S.bank] = n;
      if (passed) S.flags.allPass = 1;
      save();
    }
    if (G.mode === 'quiz' && n === total) S.flags.perfect = 1;
    logDay(0, 1);
    var dk = dayKey();
    S.days[dk].t = (S.days[dk].t || 0) + total;
    S.days[dk].c = (S.days[dk].c || 0) + n;
    var nb = checkBadges();
    G.res = { total: total, n: n, passed: passed, stars: stars, mode: G.mode };
    G.newBadges = nb;
    V.name = 'result';
    render();
    if (passed) { sfx('win'); confetti(60); }
    else if (G.mode === 'quiz') sfx('no');
    if (nb.length) toast('🏅 解锁成就：' + badgeNames(nb).join('、'));
  }

  function viewResult() {
    var r = G.res, u = G.unit;
    var isQuiz = r.mode === 'quiz';
    var isWrong = r.mode === 'wrong';
    var isAll = r.mode === 'all';
    var who = esc(S.name || '珈妮');
    var title = isQuiz ? (r.passed ? who + '，通关成功！' : '再练一练吧')
      : isAll ? (r.passed ? '🏆 整册大挑战通过！' : who + '，再挑战一次吧')
      : (isWrong ? who + '，错词复习完成！' : who + '，练习完成！');
    var mood = (isQuiz || isAll) ? (r.passed ? (r.n === r.total ? 'wow' : 'happy') : 'sad') : (r.n === r.total ? 'wow' : 'happy');
    var starsHtml = (isQuiz || isAll) ? '<div class="bigstars">' + '⭐'.repeat(r.stars) + '☆'.repeat(3 - r.stars) + '</div>' : '';
    if (r.mode === 'learn') {
      return '<div class="card center pop" style="padding:24px 18px">' +
        '<div style="width:110px;margin:0 auto">' + mascot('wow', 'bob') + '</div>' +
        '<div style="font-size:22px;font-weight:900;margin-top:6px">' + who + '，学完啦！</div>' +
        '<div class="small muted mt8">Unit ' + u.no + ' 的 ' + r.total + ' 个单词都过了一遍</div>' +
        '<div class="chip y mt12">现在去「练一练」，然后过关拿奖励 🎁</div>' +
        '</div>' +
        '<div class="mt16"><button class="btn" data-act="backUnit">返回 Unit ' + u.no + '</button>' +
        '<div class="mt12"></div><button class="btn ghost" data-act="go" data-arg="home">回首页</button></div>';
    }
    return '' +
      '<div class="card center pop" style="padding:24px 18px">' +
        '<div style="width:110px;margin:0 auto">' + mascot(mood, r.passed ? 'bob' : '') + '</div>' +
        '<div style="font-size:22px;font-weight:900;margin-top:6px">' + title + '</div>' +
        '<div class="score" style="margin-top:10px">' + r.n + '<span style="font-size:22px;color:#7b7b8c">/' + r.total + '</span></div>' +
        '<div class="small muted">答对 ' + r.n + ' 题' + (r.n < r.total ? '，错 ' + (r.total - r.n) + ' 题' : '，全对！') + '</div>' +
        starsHtml +
        (isQuiz && !r.passed ? '<div class="chip mt8">答对 8 题以上才能通关哦</div>' : '') +
        (isQuiz && r.passed ? '<div class="chip y mt8">Unit ' + u.no + ' 通关！可以领奖励啦 🎁</div>' : '') +
        (isAll ? '<div class="chip mt8">' + (r.passed ? '整册大挑战通过！' : '答对 16 题以上就通过') + ' · 最高分 ' + ((S.allBest || {})[S.bank] || 0) + '/' + r.total + '</div>' : '') +
      '</div>' +
      (isQuiz && r.passed ? '<div class="card mt12" style="background:#e8f4ff">' +
        '<div class="dadrow">' +
          '<div class="dadwrap"><img class="dadavatar" src="' + dadImg() + '" alt="爸爸"><span class="thumb">👍</span></div>' +
          '<div class="grow">' +
            '<div class="b" style="font-size:17px">爸爸给你竖个大拇指！</div>' +
            '<div class="small muted mt8">' + who + ' 真厉害，Unit ' + u.no + ' 通关啦 🎉</div>' +
          '</div>' +
        '</div>' +
      '</div>' : '') +
      (isQuiz ? personCard(unitPerson(u), r.passed ? 'pass' : 'fail') : '') +
      (G.newBadges && G.newBadges.length ? '<div class="card mt12" style="background:#fff6cc"><div class="b">🏅 解锁成就</div><div class="mt8">' +
        badgeNames(G.newBadges).map(function (t) { return '<span class="chip" style="margin:0 6px 6px 0">' + esc(t) + '</span>'; }).join('') + '</div></div>' : '') +
      (G.wrong && G.wrong.length ? '<div class="card mt12"><div class="b">📌 这些词再记一下</div><div class="mt8">' +
        G.wrong.map(function (w) { return '<div class="led" style="margin-bottom:8px" data-act="say" data-arg="' + esc(w) + '"><span class="grow"><b>' + esc(w) + '</b></span><span>🔊</span></div>'; }).join('') +
        '</div></div>' : '') +
      '<div class="mt16">' +
        (isQuiz && r.passed ? '<button class="btn pink" data-act="openReward">🎁 去闯关领 5 元</button><div class="mt12"></div>' : '') +
        '<button class="btn" data-act="retryQuiz">🔁 再来一次</button>' +
        '<div class="mt12"></div>' +
        (isAll ? '<button class="btn ghost" data-act="go" data-arg="home">回首页</button>'
               : '<button class="btn ghost" data-act="backUnit">返回 Unit ' + u.no + '</button>') +
      '</div>';
  }

  // ------------------------------------------------------------------ 通关奖励 · 随机小游戏（赢了才能拿到 5 元券）
  var RG = null;
  var RG_GAMES = ['whack', 'sudoku', 'slide', 'memory', 'odd', 'math'];
  var RG_META = {
    whack: { ic: '🎯', name: '抓蛋仔', how: '15 秒内点中 7 只蛋小黑' },
    sudoku: { ic: '🔢', name: '蛋仔数独', how: '把 4×4 数独的 6 个空格填完' },
    slide: { ic: '🧩', name: '蛋仔华容道', how: '点空格旁边的数字，把 1–8 排好' },
    memory: { ic: '🃏', name: '记忆翻牌', how: '翻开全部 12 对蛋仔' },
    odd: { ic: '🔍', name: '找不同', how: '6 关里找出不一样的那只蛋仔（4×4）' },
    math: { ic: '⚡', name: '蛋仔速算', how: '8 道加减乘除，每题 12 秒' }
  };
  function openReward() {
    var u = unitOf(V.u);
    G = { unit: u };
    RG = null;
    V.name = 'reward';
    render();
  }
  // 各小游戏通关时调用：在奖励流程里就判定赢；否则只播音效
  function gameWin() {
    if (V.name === 'reward' && RG && RG.state === 'playing') { rewardWin(); return; }
    sfx('win'); confetti(40);
  }
  function rewardWin() {
    clearInterval(rewardTimer); rewardTimer = null; clearInterval(mathTimer); mathTimer = null;
    if (RG && RG.state === 'playing') { RG.state = 'done'; RG.won = true; musStop(); sfx('win'); confetti(50); render(); }
  }
  function rewardLose() {
    clearInterval(rewardTimer); rewardTimer = null; clearInterval(mathTimer); mathTimer = null;
    if (RG && RG.state === 'playing') { RG.state = 'done'; RG.won = false; musStop(); sfx('no'); render(); }
  }
  function viewReward() {
    var u = G.unit, p = prog(u);
    if (RG && RG.state === 'playing') {
      if (RG.game === 'whack') return viewWhack();
      if (RG.game === 'sudoku') return viewSudoku();
      if (RG.game === 'slide') return viewSlide();
      if (RG.game === 'memory') return viewMemory();
      if (RG.game === 'odd') return viewOdd();
      if (RG.game === 'math') return viewMath();
    }
    if (RG && RG.state === 'done') {
      if (RG.won) {
        var already = p.rewarded || (S.pending && S.pending.unitId === u.id);
        var big = RG.game === 'whack' ? ('抓到 ' + RG.caught + ' 只蛋仔！') : (RG_META[RG.game].ic + ' ' + RG_META[RG.game].name + ' 通关！');
        return '<div class="card center pop" style="padding:24px 18px">' +
          '<div style="width:110px;margin:0 auto">' + mascot('wow', 'bob') + '</div>' +
          '<div style="font-size:22px;font-weight:900">' + big + '</div>' +
          '<div class="small muted mt8">你赢得了 5 元零花钱券 🎟️</div>' +
          (already ? '' : '<div class="row mt12" style="justify-content:center;gap:8px"><img class="avatar sm" src="' + dadImg() + '" alt=""><span class="small b">拿去给爸爸看看 →</span></div>') +
          (already
            ? '<div class="chip mt16" data-act="go" data-arg="piggy">' + (p.rewarded ? '这个单元的奖励已经领过啦 → 看存钱罐' : '已经向爸爸发出请求啦 → 看存钱罐') + '</div>'
            : '<button class="btn pink mt16" data-act="askMoney">向爸爸要 5 元 💰</button>') +
          '<button class="btn ghost mt12" data-act="closeReward">返回</button>' +
          '</div>';
      }
      var lost = RG.game === 'whack'
        ? ('抓到 ' + RG.caught + ' 只，还差 ' + Math.max(0, WHACK_NEED - RG.caught) + ' 只')
        : (RG.game === 'math' ? '⏰ 时间到！' : (RG_META[RG.game].ic + ' ' + RG_META[RG.game].name + ' 没完成'));
      return '<div class="card center pop" style="padding:24px 18px">' +
        '<div style="width:110px;margin:0 auto">' + mascot('sad') + '</div>' +
        '<div style="font-size:20px;font-weight:900">' + lost + '</div>' +
        '<div class="small muted mt8">' + (RG.game === 'whack' ? '手快一点，蛋小黑就跑掉啦！' : (RG.game === 'math' ? '算得再快一点，每题只有 12 秒哦' : '再来一次就好，这回一定行！')) + '</div>' +
        '<button class="btn mt16" data-act="playReward">🎲 再抽一个玩</button>' +
        '<button class="btn ghost mt12" data-act="closeReward">返回</button>' +
        '</div>';
    }
    // 开始前：介绍 + 六种小游戏一览
    return '<div class="qmeta"><div class="back" data-act="closeReward">←</div>' +
      '<div class="grow b">奖励小游戏</div><div class="chip y">Unit ' + u.no + '</div></div>' +
      '<div class="card center" style="padding:22px 16px">' +
        '<div style="width:120px;margin:0 auto">' + mascot('happy', 'bob') + '</div>' +
        '<div style="font-size:20px;font-weight:900;margin-top:8px">🎲 随机小游戏</div>' +
        '<div class="small muted mt8">每次通关随机抽一个，<br>赢了才能拿到 <b>5 元零花钱券</b> 🎟️</div>' +
        '<div class="rggrid mt12">' + RG_GAMES.map(function (g) {
          return '<div class="rgitem">' + RG_META[g].ic + ' ' + RG_META[g].name + '</div>';
        }).join('') + '</div>' +
        (p.rewarded ? '<div class="chip mt12">这个单元已经领过奖励了</div>' : '') +
        '<button class="btn mint mt16" data-act="playReward">🎲 抽一个开始！</button>' +
        '<button class="btn ghost mt12" data-act="closeReward">先不玩</button>' +
      '</div>';
  }

  var rewardTimer = null;
  function playReward() {
    clearInterval(rewardTimer); rewardTimer = null;
    var game = pick(RG_GAMES);
    if (game === S.lastRG && RG_GAMES.length > 1) {
      game = RG_GAMES[(RG_GAMES.indexOf(game) + 1 + Math.floor(Math.random() * (RG_GAMES.length - 1))) % RG_GAMES.length];
    }
    S.lastRG = game; save();
    clearInterval(mathTimer); mathTimer = null;
    RG = { game: game, state: 'playing', won: false };
    if (game === 'whack') {
      RG.caught = 0; RG.end = Date.now() + 15000; RG.lastSec = 99; RG.slots = [null, null, null, null, null, null, null, null, null];
      rewardTimer = setInterval(rewardTick, 110);
    }
    else if (game === 'sudoku') { sdNew(6); SD.sel = -1; }
    else if (game === 'slide') { slpNew(40); }
    else if (game === 'memory') { memNew(); }
    else if (game === 'odd') { oddNew(); }
    else if (game === 'math') { mathNew(); }
    musStart();
    render();
  }

  // ---- 小游戏 1：抓蛋仔（打地鼠）----
  var WHACK_NEED = 7;
  function viewWhack() {
    var holes = '';
    for (var i = 0; i < 9; i++) {
      holes += '<div class="hole" data-act="whack" data-arg="' + i + '"><div class="mole">' + mascot('happy') + '</div></div>';
    }
    return '<div class="qmeta"><div class="back" data-act="closeReward">←</div>' +
      '<div class="grow b">🎯 抓蛋仔 · 抓到 ' + WHACK_NEED + ' 只</div><div class="chip y">' + RG.caught + '/' + WHACK_NEED + '</div></div>' +
      '<div class="card flat" style="padding:12px"><div class="small b center">点蛋小黑！15 秒内抓到 ' + WHACK_NEED + ' 只就赢 🎯</div>' +
      '<div class="timerbar" id="timerbar"><i></i></div></div>' +
      '<div class="holes">' + holes + '</div>';
  }
  function rewardTick() {
    if (!RG || RG.state !== 'playing' || RG.game !== 'whack') return;
    var left = RG.end - Date.now();
    var bar = document.querySelector('#timerbar i');
    if (bar) bar.style.width = Math.max(0, left / 15000 * 100) + '%';
    if (left <= 0) { rewardLose(); return; }
    if (left <= 3000) {
      var sec = Math.ceil(left / 1000);
      if (sec !== RG.lastSec) { RG.lastSec = sec; sfx('tick'); }
    }
    if (Math.random() < 0.5) {
      var free = [];
      for (var i = 0; i < 9; i++) if (RG.slots[i] === null) free.push(i);
      if (free.length) {
        var idx = pick(free);
        var el = document.querySelector('.hole[data-arg="' + idx + '"]');
        if (el) { el.classList.add('up'); sfx('up'); }
        RG.slots[idx] = setTimeout((function (i) {
          return function () {
            if (!RG || RG.state !== 'playing') return;
            RG.slots[i] = null;
            var e = document.querySelector('.hole[data-arg="' + i + '"]');
            if (e) e.classList.remove('up');
          };
        })(idx), 560 + Math.random() * 200);
      }
    }
  }
  function whack(idx) {
    if (!RG || RG.state !== 'playing' || RG.game !== 'whack') return;
    if (RG.slots[idx] === null) { sfx('miss'); return; }
    clearTimeout(RG.slots[idx]);
    RG.slots[idx] = null;
    var el = document.querySelector('.hole[data-arg="' + idx + '"]');
    if (el) { el.classList.remove('up'); el.classList.add('hit'); setTimeout(function () { el.classList.remove('hit'); }, 160); }
    sfx('hit', RG.caught); buzz();
    RG.caught++;
    var chip = document.querySelector('.qmeta .chip');
    if (chip) chip.textContent = RG.caught + '/' + WHACK_NEED;
    if (RG.caught >= WHACK_NEED) rewardWin();
  }

  // ---- 小游戏 5：找不同（9 只蛋仔里找不一样的那只，共 5 关）----
  var OD = null;
  var EGG_IMGS = ['img/chars/egg_hei.png', 'img/chars/egg_huang.png', 'img/chars/egg_fen.png', 'img/chars/egg_lan.png', 'img/chars/egg_lv.png', 'img/chars/egg_hong.png'];
  function oddNew() { OD = { r: 1, total: 6, grid: [], ans: 0, lock: false }; oddRound(); }
  function oddRound() {
    var a = pick(EGG_IMGS), b = a, k = 0;
    while (b === a && k++ < 20) b = pick(EGG_IMGS);
    OD.ans = Math.floor(Math.random() * 16);
    OD.grid = [];
    for (var i = 0; i < 16; i++) OD.grid.push(i === OD.ans ? b : a);
    OD.lock = false;
  }
  function viewOdd() {
    var cells = '';
    for (var i = 0; i < 16; i++) cells += '<button class="odc" data-act="oddTap" data-arg="' + i + '"><img src="' + OD.grid[i] + '" alt="蛋仔" draggable="false"></button>';
    return '<div class="qmeta"><div class="back" data-act="closeReward">←</div>' +
      '<div class="grow b">🔍 找不同</div><div class="chip y">第 ' + OD.r + '/' + OD.total + ' 关</div></div>' +
      '<div class="card flat" style="padding:12px"><div class="small b center">找出不一样的那只蛋仔，点它！</div></div>' +
      '<div class="odg">' + cells + '</div>';
  }
  function oddTap(i) {
    if (!OD || OD.lock || !(RG && RG.state === 'playing' && RG.game === 'odd')) return;
    if (i === OD.ans) {
      sfx('ok'); OD.r++;
      if (OD.r > OD.total) { rewardWin(); return; }
      oddRound(); render();
    } else {
      sfx('no'); OD.lock = true;
      var el = document.querySelector('.odc[data-arg="' + i + '"]');
      if (el) el.classList.add('bad');
      setTimeout(function () { OD.lock = false; if (V.name === 'reward' && RG && RG.state === 'playing') render(); }, 450);
    }
  }

  // ---- 小游戏 6：蛋仔速算（8 道：两位数加减 / 表内乘除，每题 12 秒）----
  var MA = null, mathTimer = null;
  function mathNew() { MA = { i: 0, total: 8, q: '', opts: [], ans: 0, lock: false, deadline: 0 }; mathQ(); }
  function mathQ() {
    var kind = Math.floor(Math.random() * 4), a, b, ans, txt;
    if (kind === 0) {          // 两位数加法，和 ≤ 100
      a = 15 + Math.floor(Math.random() * 75);
      b = 5 + Math.floor(Math.random() * Math.max(1, 100 - a - 5 + 1));
      ans = a + b; txt = a + ' + ' + b + ' = ?';
    } else if (kind === 1) {   // 两位数减法
      a = 25 + Math.floor(Math.random() * 75);
      b = 6 + Math.floor(Math.random() * Math.max(1, a - 6));
      ans = a - b; txt = a + ' − ' + b + ' = ?';
    } else if (kind === 2) {   // 两位数 × 一位数 / 表内乘法
      a = 3 + Math.floor(Math.random() * 10);
      b = 3 + Math.floor(Math.random() * 7);
      ans = a * b; txt = a + ' × ' + b + ' = ?';
    } else {                   // 整除
      b = 3 + Math.floor(Math.random() * 7);
      var q = 3 + Math.floor(Math.random() * 10);
      a = b * q; ans = q; txt = a + ' ÷ ' + b + ' = ?';
    }
    var set = [ans], guard = 0;
    while (set.length < 4 && guard++ < 120) {
      var d = ans + Math.floor(Math.random() * 13) - 6;
      if (d >= 0 && d !== ans && set.indexOf(d) < 0) set.push(d);
    }
    while (set.length < 4) { if (set.indexOf(ans + set.length) < 0) set.push(ans + set.length); }
    MA.ans = ans; MA.opts = shuffle(set);
    MA.q = txt;
    MA.deadline = Date.now() + 12000;
    if (mathTimer) clearInterval(mathTimer);
    mathTimer = setInterval(mathTick, 100);
  }
  function mathTick() {
    if (!MA || !(RG && RG.state === 'playing' && RG.game === 'math')) { clearInterval(mathTimer); mathTimer = null; return; }
    var left = MA.deadline - Date.now();
    var bar = document.querySelector('#mtimerbar i');
    if (bar) bar.style.width = Math.max(0, left / 12000 * 100) + '%';
    if (left <= 0) { clearInterval(mathTimer); mathTimer = null; rewardLose(); }
  }
  function viewMath() {
    var opts = MA.opts.map(function (v) { return '<button class="btn mopt" data-act="mathPick" data-arg="' + v + '">' + v + '</button>'; }).join('');
    return '<div class="qmeta"><div class="back" data-act="closeReward">←</div>' +
      '<div class="grow b">⚡ 蛋仔速算</div><div class="chip y">第 ' + (MA.i + 1) + '/' + MA.total + ' 题</div></div>' +
      '<div class="card center" style="padding:22px 16px"><div style="font-size:34px;font-weight:900;letter-spacing:2px">' + MA.q + '</div></div>' +
      '<div class="mt12"><div class="timerbar" id="mtimerbar"><i style="width:100%"></i></div></div>' +
      '<div class="mopts mt12">' + opts + '</div>' +
      '<div class="center small muted mt8">每题 12 秒，算错可以重选</div>';
  }
  function mathPick(v) {
    if (!MA || !(RG && RG.state === 'playing' && RG.game === 'math')) return;
    if (v === MA.ans) {
      sfx('ok'); MA.i++;
      if (MA.i >= MA.total) { rewardWin(); return; }
      mathQ(); render();
    } else {
      sfx('no'); toast('不对哦，再算一遍～');
    }
  }

  function askMoney() {
    var u = G.unit, p = prog(u);
    if (p.rewarded) { toast('这个单元的奖励已经领过啦'); return; }
    if (S.pending) { toast('还有一笔等爸爸确认呢'); V.name = 'piggy'; render(); return; }
    S.pending = { code: String(100000 + Math.floor(Math.random() * 900000)), t: Date.now(), unit: 'Unit ' + u.no, unitId: u.id, bank: S.bank };
    save();
    sfx('win');
    V.name = 'piggy';
    render();
  }

  // ------------------------------------------------------------------ 存钱罐
  function viewPiggy() {
    var p = S.pending;
    return '' +
      '<div class="hero">' +
        '<div class="grow"><h1>我的存钱罐</h1><div class="small muted">每次通关都能挣 5 元</div></div>' +
        '<div class="chip" data-act="goParent">👨‍👩‍👧 家长</div>' +
      '</div>' +
      '<div class="card" style="background:#fff6cc">' +
        '<div class="row" style="gap:8px"><img class="avatar sm" src="' + kidImg() + '" alt=""><span class="small b muted">' + esc(S.name || '珈妮') + ' 现在存了</span></div>' +
        '<div class="balance">¥' + S.balance.toFixed(0) + '<span style="font-size:16px;font-weight:700;color:#7b7b8c"> 元</span></div>' +
        '<div class="small muted mt8">每通关一个单元 → 随机小游戏 → 向爸爸要 5 元</div>' +
        (S.goal
          ? '<div class="mt12"><div class="between small b"><span>🎯 ' + esc(S.goal.name) + '</span><span>' + Math.min(100, Math.round(S.balance / S.goal.amount * 100)) + '%</span></div>' +
            '<div class="bar mt8"><i style="width:' + Math.min(100, Math.round(S.balance / S.goal.amount * 100)) + '%"></i></div>' +
            '<div class="small muted mt8">存到 ¥' + S.goal.amount + ' 就能买，还差 ¥' + Math.max(0, S.goal.amount - S.balance) + '</div>' +
            '<button class="btn ghost sm mt12" data-act="setGoal">✏️ 修改小目标</button></div>'
          : '<button class="btn ghost sm mt12" data-act="setGoal">🎯 定一个小目标</button>') +
      '</div>' +
      (p ? '<div class="card mt12" style="background:#fff">' +
        '<div class="b">⏳ 等爸爸确认</div>' +
        '<div class="small muted mt8">把下面这个口令给爸爸看，爸爸在「家长模式」里确认后，5 元就到账啦。</div>' +
        '<div class="code mt12">' + p.code + '</div>' +
        '<div class="small muted mt12 center">' + esc(p.unit) + ' · ' + fmt(p.t) + '</div>' +
        '</div>' : '') +
      '<div class="card mt12">' +
        '<div class="b">🧾 零花钱记录</div>' +
        (S.ledger.length ? '<div class="ledger">' + S.ledger.map(function (l) {
          return '<div class="led"><span style="font-size:20px">🪙</span>' +
            '<span class="grow"><b>' + esc(l.unit) + ' 通关奖励</b><br><span class="tiny muted">' + fmt(l.t) + ' · 口令 ' + l.code + '</span></span>' +
            '<span class="amt">+¥' + l.amt + '</span></div>';
        }).join('') + '</div>' : '<div class="small muted mt8">还没有记录，快去闯关吧！</div>') +
      '</div>';
  }
  function fmt(t) {
    var d = new Date(t);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function goParent() {
    parentOk = false; pinBuf = '';
    V.name = 'parent';
    render();
  }
  function last7() {
    var out = [];
    for (var i = 6; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); out.push({ k: dayKey(d), d: d }); }
    return out;
  }
  function reportHtml() {
    var days = last7(), words = 0, quizzes = 0, totalQ = 0, correct = 0, active = 0, maxW = 0;
    days.forEach(function (x) {
      var r = S.days[x.k]; x.r = r || null;
      if (!r) return;
      words += r.w || 0; quizzes += r.q || 0; totalQ += r.t || 0; correct += r.c || 0;
      if ((r.w || 0) + (r.q || 0) > 0) active++;
      if ((r.w || 0) > maxW) maxW = r.w || 0;
    });
    var acc = totalQ ? Math.round(correct / totalQ * 100) : 0;
    var bars = days.map(function (x) {
      var h = maxW ? Math.round(((x.r ? (x.r.w || 0) : 0) / maxW) * 100) : 0;
      return '<div class="bcol"><div class="bbar"><i style="height:' + h + '%"></i></div><div class="blbl">' + (x.d.getMonth() + 1) + '/' + x.d.getDate() + '</div></div>';
    }).join('');
    var wl = wrongList().slice(0, 8);
    return '<div class="rgrid">' +
        '<div class="rbox"><div class="rv">' + active + '<span class="ru">天</span></div><div class="rl">本周学习</div></div>' +
        '<div class="rbox"><div class="rv">' + words + '<span class="ru">词</span></div><div class="rl">学过的词</div></div>' +
        '<div class="rbox"><div class="rv">' + acc + '<span class="ru">%</span></div><div class="rl">答题正确率</div></div>' +
        '<div class="rbox"><div class="rv">' + streak() + '<span class="ru">天</span></div><div class="rl">连续打卡</div></div>' +
      '</div>' +
      '<div class="bchart mt12">' + bars + '</div>' +
      (wl.length
        ? '<div class="mt12"><div class="small b">还要加强的词</div><div class="mt8">' +
          wl.map(function (it) { return '<span class="chip" style="margin:0 6px 6px 0">' + esc(it.w.en) + ' ×' + it.c + '</span>'; }).join('') + '</div></div>'
        : '<div class="small muted mt12">没有错词，很棒！</div>');
  }
  function masteryHtml() {
    return bank().units.map(function (u) {
      var p = prog(u), n = u.words.length;
      var pct = Math.round((p.learned / n) * 100);
      var s = p.pass ? ('⭐'.repeat(p.stars) + '☆'.repeat(3 - p.stars)) : '未过关';
      return '<div class="mt12"><div class="between small"><span class="b">Unit ' + u.no + (u.title ? ' ' + esc(u.title) : '') + '</span>' +
        '<span class="muted">' + p.learned + '/' + n + ' 词 · ' + s + '</span></div>' +
        '<div class="bar mt8"><i style="width:' + pct + '%"></i></div></div>';
    }).join('');
  }
  function viewParent() {
    if (!parentOk) {
      var dots = '';
      for (var i = 0; i < 4; i++) dots += '<div class="slot' + (i < pinBuf.length ? '' : ' empty') + '" style="width:52px;height:58px;font-size:24px">' + (i < pinBuf.length ? '●' : '') + '</div>';
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫'];
      return '<div class="row" style="margin-bottom:12px"><div class="back" data-act="go" data-arg="home">←</div>' +
        '<div class="grow b" style="font-size:18px">家长模式</div></div>' +
        '<div class="card center">' +
          '<div class="b">输入家长密码</div><div class="small muted mt8">默认密码 8888</div>' +
          '<div class="row mt16" style="justify-content:center;gap:8px">' + dots + '</div>' +
          '<div class="mt16" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">' +
            keys.map(function (k) {
              return '<button class="btn ghost" style="min-height:56px;font-size:20px" data-act="pin" data-arg="' + k + '">' + k + '</button>';
            }).join('') +
          '</div>' +
        '</div>';
    }
    var pend = S.pending;
    return '<div class="row" style="margin-bottom:12px"><div class="back" data-act="go" data-arg="piggy">←</div>' +
      '<div class="grow b" style="font-size:18px">家长模式 · 已解锁</div></div>' +
      '<div class="card">' +
        '<div class="b">待确认的零花钱请求</div>' +
        (pend ? '<div class="mt12">' +
          '<div class="row"><span style="font-size:26px">🧒</span><div class="grow"><b>' + esc(S.name || '珈妮') + ' 申请提现</b><br>' +
          '<span class="small muted">' + esc(pend.unit) + ' 通关奖励 · ' + fmt(pend.t) + '</span></div><div class="chip y">¥5</div></div>' +
          '<div class="code mt12">' + pend.code + '</div>' +
          '<div class="small muted mt8 center">核对孩子手机上的口令是否一致</div>' +
          '<button class="btn mint mt12" data-act="confirmPay">✅ 已经给她 5 元</button>' +
          '<button class="btn ghost mt12" data-act="rejectPay">先不给</button>' +
          '</div>' : '<div class="small muted mt8">现在没有待确认的请求。</div>') +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">📊 本周学习报告</div>' +
        '<div class="small muted mt8">最近 7 天 · 包含所有练习和过关</div>' +
        '<div class="mt12">' + reportHtml() + '</div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">📚 单元掌握度</div>' +
        masteryHtml() +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">👨‍👩‍👧 鼓励者（每个单元一位）</div>' +
        '<div class="small muted mt8">默认是 6 只蛋仔。🧑 换成家人 / 🥚 换回蛋仔 · ✏️ 改名字 · 📷 换照片 · ↩️ 回默认</div>' +
        PEOPLE.map(function (pp) {
          var f = fam(pp.id);
          return '<div class="led mt8" style="margin-bottom:8px;gap:5px">' +
            '<img class="avatar sm" src="' + f.img + '" alt="">' +
            '<span class="grow small b" style="min-width:0">' + esc(f.name) + '</span>' +
            '<button class="btn sm ghost fambtn" data-act="famKin" data-arg="' + pp.id + '" title="换成家人/蛋仔">' + (f.kind === 'family' ? '🥚' : '🧑') + '</button>' +
            '<button class="btn sm ghost fambtn" data-act="famRename" data-arg="' + pp.id + '">✏️</button>' +
            '<button class="btn sm ghost fambtn" data-act="famPhoto" data-arg="' + pp.id + '">📷</button>' +
            '<button class="btn sm ghost fambtn" data-act="famReset" data-arg="' + pp.id + '">↩️</button>' +
            '</div>';
        }).join('') +
        '<input type="file" accept="image/*" id="famFile" style="display:none">' +
        '<div class="between mt12"><span class="small b">👧 小朋友的名字</span>' +
          '<button class="btn sm" data-act="setName">' + esc(S.name || '珈妮') + ' ✏️</button></div>' +
        '<div class="between mt12"><span class="small b">👧 小朋友的头像</span>' +
          '<span style="display:flex;gap:6px"><button class="btn sm ghost" data-act="kidReset">↩️</button>' +
          '<button class="btn sm" data-act="kidPhoto">📷 换照片</button></span></div>' +
        '<div class="between mt12"><span class="small b">👨 爸爸的头像</span>' +
          '<span style="display:flex;gap:6px"><button class="btn sm ghost" data-act="dadReset">↩️</button>' +
          '<button class="btn sm" data-act="dadPhoto">📷 换照片</button></span></div>' +
        '<div class="small muted mt8">不用换也行，默认都是用蛋仔当头像</div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">👨‍👩‍👧 家长设置</div>' +
        '<div class="small muted mt8">当前密码：••••　（点下面按钮可以修改）</div>' +
        '<button class="btn ghost mt12" data-act="changePin">修改家长密码</button>' +
        '<button class="btn ghost mt12" data-act="resetAll">清空全部学习进度和存钱罐</button>' +
      '</div>';
  }
  function pin(k) {
    if (k === '清空') { pinBuf = ''; render(); return; }
    if (k === '⌫') { pinBuf = pinBuf.slice(0, -1); render(); return; }
    if (pinBuf.length >= 4) return;
    pinBuf += k;
    sfx('tap');
    if (pinBuf.length === 4) {
      if (pinBuf === S.pin) { parentOk = true; render(); }
      else { pinBuf = ''; toast('密码不对哦'); sfx('no'); render(); }
      return;
    }
    render();
  }
  function confirmPay() {
    var p = S.pending; if (!p) return;
    S.balance = (S.balance || 0) + 5;
    S.ledger.unshift({ t: Date.now(), amt: 5, unit: p.unit, code: p.code });
    var k = p.bank + ':' + p.unitId;
    if (!S.prog[k]) S.prog[k] = { learned: 0, pass: false, stars: 0, best: 0, rewarded: false };
    S.prog[k].rewarded = true;
    S.pending = null;
    save();
    sfx('ok');
    var nb = checkBadges();
    toast('已确认，5 元已到账 🎉' + (nb.length ? ' 解锁：' + badgeNames(nb).join('、') : ''));
    render();
  }
  function rejectPay() {
    S.pending = null; save(); toast('已取消这笔请求'); render();
  }
  function changePin() {
    var np = window.prompt('输入新的 4 位数字密码', '');
    if (np === null) return;
    if (!/^\d{4}$/.test(np)) { toast('请输入 4 位数字'); return; }
    S.pin = np; save(); toast('密码已修改');
  }
  function resetAll() {
    if (!window.confirm('确定要清空全部学习进度和存钱罐吗？')) return;
    var pinKeep = S.pin;
    S = defaults(); S.pin = pinKeep; save();
    parentOk = false; V = { name: 'home', u: null, tab: 'learn' };
    render();
    toast('已清空');
  }

  // ------------------------------------------------------------------ 错词本 / 成就
  function viewWrong() {
    var list = wrongList();
    return '' +
      '<div class="qmeta">' +
        '<div class="back" data-act="go" data-arg="home">←</div>' +
        '<div class="grow b" style="font-size:18px">🔁 错词本</div>' +
        '<div class="chip y">' + list.length + ' 词</div>' +
      '</div>' +
      (list.length
        ? '<div class="card" style="padding:12px 14px"><div class="small muted">答题答错的词会进这里；复习时答对一次，次数就 -1，减到 0 就「毕业」啦。</div></div>' +
          '<div class="card mt12">' + list.map(function (it) {
            return '<div class="led" style="margin-bottom:8px" data-act="say" data-arg="' + esc(it.w.en) + '">' +
              '<span style="font-size:20px">' + it.w.emoji + '</span>' +
              '<span class="grow"><b>' + esc(it.w.en) + '</b> <span class="small muted">' + esc(it.w.zh) + '</span></span>' +
              '<span style="font-size:18px;margin-right:8px" data-act="recWord" data-arg="' + esc(it.w.id) + '">🎤</span>' +
              '<span class="small b" style="color:#ff5d5d">×' + it.c + '</span></div>';
          }).join('') + '</div>' +
          '<div class="mt16"><button class="btn pink" data-act="startWrong">开始复习（' + Math.min(8, list.length) + ' 题）</button></div>'
        : '<div class="card center" style="padding:26px 18px"><div style="font-size:40px">🎉</div><div class="b mt8">错词本是空的！</div><div class="small muted mt8">答错的词会自动出现在这里</div></div>');
  }

  function viewBadges() {
    var got = Object.keys(S.badges).length;
    return '' +
      '<div class="qmeta"><div class="back" data-act="go" data-arg="home">←</div><div class="grow b" style="font-size:18px">🏅 我的成就</div><div class="chip y">' + got + '/' + BADGES.length + '</div></div>' +
      '<div class="card" style="padding:12px 14px"><div class="small muted">🔥 连续打卡 <b>' + streak() + '</b> 天 · 已解锁 <b>' + got + '</b> / ' + BADGES.length + '</div></div>' +
      '<div class="bgrid mt12">' + BADGES.map(function (b) {
        var on = !!S.badges[b.id];
        return '<div class="badgeitem' + (on ? ' on' : '') + '"><div class="e">' + b.icon + '</div><div class="t">' + b.name + '</div><div class="d">' + b.desc + '</div></div>';
      }).join('') + '</div>';
  }

  // ------------------------------------------------------------------ 设置
  function viewSettings() {
    var rates = [[0.85, '慢'], [1, '正常'], [1.15, '快']];
    if (LIKES.count === null && !LIKES.loading) setTimeout(loadLikes, 50);
    return '' +
      '<div class="hero"><div class="grow"><h1>设置</h1><div class="small muted">选对教材版本最重要</div></div></div>' +
      '<div class="card">' +
        '<div class="b">📚 教材版本</div>' +
        '<div class="small muted">小学、初中都可以选，点一下就切换</div>' +
        '<div class="mt12">' + (function () {
          var byUp = function (x, y) { return (x.name.indexOf('上册') >= 0 ? 0 : 1) - (y.name.indexOf('上册') >= 0 ? 0 : 1) || (x.tag.indexOf('2012') >= 0 ? 0 : 1) - (y.tag.indexOf('2012') >= 0 ? 0 : 1); };
          var pri = BANKS.filter(function (b) { return b.id.indexOf('pep') === 0; }).sort(byUp);
          var yl = BANKS.filter(function (b) { return b.id.indexOf('yl6') === 0; }).sort(byUp);
          var ylj = BANKS.filter(function (b) { return b.id.indexOf('ylj') === 0; });
          var jun = BANKS.filter(function (b) { return b.id.indexOf('jh-') === 0; });
          var one = function (b) {
            return '<div class="unit" style="margin-bottom:10px;' + (b.id === S.bank ? 'background:#fff6cc' : '') + '" data-act="setBank" data-arg="' + b.id + '">' +
              '<div class="no" style="background:#fff">' + (b.id === S.bank ? '✓' : '') + '</div>' +
              '<div class="grow"><div class="tt">' + esc(b.tag) + '</div><div class="tm">' + esc(b.desc) + ' · ' + b.total + ' 词</div></div></div>';
          };
          return '<div class="small b muted" style="margin:2px 0 6px">小学 · 人教PEP 六年级（上 / 下）</div>' + pri.map(one).join('') +
                 (yl.length ? '<div class="small b muted" style="margin:12px 0 6px">小学 · 苏教译林 六年级（上 / 下）</div>' + yl.map(one).join('') : '') +
                 '<div class="small b muted" style="margin:12px 0 6px">初中 · 人教版 七上～九全</div>' + jun.map(one).join('') +
                 (ylj.length ? '<div class="small b muted" style="margin:12px 0 6px">初中 · 译林版（苏教）七上～九下</div>' + ylj.map(one).join('') : '');
        })() + '</div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="between"><div><div class="b">👧 小朋友的名字</div><div class="small muted">会显示在首页和成绩页</div></div>' +
        '<button class="btn sm" data-act="setName">' + esc(S.name || '珈妮') + ' ✏️</button></div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="b">🔊 朗读语速</div>' +
        '<div class="seg mt12">' + rates.map(function (r) {
          return '<button class="' + (S.rate === r[0] ? 'on' : '') + '" data-act="setRate" data-arg="' + r[0] + '">' + r[1] + '</button>';
        }).join('') + '</div>' +
        '<button class="btn ghost mt12" data-act="testSay">试一试朗读 “hello”</button>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="between"><div><div class="b">音效</div><div class="small muted">答对答错的提示音</div></div>' +
        '<button class="btn sm ' + (S.sfx ? '' : 'ghost') + '" data-act="toggleSfx">' + (S.sfx ? '开' : '关') + '</button></div>' +
        '<div class="between mt12"><div><div class="b">🎵 抓蛋仔音乐</div><div class="small muted">玩抓蛋仔时的背景音乐</div></div>' +
        '<button class="btn sm ' + (S.music === false ? 'ghost' : '') + '" data-act="toggleMusic">' + (S.music === false ? '关' : '开') + '</button></div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<button class="btn ghost" data-act="goParent">👨‍👩‍👧 家长模式（查看提现 / 改密码）</button>' +
        '<div class="mt12"></div>' +
        '<button class="btn ghost" data-act="go" data-arg="piggy">💰 我的存钱罐</button>' +
      '</div>' +
      '<div class="card mt12" style="text-align:center;background:#fff6cc">' +
        '<div class="b">💛 完全免费，请随便使用！</div>' +
        '<div class="small muted mt8">作者：Jenny 林珈妮爸爸</div>' +
        '<div class="small muted mt8">觉得好用的话，点一下送朵小红花 🌹</div>' +
        '<button class="btn mt12" data-act="like">🌹 送小红花</button>' +
        '<div class="small muted mt8" id="likesLine">正在数小红花…</div>' +
      '</div>' +
      '<div class="center tiny muted mt16">蛋仔单词 · 小学六年级下册（人教PEP / 苏教译林）+ 初中三年 · 本地运行，不上传任何数据</div>';
  }

  // ------------------------------------------------------------------ 小红花（Cloudflare Worker + Durable Object）
  var LIKE_HOST = (location.hostname === 'jenny0109.cn' || location.hostname === 'www.jenny0109.cn') ? '' : 'https://jenny0109.cn';
  var LIKES = { count: null, err: false, loading: false };
  function loadLikes() {
    if (LIKES.loading) return;
    LIKES.loading = true;
    fetch(LIKE_HOST + '/api/likes', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      LIKES.count = (j && j.count) | 0; LIKES.err = false; LIKES.loading = false; renderLikes();
    }).catch(function () { LIKES.err = true; LIKES.loading = false; renderLikes(); });
  }
  function renderLikes() {
    var el = document.getElementById('likesLine'); if (!el) return;
    if (LIKES.err) { el.innerHTML = '小红花暂时没连上，等会儿再点一次'; return; }
    if (LIKES.count === null) { el.innerHTML = '正在数小红花…'; return; }
    el.innerHTML = '🌹 已经有 <b>' + LIKES.count + '</b> 朵小红花' + (S.liked ? '（你也送过了）' : '') + ' · 谢谢每一位用过的小朋友';
  }
  function sendLike() {
    if (S.liked) { toast('你已经送过啦 🌹'); return; }
    fetch(LIKE_HOST + '/api/like', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && typeof j.count === 'number') { LIKES.count = j.count; LIKES.err = false; }
      S.liked = 1; save(); renderLikes();
      toast(j && j.added ? '🌹 谢谢你！小红花 +1' : '🌹 这个网络已经送过啦');
      sfx('ok'); confetti(24);
    }).catch(function () { toast('没连上，等会儿再试'); });
  }
  // 选照片改头像
  var famPick = null;
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || el.id !== 'famFile' || !el.files || !el.files[0] || !famPick) return;
    var id = famPick; famPick = null;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = 240; c.height = 240;
          var ctx = c.getContext('2d');
          var side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
          var url = c.toDataURL('image/jpeg', 0.82);
          if (id === 'kid') S.kidImg = url;
          else if (id === 'dad') S.dadImg = url;
          else { S.family = S.family || {}; S.family[id] = S.family[id] || {}; S.family[id].img = url; }
          save(); render(); toast('照片已更新 🎉');
        } catch (err) { toast('照片处理失败'); }
      };
      img.onerror = function () { toast('这张图读不出来'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(el.files[0]);
  });

  // ------------------------------------------------------------------ 动作表
  var ACT = {
    go: function (a) { V.tab = 'learn'; go(a); },
    setTab: function (a) {
      if (V.name === 'learn') { V.name = 'unit'; }
      V.tab = a; render(); window.scrollTo(0, 0);
    },
    openUnit: function (a) { V = { name: 'unit', u: a, tab: 'learn' }; render(); window.scrollTo(0, 0); },
    startLearn: function () { startLearn(); },
    say: function (a) { speak(a); },
    saySlow: function (a) { speak(a, true); },
    nextWord: function () { G.i++; G.auto = 1; render(); autoSay(); },
    prevWord: function () { if (G.i > 0) { G.i--; render(); autoSay(); } },
    finishLearn: function () {
      var u = unitOf(V.u); var p = prog(u); p.learned = u.words.length; save();
      sfx('win');
      logDay(u.words.length, 0);
      var nb = checkBadges();
      G = { unit: u, newBadges: nb };
      V.name = 'result';
      G.res = { total: u.words.length, n: u.words.length, passed: false, stars: 0, mode: 'learn' };
      render();
      if (nb.length) toast('🏅 解锁成就：' + badgeNames(nb).join('、'));
    },
    startPlay: function (a) { startQuiz(a); },
    openWrong: function () { V = { name: 'wrong' }; render(); window.scrollTo(0, 0); },
    openBadges: function () { V = { name: 'badges' }; render(); window.scrollTo(0, 0); },
    startWrong: function () { startWrongQuiz(); },
    setGoal: function () {
      var n = window.prompt('想攒钱买什么？（留空 = 取消目标）', S.goal ? S.goal.name : '');
      if (n === null) return;
      n = n.trim().slice(0, 12);
      if (!n) { S.goal = null; save(); render(); return; }
      var a = parseInt(window.prompt('要多少钱？', String(S.goal ? S.goal.amount : 100)), 10);
      if (!a || a < 5) a = 100;
      S.goal = { name: n, amount: a };
      save(); render(); toast('小目标：' + n);
    },
    startQuiz: function () { startQuiz('quiz'); },
    startAll: function () { startAllQuiz(); },
    recWord: function (a) { recOpen(a); },
    recClose: function () { recClose(); },
    recToggle: function () { recToggle(); },
    recSay: function () { if (REC.w) speak(REC.w.en); },
    recPlay: function () { recPlayMine(); },
    recCompare: function () { recCompare(); },
    recRate: function (a) { recRate(a); },
    answer: function (a) { answer(parseInt(a, 10)); },
    build: function (a) {
      var q = G.qs[G.i]; var i = parseInt(a, 10);
      if (G.state !== 'ask' || q.built.indexOf(i) >= 0) return;
      q.built.push(i); sfx('tap'); render();
    },
    unbuild: function (a) {
      var q = G.qs[G.i]; var i = parseInt(a, 10);
      if (G.state !== 'ask') return;
      q.built.splice(i, 1); sfx('tap'); render();
    },
    checkSpell: function () { checkSpell(); },
    quizExit: function () { V = { name: 'unit', u: V.u, tab: V.tab === 'learn' ? 'learn' : (G && G.mode === 'quiz' ? 'test' : 'play') }; render(); },
    retryQuiz: function () {
      if (G.mode === 'all') { startAllQuiz(); return; }
      if (!G.mode || G.mode === 'learn') { V = { name: 'unit', u: V.u, tab: 'learn' }; render(); return; }
      if (G.mode === 'wrong') { V = { name: 'wrong' }; render(); return; }
      startQuiz(G.mode);
    },
    backUnit: function () { V = { name: 'unit', u: V.u, tab: G.mode === 'quiz' ? 'test' : (G.mode === 'learn' ? 'learn' : 'play') }; render(); },
    openReward: function () { V.u = V.u || (G && G.unit && G.unit.id); openReward(); },
    playReward: function () { playReward(); },
    whack: function (a) { whack(parseInt(a, 10)); },
    closeReward: function () { clearInterval(rewardTimer); musStop(); V = { name: 'unit', u: V.u, tab: 'test' }; render(); },
    askMoney: function () { askMoney(); },
    goParent: function () { goParent(); },
    pin: function (a) { pin(a); },
    confirmPay: function () { confirmPay(); },
    rejectPay: function () { rejectPay(); },
    changePin: function () { changePin(); },
    resetAll: function () { resetAll(); },
    setBank: function (a) { S.bank = a; save(); render(); toast('已切换教材版本'); },
    setRate: function (a) { S.rate = parseFloat(a); save(); render(); },
    toggleSfx: function () { S.sfx = !S.sfx; save(); render(); if (S.sfx) sfx('ok'); },
    toggleMusic: function () { S.music = (S.music === false); save(); render(); if (S.music) sfx('ok'); },
    testSay: function () { speak('Hello! Nice to meet you.'); },
    setName: function () {
      var n = window.prompt('小朋友的名字', S.name || '珈妮');
      if (n === null) return;
      n = n.trim().slice(0, 8);
      if (!n) return;
      S.name = n; save(); render(); toast('好的，' + n + '！');
    },
    like: function () { sendLike(); },
    oddTap: function (a) { oddTap(parseInt(a, 10)); },
    mathPick: function (a) { mathPick(parseInt(a, 10)); },
    sdCell: function (a) { if (!SD || SD.done) return; SD.sel = parseInt(a, 10); sfx('tap'); render(); },
    sdNum: function (a) {
      if (!SD || SD.done) return;
      if (SD.sel < 0) { toast('先点一个空格'); return; }
      if (SD.fixed[SD.sel]) { toast('这个数字是题目给的'); return; }
      SD.g[SD.sel] = parseInt(a, 10); sfx('tap');
      if (SD.g.indexOf(0) < 0) { if (sdCheck()) toast('🎉 数独完成！'); else sfx('no'); }
      render();
    },
    sdErase: function () { if (!SD || SD.done || SD.sel < 0 || SD.fixed[SD.sel]) return; SD.g[SD.sel] = 0; sfx('tap'); render(); },
    sdHint: function () {
      if (!SD || SD.done) return;
      var i = SD.g.indexOf(0); if (i < 0) return;
      SD.g[i] = SD.sol[i]; SD.hints++; SD.sel = i; sfx('ok');
      if (SD.g.indexOf(0) < 0 && sdCheck()) toast('🎉 数独完成！');
      render();
    },
    sdReset: function () { if (!SD) return; SD.g = SD.init.slice(); SD.sel = -1; SD.done = false; sfx('tap'); render(); },
    sdNew: function () { sdNew(6); sfx('ok'); render(); },
    slpTap: function (a) {
      if (!SLP || SLP.done) return;
      var i = parseInt(a, 10), b = SLP.t.indexOf(0);
      if (slpNbrs(b).indexOf(i) < 0) { sfx('miss'); return; }
      SLP.t[b] = SLP.t[i]; SLP.t[i] = 0; SLP.moves++; sfx('tap');
      if (slpSolved()) {
        SLP.done = true; S.arcade = S.arcade || {};
        if (!S.arcade.slide || SLP.moves < S.arcade.slide) S.arcade.slide = SLP.moves;
        save(); gameWin();
      }
      render();
    },
    slpNew: function () { slpNew(); sfx('ok'); render(); },
    memTap: function (a) {
      if (!MEM || MEM.lock || MEM.done) return;
      var i = parseInt(a, 10), c = MEM.c[i];
      if (c.open || c.done) return;
      c.open = true; sfx('tap'); MEM.flip.push(i);
      if (MEM.flip.length === 2) {
        var x = MEM.flip[0], y = MEM.flip[1];
        MEM.moves++;
        if (MEM.c[x].e === MEM.c[y].e) {
          MEM.c[x].done = true; MEM.c[y].done = true; MEM.c[x].open = false; MEM.c[y].open = false; MEM.flip = [];
          sfx('ok');
          if (MEM.c.every(function (z) { return z.done; })) {
            MEM.done = true; S.arcade = S.arcade || {};
            if (!S.arcade.mem || MEM.moves < S.arcade.mem) S.arcade.mem = MEM.moves;
            save(); gameWin();
          }
        } else {
          MEM.lock = true;
          setTimeout(function () {
            MEM.c[x].open = false; MEM.c[y].open = false; MEM.flip = []; MEM.lock = false;
            if (V.name === 'memory') render();
          }, 800);
        }
      }
      render();
    },
    memNew: function () { memNew(); sfx('ok'); render(); },
    famRename: function (a) {
      var f = fam(a); if (!f) return;
      var n = window.prompt('改成什么名字？', f.name);
      if (n === null) return;
      n = n.trim().slice(0, 12); if (!n) return;
      S.family = S.family || {}; S.family[a] = S.family[a] || {};
      S.family[a].name = n; save(); render(); toast('已改名：' + n);
    },
    famKin: function (a) {
      var p = seat(a); if (!p) return;
      S.family = S.family || {};
      var cur = S.family[a] || {};
      if (cur.kind === 'family') { delete S.family[a]; toast('换回 ' + p.name); }
      else { S.family[a] = { kind: 'family' }; toast('换成 ' + (p.kin ? p.kin.name : '家人')); }
      save(); sfx('ok'); render();
    },
    famReset: function (a) {
      if (S.family && S.family[a]) { delete S.family[a]; save(); render(); toast('已恢复默认'); }
    },
    famPhoto: function (a) {
      famPick = a;
      var el = document.getElementById('famFile');
      if (el) { el.value = ''; el.click(); }
    },
    kidPhoto: function () { ACT.famPhoto('kid'); },
    dadPhoto: function () { ACT.famPhoto('dad'); },
    kidReset: function () { if (S.kidImg) { S.kidImg = null; save(); render(); toast('已换回蛋仔头像'); } },
    dadReset: function () { if (S.dadImg) { S.dadImg = null; save(); render(); toast('已换回蛋仔头像'); } }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    var arg = el.getAttribute('data-arg');
    if (ACT[act]) { e.preventDefault(); ACT[act](arg, el, e); }
  });

  // ------------------------------------------------------------------ 启动
  window.addEventListener('load', function () {
    render();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  });
  // 调试用
  window.__egg = { S: function () { return S; }, V: function () { return V; }, G: function () { return G; }, SD: function () { return SD; }, SLP: function () { return SLP; }, MEM: function () { return MEM; }, RG: function () { return RG; }, OD: function () { return OD; }, MA: function () { return MA; } };
})();
