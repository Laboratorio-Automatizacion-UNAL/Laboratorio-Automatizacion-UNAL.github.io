/*
 * LAB AUTO · Simulador educativo de PLC · interfaz
 */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const esc = VISTAS.esc; const DT = 0.02;
  const NOMBRE_L = { LD: "Ladder", ST: "Texto Estructurado", SFC: "GRAFCET / SFC" };
  const E = { ej: null, L: "LD", buf: {}, proc: null, cpu: null, entradas: {}, salidas: {}, sel: 0, editando: -1, pendiente: false, vel: 1, acc: 0, ultimo: 0, ui: 0, escena: null, animVisible: true, tagsFirma: "" };

  /* ---------- almacenamiento local (borradores) ---------- */
  const clave = (id, L) => `labauto-sim:${id}:${L}`;
  function guardar() { try { localStorage.setItem(clave(E.ej.id, E.L), JSON.stringify(E.buf[E.L])); } catch (e) { /* sin almacenamiento */ } }
  function leer(id, L) { try { const v = localStorage.getItem(clave(id, L)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function borrar(id, L) { try { localStorage.removeItem(clave(id, L)); } catch (e) { /* nada */ } }
  const copia = o => JSON.parse(JSON.stringify(o));
  function original(ej, L) { return L === "LD" ? copia(ej.LD.rungs) : L === "ST" ? ej.ST.codigo : copia({ pasos: ej.SFC.pasos, transiciones: ej.SFC.transiciones }); }

  /* ---------- carga de ejemplos ---------- */
  function cargarEjemplo(id, L) {
    const ej = EJEMPLOS.find(x => x.id === id) || EJEMPLOS[0]; E.ej = ej; if (L) E.L = L;
    ["LD", "ST", "SFC"].forEach(l => { E.buf[l] = leer(ej.id, l) || original(ej, l); });
    E.proc = new PROCESOS[ej.proceso](); E.entradas = E.proc.paso(0, {}); E.salidas = {}; E.sel = 0; E.editando = -1; E.t = 0;
    $$("#listaEjemplos button").forEach(b => b.classList.toggle("activo", b.dataset.ej === ej.id));
    $("#animTitulo").textContent = E.proc.nombre; document.title = `${ej.titulo.replace(/^\d+ · /, "")} · Simulador de PLC · LAB AUTO`;
    $("#desc").innerHTML = `<h3>${esc(ej.titulo)}</h3>${ej.descripcion}${tablaIO()}`;
    $("#orgIO").innerHTML = `<p><b>Entradas</b></p>${E.proc.entradas.map(([n]) => `<code>${n}</code>`).join(" ")}<p><b>Salidas</b></p>${E.proc.salidas.map(([n]) => `<code>${n}</code>`).join(" ")}`;
    panelOperador(); panelConfig();
    if (E.escena) E.escena.montar(E.proc);
    cambiarLenguaje(E.L, true); descargar(true);
    try { history.replaceState(null, "", `#ej=${ej.id}&l=${E.L}`); } catch (e) { /* nada */ }
  }
  function tablaIO() {
    const fila = (n, t, d, io) => `<tr><td><code>${n}</code></td><td>${io}</td><td>${t}</td><td>${esc(d)}</td></tr>`;
    return `<h4>Entradas y salidas del proceso</h4><table class="tabla-io"><thead><tr><th>Tag</th><th>E/S</th><th>Tipo</th><th>Descripción</th></tr></thead><tbody>${E.proc.entradas.map(([n, t, d]) => fila(n, t, d, "Entrada")).join("")}${E.proc.salidas.map(([n, t, d]) => fila(n, t, d, "Salida")).join("")}</tbody></table>`;
  }

  /* ---------- controlador ---------- */
  function fuente() { return E.buf[E.L]; }
  function descargar(silencioso) {
    let cpu;
    try { cpu = armarEjemplo(E.ej, E.L, E.proc, fuente()); }
    catch (e) { E.cpu = null; mostrarErrores([e]); actualizarModo(); if (!silencioso) mostrarPanel("errores"); return false; }
    E.cpu = cpu; cpu.modo = "PROG"; apagarSalidas(); E.pendiente = false; E.tagsFirma = "";
    mostrarErrores([], cpu.tags.log); actualizarModo(); return true;
  }
  function apagarSalidas() { if (!E.cpu) return; for (const t of E.cpu.tags.lista()) if (t.io === "out") t.valor = PLC.nuevoValor(t.tipo); }
  function modo(m) {
    if (!E.cpu) return; if (m === "RUN" && E.pendiente && !confirm("Hay cambios sin descargar. ¿Pasar a RUN con el programa que ya está en el controlador?")) return;
    if (E.cpu.modo === "FALLA" && m === "RUN") { E.cpu.falla = null; }
    E.cpu.modo = m; if (m === "PROG") apagarSalidas(); actualizarModo();
  }
  function actualizarModo() {
    const c = E.cpu, m = c ? c.modo : "—";
    const txt = !c ? "Sin programa" : m === "RUN" ? "Rem Run" : m === "FALLA" ? "Falla mayor" : "Rem Prog";
    $("#modoTxt").textContent = txt; $("#modo").dataset.m = m;
    $("#ledRun").classList.toggle("on", m === "RUN"); $("#ledOk").classList.toggle("on", !!c && m !== "FALLA"); $("#ledOk").classList.toggle("falla", m === "FALLA"); $("#ledIO").classList.toggle("on", !!c);
    $("#btnRun").disabled = !c || m === "RUN"; $("#btnProg").disabled = !c || m !== "RUN";
    $("#estModo").textContent = !c ? "Sin programa" : m === "RUN" ? "RUN" : m === "FALLA" ? "FALLA" : "PROGRAM";
    $("#pendiente").hidden = !E.pendiente;
    if (c && c.falla) mostrarErrores([c.falla]);
  }
  function mostrarErrores(errs, avisos) {
    const li = []; errs.forEach(e => li.push(`<li class="err">✕ ${esc(e.message || e)}${e.linea !== undefined && E.L === "ST" ? ` <a href="#" data-linea="${e.linea}">(línea ${e.linea})</a>` : ""}</li>`));
    (avisos || []).forEach(a => li.push(`<li class="aviso">ⓘ ${esc(a)}. En un PLC real tendrías que crearlo en Controller Tags.</li>`));
    if (!errs.length) li.unshift(`<li class="ok">✓ Programa en ${NOMBRE_L[E.L]} compilado y descargado. Pulsa <b>RUN</b> y luego <b>Marcha</b> en el panel de operador.</li>`);
    $("#listaErr").innerHTML = li.join(""); const n = errs.length; $("#cntErr").hidden = !n; $("#cntErr").textContent = n;
    $$("#listaErr a[data-linea]").forEach(a => a.onclick = ev => { ev.preventDefault(); irALinea(+a.dataset.linea); });
  }
  function marcarPendiente() { E.pendiente = true; $("#pendiente").hidden = false; guardar(); }

  /* ---------- editores ---------- */
  function cambiarLenguaje(L, sinPendiente) {
    E.L = L; E.editando = -1;
    $$(".leng button").forEach(b => b.classList.toggle("activo", b.dataset.l === L));
    $("#orgLeng").textContent = `(${NOMBRE_L[L]})`; $("#ldHerr").hidden = L !== "LD";
    $("#edTitulo").textContent = `MainProgram - MainRoutine · ${NOMBRE_L[L]}`;
    if (!sinPendiente && (!E.cpu || E.cpu.programa.lenguaje !== L)) { E.pendiente = true; }
    actualizarModo(); dibujarEditor();
    try { history.replaceState(null, "", `#ej=${E.ej.id}&l=${L}`); } catch (e) { /* nada */ }
  }
  function enVivo() { return E.cpu && E.cpu.modo === "RUN" && E.cpu.programa && E.cpu.programa.lenguaje === E.L && !E.pendiente; }
  function dibujarEditor() {
    const c = $("#edCuerpo");
    if (E.L === "LD") dibujarLadder(c); else if (E.L === "ST") dibujarST(c); else dibujarSFC(c);
  }

  /* Ladder */
  function dibujarLadder(c, soloVivo) {
    const rungs = E.buf.LD; const vivo = enVivo();
    const asts = rungs.map((r, i) => { if (vivo && E.cpu.programa.rungs[i]) return E.cpu.programa.rungs[i].ast; try { return PLC.parsearRung(r.texto, i); } catch (e) { return null; } });
    const ancho = Math.max(560, ...asts.filter(Boolean).map(a => VISTAS.anchoRung(a)));
    if (soloVivo) { asts.forEach((a, i) => { const d = c.querySelector(`[data-i="${i}"] .rung-svg`); if (d && a && E.editando !== i) d.innerHTML = VISTAS.rungSVG(a, { ancho, vivo, tags: E.cpu && E.cpu.tags }); }); return; }
    c.className = "ed-cuerpo ed-ld";
    c.innerHTML = rungs.map((r, i) => `<div class="rung${i === E.sel ? " sel" : ""}" data-i="${i}">
      <div class="rung-n">${i}</div>
      <div class="rung-c">
        ${r.comentario ? `<div class="rung-com">${esc(r.comentario)}</div>` : ""}
        ${E.editando === i ? `<div class="rung-edit"><input class="rung-txt" spellcheck="false" value="${esc(r.texto)}" aria-label="Texto del rung ${i}"><input class="rung-cmt" placeholder="Comentario del rung" value="${esc(r.comentario || "")}" aria-label="Comentario del rung ${i}"><div class="rung-acc"><button class="btn btn-p" data-ok>Aceptar</button><button class="btn" data-cancel>Cancelar</button><span class="rung-err"></span></div><p class="rung-ayuda">Texto neutro: instrucciones en serie una tras otra; ramas en paralelo entre corchetes y separadas por coma. Ejemplo: <code>[XIC(A),XIC(B)]XIO(C)OTE(D);</code></p></div>`
          : `<div class="rung-svg" title="Doble clic para editar">${asts[i] ? VISTAS.rungSVG(asts[i], { ancho, vivo, tags: E.cpu && E.cpu.tags }) : `<span class="rung-mal">Rung con error: ${esc(r.texto)}</span>`}</div>`}
      </div></div>`).join("") + `<div class="rung rung-fin"><div class="rung-n">(End)</div><div class="rung-c"><svg width="${ancho}" height="20"><line x1="20" y1="0" x2="20" y2="20" stroke="#3b4250" stroke-width="3"/><line x1="${ancho - 20}" y1="0" x2="${ancho - 20}" y2="20" stroke="#3b4250" stroke-width="3"/></svg></div></div>`;
    $$(".rung[data-i]").forEach(el => {
      const i = +el.dataset.i;
      el.addEventListener("click", () => { if (E.sel !== i) { E.sel = i; $$(".rung").forEach(r => r.classList.toggle("sel", r.dataset.i == i)); } });
      el.addEventListener("dblclick", ev => { if (E.editando !== i && !ev.target.closest(".rung-edit")) editarRung(i); });
    });
    const ed = c.querySelector(".rung-edit");
    if (ed) {
      const inp = ed.querySelector(".rung-txt"); inp.focus();
      const q = inp.value.indexOf("?"); if (q >= 0) inp.setSelectionRange(q, q + 1);
      const aceptar = () => {
        const txt = inp.value.trim().replace(/;?$/, ";");
        try { PLC.parsearRung(txt, E.editando); } catch (e) { ed.querySelector(".rung-err").textContent = e.message; return; }
        if (/\?/.test(txt)) { ed.querySelector(".rung-err").textContent = "Reemplaza cada «?» por el nombre de un tag o un valor."; return; }
        E.buf.LD[E.editando] = { texto: txt, comentario: ed.querySelector(".rung-cmt").value.trim() }; E.editando = -1; marcarPendiente(); dibujarEditor();
      };
      ed.querySelector("[data-ok]").onclick = aceptar; ed.querySelector("[data-cancel]").onclick = () => { if (E.buf.LD[E.editando].nuevo) E.buf.LD.splice(E.editando, 1); E.editando = -1; dibujarEditor(); };
      inp.addEventListener("keydown", ev => { if (ev.key === "Enter") aceptar(); if (ev.key === "Escape") ed.querySelector("[data-cancel]").click(); });
    }
  }
  function editarRung(i, insertar) {
    E.sel = i; E.editando = i; dibujarEditor();
    if (insertar) { const inp = $(".rung-txt"); const t = inp.value.replace(/;\s*$/, ""); const pos = inp.selectionStart !== undefined && document.activeElement === inp && inp.value.indexOf("?") < 0 ? inp.selectionStart : t.length; inp.value = t.slice(0, pos) + insertar + t.slice(pos) + ";"; inp.focus(); const q = inp.value.indexOf("?", pos); if (q >= 0) inp.setSelectionRange(q, q + 1); }
  }
  function herramientaLD(ins) {
    if (!E.buf.LD.length) { E.buf.LD.push({ texto: "", comentario: "", nuevo: true }); E.sel = 0; }
    if (E.editando >= 0) {
      const inp = $(".rung-txt"); const a = inp.selectionStart, b = inp.selectionEnd; inp.value = inp.value.slice(0, a) + ins + inp.value.slice(b); inp.focus(); const q = inp.value.indexOf("?", a); if (q >= 0) inp.setSelectionRange(q, q + 1);
    } else editarRung(E.sel, ins);
  }
  function accionRung(a) {
    const R = E.buf.LD; const i = E.sel;
    if (a === "nuevo") { R.splice(i + 1, 0, { texto: "XIC(?)OTE(?);", comentario: "", nuevo: true }); E.sel = i + 1; editarRung(E.sel); return; }
    if (a === "borrar" && R.length) { if (!confirm(`¿Borrar el rung ${i}?`)) return; R.splice(i, 1); E.sel = Math.max(0, Math.min(i, R.length - 1)); }
    if (a === "subir" && i > 0) { [R[i - 1], R[i]] = [R[i], R[i - 1]]; E.sel = i - 1; }
    if (a === "bajar" && i < R.length - 1) { [R[i + 1], R[i]] = [R[i], R[i + 1]]; E.sel = i + 1; }
    E.editando = -1; marcarPendiente(); dibujarEditor();
  }

  /* Texto estructurado */
  function dibujarST(c) {
    c.className = "ed-cuerpo ed-st";
    c.innerHTML = `<div class="st-wrap"><pre class="st-num" aria-hidden="true"></pre><textarea class="st-txt" spellcheck="false" aria-label="Programa en Texto Estructurado"></textarea></div>
      <p class="st-ayuda">Declara temporizadores y contadores en <code>VAR … END_VAR</code> (TON, TOF, TP, CTU, CTD, R_TRIG, F_TRIG). Tiempos: <code>T#5s</code>, <code>T#100ms</code>. Comentarios: <code>(* … *)</code> o <code>// …</code>.</p>`;
    const ta = c.querySelector(".st-txt"), num = c.querySelector(".st-num"); ta.value = E.buf.ST;
    const nums = () => { num.textContent = ta.value.split("\n").map((_, i) => i + 1).join("\n"); };
    nums();
    ta.addEventListener("input", () => { E.buf.ST = ta.value; nums(); marcarPendiente(); });
    ta.addEventListener("scroll", () => { num.scrollTop = ta.scrollTop; });
    ta.addEventListener("keydown", ev => { if (ev.key === "Tab") { ev.preventDefault(); const a = ta.selectionStart; ta.value = ta.value.slice(0, a) + "  " + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = a + 2; E.buf.ST = ta.value; marcarPendiente(); } });
  }
  function irALinea(n) { if (E.L !== "ST") return; const ta = $(".st-txt"); const lin = ta.value.split("\n"); let p = 0; for (let i = 0; i < n - 1 && i < lin.length; i++) p += lin[i].length + 1; ta.focus(); ta.setSelectionRange(p, p + (lin[n - 1] || "").length); }

  /* GRAFCET */
  function dibujarSFC(c, soloVivo) {
    const g = E.buf.SFC; const vivo = enVivo();
    const evaluar = vivo ? evalCond : null;
    const svg = VISTAS.grafcetSVG(g, { vivo, tags: E.cpu && E.cpu.tags, evaluar });
    if (soloVivo) { const d = c.querySelector(".sfc-graf"); if (d) d.innerHTML = svg; return; }
    c.className = "ed-cuerpo ed-sfc";
    c.innerHTML = `<div class="sfc-graf">${svg}</div>
      <div class="sfc-form">
        <h4>Etapas</h4>
        <table class="sfc-t"><thead><tr><th>Etapa</th><th>Inicial</th><th>Acciones (una por línea)</th><th></th></tr></thead><tbody>${g.pasos.map((p, i) => `<tr data-p="${i}"><td><input class="f-id" value="${esc(p.id)}" aria-label="Nombre de la etapa"></td><td><input type="checkbox" class="f-ini" ${p.inicial ? "checked" : ""} aria-label="Etapa inicial"></td><td><textarea class="f-acc" rows="${Math.max(1, (p.acciones || []).length)}" spellcheck="false" aria-label="Acciones">${esc((p.acciones || []).join("\n"))}</textarea></td><td><button class="mini" data-borrar-p="${i}" title="Borrar etapa">✕</button></td></tr>`).join("")}</tbody></table>
        <button class="btn" data-add="paso">+ Etapa</button>
        <h4>Transiciones</h4>
        <table class="sfc-t"><thead><tr><th>De</th><th>A</th><th>Receptividad (condición)</th><th></th></tr></thead><tbody>${g.transiciones.map((t, i) => `<tr data-t="${i}"><td><input class="f-de" value="${esc(t.de.join(", "))}" aria-label="Etapas de origen"></td><td><input class="f-a" value="${esc(t.a.join(", "))}" aria-label="Etapas de destino"></td><td><input class="f-c" value="${esc(t.cond)}" spellcheck="false" aria-label="Condición"></td><td><button class="mini" data-borrar-t="${i}" title="Borrar transición">✕</button></td></tr>`).join("")}</tbody></table>
        <button class="btn" data-add="trans">+ Transición</button>
        <p class="st-ayuda">Acciones: <b>N</b> mientras la etapa está activa, <b>S</b> enclavar, <b>R</b> desenclavar, <b>P</b> una vez al activarse (admite asignaciones ST, por ejemplo <code>P Cuenta := Cuenta + 1</code>). Acción condicionada: <code>N Banda [NOT S1]</code>. Tiempo de etapa: <code>E2.T &gt;= T#5s</code>. Etapa activa: <code>E2.X</code>.</p>
      </div>`;
    const leerForm = () => {
      g.pasos = $$(".sfc-form tr[data-p]").map(tr => ({ id: tr.querySelector(".f-id").value.trim() || "E", inicial: tr.querySelector(".f-ini").checked, acciones: tr.querySelector(".f-acc").value.split("\n").map(s => s.trim()).filter(Boolean) }));
      g.transiciones = $$(".sfc-form tr[data-t]").map(tr => ({ de: tr.querySelector(".f-de").value.split(",").map(s => s.trim()).filter(Boolean), a: tr.querySelector(".f-a").value.split(",").map(s => s.trim()).filter(Boolean), cond: tr.querySelector(".f-c").value.trim() || "TRUE" }));
      marcarPendiente(); try { c.querySelector(".sfc-graf").innerHTML = VISTAS.grafcetSVG(g, {}); } catch (e) { /* forma incompleta */ }
    };
    c.querySelectorAll(".sfc-form input, .sfc-form textarea").forEach(el => el.addEventListener("change", leerForm));
    c.querySelectorAll("[data-borrar-p]").forEach(b => b.onclick = () => { g.pasos.splice(+b.dataset.borrarP, 1); marcarPendiente(); dibujarSFC(c); });
    c.querySelectorAll("[data-borrar-t]").forEach(b => b.onclick = () => { g.transiciones.splice(+b.dataset.borrarT, 1); marcarPendiente(); dibujarSFC(c); });
    c.querySelector('[data-add="paso"]').onclick = () => { let k = g.pasos.length; while (g.pasos.some(p => p.id === "E" + k)) k++; g.pasos.push({ id: "E" + k, inicial: false, acciones: [] }); marcarPendiente(); dibujarSFC(c); };
    c.querySelector('[data-add="trans"]').onclick = () => { const a = g.pasos[g.pasos.length - 2], b = g.pasos[g.pasos.length - 1]; g.transiciones.push({ de: [a ? a.id : "E0"], a: [b ? b.id : "E0"], cond: "TRUE" }); marcarPendiente(); dibujarSFC(c); };
  }
  function evalCond(cond) {
    const c = E.cpu.programa.g.trans.find(t => t.cond === cond); if (!c) return false;
    return evalAst(c.ast);
  }
  function evalAst(ast) { // evaluación de solo lectura para resaltar receptividades
    const ctx = E.cpu.ctx; const ev = n => {
      switch (n.e) { case "num": return n.v; case "ref": return ctx.leer(n.ref); case "not": return !ev(n.x); case "neg": return -ev(n.x);
        case "fn": return 0; case "bin": { const a = ev(n.izq), b = ev(n.der); switch (n.op) { case "AND": return a && b; case "OR": return a || b; case "XOR": return !!a !== !!b; case "=": return a == b; case "<>": return a != b; case "<": return a < b; case ">": return a > b; case "<=": return a <= b; case ">=": return a >= b; case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": return b ? a / b : 0; case "MOD": return b ? a % b : 0; } } }
      return 0; };
    return ev(ast);
  }

  /* ---------- monitor de tags ---------- */
  function fmt(t) {
    const v = t.valor;
    if (t.tipo === "BOOL") return v ? "1" : "0";
    if (t.tipo === "TIMER") return `ACC ${Math.round(v.ACC)} / PRE ${v.PRE} · EN ${+v.EN} TT ${+v.TT} DN ${+v.DN}`;
    if (t.tipo === "COUNTER") return `ACC ${v.ACC} / PRE ${v.PRE} · DN ${+v.DN}`;
    if (t.tipo === "STEP") return `X ${+v.X} · T ${(v.T / 1000).toFixed(1)} s`;
    if (t.tipo === "R_TRIG" || t.tipo === "F_TRIG") return `Q ${+v.Q}`;
    return typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v);
  }
  function monitor() {
    const tb = $("#tbTags"); const tags = E.cpu ? E.cpu.tags.lista() : [];
    const firma = tags.map(t => t.nombre).join("|");
    const orden = { in: 0, out: 1, mem: 2 };
    const lista = tags.slice().sort((a, b) => (orden[a.io] - orden[b.io]) || (a.tipo === "STEP") - (b.tipo === "STEP"));
    if (firma !== E.tagsFirma) {
      E.tagsFirma = firma;
      tb.innerHTML = lista.map(t => `<tr data-n="${esc(t.nombre)}"><td><code>${esc(t.nombre)}</code></td><td class="v${t.tipo === "BOOL" && t.io === "mem" ? " toggle" : ""}"></td><td>${t.tipo}</td><td>${({ in: "Entrada", out: "Salida", mem: "Interno" })[t.io]}</td><td>${esc(t.desc || (t.auto ? "Creado automáticamente" : ""))}</td></tr>`).join("") || `<tr><td colspan="5">Descarga un programa para ver sus tags.</td></tr>`;
      $$("#tbTags td.toggle").forEach(td => td.onclick = () => { const n = td.parentNode.dataset.n; const t = E.cpu.tags.tag(n); t.valor = !t.valor; });
    }
    lista.forEach(t => { const td = tb.querySelector(`tr[data-n="${CSS.escape(t.nombre)}"] .v`); if (td) { const s = fmt(t); if (td.textContent !== s) td.textContent = s; td.classList.toggle("uno", t.tipo === "BOOL" && !!t.valor || t.tipo === "STEP" && t.valor.X); } });
  }

  /* ---------- panel de operador y configuración ---------- */
  function panelOperador() {
    const p = E.proc;
    $("#panelOp").innerHTML = `<div class="po-titulo">Panel de operador</div>` + p.botones.map(b => `<button class="po-btn ${b.color}" data-tag="${b.tag}" title="${b.nc ? "Pulsador normalmente cerrado" : "Pulsador normalmente abierto"}"><span class="po-cap"></span>${esc(b.etiqueta)}<small>${b.tag}${b.nc ? " · NC" : ""}</small></button>`).join("");
    $$(".po-btn").forEach(b => {
      const on = ev => { ev.preventDefault(); E.proc.panel[b.dataset.tag] = true; b.classList.add("pres"); };
      const off = () => { E.proc.panel[b.dataset.tag] = false; b.classList.remove("pres"); };
      b.addEventListener("pointerdown", on); ["pointerup", "pointerleave", "pointercancel"].forEach(x => b.addEventListener(x, off));
      b.addEventListener("keydown", ev => { if (ev.key === " " || ev.key === "Enter") on(ev); }); b.addEventListener("keyup", off);
    });
  }
  function panelConfig() {
    const p = E.proc;
    $("#panelCfg").innerHTML = p.config.map(c => c.tipo === "bool"
      ? `<label class="cfg"><input type="checkbox" data-c="${c.clave}" ${p.cfg[c.clave] ? "checked" : ""}> ${esc(c.etiqueta)}</label>`
      : `<label class="cfg">${esc(c.etiqueta)} <input type="number" data-c="${c.clave}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${p.cfg[c.clave]}"></label>`).join("");
    $$("#panelCfg input").forEach(i => i.addEventListener("change", () => { const c = p.config.find(x => x.clave === i.dataset.c); let v = i.type === "checkbox" ? i.checked : Math.min(c.max, Math.max(c.min, parseFloat(i.value) || c.valor)); if (i.type !== "checkbox") i.value = v; p.cfg[c.clave] = v; }));
  }
  function panelEstado() {
    const p = E.proc; const led = (n, v) => `<span class="io-led ${v ? "on" : ""}" title="${n}">${n}</span>`;
    const ent = p.entradas.filter(([, t]) => t === "BOOL").map(([n]) => led(n, E.entradas[n])).join("");
    const sal = p.salidas.map(([n, t]) => t === "BOOL" ? led(n, E.salidas[n]) : `<span class="io-led num">${n} = ${E.salidas[n] || 0}</span>`).join("");
    const st = Object.entries(p.estadisticas).map(([k, v]) => `<span><b>${k}</b> ${typeof v === "number" && !Number.isInteger(v) ? v.toFixed(1) : v}</span>`).join("");
    $("#panelEst").innerHTML = `<div class="io-fila"><span class="io-t">Entradas</span>${ent}</div><div class="io-fila"><span class="io-t">Salidas</span>${sal}</div><div class="est">${st}</div>`;
    const f = $("#animFalla"); f.hidden = !p.falla; if (p.falla) f.innerHTML = `⚠ ${esc(p.falla)} <button class="btn" id="fallaReset">Reiniciar proceso</button>`;
    const fr = $("#fallaReset"); if (fr) fr.onclick = reiniciarProceso;
  }
  function reiniciarProceso() { E.proc.reset(); E.entradas = E.proc.paso(0, {}); if (E.escena) E.escena.montar(E.proc); E.t = 0; }

  /* ---------- ciclo de simulación ---------- */
  function cuadro(ts) {
    const dt = Math.min(0.1, (ts - (E.ultimo || ts)) / 1000); E.ultimo = ts;
    E.acc += dt * E.vel; let n = 0;
    while (E.acc >= DT && n < 12) {
      E.acc -= DT; n++; E.t += DT;
      if (E.cpu) { E.entradas = cicloSimulacion(E.cpu, E.proc, DT, E.entradas); const o = {}; for (const t of E.cpu.tags.lista()) if (t.io === "out") o[t.nombre] = t.valor; E.salidas = o; if (E.cpu.modo === "FALLA") actualizarModo(); }
      else { E.entradas = E.proc.paso(DT, {}); E.salidas = {}; }
    }
    if (E.escena && E.animVisible) E.escena.dibujar(E.entradas, E.salidas);
    if (ts - E.ui > 120) {
      E.ui = ts; monitor(); panelEstado();
      if (enVivo() && E.editando < 0) { if (E.L === "LD") dibujarLadder($("#edCuerpo"), true); else if (E.L === "SFC") dibujarSFC($("#edCuerpo"), true); }
      $("#estCiclos").textContent = `Ciclos: ${E.cpu ? E.cpu.escaneos : 0}`;
      const s = Math.floor(E.t); $("#estTiempo").textContent = `Tiempo: ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }
    requestAnimationFrame(cuadro);
  }

  /* ---------- paneles plegables ---------- */
  function plegarOrg(plegado) { $("#org").hidden = plegado; $("#orgAbrir").hidden = !plegado; $("#ide").classList.toggle("sin-org", plegado); setTimeout(() => E.escena && E.escena.redimensionar(), 50); }
  function verAnim(v) { E.animVisible = v; $("#anim").hidden = !v; $("#btnAnim").setAttribute("aria-pressed", v); $("#btnAnim").classList.toggle("activo", v); $("#ide").classList.toggle("sin-anim", !v); setTimeout(() => E.escena && E.escena.redimensionar(), 50); }
  function mostrarPanel(t) { $("#inf").classList.remove("plegado"); $$(".inf-tabs [data-t]").forEach(b => b.classList.toggle("activo", b.dataset.t === t)); $$(".inf-cuerpo [data-p]").forEach(d => d.hidden = d.dataset.p !== t); }

  /* ---------- exportar e importar ---------- */
  function exportar() {
    let txt, ext;
    if (E.L === "LD") { txt = `// ${E.ej.titulo} · Ladder (texto neutro)\n` + E.buf.LD.map(r => (r.comentario ? `// ${r.comentario}\n` : "") + r.texto).join("\n") + "\n"; ext = "txt"; }
    else if (E.L === "ST") { txt = E.buf.ST; ext = "st"; } else { txt = JSON.stringify(E.buf.SFC, null, 2); ext = "json"; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" })); a.download = `${E.ej.id}_${E.L}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importar(archivo) {
    const r = new FileReader(); r.onload = () => {
      const s = String(r.result);
      try {
        if (E.L === "LD") { const rungs = []; let com = ""; s.split(/\r?\n/).forEach(l => { const x = l.trim(); if (!x) return; if (x.startsWith("//")) { com = x.slice(2).trim(); return; } PLC.parsearRung(x, rungs.length); rungs.push({ texto: x.replace(/;?$/, ";"), comentario: com }); com = ""; }); if (rungs[0] && /·/.test(rungs[0].comentario)) rungs[0].comentario = ""; E.buf.LD = rungs; }
        else if (E.L === "ST") E.buf.ST = s; else { const g = JSON.parse(s); if (!g.pasos || !g.transiciones) throw new Error("El archivo no tiene «pasos» y «transiciones»"); E.buf.SFC = g; }
        marcarPendiente(); dibujarEditor();
      } catch (e) { mostrarErrores([e]); mostrarPanel("errores"); }
    }; r.readAsText(archivo);
  }

  /* ---------- arranque ---------- */
  function iniciar() {
    $("#listaEjemplos").innerHTML = EJEMPLOS.map(e => `<button class="org-hoja" data-ej="${e.id}" title="${esc(e.resumen)}">▸ ${esc(e.titulo)}<small>${e.nivel}</small></button>`).join("");
    $$("#listaEjemplos button").forEach(b => b.onclick = () => { if (E.pendiente && !confirm("Hay cambios sin descargar en este ejemplo; quedan guardados como borrador. ¿Abrir el otro ejemplo?")) return; cargarEjemplo(b.dataset.ej); });
    $$(".leng button").forEach(b => b.onclick = () => cambiarLenguaje(b.dataset.l));
    $("#btnDescargar").onclick = () => { if (E.editando >= 0) { alert("Termina de editar el rung (Aceptar o Cancelar) antes de descargar."); return; } descargar(); dibujarEditor(); };
    $("#btnRun").onclick = () => modo("RUN"); $("#btnProg").onclick = () => modo("PROG");
    $("#btnReiniciar").onclick = reiniciarProceso;
    $("#velocidad").onchange = e => E.vel = parseFloat(e.target.value);
    $("#btnAnim").onclick = () => verAnim(!E.animVisible); $("#animPlegar").onclick = () => verAnim(false);
    $("#orgPlegar").onclick = () => plegarOrg(true); $("#orgAbrir").onclick = () => plegarOrg(false);
    $("#infPlegar").onclick = () => $("#inf").classList.toggle("plegado");
    $$(".inf-tabs [data-t]").forEach(b => b.onclick = () => mostrarPanel(b.dataset.t));
    $$("#ldHerr [data-ins]").forEach(b => b.onclick = () => herramientaLD(b.dataset.ins));
    $$("#ldHerr [data-rung]").forEach(b => b.onclick = () => accionRung(b.dataset.rung));
    $$(".org-hoja[data-ir]").forEach(b => b.onclick = () => { if (b.dataset.ir === "tags") mostrarPanel("tags"); else $("#edCuerpo").scrollIntoView({ block: "nearest" }); });
    $$(".menu-item > button").forEach(b => b.onclick = ev => { ev.stopPropagation(); const abierto = b.parentNode.classList.contains("abierto"); $$(".menu-item").forEach(m => m.classList.remove("abierto")); if (!abierto) b.parentNode.classList.add("abierto"); });
    document.addEventListener("click", () => $$(".menu-item").forEach(m => m.classList.remove("abierto")));
    $$("[data-acc]").forEach(b => b.onclick = () => {
      const a = b.dataset.acc;
      if (a === "exportar") exportar();
      if (a === "restaurar" && confirm(`¿Restaurar el programa original en ${NOMBRE_L[E.L]}? Se pierden tus cambios en este lenguaje.`)) { borrar(E.ej.id, E.L); E.buf[E.L] = original(E.ej, E.L); E.editando = -1; descargar(true); dibujarEditor(); }
      if (a === "tema" && window.LABTEMA) LABTEMA.alternar();
      if (a === "ver-org") plegarOrg(!$("#org").hidden); if (a === "ver-anim") verAnim(!E.animVisible); if (a === "ver-inf") $("#inf").classList.toggle("plegado");
    });
    $("#importar").onchange = e => { if (e.target.files[0]) importar(e.target.files[0]); e.target.value = ""; };
    document.addEventListener("keydown", ev => { if (ev.key === "Enter" && E.L === "LD" && E.editando < 0 && document.activeElement === document.body) editarRung(E.sel); });

    try { if (window.THREE && document.createElement("canvas").getContext("webgl")) E.escena = new Escena($("#animVista")); } catch (e) { E.escena = null; }
    if (!E.escena) $("#animVista").insertAdjacentHTML("beforeend", `<p class="sin-3d">Tu navegador no tiene WebGL: la animación 3D no está disponible, pero el monitor de tags y el panel de E/S siguen funcionando.</p>`);
    if (matchMedia("(max-width: 900px)").matches) plegarOrg(true);
    document.addEventListener("labauto-tema", () => { if (E.escena && E.proc) E.escena.montar(E.proc); dibujarEditor(); });
    const h = new URLSearchParams(location.hash.slice(1)); cargarEjemplo(h.get("ej") || "banda", ["LD", "ST", "SFC"].includes(h.get("l")) ? h.get("l") : "LD");
    requestAnimationFrame(cuadro);
  }
  iniciar();
})();
