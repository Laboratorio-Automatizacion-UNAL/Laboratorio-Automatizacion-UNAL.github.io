/*
 * LAB AUTO · Dibujo de Ladder y GRAFCET en SVG (con resaltado en vivo).
 * Se usa en el simulador y en la página de teoría de PLC.
 */
(function (G) {
  "use strict";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const ON = "#15803d", OFF = "#3b4250", SUAVE = "#8a919c";
  const CAJAS = { TON: "Temporizador a la conexión", TOF: "Temporizador a la desconexión", RTO: "Temporizador retentivo", CTU: "Contador ascendente", CTD: "Contador descendente", MOV: "Mover", ADD: "Sumar", SUB: "Restar", MUL: "Multiplicar", DIV: "Dividir", RES: "Reiniciar" };
  const PARAMS = { TON: ["Timer", "Preset", "Accum"], TOF: ["Timer", "Preset", "Accum"], RTO: ["Timer", "Preset", "Accum"], CTU: ["Counter", "Preset", "Accum"], CTD: ["Counter", "Preset", "Accum"], MOV: ["Source", "Dest"], ADD: ["Source A", "Source B", "Dest"], SUB: ["Source A", "Source B", "Dest"], MUL: ["Source A", "Source B", "Dest"], DIV: ["Source A", "Source B", "Dest"], EQU: ["A", "B"], NEQ: ["A", "B"], GRT: ["A", "B"], GEQ: ["A", "B"], LES: ["A", "B"], LEQ: ["A", "B"], LIM: ["Low", "Test", "High"] };
  const COMPARA = { EQU: "=", NEQ: "≠", GRT: ">", GEQ: "≥", LES: "<", LEQ: "≤", LIM: "Límite" };
  const BOBINA = { OTE: "", OTL: "L", OTU: "U" };

  function medir(n) {
    if (n.t === "seq") { let w = 0, h = 56; for (const it of n.items) { const m = medir(it); w += m.w; h = Math.max(h, m.h); } n._w = Math.max(w, 30); n._h = h; return { w: n._w, h: n._h }; }
    if (n.t === "rama") { let w = 0, h = 0; for (const r of n.ramas) { const m = medir(r); w = Math.max(w, m.w); h += m.h; } n._w = w + 28; n._h = h; return { w: n._w, h: n._h }; }
    if (PARAMS[n.op] || n.op === "RES") { const filas = (PARAMS[n.op] || ["Tag"]).length; n._w = 170; n._h = 40 + filas * 17 + 14; return { w: n._w, h: n._h }; }
    n._w = n.op === "ONS" ? 84 : 84; n._h = 56; return { w: n._w, h: n._h };
  }

  function valor(tags, ref) {
    if (!tags || /^-?[0-9.]+$/.test(ref)) return null;
    try { const v = tags.leer(ref); return typeof v === "boolean" ? (v ? 1 : 0) : (typeof v === "number" ? (Number.isInteger(v) ? v : v.toFixed(2)) : null); } catch (e) { return null; }
  }

  function dibujar(n, x, y, vivo, tags, out) {
    const col = c => (vivo && c ? ON : OFF);
    if (n.t === "seq") {
      let cx = x;
      if (!n.items.length) out.push(`<line x1="${x}" y1="${y}" x2="${x + n._w}" y2="${y}" stroke="${col(n._pin)}" stroke-width="2"/>`);
      for (const it of n.items) { dibujar(it, cx, y, vivo, tags, out); cx += it._w; }
      return;
    }
    if (n.t === "rama") {
      let cy = y; const ancho = n._w; const lin = col(n.pin), linOut = col(n.pout);
      const ultimos = [];
      n.ramas.forEach((r, k) => {
        if (k > 0) { out.push(`<line x1="${x + 6}" y1="${y}" x2="${x + 6}" y2="${cy}" stroke="${lin}" stroke-width="2"/>`); }
        out.push(`<line x1="${x}" y1="${cy}" x2="${x + 14}" y2="${cy}" stroke="${lin}" stroke-width="2"/>`);
        r._pin = n.pin; dibujar(r, x + 14, cy, vivo, tags, out);
        const fin = x + 14 + r._w; const pr = r.items.length ? r.items[r.items.length - 1].pout : n.pin;
        out.push(`<line x1="${fin}" y1="${cy}" x2="${x + ancho}" y2="${cy}" stroke="${col(pr)}" stroke-width="2"/>`);
        ultimos.push(cy); cy += r._h;
      });
      if (n.ramas.length > 1) out.push(`<line x1="${x + ancho - 6}" y1="${y}" x2="${x + ancho - 6}" y2="${ultimos[ultimos.length - 1]}" stroke="${linOut}" stroke-width="2"/>`);
      return;
    }
    const w = n._w, cx = x + w / 2, c1 = col(n.pin), c2 = col(n.pout);
    const tag = n.args[0];
    if (n.op === "XIC" || n.op === "XIO" || n.op === "ONS") {
      const verdadero = vivo && n.verdad;
      out.push(`<line x1="${x}" y1="${y}" x2="${cx - 9}" y2="${y}" stroke="${c1}" stroke-width="2"/><line x1="${cx + 9}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${c2}" stroke-width="2"/>`);
      if (verdadero) out.push(`<rect x="${cx - 9}" y="${y - 13}" width="18" height="26" fill="#dcfce7"/>`);
      out.push(`<line x1="${cx - 9}" y1="${y - 13}" x2="${cx - 9}" y2="${y + 13}" stroke="${verdadero ? ON : OFF}" stroke-width="2.4"/><line x1="${cx + 9}" y1="${y - 13}" x2="${cx + 9}" y2="${y + 13}" stroke="${verdadero ? ON : OFF}" stroke-width="2.4"/>`);
      if (n.op === "XIO") out.push(`<line x1="${cx - 7}" y1="${y + 11}" x2="${cx + 7}" y2="${y - 11}" stroke="${verdadero ? ON : OFF}" stroke-width="2"/>`);
      if (n.op === "ONS") out.push(`<text x="${cx}" y="${y + 4}" text-anchor="middle" font-size="9" fill="${OFF}">ONS</text>`);
      out.push(`<text x="${cx}" y="${y - 19}" text-anchor="middle" class="ld-tag">${esc(tag)}</text>`);
      if (vivo) { const v = valor(tags, tag); if (v !== null && n.op !== "ONS") out.push(`<text x="${cx}" y="${y + 27}" text-anchor="middle" class="ld-val">${v}</text>`); }
      else out.push(`<text x="${cx}" y="${y + 27}" text-anchor="middle" class="ld-op">${n.op}</text>`);
      return;
    }
    if (n.op in BOBINA) {
      const activo = vivo && n.pin;
      out.push(`<line x1="${x}" y1="${y}" x2="${cx - 12}" y2="${y}" stroke="${c1}" stroke-width="2"/><line x1="${cx + 12}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${c2}" stroke-width="2"/>`);
      out.push(`<path d="M${cx - 6} ${y - 13} A 13 13 0 0 0 ${cx - 6} ${y + 13} M${cx + 6} ${y - 13} A 13 13 0 0 1 ${cx + 6} ${y + 13}" fill="${activo ? "#dcfce7" : "none"}" stroke="${activo ? ON : OFF}" stroke-width="2.4"/>`);
      if (BOBINA[n.op]) out.push(`<text x="${cx}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${activo ? ON : OFF}">${BOBINA[n.op]}</text>`);
      out.push(`<text x="${cx}" y="${y - 19}" text-anchor="middle" class="ld-tag">${esc(tag)}</text>`);
      if (vivo) { const v = valor(tags, tag); if (v !== null) out.push(`<text x="${cx}" y="${y + 27}" text-anchor="middle" class="ld-val">${v}</text>`); }
      else out.push(`<text x="${cx}" y="${y + 27}" text-anchor="middle" class="ld-op">${n.op}</text>`);
      return;
    }
    // Instrucciones de caja
    const nombres = PARAMS[n.op] || ["Tag"]; const bx = x + 10, bw = w - 20, by = y - 14, bh = n._h - 10;
    const activo = vivo && (COMPARA[n.op] ? n.verdad : n.pin);
    out.push(`<line x1="${x}" y1="${y}" x2="${bx}" y2="${y}" stroke="${c1}" stroke-width="2"/><line x1="${bx + bw}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${c2}" stroke-width="2"/>`);
    out.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${activo ? "#f0fdf4" : "#fff"}" stroke="${activo ? ON : OFF}" stroke-width="1.6"/>`);
    out.push(`<text x="${bx + 6}" y="${by + 14}" class="ld-caja-t">${n.op}</text><text x="${bx + bw - 6}" y="${by + 14}" text-anchor="end" class="ld-caja-s">${esc(CAJAS[n.op] || (COMPARA[n.op] ? "Comparar " + COMPARA[n.op] : ""))}</text>`);
    nombres.forEach((nm, k) => {
      const yy = by + 32 + k * 17; let arg = n.args[k] !== undefined ? n.args[k] : "";
      let v = null;
      if (vivo && tags) {
        if ((n.op === "TON" || n.op === "TOF" || n.op === "RTO" || n.op === "CTU" || n.op === "CTD") && k === 2) v = valor(tags, n.args[0] + ".ACC");
        else if (k < n.args.length) v = valor(tags, arg);
      }
      out.push(`<text x="${bx + 6}" y="${yy}" class="ld-caja-p">${nm}</text><text x="${bx + bw - 6}" y="${yy}" text-anchor="end" class="ld-caja-v">${esc(k === 2 && /^(TON|TOF|RTO|CTU|CTD)$/.test(n.op) ? (v !== null ? v : arg) : arg)}${v !== null && !(k === 2 && /^(TON|TOF|RTO|CTU|CTD)$/.test(n.op)) && !/^-?[0-9.]+$/.test(arg) ? ` <tspan class="ld-val">(${v})</tspan>` : ""}</text>`);
    });
    if (/^(TON|TOF|RTO|CTU|CTD)$/.test(n.op) && vivo && tags) {
      const bits = /^C/.test(n.op) ? ["DN"] : ["EN", "TT", "DN"];
      bits.forEach((b, k) => { const v = valor(tags, n.args[0] + "." + b); out.push(`<text x="${bx + 6 + k * 34}" y="${by + bh - 4}" class="ld-bit ${v ? "on" : ""}">${b}</text>`); });
    }
  }

  function rungSVG(ast, opc) {
    const o = Object.assign({ ancho: 0, vivo: false, tags: null }, opc || {});
    const m = medir(ast); const izq = 20, der = 20, alto = m.h + 18;
    const ancho = Math.max(o.ancho, m.w + izq + der + 40);
    const out = []; const y = 32;
    ast._pin = true; dibujar(ast, izq, y, o.vivo, o.tags, out);
    const fin = izq + m.w; const ult = ast.items.length ? ast.items[ast.items.length - 1].pout : true;
    out.push(`<line x1="${fin}" y1="${y}" x2="${ancho - der}" y2="${y}" stroke="${o.vivo && ult ? ON : OFF}" stroke-width="2"/>`);
    const rail = o.vivo ? ON : OFF;
    return `<svg class="ld-svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rung en Ladder">
      <line x1="${izq}" y1="0" x2="${izq}" y2="${alto}" stroke="${rail}" stroke-width="3"/><line x1="${ancho - der}" y1="0" x2="${ancho - der}" y2="${alto}" stroke="${OFF}" stroke-width="3"/>${out.join("")}</svg>`;
  }
  function anchoRung(ast) { return medir(ast).w + 80; }

  /* ======================= GRAFCET ======================= */
  function componentes(g) {
    const ids = g.pasos.map(p => p.id); const padre = {}; ids.forEach(i => padre[i.toLowerCase()] = i.toLowerCase());
    const raiz = i => (padre[i] === i ? i : (padre[i] = raiz(padre[i])));
    g.transiciones.forEach(t => { const todos = [...t.de, ...t.a].map(x => x.toLowerCase()); todos.forEach(x => { if (padre[x] !== undefined) padre[raiz(x)] = raiz(todos[0]); }); });
    const grupos = {}; g.pasos.forEach(p => { const r = raiz(p.id.toLowerCase()); (grupos[r] = grupos[r] || []).push(p); });
    return Object.values(grupos);
  }
  function partir(txt, max) { // corta una condición larga en líneas por palabras
    const pal = String(txt).split(" "); const lin = []; let cur = "";
    for (const w of pal) { if ((cur + " " + w).trim().length > max && cur) { lin.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
    if (cur) lin.push(cur); return lin;
  }
  function grafcetSVG(g, opc) {
    const o = Object.assign({ vivo: false, tags: null, evaluar: null }, opc || {});
    const activo = id => { if (!o.vivo || !o.tags) return false; try { return !!o.tags.leer(id + ".X"); } catch (e) { return false; } };
    const tiempo = id => { try { return o.tags.leer(id + ".T"); } catch (e) { return 0; } };
    const cols = componentes(g); const out = []; let x0 = 150; let altoMax = 0;
    const PASO = 40, CH = 6.6, MAXC = 30, MAXL = 20;
    cols.forEach(pasos => {
      const orden = pasos.map(p => p.id.toLowerCase());
      const anchoAcc = Math.min(260, Math.max(110, ...pasos.map(p => Math.max(0, ...(p.acciones || []).map(a => a.length * CH + 22)))));
      let anchoCol = PASO + 18 + anchoAcc; let y = 34;
      pasos.forEach((p, k) => {
        const cx = x0 + PASO / 2, act = activo(p.id);
        const salAnterior = k > 0 ? g.transiciones.filter(u => u.de.length === 1 && u.de[0].toLowerCase() === orden[k - 1] && u.a.length === 1 && u.a[0].toLowerCase() === p.id.toLowerCase()) : [];
        const entrantes = g.transiciones.filter(t => t.a.some(a => a.toLowerCase() === p.id.toLowerCase()) && salAnterior.indexOf(t) !== 0);
        if (entrantes.length) out.push(`<text x="${cx + 8}" y="${y - 6}" class="gr-renvio">↓ desde ${esc(entrantes.map(t => t.de.join("·")).join(", "))}</text>`);
        out.push(`<rect x="${x0}" y="${y}" width="${PASO}" height="${PASO}" fill="${act ? "#dcfce7" : "#fff"}" stroke="${act ? ON : OFF}" stroke-width="2"/>`);
        if (p.inicial) out.push(`<rect x="${x0 + 4}" y="${y + 4}" width="${PASO - 8}" height="${PASO - 8}" fill="none" stroke="${act ? ON : OFF}" stroke-width="1.5"/>`);
        out.push(`<text x="${cx}" y="${y + PASO / 2 + 5}" text-anchor="middle" class="gr-id">${esc(p.id)}</text>`);
        if (act) out.push(`<circle cx="${x0 + PASO - 7}" cy="${y + 7}" r="4" fill="${ON}"/><text x="${x0 + PASO + 4}" y="${y - 4}" class="gr-t">${(tiempo(p.id) / 1000).toFixed(1)} s</text>`);
        let altoAcc = PASO;
        if (p.acciones && p.acciones.length) {
          const ax = x0 + PASO + 18; const lineas = p.acciones.map(a => { const m = /^\s*([NSRP])\s+(.*)$/i.exec(a) || [null, "", a]; return [m[1].toUpperCase(), partir(m[2], Math.floor((anchoAcc - 30) / CH))]; });
          const nl = lineas.reduce((s, l) => s + l[1].length, 0); altoAcc = Math.max(PASO, nl * 16 + 10);
          out.push(`<line x1="${x0 + PASO}" y1="${y + PASO / 2}" x2="${ax}" y2="${y + PASO / 2}" stroke="${OFF}" stroke-width="1.5"/>`);
          out.push(`<rect x="${ax}" y="${y}" width="${anchoAcc}" height="${altoAcc}" fill="${act ? "#f0fdf4" : "#fff"}" stroke="${OFF}" stroke-width="1.5"/>`);
          let yy = y + 18; lineas.forEach(([q, ls]) => { ls.forEach((l, i) => { out.push(`<text x="${ax + 8}" y="${yy}" class="gr-acc">${i === 0 ? `<tspan class="gr-q">${esc(q)}</tspan> ` : "   "}${esc(l)}</text>`); yy += 16; }); });
        }
        const salientes = g.transiciones.filter(t => t.de.some(d => d.toLowerCase() === p.id.toLowerCase()));
        const siguiente = orden[k + 1];
        const idxDirecta = salientes.findIndex(u => u.a.length === 1 && u.a[0].toLowerCase() === siguiente);
        let yb = y + Math.max(PASO, altoAcc) + 22; let yfin = yb;
        const estado = t => { let rec = false; if (o.vivo && o.evaluar) { try { rec = !!o.evaluar(t.cond); } catch (e) { rec = false; } } const valid = t.de.every(d => activo(d)); return valid && rec ? ON : (valid ? "#b45309" : OFF); };
        // transiciones laterales (bifurcaciones y saltos): a la izquierda, con la condición debajo
        let yl = y + PASO + 14;
        salientes.forEach((t, i) => {
          if (i === idxDirecta) return;
          const colT = estado(t); const xr = x0 - 34; const ls = partir(t.cond, MAXL);
          out.push(`<path d="M${cx} ${y + PASO} L${cx} ${y + PASO + 6} L${xr} ${y + PASO + 6} L${xr} ${yl + 14}" fill="none" stroke="${OFF}" stroke-width="1.6"/>`);
          out.push(`<line x1="${xr - 11}" y1="${yl + 14}" x2="${xr + 11}" y2="${yl + 14}" stroke="${colT}" stroke-width="4"/>`);
          ls.forEach((l, j) => out.push(`<text x="${xr - 16}" y="${yl + 18 + j * 14}" text-anchor="end" class="gr-cond" fill="${colT}">${esc(l)}</text>`));
          out.push(`<line x1="${xr}" y1="${yl + 14}" x2="${xr}" y2="${yl + 26}" stroke="${OFF}" stroke-width="1.6"/><text x="${xr}" y="${yl + 38}" text-anchor="middle" class="gr-renvio">→ ${esc(t.a.join("·"))}</text>`);
          yl += Math.max(48, ls.length * 14 + 30);
        });
        yfin = Math.max(yb, yl);
        if (idxDirecta >= 0) {
          const t = salientes[idxDirecta]; const colT = estado(t); const ls = partir(t.cond, MAXC);
          const ybar = Math.max(yb, yl - 30); const yn = ybar + Math.max(30, ls.length * 14 + 12);
          out.push(`<line x1="${cx}" y1="${y + PASO}" x2="${cx}" y2="${yn}" stroke="${OFF}" stroke-width="2"/>`);
          out.push(`<line x1="${cx - 13}" y1="${ybar}" x2="${cx + 13}" y2="${ybar}" stroke="${colT}" stroke-width="4"/>`);
          ls.forEach((l, j) => out.push(`<text x="${cx + 20}" y="${ybar + 4 + j * 14}" class="gr-cond" fill="${colT}">${esc(l)}</text>`));
          anchoCol = Math.max(anchoCol, 26 + MAXC * CH);
          yfin = yn;
        } else if (salientes.length === 0 && k < pasos.length - 1) yfin = y + PASO + 30;
        y = (idxDirecta >= 0 ? yfin : yfin + 30);
      });
      altoMax = Math.max(altoMax, y);
      x0 += anchoCol + 190;
    });
    const ancho = x0 - 150;
    return `<svg class="gr-svg" viewBox="0 0 ${ancho} ${altoMax + 10}" width="${ancho}" height="${altoMax + 10}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GRAFCET">${out.join("")}</svg>`;
  }

  G.VISTAS = { rungSVG, anchoRung, grafcetSVG, esc };
})(typeof window !== "undefined" ? window : globalThis);
