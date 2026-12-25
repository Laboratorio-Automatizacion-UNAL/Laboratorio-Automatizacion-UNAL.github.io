/*
 * LAB AUTO · Esquemas eléctricos con símbolos simplificados según IEC 60617.
 * Circuitos de mando en vertical: la tensión entra arriba (L) y sale abajo (N).
 */
(function (G) {
  "use strict";
  const C = "#1f2328", A = "#005e88";
  const L = (x1, y1, x2, y2, o) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${(o && o.c) || C}" stroke-width="${(o && o.w) || 1.6}"${o && o.dash ? ` stroke-dasharray="${o.dash}"` : ""}/>`;
  const T = (x, y, s, o) => `<text x="${x}" y="${y}"${o && o.anchor ? ` text-anchor="${o.anchor}"` : ""}${o && o.cls ? ` class="${o.cls}"` : ""}>${s}</text>`;
  const punto = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C}"/>`;

  // Elementos verticales de alto 40 que empiezan en y
  function na(x, y, et, sub) { return L(x, y, x, y + 14) + L(x, y + 26, x, y + 40) + L(x, y + 26, x - 10, y + 12) + (et ? T(x - 16, y + 24, et, { anchor: "end" }) : "") + (sub ? T(x + 6, y + 10, sub, { cls: "t-peq" }) + T(x + 6, y + 38, sub.replace(/\d+$/, m => +m + 1), { cls: "t-peq" }) : ""); }
  function nc(x, y, et, sub) { return L(x, y, x, y + 14) + L(x, y + 26, x, y + 40) + L(x, y + 26, x + 10, y + 11) + L(x, y + 14, x + 12, y + 14) + (et ? T(x - 10, y + 24, et, { anchor: "end" }) : "") + (sub ? T(x + 14, y + 10, sub, { cls: "t-peq" }) : ""); }
  function pulsadorNA(x, y, et) { return na(x, y) + T(x - 32, y + 24, et, { anchor: "end" }) + L(x - 5, y + 19, x - 22, y + 19, { dash: "3 2" }) + L(x - 22, y + 13, x - 22, y + 25) + L(x - 22, y + 13, x - 26, y + 13) + L(x - 22, y + 25, x - 26, y + 25); }
  function pulsadorNC(x, y, et) { return nc(x, y) + L(x + 5, y + 19, x - 14, y + 19, { dash: "3 2" }) + L(x - 14, y + 13, x - 14, y + 25) + L(x - 14, y + 13, x - 18, y + 13) + L(x - 14, y + 25, x - 18, y + 25) + T(x - 30, y + 24, et, { anchor: "end" }); }
  function termicoNC(x, y, et) { return nc(x, y) + `<path d="M${x + 6} ${y + 19} h-6 v-4 h-6 v8 h-6 v-4 h-4" fill="none" stroke="${C}" stroke-width="1.2" transform="translate(-14 0)"/>` + T(x - 30, y + 24, et, { anchor: "end" }) + T(x + 14, y + 10, "95", { cls: "t-peq" }) + T(x + 14, y + 38, "96", { cls: "t-peq" }); }
  function bobina(x, y, et, extra) { return L(x, y, x, y + 10) + `<rect x="${x - 13}" y="${y + 10}" width="26" height="18" fill="#fff" stroke="${C}" stroke-width="1.6"/>` + L(x, y + 28, x, y + 40) + T(x - 19, y + 24, et, { anchor: "end" }) + T(x + 17, y + 14, "A1", { cls: "t-peq" }) + T(x + 17, y + 34, "A2", { cls: "t-peq" }) + (extra || ""); }
  function fusible(x, y, et) { return L(x, y, x, y + 9) + `<rect x="${x - 5}" y="${y + 9}" width="10" height="22" fill="#fff" stroke="${C}" stroke-width="1.6"/>` + L(x, y + 9, x, y + 31) + L(x, y + 31, x, y + 40) + (et ? T(x - 10, y + 24, et, { anchor: "end" }) : ""); }
  function lampara(x, y, et) { return L(x, y, x, y + 10) + `<circle cx="${x}" cy="${y + 20}" r="10" fill="#fff" stroke="${C}" stroke-width="1.6"/>` + L(x - 7, y + 13, x + 7, y + 27) + L(x + 7, y + 13, x - 7, y + 27) + L(x, y + 30, x, y + 40) + T(x - 15, y + 24, et, { anchor: "end" }); }
  function motor3(x, y, et, bornes) {
    const b = bornes || ["U", "V", "W"];
    return `<circle cx="${x}" cy="${y + 30}" r="30" fill="#fff" stroke="${C}" stroke-width="1.8"/>` + T(x, y + 28, "M", { anchor: "middle" }) + T(x, y + 44, "3~", { anchor: "middle" }) + T(x - 40, y + 34, et || "", { anchor: "end" }) + b.map((s, i) => T(x - 22 + i * 22, y - 4, s, { anchor: "middle", cls: "t-peq" })).join("");
  }
  // Polos múltiples (potencia): contactos en paralelo horizontal unidos por una línea de mando discontinua
  function polosNA(xs, y, et, subs) { let s = xs.map((x, i) => L(x, y, x, y + 14) + L(x, y + 26, x, y + 40) + L(x, y + 26, x - 10, y + 12) + (subs ? T(x + 4, y + 8, subs[i][0], { cls: "t-peq" }) + T(x + 4, y + 40, subs[i][1], { cls: "t-peq" }) : "")).join(""); s += L(xs[0] - 5, y + 19, xs[xs.length - 1] - 5, y + 19, { dash: "3 2" }); return s + T(xs[0] - 22, y + 24, et, { anchor: "end" }); }
  function polosTermico(xs, y, et) { return xs.map(x => L(x, y, x, y + 10) + `<path d="M${x} ${y + 10} v5 h-6 v6 h6 v5 h6 v-6 h-6" fill="none" stroke="${C}" stroke-width="1.3"/>` + L(x, y + 26, x, y + 40)).join("") + `<rect x="${xs[0] - 12}" y="${y + 8}" width="${xs[xs.length - 1] - xs[0] + 24}" height="22" fill="none" stroke="${C}" stroke-dasharray="3 2"/>` + T(xs[0] - 18, y + 24, et, { anchor: "end" }); }
  function polosQ(xs, y, et) { return xs.map(x => L(x, y, x, y + 14) + L(x, y + 26, x, y + 40) + L(x, y + 26, x - 10, y + 12) + `<path d="M${x - 4} ${y + 12} l8 -6 M${x - 4} ${y + 6} l8 6" stroke="${C}" stroke-width="1.2"/>`).join("") + L(xs[0] - 5, y + 19, xs[xs.length - 1] - 5, y + 19, { dash: "3 2" }) + `<rect x="${xs[0] - 6}" y="${y + 28}" width="${xs[xs.length - 1] - xs[0] + 12}" height="8" fill="none" stroke="${C}" stroke-width="1"/>` + T(xs[0] - 22, y + 24, et, { anchor: "end" }); }
  const svg = (w, h, cuerpo, titulo) => `<svg class="esq" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${titulo}">${cuerpo}</svg>`;

  const E = {};
  /* Arranque directo: potencia */
  E.potenciaDirecto = () => {
    const xs = [110, 150, 190]; let s = "";
    ["L1", "L2", "L3"].forEach((n, i) => { s += T(xs[i], 16, n, { anchor: "middle" }) + L(xs[i], 22, xs[i], 40); });
    s += T(240, 16, "PE", { anchor: "middle" }) + L(240, 22, 240, 300, { c: "#15803d" });
    s += polosQ(xs, 40, "Q1"); s += polosNA(xs, 90, "KM1", [["1", "2"], ["3", "4"], ["5", "6"]]); s += polosTermico(xs, 140, "F1");
    xs.forEach(x => { s += L(x, 80, x, 90) + L(x, 130, x, 140) + L(x, 180, x, 216); });
    s += L(110, 216, 128, 236) + L(150, 216, 150, 236) + L(190, 216, 172, 236) + motor3(150, 236, "M1") + L(180, 266, 240, 266, { c: "#15803d" });
    return svg(300, 310, s, "Circuito de potencia de un arranque directo");
  };
  /* Arranque directo: mando */
  E.mandoDirecto = () => {
    let s = T(130, 14, "L (24 V CC o 120 V CA)", { anchor: "middle" }) + L(60, 20, 220, 20) + T(130, 322, "N / 0 V", { anchor: "middle" }) + L(60, 310, 220, 310);
    s += fusible(110, 20, "F2") + termicoNC(110, 60, "F1") + pulsadorNC(110, 100, "S0") + L(110, 140, 110, 150) + punto(110, 150) + L(110, 150, 170, 150);
    s += pulsadorNA(110, 150, "S1") + na(170, 150, "", "13") + T(186, 176, "KM1", {}) + L(110, 190, 110, 200) + L(170, 190, 170, 200) + L(110, 200, 170, 200) + punto(110, 200);
    s += L(110, 200, 110, 230) + bobina(110, 230, "KM1") + L(110, 270, 110, 310);
    s += T(222, 120, "Paro (NC)", { cls: "t-peq" }) + T(222, 168, "Marcha (NA) y", { cls: "t-peq" }) + T(222, 182, "autorretención", { cls: "t-peq" });
    return svg(320, 330, s, "Circuito de mando de un arranque directo con autorretención");
  };
  /* Inversión de giro: mando con enclavamiento */
  E.mandoInversion = () => {
    let s = T(170, 14, "L", { anchor: "middle" }) + L(40, 20, 330, 20) + T(170, 388, "N", { anchor: "middle" }) + L(40, 376, 330, 376);
    s += termicoNC(170, 20, "F1") + pulsadorNC(170, 60, "S0") + L(170, 100, 170, 112) + L(90, 112, 305, 112) + punto(170, 112) + punto(260, 112);
    // rama adelante
    s += L(90, 112, 90, 120) + pulsadorNA(90, 120, "S1") + L(135, 112, 135, 120) + na(135, 120, "", "13") + T(146, 168, "KM1", { cls: "t-peq" }) + L(90, 160, 135, 160) + punto(90, 160);
    s += L(90, 160, 90, 180) + nc(90, 180, "", "21") + T(70, 205, "KM2", { anchor: "end", cls: "t-peq" }) + L(90, 220, 90, 250) + bobina(90, 250, "KM1") + L(90, 290, 90, 376);
    // rama atrás
    s += L(260, 112, 260, 120) + pulsadorNA(260, 120, "S2") + L(305, 112, 305, 120) + na(305, 120, "", "13") + T(316, 168, "KM2", { cls: "t-peq" }) + L(260, 160, 305, 160) + punto(260, 160);
    s += L(260, 160, 260, 180) + nc(260, 180, "", "21") + T(240, 205, "KM1", { anchor: "end", cls: "t-peq" }) + L(260, 220, 260, 250) + bobina(260, 250, "KM2") + L(260, 290, 260, 376);
    s += T(98, 330, "Giro a la derecha", { cls: "t-peq" }) + T(268, 330, "Giro a la izquierda", { cls: "t-peq" });
    s += `<rect x="40" y="176" width="290" height="48" fill="none" stroke="${A}" stroke-dasharray="4 3"/>` + T(185, 240, "enclavamiento eléctrico", { anchor: "middle", cls: "t-peq" });
    return svg(380, 396, s, "Circuito de mando de una inversión de giro con enclavamiento");
  };
  /* Inversión de giro: potencia */
  E.potenciaInversion = () => {
    const xs = [100, 140, 180], xk = [240, 280, 320], yt = [86, 94, 102]; let s = "";
    ["L1", "L2", "L3"].forEach((n, i) => { s += T(xs[i], 16, n, { anchor: "middle" }) + L(xs[i], 22, xs[i], 40); });
    s += polosQ(xs, 40, "Q1");
    xs.forEach((x, i) => { s += L(x, 80, x, 110) + punto(x, yt[i]) + L(x, yt[i], xk[i], yt[i]) + L(xk[i], yt[i], xk[i], 110); });
    s += polosNA(xs, 110, "KM1") + polosNA(xk, 110, "KM2");
    const ys = [160, 168, 176], dest = [2, 1, 0]; // KM2: L1→W, L2→V, L3→U
    xk.forEach((x, i) => { const d = xs[dest[i]]; s += L(x, 150, x, ys[i]) + L(x, ys[i], d, ys[i]) + punto(d, ys[i]); });
    xs.forEach(x => s += L(x, 150, x, 190));
    s += polosTermico(xs, 190, "F1"); xs.forEach(x => s += L(x, 230, x, 252));
    s += L(100, 252, 118, 272) + L(140, 252, 140, 272) + L(180, 252, 162, 272) + motor3(140, 272, "M1");
    s += T(280, 196, "KM2 intercambia L1 y L3", { anchor: "middle", cls: "t-peq" });
    return svg(370, 346, s, "Circuito de potencia de una inversión de giro");
  };
  /* Estrella-triángulo: potencia */
  E.potenciaEstrella = () => {
    const xs = [90, 130, 170], xt = [250, 290, 330]; let s = "";
    ["L1", "L2", "L3"].forEach((n, i) => { s += T(xs[i], 16, n, { anchor: "middle" }) + L(xs[i], 22, xs[i], 40); });
    s += polosQ(xs, 40, "Q1"); xs.forEach(x => s += L(x, 80, x, 90));
    s += polosNA(xs, 90, "KM1"); xs.forEach(x => s += L(x, 130, x, 140));
    s += polosTermico(xs, 140, "F1");
    const yd = [192, 202, 212]; // derivaciones hacia KM3, aguas abajo de F1
    xs.forEach((x, i) => { s += L(x, 180, x, 228) + punto(x, yd[i]) + L(x, yd[i], xt[i], yd[i]) + L(xt[i], yd[i], xt[i], 240); });
    s += `<rect x="70" y="228" width="120" height="74" rx="6" fill="#fff" stroke="${C}" stroke-width="1.8"/>` + T(130, 270, "M 3~", { anchor: "middle" });
    ["U1", "V1", "W1"].forEach((b, i) => s += T(xs[i], 242, b, { anchor: "middle", cls: "t-peq" }));
    ["W2", "U2", "V2"].forEach((b, i) => s += T(xs[i], 296, b, { anchor: "middle", cls: "t-peq" }));
    s += polosNA(xt, 240, "KM3"); s += T(342, 262, "Triángulo", { cls: "t-peq" });
    const yr = [320, 330, 340]; // retorno de KM3 a los finales de devanado
    xs.forEach((x, i) => { s += L(x, 302, x, 360); s += L(xt[i], 280, xt[i], yr[i]) + L(xt[i], yr[i], x, yr[i]) + punto(x, yr[i]); });
    s += polosNA(xs, 360, "KM2") + L(90, 400, 170, 400) + punto(130, 400) + L(130, 400, 130, 400);
    s += T(130, 420, "Estrella: KM2 une W2, U2 y V2", { anchor: "middle", cls: "t-peq" });
    s += T(345, 334, "W2→L1 · U2→L2 · V2→L3", { anchor: "end", cls: "t-peq" }).replace("<text", '<text dy="26"');
    return svg(400, 430, s, "Circuito de potencia de un arranque estrella-triángulo");
  };
  /* Motor monofásico de arranque por condensador */
  E.monofasico = () => {
    let s = T(60, 16, "L", { anchor: "middle" }) + T(260, 16, "N", { anchor: "middle" }) + L(60, 22, 60, 40) + L(260, 22, 260, 40);
    s += polosNA([60, 260], 40, "KM1") + L(60, 80, 60, 110) + L(260, 80, 260, 110);
    s += punto(60, 110) + punto(260, 110) + L(60, 110, 260, 110, { c: "transparent" });
    // devanado principal
    s += L(60, 110, 110, 110) + `<path d="M110 110 q10 -14 20 0 q10 -14 20 0 q10 -14 20 0 q10 -14 20 0" fill="none" stroke="${C}" stroke-width="1.8"/>` + L(190, 110, 260, 110) + T(150, 90, "Devanado principal", { anchor: "middle", cls: "t-peq" });
    // devanado auxiliar + condensador + interruptor centrífugo
    s += L(60, 110, 60, 190) + L(60, 190, 85, 190) + `<path d="M85 190 q8 -12 16 0 q8 -12 16 0 q8 -12 16 0" fill="none" stroke="${C}" stroke-width="1.8"/>` + L(133, 190, 160, 190);
    s += L(160, 180, 160, 200) + L(168, 180, 168, 200) + L(168, 190, 190, 190) + T(164, 215, "C", { anchor: "middle" });
    s += L(190, 190, 202, 190) + L(202, 190, 222, 178) + L(224, 190, 260, 190) + L(260, 110, 260, 190) + T(214, 170, "S centrífugo", { anchor: "middle", cls: "t-peq" });
    s += T(109, 214, "Devanado auxiliar", { anchor: "middle", cls: "t-peq" });
    s += `<circle cx="160" cy="270" r="30" fill="#fff" stroke="${C}" stroke-width="1.8"/>` + T(160, 268, "M", { anchor: "middle" }) + T(160, 284, "1~", { anchor: "middle" });
    s += L(160, 240, 160, 226, { dash: "3 3" }) + T(214, 276, "El condensador desfasa la corriente", { cls: "t-peq" }) + T(214, 290, "del auxiliar y crea el par de arranque.", { cls: "t-peq" });
    return svg(440, 310, s, "Motor monofásico con condensador de arranque");
  };
  G.ESQUEMAS = E;
})(window);
