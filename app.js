/* Först och sen — lägg sagan i ordning
 * Kotten har tre bilder ur en liten saga. De ligger huller om buller i lådan;
 * barnet drar dem till plats 1, 2 och 3. När ordningen stämmer berättar Kotten
 * hela sagan med tidsorden först, sedan och till slut.
 *
 * Tränar narrativ förmåga: händelser i kronologisk ordning, tidsord och
 * orsak–verkan mellan bilderna. Fyra sagor, sedan fest.
 * Ingen förlust: fel ordning lämnar tillbaka bara de kort som ligger fel,
 * de rätta får stanna, och efter två försök lyser plats 1.
 */
(function () {
  'use strict';

  var cv = document.getElementById('c');
  var ctx = cv.getContext('2d');
  var errs = [];
  window.__errs = errs;

  var COL = {
    sky1: '#f6ecdb', sky2: '#fdf8ee',
    cream: '#fffaf3', ink: '#4a3f39', muted: '#8a7a6d',
    card: '#fffdf7', cardEdge: '#e2cfb0', cardEdgeD: '#c7ad86',
    wood: '#d8a464', woodD: '#a86f2f', woodDD: '#7f501f', woodL: '#f0cf9f',
    star: '#f7c948', starD: '#dfa616',
    coral: '#e98061', coralD: '#c9654a',
    teal: '#4fae94', tealD: '#3d8b76',
    leaf: '#6aa84f', leafD: '#4a7f36',
    shade: 'rgba(30,46,40,0.16)'
  };

  /* ---------------- sagorna ---------------- */
  var SAGOR = [
    {
      namn: 'Bullen',
      rader: ['Först häller Kotten mjöl i bunken.',
              'Sedan ställer hon bullarna i ugnen.',
              'Till slut äter hon en bulle med mjölk.'],
      hel: 'Först häller Kotten mjöl i bunken. Sedan ställer hon bullarna i ugnen. Till slut äter hon en bulle med mjölk.',
      scener: ['mjol', 'ugn', 'bulle']
    },
    {
      namn: 'Katten i trädet',
      rader: ['Först sitter katten högst uppe i trädet.',
              'Sedan hämtar Kotten stegen.',
              'Till slut är katten nere och får en kram.'],
      hel: 'Först sitter katten högst uppe i trädet. Sedan hämtar Kotten stegen. Till slut är katten nere och får en kram.',
      scener: ['kattrad', 'stege', 'kram']
    },
    {
      namn: 'Snögubben',
      rader: ['Först faller snön över ängen.',
              'Sedan rullar Kotten en stor snöboll.',
              'Till slut står snögubben färdig.'],
      hel: 'Först faller snön över ängen. Sedan rullar Kotten en stor snöboll. Till slut står snögubben färdig.',
      scener: ['snofall', 'rulla', 'gubbe']
    },
    {
      namn: 'Kvällen',
      rader: ['Först äter Kotten gröt.',
              'Sedan borstar hon tänderna.',
              'Till slut sover hon gott.'],
      hel: 'Först äter Kotten gröt. Sedan borstar hon tänderna. Till slut sover hon gott.',
      scener: ['grot', 'tander', 'sover']
    }
  ];

  var VILA = 11.5;     /* sekunder efter en färdig saga, innan nästa */

  var W = 0, H = 0, DPR = 1;
  var L = {};
  var nu = 0;

  var G = {
    fas: 'intro',          /* intro | spel | fest */
    saga: 0,
    klar: [false, false, false, false],
    kort: [],              /* [{pi, plats:'tray'|0|1|2}] */
    drag: null,            /* {i, dx, dy, x, y, moved} */
    sel: -1,               /* valt kort (tryck-tryck) */
    skak: 0,
    hintT: 0,
    fel: 0,
    klarNu: false,
    klarT: 0,
    vantat: false,
    pause: 0, glomd: null,
    flyg: null,
    gnistor: [],
    festNamn: -1, festT: 0,
    auto: true
  };

  /* ---------------- ljud ---------------- */
  var AC = null;
  function ac() {
    if (!AC) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (A) { try { AC = new A(); } catch (e) { AC = null; } }
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(f, dur, vol, type, slide) {
    var a = ac();
    if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, a.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), a.currentTime + dur);
    g.gain.setValueAtTime(0, a.currentTime);
    g.gain.linearRampToValueAtTime(vol == null ? 0.13 : vol, a.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur + 0.02);
  }
  function plock() { tone(520, 0.09, 0.07, 'triangle', 700); }
  function plats() { tone(760, 0.11, 0.085, 'sine'); }
  function mjukNej() { tone(330, 0.16, 0.075, 'triangle', 250); }
  function fanfar() {
    [523, 659, 784, 1047].forEach(function (f, i) {
      setTimeout(function () { tone(f, 0.26, 0.11, 'triangle'); }, i * 130);
    });
  }

  function say(text, nu2) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!text) return;
  if (window.__rost && window.__rost(text)) return;
}

  /* ---------------- layout ---------------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function layout() {
    W = Math.max(300, innerWidth);
    H = Math.max(320, innerHeight);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';

    var land = W / H > 1.12;
    var m = clamp(Math.min(W, H) * 0.030, 8, 30);
    var gap = clamp(Math.min(W, H) * 0.018, 6, 20);
    var topBar = clamp(H * 0.085, 44, 76);
    var botten = clamp(H * 0.075, 22, 56);

    var cw = (W - 2 * m - 2 * gap) / 3;
    var asp = land ? 1.02 : 1.24;
    var ch = Math.min(cw * asp, (H - topBar - botten - 2.3 * gap) / 2);
    cw = Math.min(cw, 330);
    var total = 3 * cw + 2 * gap;
    var x0 = (W - total) / 2;

    var innehall = 2 * ch + gap * 1.35;
    var ledig = Math.max(0, H - botten - topBar - innehall);
    var slotY = topBar + gap * 0.9 + ledig * 0.38;
    var trayY = slotY + ch + gap * 1.35;

    L = {
      land: land, m: m, gap: gap, topBar: topBar, botten: botten,
      cw: cw, ch: ch, x0: x0, slotY: slotY, trayY: trayY,
      total: total,
      extraKotten: (H - (trayY + ch) - botten) > 74,
      kotten: { x: W * 0.26, y: H - botten * 0.5, w: 0 }
    };
    if (trayY + ch > H - botten * 0.2) {
      /* nödvändigt på mycket låga skärmar: krymp båda raderna */
      var kvar = H - botten - slotY - 2.3 * gap;
      ch = kvar / 2;
      trayY = slotY + ch + gap * 1.35;
      L.ch = ch; L.trayY = trayY;
    }
    L.kotten.y = H - Math.max(8, botten * 0.45);
    L.kotten.w = clamp(Math.min(W * 0.20, H * 0.15), 60, 130);
    /* högtalaren: uppläsningen kan höras igen (till vänster om stjärnorna) */
    var starR = clamp(topBar * 0.24, 9, 17);
    var spkR = clamp(topBar * 0.30, 14, 22);
    L.spk = { x: W - m - starR - 3 * (starR * 2.5) - spkR * 2.0, y: topBar * 0.52, r: spkR };
  }

  function slotX(i) { return L.x0 + i * (L.cw + L.gap) + L.cw / 2; }
  function slotCY() { return L.slotY + L.ch / 2; }
  function trayCY() { return L.trayY + L.ch / 2; }

  function kortPos(it) {
    if (it.plats === 'tray') {
      var n = 0, idx = 0;
      for (var i = 0; i < G.kort.length; i++) {
        if (G.kort[i].plats === 'tray') { if (G.kort[i] === it) idx = n; n++; }
      }
      return { x: L.x0 + idx * (L.cw + L.gap) + L.cw / 2, y: trayCY() };
    }
    return { x: slotX(it.plats), y: slotCY() };
  }

  /* ---------------- spelgång ---------------- */
  function nySaga(i) {
    G.saga = i;
    G.kort = [];
    var ord = [0, 1, 2];
    var blandad = ord.slice();
    for (var k = blandad.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = blandad[k]; blandad[k] = blandad[j]; blandad[j] = t;
    }
    /* se till att inte allt ligger rätt av misstag */
    if (blandad[0] === 0 && blandad[1] === 1 && blandad[2] === 2) {
      blandad = [blandad[1], blandad[2], blandad[0]];
    }
    blandad.forEach(function (pi) { G.kort.push({ pi: pi, plats: 'tray' }); });
    G.drag = null; G.sel = -1; G.skak = 0; G.hintT = 0; G.fel = 0;
    G.klarNu = false; G.klarT = 0; G.vantat = false; G.pause = 0; G.glomd = null;
    /* instruktionen läses upp i varje saga, inte bara i den första */
    say('Sätt bilderna i ordning', true);
  }

  function startSpel() {
    G.fas = 'spel';
    G.klar = [false, false, false, false];
    G.flyg = null; G.gnistor = []; G.festNamn = -1;
    nySaga(0);
  }

  function kortISlot(i) {
    for (var k = 0; k < G.kort.length; k++) if (G.kort[k].plats === i) return G.kort[k];
    return null;
  }

  function kolla() {
    ifG: {
      for (var i = 0; i < 3; i++) if (!kortISlot(i)) break ifG;
      var ratt = true;
      for (var s = 0; s < 3; s++) if (kortISlot(s).pi !== s) { ratt = false; break; }
      if (ratt) sagaKlar(); else felOrdning();
    }
  }

  function felOrdning() {
    G.fel++;
    G.skak = 1;
    G.hintT = 3.0;
    mjukNej();
    if (G.fel === 1) say('Nästan! Börja med den första', true);
    else say('Titta på bilderna igen', true);
    var efter = G.fel;
    vanta(1.15, function () {
      if (efter !== G.fel) return;
      for (var i = 0; i < 3; i++) {
        var k = kortISlot(i);
        if (k && k.pi !== i) k.plats = 'tray';
      }
    });
  }

  function sagaKlar() {
    if (G.klarNu) return;
    G.klarNu = true;
    G.klarT = 0;
    G.klar[G.saga] = true;
    var S = SAGOR[G.saga];
    plats();
    setTimeout(fanfar, 240);
    say(S.hel, true);
    for (var i = 0; i < 18; i++) {
      G.gnistor.push({
        x: W / 2 + (Math.random() - 0.5) * W * 0.55,
        y: L.slotY + L.ch * 0.35 + Math.random() * L.ch * 0.3,
        vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 250,
        liv: 1.3, col: ['#f7c948', '#ffffff', '#e98061', '#4fae94'][i % 4]
      });
    }
    G.flyg = {
      x0: W / 2, y0: slotCY(), x1: hyllX(G.saga), y1: hyllY(),
      t: 0, dur: 0.9
    };
  }

  function nastaSaga() {
    if (G.saga + 1 >= SAGOR.length) { tillFest(); return; }
    nySaga(G.saga + 1);
  }

  function tillFest() {
    G.fas = 'fest';
    G.drag = null; G.sel = -1; G.pause = 0; G.glomd = null;
    G.festNamn = -1;
    say('Fyra sagor! Bra jobbat!', true);
    fanfar();
    for (var i = 0; i < 46; i++) {
      G.gnistor.push({
        x: W / 2 + (Math.random() - 0.5) * W * 0.7,
        y: H * 0.26 + Math.random() * H * 0.2,
        vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 320,
        liv: 1.5, col: ['#f7c948', '#e98061', '#4fae94', '#5b8fc9'][i % 4]
      });
    }
  }

  function vanta(sek, fn) { G.pause = sek; G.glomd = fn; }

  /* ---------------- pek ---------------- */
  function pos(e) {
    var b = cv.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }
  function iKort(p) {
    for (var i = G.kort.length - 1; i >= 0; i--) {
      var it = G.kort[i], q = kortPos(it);
      if (Math.abs(p.x - q.x) < L.cw / 2 + 4 && Math.abs(p.y - q.y) < L.ch / 2 + 4) return i;
    }
    return -1;
  }
  function iSlot(p) {
    for (var i = 0; i < 3; i++) {
      if (Math.abs(p.x - slotX(i)) < L.cw / 2 + L.gap * 0.4 &&
          Math.abs(p.y - slotCY()) < L.ch / 2 + L.gap * 0.5) return i;
    }
    return -1;
  }
  function iKnapp(p) {
    if (!L.igen) return false;
    var dx = p.x - L.igen.x, dy = p.y - L.igen.y;
    return dx * dx + dy * dy < L.igen.r * L.igen.r * 1.6;
  }
  function festKortAt(p) {
    if (!L.fest) return -1;
    for (var i = 0; i < L.fest.length; i++) {
      var r = L.fest[i];
      if (Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.y - r.y) < r.h / 2) return i;
    }
    return -1;
  }

  function lagger(i, slot) {
    var it = G.kort[i];
    var annan = kortISlot(slot);
    if (annan && annan !== it) annan.plats = (it.plats === 'tray' ? 'tray' : it.plats);
    it.plats = slot;
    G.sel = -1;
    plats();
    kolla();
  }

  cv.addEventListener('pointerdown', function (e) {
    ac();
    var p = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}

    if (G.fas === 'intro') { startSpel(); return; }

    /* högtalaren: hör instruktionen igen */
    if (iSpk(p)) { say('Sätt bilderna i ordning', true); return; }

    if (G.fas === 'fest') {
      if (iKnapp(p)) { startSpel(); return; }
      var fi = festKortAt(p);
      if (fi >= 0) {
        G.festNamn = fi; G.festT = 0;
        plock();
        say(SAGOR[fi].hel, true);
      }
      return;
    }

    if (G.pause > 0 || G.klarNu) return;

    var ki = iKort(p);
    if (ki >= 0) {
      var q = kortPos(G.kort[ki]);
      G.drag = { i: ki, dx: p.x - q.x, dy: p.y - q.y, x: q.x, y: q.y, moved: false, px: p.x, py: p.y };
      G.sel = ki;
      return;
    }
    var si = iSlot(p);
    if (si >= 0 && G.sel >= 0) { lagger(G.sel, si); return; }
    G.sel = -1;
  });

  cv.addEventListener('pointermove', function (e) {
    if (!G.drag) return;
    var p = pos(e), d = G.drag;
    if (!d.moved && Math.abs(p.x - d.px) + Math.abs(p.y - d.py) > 10) d.moved = true;
    if (d.moved) { d.x = p.x - d.dx; d.y = p.y - d.dy; }
  });

  function slapp(e) {
    if (!G.drag) return;
    var p = pos(e), d = G.drag;
    G.drag = null;
    if (!d.moved) { G.sel = d.i; return; }
    var si = iSlot(p);
    if (si >= 0 && Math.abs(p.x - slotX(si)) < L.cw * 0.75) { lagger(d.i, si); return; }
    /* släppt utanför: tillbaka till lådan */
    if (G.kort[d.i].plats !== 'tray') {
      G.kort[d.i].plats = 'tray';
    }
    G.sel = -1;
    plats();
  }
  cv.addEventListener('pointerup', slapp);
  cv.addEventListener('pointercancel', function () {
    if (G.drag) {
      if (G.kort[G.drag.i].plats !== 'tray') G.kort[G.drag.i].plats = 'tray';
      G.drag = null; G.sel = -1;
    }
  });

  window.addEventListener('resize', function () { layout(); });
  window.addEventListener('orientationchange', function () { setTimeout(layout, 120); });

  /* ---------------- ritning ---------------- */
  function rr(x, y, w, h, r, fill) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function circ(x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function ell(x, y, rx, ry, fill, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function textFit(str, x, y, maxW, size, col, weight) {
    var s = size;
    do {
      ctx.font = (weight || 800) + ' ' + s + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
      if (ctx.measureText(str).width <= maxW || s <= 10) break;
      s -= 1;
    } while (s > 10);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col || COL.ink;
    ctx.fillText(str, x, y);
  }

  /* ---------------- sagornas bilder (lokala 0–100) ---------------- */
  function p(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
  function ln(x1, y1, x2, y2, col, w, cap) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = col; ctx.lineWidth = w || 1; ctx.lineCap = cap || 'round'; ctx.stroke();
  }
  function pol(pts, fill, stroke, sw) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw || 1; ctx.stroke(); }
  }
  function K(x, feetY, w, opt) {
    if (window.KOTTEN) {
      try { KOTTEN.drawAtFeet(ctx, x, feetY, w, opt || {}); }
      catch (e) { errs.push('kotten: ' + e); }
    }
  }
  function sol(x, y, r) {
    ctx.save(); ctx.globalAlpha = 0.55; circ(x, y, r * 1.7, '#ffe9ad'); ctx.restore();
    circ(x, y, r, '#ffe08a');
  }

  var SCEN = {
    /* --- Bullen --- */
    mjol: function () {
      p(0, 0, 100, 100, '#f3e0c1');
      p(0, 62, 100, 38, '#e6c8a0');
      p(0, 62, 100, 3, '#d8b384');
      /* fönster */
      rr(10, 12, 26, 24, 3, '#cfe4ec');
      rr(17, 12, 2, 24, 0, '#e6c8a0');
      rr(10, 22.5, 26, 2, 0, '#e6c8a0');
      /* bord */
      p(4, 68, 92, 7, COL.wood);
      p(4, 75, 92, 3, COL.woodD);
      p(12, 78, 5, 12, COL.woodD); p(83, 78, 5, 12, COL.woodD);
      /* mjölpåse */
      ctx.save(); ctx.translate(14, 50); ctx.rotate(-0.22);
      rr(0, 0, 14, 20, 3, '#fffdf7');
      pol([[0, 3], [14, 3], [11, -2], [3, -2]], '#f0e6d4');
      rr(2, 7, 10, 4, 1, '#d9c9ae');
      ctx.restore();
      /* bunken */
      pol([[60, 56], [86, 56], [82, 69], [64, 69]], '#c9d4d9');
      ell(73, 56, 13, 3.6, '#eaf1f4');
      ell(73, 56.4, 10.5, 2.4, '#fffdf7');
      /* mjölmoln */
      ell(71, 54, 4, 2.2, '#ffffff');
      ell(76, 53.4, 3, 1.8, '#ffffff');
      /* Kotten */
      K(38, 89, 34, { wave: 0.35 });
      /* mjölstoft */
      circ(50, 50, 1.1, '#ffffff'); circ(47, 44, 0.9, '#ffffff'); circ(55, 46, 1, '#ffffff');
    },
    ugn: function () {
      p(0, 0, 100, 100, '#e9d6bb');
      p(0, 78, 100, 22, '#cdb393');
      rr(14, 26, 72, 56, 6, '#b9a48c');
      rr(14, 26, 72, 6, 6, '#cbb69e');
      rr(21, 36, 58, 34, 4, '#6f5c4b');
      /* glödbakgrund */
      var g = ctx.createLinearGradient(0, 40, 0, 70);
      g.addColorStop(0, '#f6c272'); g.addColorStop(1, '#e58b3c');
      rr(25, 40, 50, 26, 3, g);
      /* plåt och bullar */
      p(27, 58, 46, 3, '#8b745c');
      [34, 43, 52, 61].forEach(function (bx, i) {
        ell(bx, 55, 4.4, 3.4, i % 2 ? '#d99a52' : '#e0a960');
        ell(bx - 1, 54, 1.6, 1.2, '#f0c489');
      });
      /* glasruta */
      rr(25, 40, 50, 26, 3, null);
      ctx.strokeStyle = 'rgba(90,70,50,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      ln(38, 40, 38, 66, 'rgba(90,70,50,0.35)', 1.2);
      /* handtag och ratt */
      p(24, 70, 52, 6, '#8b745c');
      p(32, 74, 36, 2.4, '#f0e0c8');
      circ(80, 31, 3, '#8b745c'); circ(80, 31, 1.4, '#f0e0c8');
      /* ånga */
      ctx.save(); ctx.globalAlpha = 0.5;
      ell(40, 22, 5, 2.4, '#ffffff'); ell(52, 18, 6, 2.8, '#ffffff'); ell(64, 21, 4.5, 2.2, '#ffffff');
      ctx.restore();
    },
    bulle: function () {
      p(0, 0, 100, 100, '#f4e3c8');
      p(0, 64, 100, 36, '#e8cba6');
      p(0, 64, 100, 3, '#d8b384');
      p(4, 70, 92, 7, COL.wood);
      p(4, 77, 92, 3, COL.woodD);
      p(12, 80, 5, 13, COL.woodD); p(83, 80, 5, 13, COL.woodD);
      /* tallrik med bullar */
      ell(66, 69, 21, 5.2, '#e7dccd');
      ell(66, 68, 19, 4.3, '#fffdf7');
      [[58, 66], [68, 65.5], [77, 67]].forEach(function (b) {
        circ(b[0], b[1], 5.2, '#d99a52');
        circ(b[0] - 1, b[1] - 1.4, 2.2, '#efc288');
      });
      /* mjölkglas */
      pol([[88, 52], [97, 52], [95.5, 70], [89.5, 70]], '#eaf2f6');
      ell(92.5, 52, 4.5, 1.9, '#fdfefe');
      p(89, 58, 8, 9, '#ffffff');
      /* Kotten */
      K(32, 89, 34, { wave: 0.0 });
      /* bulle i handen, vid munnen */
      circ(47, 58, 4.2, '#d99a52');
      circ(45.8, 56.8, 1.7, '#efc288');
      circ(49.6, 56.2, 1.1, '#f7dfbb');
      /* smulor */
      circ(50, 65, 0.9, '#e0b97e'); circ(53, 69, 0.8, '#e0b97e');
    },

    /* --- Katten i trädet --- */
    kattrad: function () {
      p(0, 0, 100, 100, '#cfe7f4');
      sol(84, 16, 8);
      ell(24, 78, 34, 12, '#a9cf8f');
      p(0, 80, 100, 20, '#a9cf8f');
      p(0, 84, 100, 16, '#93bd79');
      /* träd */
      pol([[52, 96], [48, 60], [54, 60], [58, 96]], '#8a6234');
      ln(54, 66, 72, 56, '#8a6234', 3.4);
      ln(54, 74, 38, 64, '#8a6234', 3);
      circ(44, 40, 15, '#6aa84f');
      circ(63, 34, 17, '#6aa84f');
      circ(54, 26, 12, '#7bb85c');
      circ(70, 46, 9, '#5d9846');
      /* katt */
      var cx = 70, cy = 54;
      ell(cx, cy, 5.5, 4.2, '#e0913f');
      circ(cx - 4.6, cy - 4.4, 3.6, '#efa75a');
      pol([[cx - 7.4, cy - 6.4], [cx - 6.2, cy - 9.6], [cx - 4.2, cy - 7.2]], '#efa75a');
      pol([[cx - 3.2, cy - 7.2], [cx - 1.4, cy - 9.6], [cx - 1, cy - 6.4]], '#efa75a');
      circ(cx - 5.7, cy - 4.6, 0.6, '#3f3a34');
      circ(cx - 3.6, cy - 4.6, 0.6, '#3f3a34');
      ln(cx + 5, cy + 1, cx + 8.6, cy - 4, '#e0913f', 1.8);
      circ(cx + 8.6, cy - 4, 1, '#e0913f');
      /* jam-ljud */
      ctx.save(); ctx.globalAlpha = 0.85;
      ln(78, 42, 82, 38, '#ffffff', 1.6); ln(80, 47, 85, 45, '#ffffff', 1.4);
      ctx.restore();
      K(30, 92, 30, { wave: 0 });
    },
    stege: function () {
      p(0, 0, 100, 100, '#d6ecf6');
      sol(16, 16, 7);
      ell(40, 80, 46, 13, '#a9cf8f');
      p(0, 82, 100, 18, '#93bd79');
      /* stegen */
      ctx.save(); ctx.translate(60, 84); ctx.rotate(-0.30);
      p(0, -58, 2.6, 58, '#c98f4e');
      p(12, -58, 2.6, 58, '#c98f4e');
      for (var i = 0; i < 6; i++) p(0, -55 + i * 9.5, 14.6, 2.4, '#e0b075');
      ctx.restore();
      K(36, 92, 32, { wave: 0 });
      /* Kottens hand mot stegen */
      ln(46, 68, 57, 64, '#b47a44', 3, 'round');
    },
    kram: function () {
      p(0, 0, 100, 100, '#cfe7f4');
      ell(50, 82, 52, 15, '#a9cf8f');
      p(0, 84, 100, 16, '#93bd79');
      K(40, 92, 36, { wave: 0.2 });
      /* katten sitter och blir kramad */
      var cx = 64, cy = 80;
      ell(cx, cy, 7.2, 8.4, '#e0913f');
      circ(cx - 1, cy - 8.4, 4.6, '#efa75a');
      pol([[cx - 5.6, cy - 10.6], [cx - 4.6, cy - 14.4], [cx - 2, cy - 11.6]], '#efa75a');
      pol([[cx - 0.4, cy - 11.8], [cx + 2, cy - 14.4], [cx + 2.4, cy - 10.4]], '#efa75a');
      circ(cx - 2.4, cy - 8.8, 0.7, '#3f3a34');
      circ(cx + 0.4, cy - 8.8, 0.7, '#3f3a34');
      ln(cx + 2, cy + 3, cx + 8.6, cy - 2, '#e0913f', 2);
      ln(cx, cy + 8.4, cx - 7, cy + 9, '#e0913f', 2);
      /* hjärta */
      ctx.save(); ctx.translate(52, 52); ctx.scale(0.85, 0.85);
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.bezierCurveTo(-8, -2, -6, -10, 0, -5);
      ctx.bezierCurveTo(6, -10, 8, -2, 0, 5);
      ctx.fillStyle = '#ef7f92'; ctx.fill();
      ctx.restore();
    },

    /* --- Snögubben --- */
    snofall: function () {
      var g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, '#cfdce8'); g.addColorStop(1, '#eaf1f6');
      p(0, 0, 100, 100, g);
      ell(22, 82, 44, 15, '#f7fbff');
      p(0, 84, 100, 16, '#ffffff');
      circ(80, 74, 12, '#eef4fa');
      K(50, 90, 32, { wave: 0.5 });
      ctx.save(); ctx.globalAlpha = 0.95;
      [[12, 18], [28, 30], [44, 12], [60, 26], [76, 14], [88, 40], [18, 50], [66, 52], [36, 44], [90, 64]]
        .forEach(function (f, i) {
          circ(f[0], f[1], i % 3 === 0 ? 1.6 : 1.1, '#ffffff');
        });
      ctx.restore();
      /* halsduk */
      rr(41, 62, 18, 4.4, 2, '#e98061');
      rr(53, 64, 4.4, 9, 2, '#c9654a');
    },
    rulla: function () {
      var g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, '#d3e0ec'); g.addColorStop(1, '#edf3f8');
      p(0, 0, 100, 100, g);
      ell(50, 84, 54, 14, '#ffffff');
      p(0, 86, 100, 14, '#f4f9fd');
      /* stor snöboll */
      circ(66, 70, 19, '#eef4fa');
      circ(60, 64, 8, '#ffffff');
      ctx.save(); ctx.globalAlpha = 0.5;
      circ(74, 78, 5, '#d3e2ee');
      ctx.restore();
      /* spår i snön */
      ln(20, 88, 42, 84, 'rgba(150,175,195,0.6)', 1.4);
      ln(14, 92, 38, 88, 'rgba(150,175,195,0.5)', 1.2);
      K(30, 92, 30, { wave: 0 });
      /* händer mot bollen */
      ln(42, 70, 50, 68, '#b47a44', 3, 'round');
    },
    gubbe: function () {
      var g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, '#cfdce8'); g.addColorStop(1, '#eef4fa');
      p(0, 0, 100, 100, g);
      ell(56, 86, 52, 14, '#ffffff');
      circ(60, 74, 20, '#f4f9fd');
      circ(60, 50, 14, '#f8fcff');
      circ(60, 32, 10, '#fdfeff');
      /* ögon, näsa */
      circ(56.6, 30, 1.2, '#3f3a34');
      circ(63.4, 30, 1.2, '#3f3a34');
      pol([[60, 33], [72, 34.6], [60, 37]], '#e8944a');
      for (var i = 0; i < 3; i++) circ(60, 46 + i * 6, 1.1, '#3f3a34');
      /* hatt */
      p(52, 23, 16, 2.6, '#4a3f39');
      p(55, 14, 10, 9, '#5b4b44');
      /* halsduk */
      rr(52, 40, 16, 4, 2, '#e98061');
      rr(63, 42, 4, 9, 2, '#c9654a');
      /* pinnar */
      ln(46, 50, 34, 42, '#7f501f', 2.2);
      ln(74, 50, 86, 42, '#7f501f', 2.2);
      K(22, 92, 28, { wave: 0 });
    },

    /* --- Kvällen --- */
    grot: function () {
      var g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, '#4d4059'); g.addColorStop(1, '#6d5a70');
      p(0, 0, 100, 100, g);
      /* fönster med måne */
      rr(70, 12, 22, 20, 3, '#2b3450');
      circ(84, 20, 4.4, '#f7e7b0');
      circ(81, 24, 5.2, '#2b3450');
      circ(78, 27, 0.8, '#ffffff');
      rr(70, 12, 22, 20, 3, null);
      ctx.strokeStyle = '#8a7a6d'; ctx.lineWidth = 1.6; ctx.stroke();
      /* lampa */
      ln(30, 0, 30, 14, '#c9b79c', 1.2);
      pol([[21, 26], [39, 26], [35, 15], [25, 15]], '#f6d68a');
      ctx.save(); ctx.globalAlpha = 0.22;
      pol([[14, 96], [46, 96], [36, 26], [24, 26]], '#ffe9ad');
      ctx.restore();
      /* bord */
      p(6, 66, 78, 6, '#8a5c37');
      p(10, 72, 5, 18, '#6f4728'); p(75, 72, 5, 18, '#6f4728');
      /* gröttallrik */
      ell(44, 64, 15, 4.4, '#cfd7dc');
      ell(44, 63, 13, 3.4, '#f3e6c8');
      ell(44, 62, 8, 2.2, '#fff6e0');
      ln(56, 58, 44, 61, '#cfd7dc', 1.8);
      /* ånga */
      ctx.save(); ctx.globalAlpha = 0.42;
      ell(40, 54, 3.4, 1.6, '#ffffff'); ell(46, 49, 4, 1.8, '#ffffff'); ell(42, 44, 2.8, 1.4, '#ffffff');
      ctx.restore();
      K(26, 90, 30, { wave: 0 });
    },
    tander: function () {
      p(0, 0, 100, 100, '#dfe9e4');
      p(0, 76, 100, 24, '#c9d8d1');
      /* spegel */
      rr(10, 14, 30, 32, 4, '#c3d9e2');
      rr(10, 14, 30, 32, 4, null); ctx.strokeStyle = '#b08e6a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.45;
      pol([[16, 40], [24, 18], [30, 18], [20, 42]], '#ffffff');
      ctx.restore();
      /* tvättställ */
      p(6, 46, 38, 4, '#f2f6f4');
      rr(14, 34, 22, 12, 5, '#f7fbfa');
      ln(25, 44, 25, 50, '#b9c8c2', 2);
      circ(25, 35, 1.4, '#9fb5ae');
      /* glas med tandborste */
      rr(88, 46, 8, 14, 3, '#e6eef1');
      ln(92, 46, 90, 30, '#ffffff', 2.2);
      p(88.6, 26, 3.4, 5, '#7fc9de');
      /* Kotten */
      K(52, 90, 32, { wave: 0.15 });
      /* tandborste i handen */
      ctx.save(); ctx.translate(64, 66); ctx.rotate(-0.5);
      rr(0, 0, 3.4, 16, 1.6, '#ffffff');
      rr(0, -5, 3.4, 6, 1.4, '#7fc9de');
      ctx.restore();
      /* skum */
      circ(72, 58, 1.8, '#ffffff'); circ(75, 55, 1.3, '#ffffff'); circ(69, 55, 1.1, '#ffffff');
    },
    sover: function () {
      var g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, '#38415c'); g.addColorStop(1, '#55617c');
      p(0, 0, 100, 100, g);
      /* fönster */
      rr(66, 10, 26, 22, 3, '#222a44');
      circ(84, 18, 4.6, '#f7e7b0');
      circ(81, 22, 5.4, '#222a44');
      [[70, 15], [74, 25], [88, 26], [78, 19]].forEach(function (s) {
        circ(s[0], s[1], 0.8, '#ffffff');
      });
      rr(66, 10, 26, 22, 3, null); ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 1.6; ctx.stroke();
      /* säng */
      p(6, 42, 9, 46, '#8a5c37');
      rr(15, 62, 80, 10, 3, '#f2e6d2');
      rr(15, 70, 80, 18, 3, '#d98a72');
      rr(15, 64, 60, 8, 3, '#e8b09e');
      /* kudde */
      ell(30, 62, 12, 5, '#fffdf7');
      /* Kotten sover, täckt av filten */
      K(46, 74, 26, { wave: 0 });
      rr(34, 70, 50, 8, 3, '#d98a72');
      rr(34, 68, 50, 4, 2, '#e8b09e');
      /* zzz */
      ctx.save(); ctx.globalAlpha = 0.85;
      ctx.font = 'bold 9px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#f7e7b0';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('z', 56, 52); ctx.fillText('z', 62, 44); ctx.fillText('z', 68, 36);
      ctx.restore();
    }
  };

  function drawBild(id, x, y, w, h) {
    var f = SCEN[id];
    if (!f) return;
    ctx.save();
    rr(x, y, w, h, Math.min(w, h) * 0.06, null);
    ctx.clip();
    /* cover: bevara proportionerna, beskär kanterna */
    var s = Math.max(w, h) / 100;
    ctx.translate(x + (w - 100 * s) / 2, y + (h - 100 * s) / 2);
    ctx.scale(s, s);
    p(0, 0, 100, 100, '#f4ead9');
    f();
    ctx.restore();
  }

  /* ---------------- bakgrund ---------------- */
  function drawSpk(t) {
    var s = L.spk;
    if (!s) return;
    circ(s.x, s.y, s.r, 'rgba(255,255,255,0.82)');
    ctx.save();
    ctx.strokeStyle = 'rgba(63,58,52,0.18)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = COL.ink;
    var r = s.r;
    ctx.beginPath();
    ctx.moveTo(s.x - r * 0.46, s.y - r * 0.16);
    ctx.lineTo(s.x - r * 0.14, s.y - r * 0.16);
    ctx.lineTo(s.x + r * 0.18, s.y - r * 0.46);
    ctx.lineTo(s.x + r * 0.18, s.y + r * 0.46);
    ctx.lineTo(s.x - r * 0.14, s.y + r * 0.16);
    ctx.lineTo(s.x - r * 0.46, s.y + r * 0.16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    var pul = 1 + 0.10 * Math.sin(t * 4);
    ctx.beginPath(); ctx.arc(s.x + r * 0.30, s.y, r * 0.34 * pul, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x + r * 0.30, s.y, r * 0.58 * pul, -0.9, 0.9); ctx.stroke();
    ctx.restore();
  }

  function iSpk(p) {
    if (!L.spk) return false;
    var dx = p.x - L.spk.x, dy = p.y - L.spk.y, r = L.spk.r * 1.35;
    return dx * dx + dy * dy < r * r;
  }

  function drawBg(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COL.sky1);
    g.addColorStop(1, COL.sky2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var sx = W * 0.90, sy = L.topBar * 0.55, sr = clamp(Math.min(W, H) * 0.026, 10, 22);
    ctx.save(); ctx.globalAlpha = 0.5; circ(sx, sy, sr * 1.8, '#ffeec4'); ctx.restore();
    circ(sx, sy, sr, '#ffe4a0');

    ctx.save(); ctx.globalAlpha = 0.55;
    for (var i = 0; i < 3; i++) {
      var cx = ((t * 6 + i * 430 + 40) % (W + 260)) - 130;
      var cy = L.topBar + 18 + i * 20;
      ell(cx, cy, 16, 9, '#ffffff');
      ell(cx + 20, cy - 4, 20, 12, '#ffffff');
      ell(cx + 40, cy + 1, 12, 8, '#ffffff');
    }
    ctx.restore();
  }

  /* ---------------- kort och platser ---------------- */
  function drawSlot(i, t) {
    var x = slotX(i) - L.cw / 2, y = L.slotY;
    var k = kortISlot(i);
    if (!k) {
      ctx.save();
      ctx.setLineDash([L.cw * 0.055, L.cw * 0.045]);
      ctx.lineWidth = Math.max(2, L.cw * 0.018);
      ctx.strokeStyle = (G.hintT > 0 && i === 0) ? COL.coral : 'rgba(168,143,110,0.45)';
      rr(x, y, L.cw, L.ch, Math.min(14, L.cw * 0.06), null);
      ctx.stroke();
      ctx.restore();
      var storlek = Math.min(L.cw, L.ch) * 0.44;
      ctx.save();
      ctx.globalAlpha = (G.hintT > 0 && i === 0) ? 0.55 : 0.22;
      ctx.font = 'bold ' + Math.round(storlek) + 'px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = (G.hintT > 0 && i === 0) ? COL.coralD : '#7f6a52';
      ctx.fillText(String(i + 1), x + L.cw / 2, y + L.ch / 2 + storlek * 0.04);
      ctx.restore();
      return;
    }
    drawKort(k, slotX(i), slotCY(), L.cw, L.ch, t, false);
    /* liten siffra i hörnet så ordningen syns även när kortet ligger där */
    ctx.save();
    ctx.globalAlpha = 0.9;
    circ(x + 13, y + 13, 11, 'rgba(74,63,57,0.62)');
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffdf7';
    ctx.fillText(String(i + 1), x + 13, y + 14);
    ctx.restore();
  }

  function drawKort(k, cx, cy, w, h, t, lyft) {
    var x = cx - w / 2, y = cy - h / 2;
    var s = lyft ? 1.05 : 1;
    ctx.save();
    if (s !== 1) {
      ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    }
    ctx.save();
    ctx.globalAlpha = lyft ? 0.26 : 0.16;
    rr(x + 2, y + 4 + (lyft ? 6 : 0), w, h, Math.min(16, w * 0.07), '#3f3a34');
    ctx.restore();
    rr(x, y, w, h, Math.min(16, w * 0.07), COL.card);
    drawBild(SAGOR[G.saga].scener[k.pi], x + 5, y + 5, w - 10, h - 10);
    rr(x + 0.9 + 0.5, y + 0.9 + 0.5, w - 2, h - 2, Math.min(16, w * 0.07), null);
    ctx.strokeStyle = lyft ? COL.woodD : COL.cardEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawLada(t) {
    var y = L.trayY - L.gap * 0.45;
    ctx.save();
    ctx.globalAlpha = 0.55;
    rr(L.x0 - L.gap * 0.6, y, L.total + L.gap * 1.2, L.ch + L.gap * 1.1,
       Math.min(22, L.cw * 0.09), 'rgba(216,164,100,0.30)');
    ctx.restore();
  }

  /* ---------------- skärmar ---------------- */
  function drawHyll(t) {
    var n = 4, r = clamp(L.topBar * 0.24, 9, 17), gapx = r * 2.5;
    var x0 = W - L.m - r - (n - 1) * gapx;
    for (var i = 0; i < n; i++) {
      var x = x0 + i * gapx, y = L.topBar * 0.52;
      circ(x, y, r, G.klar[i] ? COL.star : 'rgba(255,255,255,0.62)');
      if (G.klar[i]) {
        ctx.save();
        ctx.strokeStyle = COL.starD; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(x, y); ctx.scale(r * 0.052, r * 0.052);
        ctx.beginPath();
        for (var k = 0; k < 10; k++) {
          var a = -Math.PI / 2 + k * Math.PI / 5;
          var rad = k % 2 ? 0.44 : 1;
          ctx.lineTo(Math.cos(a) * rad * 100, Math.sin(a) * rad * 100);
        }
        ctx.closePath(); ctx.fillStyle = '#fff8e0'; ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#b9a184'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawIntro(t) {
    var titelY = H * 0.20;
    textFit('Först och sen', W / 2, titelY, W * 0.8, clamp(Math.min(W, H) * 0.115, 26, 74), COL.ink, 800);
    textFit('lägg sagan i ordning', W / 2, titelY + clamp(H * 0.062, 20, 44),
            W * 0.8, clamp(Math.min(W, H) * 0.045, 13, 30), COL.muted, 700);

    /* tre kort i solfjäder */
    var cw = clamp(Math.min(W * 0.24, H * 0.20), 70, 190);
    var ch = cw * 1.0;
    var cy = H * 0.53;
    var gapx = cw * 0.62;
    var sc = [0, 1, 2].map(function (i) { return SAGOR[0].scener[i]; });
    for (var i = 0; i < 3; i++) {
      var x = W / 2 + (i - 1) * gapx;
      var rot = (i - 1) * 0.10;
      ctx.save();
      ctx.translate(x, cy + (i === 1 ? -ch * 0.06 : 0));
      ctx.rotate(rot);
      ctx.save();
      ctx.globalAlpha = 0.18;
      rr(-cw / 2 + 3, -ch / 2 + 6, cw, ch, 14, '#3f3a34');
      ctx.restore();
      rr(-cw / 2, -ch / 2, cw, ch, 14, COL.card);
      drawBild(sc[i], -cw / 2 + 6, -ch / 2 + 6, cw - 12, ch - 12);
      rr(-cw / 2, -ch / 2, cw, ch, 14, null);
      ctx.strokeStyle = COL.cardEdge; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }

    /* Kotten bredvid */
    var kw = clamp(Math.min(W, H) * 0.20, 70, 150);
    var kx = W * 0.16, ky = H * 0.94;
    ctx.save(); ctx.globalAlpha = 0.16;
    ell(kx, ky - 2, kw * 0.28, kw * 0.05, '#3f3a34');
    ctx.restore();
    K(kx, ky, kw, { wave: 0.5 + 0.5 * Math.sin(t * 5) });

    var br = clamp(Math.min(W, H) * 0.085, 30, 58);
    var bx = W * 0.62, by = H * 0.83;
    drawVidare(bx, by, br, 'play', t);
    L.start = { x: bx, y: by, r: br };
    textFit('tryck för att börja', W / 2, H - clamp(H * 0.035, 12, 26),
            W * 0.6, clamp(Math.min(W, H) * 0.030, 10, 17), COL.muted, 700);
  }

  function drawVidare(x, y, r, typ, t) {
    var puls = 1 + 0.035 * Math.sin(t * 6.2);
    ctx.save();
    ctx.translate(x, y); ctx.scale(puls, puls);
    ctx.globalAlpha = 0.18;
    circ(0, 3, r, '#3f3a34');
    ctx.globalAlpha = 1;
    circ(0, 0, r, COL.teal);
    circ(0, 0, r * 0.88, COL.tealD);
    circ(0, 0, r * 0.80, '#4fae94');
    ctx.fillStyle = '#ffffff';
    if (typ === 'play' || typ === 'again') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.20, -r * 0.34);
      ctx.lineTo(r * 0.36, 0);
      ctx.lineTo(-r * 0.20, r * 0.34);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.32);
      ctx.lineTo(r * 0.30, 0);
      ctx.lineTo(-r * 0.24, r * 0.32);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawSpel(t) {
    drawLada(t);

    var S = SAGOR[G.saga];
    var ts = clamp(L.topBar * 0.28, 11, 20);
    ctx.save();
    ctx.font = '700 ' + ts + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.muted;
    ctx.fillText(S.namn, Math.max(L.m, 78), L.topBar * 0.52, W * 0.40);
    ctx.restore();

    drawHyll(t);

    for (var i = 0; i < 3; i++) drawSlot(i, t);

    /* kort kvar i lådan */
    for (var j = 0; j < G.kort.length; j++) {
      var it = G.kort[j];
      if (it.plats !== 'tray') continue;
      if (G.drag && G.drag.i === j && G.drag.moved) continue;
      var q = kortPos(it);
      drawKort(it, q.x, q.y, L.cw, L.ch, t, G.sel === j);
    }

    /* kortet som dras */
    if (G.drag && G.drag.moved) {
      drawKort(G.kort[G.drag.i], G.drag.x, G.drag.y, L.cw, L.ch, t, true);
    }

    drawFlyg(t);

    if (L.extraKotten) {
      var k = L.kotten;
      ctx.save(); ctx.globalAlpha = 0.16;
      ell(k.x, k.y - 2, k.w * 0.28, k.w * 0.05, '#3f3a34');
      ctx.restore();
      K(k.x, k.y, k.w, { wave: (G.klarNu ? 0.5 + 0.5 * Math.sin(t * 5) : 0) });
    }

    if (G.skak > 0) {
      ctx.save();
      ctx.globalAlpha = G.skak * 0.16;
      ctx.fillStyle = COL.coral;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawFlyg(t) {
    if (!G.flyg) return;
    var f = G.flyg, p = clamp(f.t / f.dur, 0, 1);
    var e = 1 - Math.pow(1 - p, 3);
    var x = f.x0 + (f.x1 - f.x0) * e;
    var y = f.y0 + (f.y1 - f.y0) * e - Math.sin(p * Math.PI) * H * 0.08;
    var r = clamp(L.topBar * 0.26, 9, 18);
    ctx.save();
    ctx.translate(x, y); ctx.scale(r * 0.042, r * 0.042);
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5;
      var rad = k % 2 ? 0.42 : 1;
      ctx.lineTo(Math.cos(a) * rad * 100, Math.sin(a) * rad * 100);
    }
    ctx.closePath(); ctx.fillStyle = COL.star; ctx.fill();
    ctx.restore();
  }

  function drawFest(t) {
    var titelY = L.topBar * 0.95;
    textFit('Fyra sagor!', W / 2, titelY, W * 0.8, clamp(Math.min(W, H) * 0.062, 18, 40), COL.ink, 800);

    var cols = W > H * 1.2 ? 4 : 2;
    var rows = Math.ceil(4 / cols);
    var top = titelY + clamp(H * 0.055, 22, 46);
    var bottenFri = clamp(H * 0.24, 79, 200);
    var availW = W - 2 * L.m * 1.6;
    var availH = H - top - bottenFri;
    var cw = Math.min((availW - (cols - 1) * L.gap * 1.4) / cols,
                      (availH - (rows - 1) * L.gap * 1.4) / rows / 1.02);
    cw = Math.min(cw, 240);
    var ch = cw * 1.02;
    var totW = cols * cw + (cols - 1) * L.gap * 1.4;
    var totH = rows * ch + (rows - 1) * L.gap * 1.4;
    var x0 = W / 2 - totW / 2 + cw / 2;
    var y0 = top + (availH - totH) / 2 + ch / 2;

    L.fest = [];
    for (var i = 0; i < 4; i++) {
      var cx = x0 + (i % cols) * (cw + L.gap * 1.4);
      var cy = y0 + Math.floor(i / cols) * (ch + L.gap * 1.4);
      L.fest.push({ x: cx, y: cy, w: cw, h: ch });
      var lyft = (G.festNamn === i && G.festT < 1.2);
      ctx.save();
      if (lyft) { ctx.translate(cx, cy); ctx.scale(1.05, 1.05); ctx.translate(-cx, -cy); }
      ctx.save(); ctx.globalAlpha = 0.16;
      rr(cx - cw / 2 + 3, cy - ch / 2 + 5, cw, ch, 14, '#3f3a34');
      ctx.restore();
      rr(cx - cw / 2, cy - ch / 2, cw, ch, 14, COL.card);
      drawBild(SAGOR[i].scener[2], cx - cw / 2 + 5, cy - ch / 2 + 5, cw - 10, ch - 10);
      rr(cx - cw / 2, cy - ch / 2, cw, ch, 14, null);
      ctx.strokeStyle = COL.cardEdge; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }

    var br = clamp(Math.min(W, H) * 0.072, 28, 50);
    var bx = W / 2, by = H - clamp(H * 0.13, 46, 96);
    drawVidare(bx, by, br, 'again', t);
    L.igen = { x: bx, y: by, r: br };
    textFit('en gång till', W / 2, by + br + clamp(H * 0.035, 12, 26),
            W * 0.5, clamp(Math.min(W, H) * 0.030, 10, 17), COL.muted, 700);
  }

  function drawGnistor(dt) {
    for (var i = G.gnistor.length - 1; i >= 0; i--) {
      var g = G.gnistor[i];
      g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 260 * dt; g.liv -= dt;
      if (g.liv <= 0) { G.gnistor.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, g.liv);
      circ(g.x, g.y, 3.2, g.col);
      ctx.restore();
    }
  }

  function draw(t) {
    try {
      drawBg(t);
      drawSpk(t);
      if (G.fas === 'intro') { drawIntro(t); }
      else if (G.fas === 'spel') { drawSpel(t); }
      else { drawFest(t); }
    } catch (e) {
      errs.push(String((e && e.stack) || e));
      if (errs.length > 20) errs.shift();
    }
  }

  function update(dt) {
    if (G.hintT > 0) G.hintT = Math.max(0, G.hintT - dt);
    if (G.skak > 0) G.skak = Math.max(0, G.skak - dt * 2.0);
    if (G.festT < 5) G.festT += dt;
    if (G.klarNu) {
      G.klarT += dt;
      if (G.klarT > VILA && !G.vantat && G.auto) {
        G.vantat = true;
        vanta(0.3, function () { G.vantat = false; nastaSaga(); });
      }
    }
    if (G.flyg) {
      G.flyg.t += dt;
      if (G.flyg.t > G.flyg.dur + 0.15) G.flyg = null;
    }
    if (G.pause > 0) {
      G.pause -= dt;
      if (G.pause <= 0) {
        var f = G.glomd; G.glomd = null;
        if (f) f();
      }
    }
  }

  function plats() { try { if (window.__sma) window.__sma('plats'); } catch (e) {} }

  var forra = performance.now();
  function frame(ts) {
    try {
      nu = ts / 1000;
      var dt = Math.min(0.05, (ts - forra) / 1000);
      forra = ts;
      update(dt);
      draw(nu);
      drawGnistor(dt);
    } catch (e) {
      errs.push(String((e && e.stack) || e));
      if (errs.length > 20) errs.shift();
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- testkrok ---------------- */
  window.__fs = {
    state: function () {
      return {
        fas: G.fas, saga: G.saga, klar: G.klar.slice(),
        platser: [0, 1, 2].map(function (i) {
          var k = kortISlot(i);
          return k ? k.pi : null;
        }),
        kort: G.kort.map(function (k) { return { pi: k.pi, plats: k.plats }; }),
        fel: G.fel, klarNu: G.klarNu, sel: G.sel,
        W: W, H: H, cw: Math.round(L.cw), ch: Math.round(L.ch),
        slotY: Math.round(L.slotY), trayY: Math.round(L.trayY),
        igen: L.igen ? { x: Math.round(L.igen.x), y: Math.round(L.igen.y), r: Math.round(L.igen.r) } : null,
        start: L.start ? { x: Math.round(L.start.x), y: Math.round(L.start.y), r: Math.round(L.start.r) } : null,
        errs: errs.length
      };
    },
    start: function () { startSpel(); return this.state(); },
    saga: function (i) { nySaga(i); return this.state(); },
    kortPos: function (pi) {
      for (var i = 0; i < G.kort.length; i++) {
        if (G.kort[i].pi === pi) {
          var q = kortPos(G.kort[i]);
          return { x: Math.round(q.x), y: Math.round(q.y), plats: G.kort[i].plats };
        }
      }
      return null;
    },
    slot: function (i) { return { x: Math.round(slotX(i)), y: Math.round(slotCY()) }; },
    lagg: function (pi, slot) {
      for (var i = 0; i < G.kort.length; i++) if (G.kort[i].pi === pi) { lagger(i, slot); break; }
      return this.state();
    },
    auto: function (v) { G.auto = v !== false; return G.auto; },
    nasta: function () { G.pause = 0; G.glomd = null; G.klarNu = false; G.klarT = 0; G.vantat = false; nastaSaga(); return this.state(); },
    fest: function () { tillFest(); return this.state(); },
    rita: function () { return { sla: 0 }; },
    errs: function () { return errs.slice(); }
  };

  layout();
  requestAnimationFrame(frame);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();