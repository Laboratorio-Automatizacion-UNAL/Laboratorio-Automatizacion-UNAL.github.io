/*
 * LAB AUTO · Figuras interactivas de la página "Mecanismos, motores y servomecanismos".
 * Todo se calcula en el navegador (sin librerías), con integración numérica sencilla.
 */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  // Paleta de las figuras en lienzo: se recalcula en cada dibujo según el tema claro u oscuro
  const PALETAS = {
    claro: { AC: "#005e88", GR: "#9aa3ad", TX: "#1f2328", VE: "#15803d", AM: "#b45309", RO: "#b91c1c", rejilla: "#eef0f2", marco: "#c9ced3", eje: "#57606a", papel: "#fff",
      zona: "#e8f1f6", pieza: "#cfe0ea", guia: "#f1f3f5", guia2: "#e3e6e9", leyenda: "rgba(255,255,255,.9)", arista: "#dfe3e7", estela: "rgba(0,94,136,.35)", acopl: "rgba(61,127,163,.18)", azul2: "#3d7fa3", gris2: "#5b6b78" },
    oscuro: { AC: "#6cb6e0", GR: "#6e7781", TX: "#e6edf3", VE: "#4ade80", AM: "#f0a040", RO: "#f87171", rejilla: "#252d37", marco: "#46505c", eje: "#9da7b3", papel: "#1b222b",
      zona: "#15303f", pieza: "#24465a", guia: "#222a34", guia2: "#2d3540", leyenda: "rgba(27,34,43,.92)", arista: "#3a4450", estela: "rgba(108,182,224,.4)", acopl: "rgba(108,182,224,.18)", azul2: "#4f9cc9", gris2: "#8b98a6" }
  };
  let K = PALETAS.claro, AC = K.AC, GR = K.GR, TX = K.TX, VE = K.VE, AM = K.AM, RO = K.RO;
  function paleta() { K = PALETAS[document.documentElement.getAttribute("data-tema") === "oscuro" ? "oscuro" : "claro"]; ({ AC, GR, TX, VE, AM, RO } = K); }

  /* ---------- utilidades de lienzo y gráficas ---------- */
  function lienzo(c) {
    const r = window.devicePixelRatio || 1, w = c.clientWidth || c.width, h = Math.round(w * (+c.dataset.ratio || 0.5));
    if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); c.style.height = h + "px"; }
    paleta(); const g = c.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "12px Inter, system-ui, sans-serif"; g.lineJoin = "round"; g.lineCap = "round";
    return { g, w, h };
  }
  function bind(raiz, fn) {
    raiz.querySelectorAll("input[type=range]").forEach(inp => {
      const out = raiz.querySelector(`output[for="${inp.id}"]`);
      const pinta = () => { if (out) out.textContent = (+inp.value).toFixed(+(inp.dataset.dec || 0)) + (inp.dataset.u || ""); };
      inp.addEventListener("input", () => { pinta(); fn(); }); pinta();
    });
  }
  const val = id => +document.getElementById(id).value;
  // Gráfica xy: series [{x:[], y:[], c, w, dash, nombre}]
  function grafica(c, series, o) {
    const { g, w, h } = lienzo(c); o = o || {};
    const m = { l: 52, r: 14, t: 14, b: 34 }; const W = w - m.l - m.r, H = h - m.t - m.b;
    let xs = [], ys = []; series.forEach(s => { xs = xs.concat(s.x); ys = ys.concat(s.y.filter(Number.isFinite)); });
    let x0 = o.x0 ?? Math.min(...xs), x1 = o.x1 ?? Math.max(...xs), y0 = o.y0 ?? Math.min(0, ...ys), y1 = o.y1 ?? Math.max(...ys);
    if (y1 - y0 < 1e-9) { y1 += 1; y0 -= 1; } if (o.y0 == null && o.y1 == null) { const p = (y1 - y0) * 0.08; y1 += p; if (y0 < 0) y0 -= p; }
    const lx = o.logx; const fx = x => m.l + (lx ? (Math.log10(x) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0)) : (x - x0) / (x1 - x0)) * W;
    const fy = y => m.t + (1 - (y - y0) / (y1 - y0)) * H;
    g.strokeStyle = K.rejilla; g.lineWidth = 1; g.fillStyle = K.eje; g.textAlign = "center";
    const ticks = (a, b, n) => { const st = Math.pow(10, Math.floor(Math.log10((b - a) / n))); const k = [1, 2, 5, 10].find(f => (b - a) / (st * f) <= n) * st; const r = []; for (let v = Math.ceil(a / k) * k; v <= b + 1e-9; v += k) r.push(+v.toPrecision(10)); return r; };
    const tx = lx ? (() => { const r = []; for (let e = Math.ceil(Math.log10(x0)); e <= Math.log10(x1); e++) r.push(Math.pow(10, e)); return r; })() : ticks(x0, x1, 6);
    tx.forEach(v => { const X = fx(v); g.beginPath(); g.moveTo(X, m.t); g.lineTo(X, m.t + H); g.stroke(); g.fillText(lx ? (v >= 1 ? v : v.toString()) : +v.toFixed(4), X, h - m.b + 15); });
    g.textAlign = "right"; ticks(y0, y1, 5).forEach(v => { const Y = fy(v); g.beginPath(); g.moveTo(m.l, Y); g.lineTo(m.l + W, Y); g.stroke(); g.fillText(+v.toFixed(4), m.l - 6, Y + 4); });
    g.strokeStyle = K.marco; g.strokeRect(m.l, m.t, W, H);
    if (y0 < 0 && y1 > 0) { g.strokeStyle = K.marco; g.beginPath(); g.moveTo(m.l, fy(0)); g.lineTo(m.l + W, fy(0)); g.stroke(); }
    g.save(); g.beginPath(); g.rect(m.l, m.t, W, H); g.clip();
    (o.hlines || []).forEach(l => { g.strokeStyle = l.c || GR; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(m.l, fy(l.y)); g.lineTo(m.l + W, fy(l.y)); g.stroke(); g.setLineDash([]); });
    (o.vlines || []).forEach(l => { g.strokeStyle = l.c || GR; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(fx(l.x), m.t); g.lineTo(fx(l.x), m.t + H); g.stroke(); g.setLineDash([]); });
    series.forEach(s => { g.strokeStyle = s.c || AC; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []); g.beginPath(); let on = false;
      s.x.forEach((x, i) => { const y = s.y[i]; if (!Number.isFinite(y)) { on = false; return; } const X = fx(x), Y = fy(Math.max(y0 - (y1 - y0), Math.min(y1 + (y1 - y0), y))); if (!on) { g.moveTo(X, Y); on = true; } else if (s.escalon) { g.lineTo(X, fy(s.y[i - 1])); g.lineTo(X, Y); } else g.lineTo(X, Y); }); g.stroke(); g.setLineDash([]); });
    (o.puntos || []).forEach(p => { g.fillStyle = p.c || RO; g.beginPath(); g.arc(fx(p.x), fy(p.y), 4, 0, 7); g.fill(); });
    g.restore();
    g.fillStyle = K.eje; g.textAlign = "center"; if (o.ex) g.fillText(o.ex, m.l + W / 2, h - 4);
    if (o.ey) { g.save(); g.translate(12, m.t + H / 2); g.rotate(-Math.PI / 2); g.fillText(o.ey, 0, 0); g.restore(); }
    let ly = m.t + 6; g.textAlign = "left"; const leg = series.filter(s => s.nombre);
    if (leg.length) { const lw = Math.max(...leg.map(s => g.measureText(s.nombre).width)) + 40, lx0 = m.l + W - lw; g.fillStyle = K.leyenda; g.fillRect(lx0 - 4, m.t + 2, lw, leg.length * 16 + 6);
      leg.forEach(s => { g.strokeStyle = s.c || AC; g.lineWidth = 2; g.setLineDash(s.dash || []); g.beginPath(); g.moveTo(lx0, ly + 4); g.lineTo(lx0 + 22, ly + 4); g.stroke(); g.setLineDash([]); g.fillStyle = TX; g.fillText(s.nombre, lx0 + 28, ly + 8); ly += 16; }); }
    return { fx, fy };
  }
  const anim = (fn) => { let vivo = true, t0 = performance.now(); const io = new IntersectionObserver(e => { vivo = e[0].isIntersecting; }); return (el) => { io.observe(el); const paso = (t) => { if (vivo) fn((t - t0) / 1000); requestAnimationFrame(paso); }; requestAnimationFrame(paso); }; };
  const art = (g, x, y, r) => { g.fillStyle = K.papel; g.strokeStyle = TX; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r || 4.5, 0, 7); g.fill(); g.stroke(); };
  const tierra = (g, x, y) => { g.strokeStyle = TX; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 9, y + 12); g.lineTo(x, y); g.lineTo(x + 9, y + 12); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x - 14, y + 12); g.lineTo(x + 14, y + 12); g.stroke(); for (let i = -12; i <= 12; i += 6) { g.beginPath(); g.moveTo(x + i, y + 12); g.lineTo(x + i - 5, y + 18); g.stroke(); } };
  const barra = (g, a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w || 6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };

  /* ---------- 1. Cadena abierta 2R ---------- */
  function fig2R() {
    const raiz = $("#i-2r"); if (!raiz) return; const c = raiz.querySelector("canvas");
    const dibuja = () => {
      const { g, w, h } = lienzo(c); const l1 = val("r2-l1"), l2 = val("r2-l2"), t1 = val("r2-t1") * Math.PI / 180, t2 = val("r2-t2") * Math.PI / 180;
      const E = Math.min(w, h * 2) / (2.3 * (l1 + l2)) * 1.0, O = [w / 2, h - 30];
      const P = (x, y) => [O[0] + x * E, O[1] - y * E];
      g.fillStyle = K.zona; g.beginPath(); g.arc(O[0], O[1], (l1 + l2) * E, Math.PI, 0); g.fill();
      g.fillStyle = K.papel; g.beginPath(); g.arc(O[0], O[1], Math.abs(l1 - l2) * E, Math.PI, 0); g.fill();
      const A = [l1 * Math.cos(t1), l1 * Math.sin(t1)], B = [A[0] + l2 * Math.cos(t1 + t2), A[1] + l2 * Math.sin(t1 + t2)];
      barra(g, P(0, 0), P(...A), AC); barra(g, P(...A), P(...B), K.azul2); tierra(g, ...P(0, 0)); art(g, ...P(0, 0)); art(g, ...P(...A));
      g.fillStyle = RO; g.beginPath(); g.arc(...P(...B), 5, 0, 7); g.fill();
      $("#r2-lec").innerHTML = `Efector: <b>x = ${B[0].toFixed(3)} m</b>, <b>y = ${B[1].toFixed(3)} m</b> · zona celeste: espacio de trabajo (semiplano superior)`;
    };
    bind(raiz, dibuja); window.addEventListener("resize", dibuja); dibuja();
  }

  /* ---------- 2. Cuatro barras y biela-manivela ---------- */
  function figCuatroBarras() {
    const raiz = $("#i-4b"); if (!raiz) return; const c = raiz.querySelector("canvas"); let modo = "4b", th = 0.3, dir = 1, prevB = null, traza = [];
    raiz.querySelectorAll("[data-modo]").forEach(b => b.addEventListener("click", () => { modo = b.dataset.modo; raiz.querySelectorAll("[data-modo]").forEach(x => x.classList.toggle("activo", x === b)); raiz.querySelector(".solo4b").style.display = modo === "4b" ? "" : "none"; raiz.querySelector(".solobm").style.display = modo === "bm" ? "" : "none"; traza = []; prevB = null; }));
    bind(raiz, () => { traza = []; prevB = null; });
    function clasif(a, b, cc, d) {
      const L = [a, b, cc, d], s = Math.min(...L), l = Math.max(...L), pq = L.reduce((x, y) => x + y) - s - l;
      if (s + l > pq) return "No Grashof: ningún eslabón da la vuelta completa (triple balancín)";
      if (s + l === pq) return "Caso límite de Grashof (punto de cambio)";
      if (s === a) return "Grashof: manivela-balancín (la manivela gira 360°)"; if (s === d) return "Grashof: doble manivela"; return "Grashof: doble balancín";
    }
    let tPrev = 0;
    anim((t) => {
      const dt = Math.min(0.05, t - tPrev); tPrev = t; const vel = val("cb-w");
      const { g, w, h } = lienzo(c);
      if (modo === "4b") {
        const a = val("cb-a"), b = val("cb-b"), cc = val("cb-c"), d = val("cb-d");
        const E = Math.min(w / (d + 2 * Math.max(a, cc) + 80), h / (1.35 * Math.max(a + b, cc) + 40)) * 0.95, O2 = [w / 2 - d * E / 2, h * 0.7], O4 = [O2[0] + d * E, O2[1]];
        const solve = (th) => { const A = [O2[0] + a * E * Math.cos(th), O2[1] - a * E * Math.sin(th)]; const dx = O4[0] - A[0], dy = O4[1] - A[1], D = Math.hypot(dx, dy); const R1 = b * E, R2 = cc * E;
          if (D > R1 + R2 || D < Math.abs(R1 - R2)) return null; const k = (R1 * R1 - R2 * R2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, R1 * R1 - k * k)); const mx = A[0] + k * dx / D, my = A[1] + k * dy / D;
          const s1 = [mx + hh * dy / D, my - hh * dx / D], s2 = [mx - hh * dy / D, my + hh * dx / D]; let B = s1; if (prevB) B = Math.hypot(s1[0] - prevB[0], s1[1] - prevB[1]) < Math.hypot(s2[0] - prevB[0], s2[1] - prevB[1]) ? s1 : s2; return { A, B }; };
        let nth = th + dir * vel * dt, r = solve(nth); if (!r) { dir = -dir; nth = th; r = solve(th) || solve(th + dir * 0.01); }
        if (r) { th = nth; prevB = r.B; const Pm = [(r.A[0] + r.B[0]) / 2 + (r.B[1] - r.A[1]) * 0.35, (r.A[1] + r.B[1]) / 2 - (r.B[0] - r.A[0]) * 0.35]; traza.push(Pm); if (traza.length > 400) traza.shift();
          g.strokeStyle = AM; g.lineWidth = 1.2; g.beginPath(); traza.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
          g.fillStyle = K.acopl; g.strokeStyle = K.azul2; g.lineWidth = 2; g.beginPath(); g.moveTo(...r.A); g.lineTo(...r.B); g.lineTo(...Pm); g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = K.marco; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(...O2); g.lineTo(...O4); g.stroke(); g.setLineDash([]);
          barra(g, O2, r.A, AC); barra(g, r.B, O4, K.gris2); tierra(g, ...O2); tierra(g, ...O4); [O2, O4, r.A, r.B].forEach(p => art(g, ...p)); g.fillStyle = AM; g.beginPath(); g.arc(...Pm, 4, 0, 7); g.fill();
          g.fillStyle = TX; g.fillText("a (manivela)", (O2[0] + r.A[0]) / 2 - 70, (O2[1] + r.A[1]) / 2); g.fillText("c", (O4[0] + r.B[0]) / 2 + 8, (O4[1] + r.B[1]) / 2); g.fillText("d (bancada)", (O2[0] + O4[0]) / 2 - 30, O2[1] + 30);
          const th4 = Math.atan2(O4[1] - r.B[1], r.B[0] - O4[0]) * 180 / Math.PI;
          $("#cb-lec").innerHTML = `${clasif(a, b, cc, d)} · θ₂ = <b>${((th * 180 / Math.PI) % 360 + 360).toFixed(0) % 360}°</b> · θ₄ = <b>${th4.toFixed(1)}°</b>`; }
      } else {
        const rr = val("bm-r"), l = val("bm-l"); th += vel * dt; const E = w / (2 * rr + l + 60) * 0.9, O = [40 + rr * E, h * 0.55];
        const A = [O[0] + rr * E * Math.cos(th), O[1] - rr * E * Math.sin(th)]; const x = rr * Math.cos(th) + Math.sqrt(l * l - (rr * Math.sin(th)) ** 2); const B = [O[0] + x * E, O[1]];
        g.fillStyle = K.guia; g.fillRect(O[0] + (l - rr) * E - 20, O[1] - 22, (2 * rr) * E + 40, 44); g.strokeStyle = K.marco; g.strokeRect(O[0] + (l - rr) * E - 20, O[1] - 22, (2 * rr) * E + 40, 44);
        g.fillStyle = K.pieza; g.strokeStyle = TX; g.lineWidth = 1.5; g.fillRect(B[0] - 22, O[1] - 18, 44, 36); g.strokeRect(B[0] - 22, O[1] - 18, 44, 36);
        g.strokeStyle = K.marco; g.beginPath(); g.arc(O[0], O[1], rr * E, 0, 7); g.stroke(); barra(g, O, A, AC); barra(g, A, B, K.gris2); tierra(g, ...O); [O, A, B].forEach(p => art(g, ...p));
        const v = -rr * Math.sin(th) - (rr * rr * Math.sin(th) * Math.cos(th)) / Math.sqrt(l * l - (rr * Math.sin(th)) ** 2);
        g.fillStyle = TX; g.fillText("r", (O[0] + A[0]) / 2 - 12, (O[1] + A[1]) / 2); g.fillText("l (biela)", (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 10);
        $("#cb-lec").innerHTML = `Carrera = 2r = <b>${(2 * rr).toFixed(0)} mm</b> · x = <b>${x.toFixed(1)} mm</b> · ẋ/ω = <b>${v.toFixed(1)} mm/rad</b>`;
      }
    })(c);
  }

  /* ---------- 3. Leva con ley cicloidal ---------- */
  function figLeva() {
    const raiz = $("#i-leva"); if (!raiz) return; const cv = raiz.querySelector("canvas.leva"), cg = raiz.querySelector("canvas.grafica");
    const ley = (th, h, b1, b2) => { // subida 0..b1, detención hasta 180, bajada 180..180+b2, detención
      const D = Math.PI / 180, cyc = (u, B) => ({ s: h * (u / B - Math.sin(2 * Math.PI * u / B) / (2 * Math.PI)), v: h / B * (1 - Math.cos(2 * Math.PI * u / B)), a: 2 * Math.PI * h / (B * B) * Math.sin(2 * Math.PI * u / B) });
      const B1 = b1 * D, B2 = b2 * D, d1 = Math.PI; if (th < B1) return cyc(th, B1); if (th < d1) return { s: h, v: 0, a: 0 };
      if (th < d1 + B2) { const r = cyc(th - d1, B2); return { s: h - r.s, v: -r.v, a: -r.a }; } return { s: 0, v: 0, a: 0 }; };
    const grafs = () => { const h = val("lv-h"), b1 = val("lv-b1"), b2 = val("lv-b2"); const x = [], s = [], v = [], a = []; for (let i = 0; i <= 360; i++) { const r = ley(i * Math.PI / 180, h, b1, b2); x.push(i); s.push(r.s); v.push(r.v); a.push(r.a); }
      const nv = Math.max(...v.map(Math.abs)) || 1, na = Math.max(...a.map(Math.abs)) || 1;
      grafica(cg, [{ x, y: s, c: AC, nombre: "s (mm)" }, { x, y: v.map(q => q / nv * h * 0.8), c: VE, dash: [6, 4], nombre: "v (escalada)" }, { x, y: a.map(q => q / na * h * 0.8), c: AM, dash: [2, 3], nombre: "a (escalada)" }], { x0: 0, x1: 360, ex: "ángulo de leva θ (°)" }); };
    bind(raiz, grafs); grafs(); window.addEventListener("resize", grafs);
    anim((t) => { const { g, w, h: H } = lienzo(cv); const hh = val("lv-h"), b1 = val("lv-b1"), b2 = val("lv-b2"), Rb = 40; const th = (t * 1.2) % (2 * Math.PI); const E = Math.min((w - 20) / (2 * (Rb + hh)), (H - 115) / (2 * (Rb + hh))), O = [w / 2, H - (Rb + hh) * E - 8];
      g.fillStyle = K.zona; g.strokeStyle = AC; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 360; i++) { const p = i * Math.PI / 180, r = (Rb + ley(p, hh, b1, b2).s) * E, ang = Math.PI / 2 + p - th; const X = O[0] + r * Math.cos(ang), Y = O[1] - r * Math.sin(ang); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); g.fill(); g.stroke();
      art(g, ...O, 5); const s = ley(th, hh, b1, b2).s, yT = O[1] - (Rb + s) * E;
      g.fillStyle = K.pieza; g.strokeStyle = TX; g.lineWidth = 1.5; g.fillRect(O[0] - 8, yT - 90, 16, 90); g.strokeRect(O[0] - 8, yT - 90, 16, 90); g.beginPath(); g.arc(O[0], yT - 6, 6, 0, 7); g.fillStyle = K.papel; g.fill(); g.stroke();
      g.fillStyle = K.guia2; g.fillRect(O[0] - 26, O[1] - (Rb + hh) * E - 70, 10, 50); g.fillRect(O[0] + 16, O[1] - (Rb + hh) * E - 70, 10, 50);
      g.fillStyle = TX; g.fillText(`θ = ${(th * 180 / Math.PI).toFixed(0)}°   s = ${s.toFixed(1)} mm`, 10, 18); })(cv);
  }

  /* ---------- 4. Motor de inducción: par-velocidad (Kloss) con V/f ---------- */
  function figInduccion() {
    const raiz = $("#i-ind"); if (!raiz) return; const c = raiz.querySelector("canvas");
    const dib = () => { const f = val("in-f"), p = 4, sk = 0.18 * 60 / Math.max(f, 5), Tn = 10, Tmax = 2.6 * Tn, ns = 120 * f / p, carga = raiz.querySelector("[name=carga]:checked").value;
      const n = [], T = [], TL = []; const nmax = 1900; for (let i = 0; i <= 400; i++) { const nn = i / 400 * nmax; n.push(nn); const s = (ns - nn) / Math.max(ns, 1); T.push(nn > ns * 1.02 || f < 1 ? NaN : (s <= 1e-6 ? 0 : 2 * Tmax / (s / sk + sk / s))); TL.push(carga === "cte" ? 0.8 * Tn : 0.9 * Tn * (nn / 1500) ** 2); }
      let op = null; for (let i = 1; i < n.length; i++) { const d0 = T[i - 1] - TL[i - 1], d1 = T[i] - TL[i]; if (Number.isFinite(d0) && Number.isFinite(d1) && d0 > 0 && d1 <= 0 && n[i] > ns * 0.5) { op = { x: n[i], y: TL[i] }; } }
      grafica(c, [{ x: n, y: T, c: AC, nombre: `Par del motor a ${f} Hz` }, { x: n, y: TL, c: AM, dash: [6, 4], nombre: carga === "cte" ? "Carga de par constante" : "Carga cuadrática (ventilador)" }], { x0: 0, x1: nmax, y0: 0, y1: 30, ex: "velocidad n (rpm)", ey: "par (N·m)", vlines: [{ x: ns, c: GR }], puntos: op ? [op] : [] });
      $("#in-lec").innerHTML = `Motor de 4 polos · n<sub>s</sub> = 120·f/p = <b>${ns.toFixed(0)} rpm</b>` + (op ? ` · punto de operación ≈ <b>${op.x.toFixed(0)} rpm</b>, deslizamiento <b>${((ns - op.x) / ns * 100).toFixed(1)} %</b>` : ` · <b>el motor no arranca con esta carga</b>`); };
    bind(raiz, dib); raiz.querySelectorAll("[name=carga]").forEach(r => r.addEventListener("change", dib)); window.addEventListener("resize", dib); dib();
  }

  /* ---------- Planta común del servo: G(s) = K / (s (τ s + 1)) ---------- */
  const PLANTA = { K: 1, tau: 0.1 };
  function simServo(ctrl, T, dt, ref, opc) { // ctrl(t, e, x, estado) -> u ; x = [θ, ω]
    const K = (opc && opc.K) || PLANTA.K, tau = (opc && opc.tau) || PLANTA.tau, lim = (opc && opc.umax) || Infinity;
    let x = [0, 0]; const st = {}; const t = [], y = [], u = [];
    for (let k = 0, n = Math.round(T / dt); k <= n; k++) { const tk = k * dt; let uk = ctrl(tk, ref(tk) - x[0], x, st, dt); uk = Math.max(-lim, Math.min(lim, uk));
      if (k % Math.max(1, Math.round(0.002 / dt)) === 0) { t.push(tk); y.push(x[0]); u.push(uk); }
      const f = (xx) => [xx[1], (-xx[1] + K * uk) / tau]; const k1 = f(x), k2 = f([x[0] + dt / 2 * k1[0], x[1] + dt / 2 * k1[1]]), k3 = f([x[0] + dt / 2 * k2[0], x[1] + dt / 2 * k2[1]]), k4 = f([x[0] + dt * k3[0], x[1] + dt * k3[1]]);
      x = [x[0] + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), x[1] + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])]; }
    return { t, y, u };
  }
  function metricas(t, y, r) { const ymax = Math.max(...y), Mp = Math.max(0, (ymax - r) / r * 100); let ts = NaN; for (let i = y.length - 1; i >= 0; i--) if (Math.abs(y[i] - r) > 0.02 * r) { ts = t[Math.min(i + 1, t.length - 1)]; break; } if (Number.isNaN(ts)) ts = 0;
    const i10 = y.findIndex(v => v >= 0.1 * r), i90 = y.findIndex(v => v >= 0.9 * r); const tr = i10 >= 0 && i90 >= 0 ? t[i90] - t[i10] : NaN; const ess = r - y[y.length - 1]; const fin = Math.abs(ess) < 0.02 * r || ts < t[t.length - 1] * 0.98; return { Mp, ts: fin ? ts : NaN, tr, ess }; }
  const fmt = (v, d, u) => Number.isFinite(v) ? (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d) + (u || "") : "—";

  /* ---------- 5. Respuesta al escalón con PID ---------- */
  function figPID() {
    const raiz = $("#i-pid"); if (!raiz) return; const c = raiz.querySelector("canvas");
    const dib = () => { const Kp = val("pd-kp"), Ki = val("pd-ki"), Kd = val("pd-kd"), N = 100;
      const r = simServo((tk, e, x, st, dt) => { st.I = (st.I || 0) + e * dt; // derivada sobre la medida, filtrada
        const yf = st.yf ?? x[0]; const D = N * (x[0] - yf); st.yf = yf + D * dt; return Kp * e + Ki * st.I - Kd * D; }, 3, 2e-4, () => 1, { umax: 24 });
      const m = metricas(r.t, r.y, 1);
      grafica(c, [{ x: r.t, y: r.y, c: AC, nombre: "posición θ(t)" }, { x: r.t, y: r.t.map(() => 1), c: GR, dash: [4, 4], nombre: "referencia" }], { x0: 0, x1: 3, ex: "tiempo (s)", ey: "θ (rad)", hlines: [{ y: 1.02, c: K.arista }, { y: 0.98, c: K.arista }] });
      const z = 1 / (2 * Math.sqrt(Math.max(Kp, 1e-9) * PLANTA.tau)), wn = Math.sqrt(Kp / PLANTA.tau);
      $("#pd-lec").innerHTML = `M<sub>p</sub> = <b>${fmt(m.Mp, 1, " %")}</b> · t<sub>r</sub> = <b>${fmt(m.tr, 3, " s")}</b> · t<sub>s</sub>(2 %) = <b>${fmt(m.ts, 3, " s")}</b> · e<sub>ss</sub> = <b>${fmt(m.ess, 4)}</b>` + (Ki === 0 && Kd === 0 ? ` · solo P: ζ = <b>${z.toFixed(2)}</b>, ω<sub>n</sub> = <b>${wn.toFixed(1)} rad/s</b>` : "") + ` · u saturada a ±24 V`; };
    bind(raiz, dib); window.addEventListener("resize", dib); dib();
  }

  /* ---------- 6. Diagrama de Bode con márgenes ---------- */
  function figBode() {
    const raiz = $("#i-bode"); if (!raiz) return; const cm = raiz.querySelector("canvas.mag"), cp = raiz.querySelector("canvas.fase");
    const dib = () => { const K = val("bd-k"), t1 = val("bd-t1"), t2 = 0.01, cero = raiz.querySelector("#bd-lead").checked;
      const L = (w) => { let re = 1, im = 0; const mul = (a, b) => { const r = re * a - im * b; im = re * b + im * a; re = r; }; mul(0, w); mul(1, w * t1); mul(1, w * t2); let nr = K, ni = 0; if (cero) { const a = 0.05, b = 0.005; nr = K * 1; ni = K * w * a; const dr = 1, di = w * b; const den = dr * dr + di * di; const r2 = (nr * dr + ni * di) / den, i2 = (ni * dr - nr * di) / den; nr = r2; ni = i2; } const den = re * re + im * im; return [(nr * re + ni * im) / den, (ni * re - nr * im) / den]; };
      const ws = [], mag = [], fas = []; let fprev = null, off = 0;
      for (let i = 0; i <= 500; i++) { const w = Math.pow(10, -1 + 4 * i / 500); const [a, b] = L(w); ws.push(w); mag.push(20 * Math.log10(Math.hypot(a, b))); let f = Math.atan2(b, a) * 180 / Math.PI; if (fprev != null) { while (f + off - fprev > 180) off -= 360; while (f + off - fprev < -180) off += 360; } else if (f > 0) off = -360; f += off; fprev = f; fas.push(f); }
      let wc = NaN, pm = NaN, wpc = NaN, gm = NaN; for (let i = 1; i < ws.length; i++) { if (mag[i - 1] >= 0 && mag[i] < 0 && Number.isNaN(wc)) { const k = mag[i - 1] / (mag[i - 1] - mag[i]); wc = ws[i - 1] * Math.pow(ws[i] / ws[i - 1], k); pm = 180 + fas[i - 1] + k * (fas[i] - fas[i - 1]); }
        if (fas[i - 1] > -180 && fas[i] <= -180 && Number.isNaN(wpc)) { const k = (fas[i - 1] + 180) / (fas[i - 1] - fas[i]); wpc = ws[i - 1] * Math.pow(ws[i] / ws[i - 1], k); gm = -(mag[i - 1] + k * (mag[i] - mag[i - 1])); } }
      grafica(cm, [{ x: ws, y: mag, c: AC }], { logx: true, x0: 0.1, x1: 1000, y0: -80, y1: 60, ey: "|L(jω)| (dB)", hlines: [{ y: 0 }], vlines: Number.isFinite(wc) ? [{ x: wc, c: VE }] : [] });
      grafica(cp, [{ x: ws, y: fas, c: AC }], { logx: true, x0: 0.1, x1: 1000, y0: -270, y1: -45, ex: "frecuencia ω (rad/s)", ey: "∠L(jω) (°)", hlines: [{ y: -180 }], vlines: Number.isFinite(wpc) ? [{ x: wpc, c: AM }] : [] });
      const est = Number.isFinite(pm) ? (pm > 0 && (Number.isNaN(gm) || gm > 0) ? "estable en lazo cerrado" : "<span style='color:#b91c1c'>inestable en lazo cerrado</span>") : "";
      $("#bd-lec").innerHTML = `ω<sub>c</sub> = <b>${fmt(wc, 1, " rad/s")}</b> · MF = <b>${fmt(pm, 1, "°")}</b> · ω<sub>180</sub> = <b>${fmt(wpc, 1, " rad/s")}</b> · MG = <b>${Number.isFinite(gm) ? gm.toFixed(1) + " dB" : "∞"}</b> · ${est}`; };
    bind(raiz, dib); raiz.querySelector("#bd-lead").addEventListener("change", dib); window.addEventListener("resize", dib); dib();
  }

  /* ---------- 7. Control discreto: efecto del periodo de muestreo ---------- */
  function figDiscreto() {
    const raiz = $("#i-disc"); if (!raiz) return; const c = raiz.querySelector("canvas");
    const dib = () => { const Ts = val("ds-t") / 1000, Kp = 2, Ki = 20, tau = 0.2, T = 1.5, dt = 1e-4;
      const corre = (muestreado) => { let y = 0, I = 0, u = 0, prox = 0; const t = [], ys = [], us = [];
        for (let k = 0, n = Math.round(T / dt); k <= n; k++) { const tk = k * dt; if (!muestreado) { const e = 1 - y; I += e * dt; u = Kp * e + Ki * I; } else if (tk >= prox - 1e-12) { const e = 1 - y; I += e * Ts; u = Kp * e + Ki * I; prox += Ts; }
          if (k % 20 === 0) { t.push(tk); ys.push(y); us.push(u); } y += dt * (-y + u) / tau; } return { t, ys, us }; };
      const cc = corre(false), dd = corre(true);
      grafica(c, [{ x: cc.t, y: cc.ys, c: GR, dash: [5, 4], nombre: "PI continuo" }, { x: dd.t, y: dd.ys, c: AC, nombre: "PI discreto (ZOH)" }, { x: dd.t, y: dd.us.map(v => v / 4), c: AM, w: 1.2, escalon: true, nombre: "u[k] / 4" }], { x0: 0, x1: T, y0: -0.5, y1: 2, ex: "tiempo (s)", ey: "salida" });
      const a = Math.exp(-Ts / tau); // polos del lazo discreto: z^2 - (1 + a - b(Kp+Ki Ts)) z + (a - b Kp) con b = 1-a
      const b = 1 - a, A1 = -(1 + a - b * (Kp + Ki * Ts)), A0 = a - b * Kp, disc = A1 * A1 - 4 * A0; let rmax; if (disc >= 0) { rmax = Math.max(Math.abs((-A1 + Math.sqrt(disc)) / 2), Math.abs((-A1 - Math.sqrt(disc)) / 2)); } else rmax = Math.sqrt(A0);
      $("#ds-lec").innerHTML = `T<sub>s</sub> = <b>${(Ts * 1000).toFixed(0)} ms</b> · |z|<sub>máx</sub> de los polos en lazo cerrado = <b>${rmax.toFixed(3)}</b> → ${rmax < 1 ? "estable (dentro del círculo unitario)" : "<span style='color:#b91c1c'>inestable (fuera del círculo unitario)</span>"}`; };
    bind(raiz, dib); window.addEventListener("resize", dib); dib();
  }

  /* ---------- 8. Espacio de estados: ubicación de polos ---------- */
  function figEstados() {
    const raiz = $("#i-ss"); if (!raiz) return; const c = raiz.querySelector("canvas"), cpz = raiz.querySelector("canvas.polos");
    const dib = () => { const z = val("ss-z"), wn = val("ss-w"), tau = PLANTA.tau, K = PLANTA.K; const k1 = wn * wn * tau / K, k2 = (2 * z * wn - 1 / tau) * tau / K;
      const r = simServo((tk, e, x) => -(k1 * x[0] + k2 * x[1]) + k1 * 1, 2, 2e-4, () => 1);
      grafica(c, [{ x: r.t, y: r.y, c: AC, nombre: "θ(t) con u = −Kx + k₁r" }, { x: r.t, y: r.u.map(v => v / Math.max(...r.u.map(Math.abs), 1)), c: AM, dash: [4, 3], w: 1.3, nombre: "u(t) normalizada" }], { x0: 0, x1: 2, ex: "tiempo (s)" });
      const { g, w, h } = lienzo(cpz); const cx = w * 0.78, cy = h / 2, E = Math.min(cx / (Math.max(wn, 12) * 1.25), h / 2 / (Math.max(wn, 12) * 1.1));
      g.strokeStyle = K.marco; g.beginPath(); g.moveTo(8, cy); g.lineTo(w - 8, cy); g.moveTo(cx, 6); g.lineTo(cx, h - 6); g.stroke(); g.fillStyle = K.eje; g.fillText("Re", w - 24, cy - 6); g.fillText("Im", cx + 6, 14);
      const pol = z < 1 ? [[-z * wn, wn * Math.sqrt(1 - z * z)], [-z * wn, -wn * Math.sqrt(1 - z * z)]] : [[-z * wn + wn * Math.sqrt(z * z - 1), 0], [-z * wn - wn * Math.sqrt(z * z - 1), 0]];
      const lazoAb = [[0, 0], [-1 / tau, 0]]; g.strokeStyle = GR; g.lineWidth = 2; lazoAb.forEach(p => { const X = cx + p[0] * E, Y = cy - p[1] * E; g.beginPath(); g.moveTo(X - 5, Y - 5); g.lineTo(X + 5, Y + 5); g.moveTo(X + 5, Y - 5); g.lineTo(X - 5, Y + 5); g.stroke(); });
      g.strokeStyle = AC; g.lineWidth = 2.4; pol.forEach(p => { const X = cx + p[0] * E, Y = cy - p[1] * E; g.beginPath(); g.moveTo(X - 6, Y - 6); g.lineTo(X + 6, Y + 6); g.moveTo(X + 6, Y - 6); g.lineTo(X - 6, Y + 6); g.stroke(); });
      g.fillStyle = TX; g.fillText("× gris: lazo abierto   × azul: lazo cerrado", 10, h - 10);
      $("#ss-lec").innerHTML = `K = [k₁ k₂] = [<b>${k1.toFixed(2)}</b>  <b>${k2.toFixed(3)}</b>] · polos: <b>${pol.map(p => p[0].toFixed(1) + (p[1] ? (p[1] > 0 ? " + " : " − ") + Math.abs(p[1]).toFixed(1) + "j" : "")).join(" , ")}</b>` + (k2 < 0 ? " · k₂ < 0: el lazo frena menos que el propio motor" : ""); };
    bind(raiz, dib); window.addEventListener("resize", dib); dib();
  }

  /* ---------- 9. Prealimentación (feedforward) en seguimiento de trayectoria ---------- */
  function figFF() {
    const raiz = $("#i-ff"); if (!raiz) return; const c = raiz.querySelector("canvas"); let ff = true;
    raiz.querySelectorAll("[data-ff]").forEach(b => b.addEventListener("click", () => { ff = b.dataset.ff === "1"; raiz.querySelectorAll("[data-ff]").forEach(x => x.classList.toggle("activo", x === b)); dib(); }));
    const perfil = (t) => { const Tm = 0.5, h = 1; if (t <= 0) return [0, 0, 0]; if (t >= Tm) return [h, 0, 0]; const u = t / Tm; return [h * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)), h / Tm * (1 - Math.cos(2 * Math.PI * u)), 2 * Math.PI * h / (Tm * Tm) * Math.sin(2 * Math.PI * u)]; };
    const dib = () => { const err = val("ff-e") / 100, Kp = 60, Kd = 4, tauM = PLANTA.tau * (1 + err), KM = PLANTA.K;
      const r = simServo((tk, e, x) => { const [, v, a] = perfil(tk); const uff = ff ? (tauM * a + v) / KM : 0; return uff + Kp * e + Kd * (v - x[1]); }, 1, 2e-4, t => perfil(t)[0]);
      const e = r.t.map((t, i) => (perfil(t)[0] - r.y[i]) * 1000), emax = Math.max(...e.map(Math.abs));
      grafica(c, [{ x: r.t, y: e, c: ff ? VE : RO, nombre: "error de seguimiento (mrad)" }, { x: r.t, y: r.t.map(t => perfil(t)[0] * emax), c: GR, dash: [4, 4], nombre: "perfil de posición (escalado)" }], { x0: 0, x1: 1, ex: "tiempo (s)", ey: "error (mrad)" });
      $("#ff-lec").innerHTML = `${ff ? "Con" : "Sin"} prealimentación · error máximo = <b>${emax.toFixed(1)} mrad</b> · error de modelo en τ = <b>${(err * 100).toFixed(0)} %</b>`; };
    bind(raiz, dib); window.addEventListener("resize", dib); dib();
  }

  /* ---------- 10. Consenso distribuido ---------- */
  function figConsenso() {
    const raiz = $("#i-cons"); if (!raiz) return; const c = raiz.querySelector("canvas"); const N = 7; let X, traz, grafo = "anillo", t = 0;
    const aristas = (gname) => { const E = []; if (gname === "anillo") for (let i = 0; i < N; i++) E.push([i, (i + 1) % N]); if (gname === "camino") for (let i = 0; i < N - 1; i++) E.push([i, i + 1]); if (gname === "estrella") for (let i = 1; i < N; i++) E.push([0, i]); if (gname === "completo") for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) E.push([i, j]); return E; };
    const lambda2 = (E) => { const L = Array.from({ length: N }, () => Array(N).fill(0)); E.forEach(([i, j]) => { L[i][j] -= 1; L[j][i] -= 1; L[i][i] += 1; L[j][j] += 1; }); // Jacobi
      const A = L.map(r => r.slice()); for (let sw = 0; sw < 60; sw++) for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) { if (Math.abs(A[p][q]) < 1e-12) continue; const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
        for (let k = 0; k < N; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = cs * a - sn * b; A[k][q] = sn * a + cs * b; } for (let k = 0; k < N; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = cs * a - sn * b; A[q][k] = sn * a + cs * b; } }
      return A.map((r, i) => r[i]).sort((a, b) => a - b)[1]; };
    const reinicia = () => { X = Array.from({ length: N }, (_, i) => [Math.cos(i * 2.39 + 0.4) * (0.5 + 0.45 * ((i * 37) % 10) / 10), Math.sin(i * 2.39 + 0.4) * (0.5 + 0.45 * ((i * 53) % 10) / 10)]); traz = X.map(p => [p.slice()]); t = 0; };
    raiz.querySelectorAll("[data-grafo]").forEach(b => b.addEventListener("click", () => { grafo = b.dataset.grafo; raiz.querySelectorAll("[data-grafo]").forEach(x => x.classList.toggle("activo", x === b)); reinicia(); }));
    raiz.querySelector("[data-reinicia]").addEventListener("click", reinicia); reinicia(); let tp = 0;
    anim((tt) => { const dt = Math.min(0.04, tt - tp); tp = tt; const E = aristas(grafo), kg = val("cs-k"); const sub = 4;
      for (let s = 0; s < sub; s++) { const d = X.map(() => [0, 0]); E.forEach(([i, j]) => { for (let k = 0; k < 2; k++) { const df = X[j][k] - X[i][k]; d[i][k] += df; d[j][k] -= df; } }); X = X.map((p, i) => [p[0] + kg * d[i][0] * dt / sub, p[1] + kg * d[i][1] * dt / sub]); }
      t += dt; X.forEach((p, i) => { const tr = traz[i]; const u = tr[tr.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > 0.004) tr.push(p.slice()); if (tr.length > 300) tr.shift(); });
      const { g, w, h } = lienzo(c); const S = Math.min(w, h) * 0.42, P = (p) => [w / 2 + p[0] * S, h / 2 - p[1] * S];
      const cm = X.reduce((a, p) => [a[0] + p[0] / N, a[1] + p[1] / N], [0, 0]);
      g.strokeStyle = K.arista; g.lineWidth = 1; E.forEach(([i, j]) => { g.beginPath(); g.moveTo(...P(X[i])); g.lineTo(...P(X[j])); g.stroke(); });
      traz.forEach(tr => { g.strokeStyle = K.estela; g.beginPath(); tr.forEach((p, k) => k ? g.lineTo(...P(p)) : g.moveTo(...P(p))); g.stroke(); });
      X.forEach((p, i) => { g.fillStyle = i === 0 && grafo === "estrella" ? AM : AC; g.beginPath(); g.arc(...P(p), 6, 0, 7); g.fill(); g.fillStyle = K.papel; g.font = "bold 9px Inter, sans-serif"; g.textAlign = "center"; g.fillText(i + 1, P(p)[0], P(p)[1] + 3); });
      g.strokeStyle = RO; g.lineWidth = 1.5; const C = P(cm); g.beginPath(); g.moveTo(C[0] - 7, C[1]); g.lineTo(C[0] + 7, C[1]); g.moveTo(C[0], C[1] - 7); g.lineTo(C[0], C[1] + 7); g.stroke();
      const disp = Math.max(...X.map(p => Math.hypot(p[0] - cm[0], p[1] - cm[1]))); const l2 = lambda2(E);
      $("#cs-lec").innerHTML = `Grafo <b>${grafo}</b> (N = ${N}) · λ₂(L) = <b>${l2.toFixed(3)}</b> · constante de tiempo ≈ 1/(k·λ₂) = <b>${(1 / (kg * l2)).toFixed(2)} s</b> · dispersión = <b>${disp.toFixed(3)}</b> · t = ${t.toFixed(1)} s · + rojo: promedio (invariante)`; })(c);
  }

  /* ---------- Ladder de los esquemas (usa el núcleo del simulador) ---------- */
  function ladders() {
    if (!window.PLC || !window.VISTAS) return;
    document.querySelectorAll("[data-ladder]").forEach(el => { const rungs = el.dataset.ladder.split("|"); el.innerHTML = rungs.map((r, i) => { try { return VISTAS.rungSVG(PLC.parsearRung(r, i), {}); } catch (e) { return `<pre>${r}</pre>`; } }).join(""); });
    document.querySelectorAll("[data-esquema]").forEach(el => { const f = window.ESQUEMAS && ESQUEMAS[el.dataset.esquema]; if (f) el.innerHTML = f(); });
    document.querySelectorAll("[data-grafcet]").forEach(el => { try { el.innerHTML = VISTAS.grafcetSVG(JSON.parse(el.dataset.grafcet), {}); } catch (e) { console.error(e); } });
    const ejs = window.EJEMPLOS || [];
    document.querySelectorAll("[data-ejemplo-sfc]").forEach(el => { const ej = ejs.find(x => x.id === el.dataset.ejemploSfc); if (ej) el.innerHTML = VISTAS.grafcetSVG(ej.SFC, {}); });
    document.querySelectorAll("[data-ejemplo-st]").forEach(el => { const ej = ejs.find(x => x.id === el.dataset.ejemploSt); if (ej) el.textContent = ej.ST.codigo.trim(); });
    document.querySelectorAll("[data-ejemplo-ld]").forEach(el => { const ej = ejs.find(x => x.id === el.dataset.ejemploLd); if (ej) el.innerHTML = ej.LD.rungs.map((r, i) => `<div class="rung-com">${i}  ${VISTAS.esc(r.comentario || "")}</div>` + VISTAS.rungSVG(PLC.parsearRung(r.texto, i), {})).join(""); });
    document.querySelectorAll("[data-cronograma]").forEach(el => { el.innerHTML = cronograma(); });
  }
  // Cronograma de TON, TOF y TP con PT = 2 s
  function cronograma() {
    const x0 = 70, k = 46, alto = 22, filas = [["IN", [[1, 5], [8, 9]]], ["TON .Q", [[3, 5]]], ["TOF .Q", [[1, 7], [8, 11]]], ["TP .Q", [[1, 3], [8, 10]]]];
    let s = "";
    for (let t = 0; t <= 12; t++) s += `<line x1="${x0 + t * k}" y1="12" x2="${x0 + t * k}" y2="206" stroke=K.rejilla/><text x="${x0 + t * k}" y="222" text-anchor="middle" class="t-peq">${t}</text>`;
    filas.forEach(([n, tramos], f) => { const y = 20 + f * 48; s += `<text x="0" y="${y + 16}" class="t-mono">${n}</text>`; let d = `M${x0} ${y + alto}`; tramos.forEach(([a, b]) => { d += ` H${x0 + a * k} V${y} H${x0 + b * k} V${y + alto}`; }); d += ` H${x0 + 12 * k}`;
      s += `<path d="${d}" fill="none" stroke="${f ? "#005e88" : "#1f2328"}" stroke-width="2"/>`; });
    s += `<text x="${x0 + 3 * k + 4}" y="80" class="t-peq">PT = 2 s</text><text x="${x0 + 8.2 * k}" y="80" class="t-peq">pulso corto: TON no llega</text><text x="${x0 + 6 * k}" y="238" text-anchor="middle" class="t-peq">tiempo (s)</text>`;
    return `<svg class="esq" viewBox="0 0 ${x0 + 12 * k + 10} 244" width="${x0 + 12 * k + 10}" height="244" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cronograma de temporizadores">${s}</svg>`;
  }

  /* ---------- Índice con sección activa ---------- */
  function indice() {
    const links = [...document.querySelectorAll(".indice a")]; const mapa = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove("visto")); const a = mapa.get(e.target.id); if (a) a.classList.add("visto"); } }), { rootMargin: "-20% 0px -70% 0px" });
    mapa.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false });
    ladders(); indice();
    [fig2R, figCuatroBarras, figLeva, figInduccion, figPID, figBode, figDiscreto, figEstados, figFF, figConsenso].forEach(f => { try { f(); } catch (e) { console.error(f.name, e); } });
  });
  window.TEORIA = { simServo, metricas };
})();
