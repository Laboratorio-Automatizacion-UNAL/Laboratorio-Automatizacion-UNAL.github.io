/*
 * LAB AUTO · Simulador educativo de PLC
 * Núcleo: base de tags, temporizadores, contadores e intérpretes de
 * Ladder (texto neutro), Texto Estructurado y GRAFCET.
 * Funciona en el navegador y en Node (para las pruebas automáticas).
 */
(function (G) {
  "use strict";

  /* ======================= Errores ======================= */
  class ErrorPLC extends Error {
    constructor(msg, linea) { super(msg); this.linea = linea; }
  }

  /* ======================= Base de tags ======================= */
  const TIPOS_FB = ["TIMER", "COUNTER", "R_TRIG", "F_TRIG", "STEP"];

  function nuevoValor(tipo) {
    switch (tipo) {
      case "BOOL": return false;
      case "INT": case "DINT": case "REAL": return 0;
      case "TIMER": return { PRE: 0, ACC: 0, EN: false, TT: false, DN: false, IN: false, PT: 0, Q: false, ET: 0, _kind: "" };
      case "COUNTER": return { PRE: 0, ACC: 0, CU: false, CD: false, DN: false, PV: 0, CV: 0, Q: false, R: false };
      case "R_TRIG": case "F_TRIG": return { CLK: false, Q: false, M: false };
      case "STEP": return { X: false, T: 0 };
      default: return 0;
    }
  }

  class Tags {
    constructor() { this.map = new Map(); this.log = []; }
    clave(n) { return String(n).toLowerCase(); }
    definir(nombre, tipo, opciones) {
      const o = opciones || {};
      const t = { nombre, tipo, valor: o.valor !== undefined ? o.valor : nuevoValor(tipo), io: o.io || "mem", desc: o.desc || "", auto: !!o.auto };
      this.map.set(this.clave(nombre), t);
      return t;
    }
    existe(n) { return this.map.has(this.clave(n)); }
    tag(n) { return this.map.get(this.clave(n)); }
    asegurar(nombre, tipo) {
      let t = this.tag(nombre);
      if (!t) {
        t = this.definir(nombre, tipo, { auto: true });
        this.log.push(`Tag creado automáticamente: ${nombre} (${tipo})`);
      }
      return t;
    }
    leer(ref) { // ref: "Nombre" o "Nombre.MIEMBRO"
      const [base, miembro] = dividir(ref);
      const t = this.tag(base);
      if (!t) throw new ErrorPLC(`El tag «${base}» no existe`);
      if (miembro) {
        if (typeof t.valor !== "object") throw new ErrorPLC(`«${base}» no tiene miembros`);
        const k = Object.keys(t.valor).find(x => x.toLowerCase() === miembro.toLowerCase());
        if (k === undefined) throw new ErrorPLC(`«${base}» no tiene el miembro .${miembro}`);
        return t.valor[k];
      }
      if (typeof t.valor === "object") {
        if (t.tipo === "STEP") return t.valor.X;
        throw new ErrorPLC(`«${base}» es de tipo ${t.tipo}; usa un miembro, por ejemplo ${base}.DN`);
      }
      return t.valor;
    }
    escribir(ref, v) {
      const [base, miembro] = dividir(ref);
      let t = this.tag(base);
      if (!t) t = this.asegurar(base, typeof v === "boolean" ? "BOOL" : (Number.isInteger(v) ? "INT" : "REAL"));
      if (miembro) {
        const k = Object.keys(t.valor).find(x => x.toLowerCase() === miembro.toLowerCase());
        if (k === undefined) throw new ErrorPLC(`«${base}» no tiene el miembro .${miembro}`);
        t.valor[k] = v; return;
      }
      if (typeof t.valor === "object") throw new ErrorPLC(`No se puede asignar un valor a «${base}» (${t.tipo})`);
      if (t.tipo === "BOOL") t.valor = !!v;
      else if (t.tipo === "INT" || t.tipo === "DINT") t.valor = Math.trunc(Number(v));
      else t.valor = Number(v);
    }
    lista() { return Array.from(this.map.values()); }
  }
  function dividir(ref) {
    const i = ref.indexOf(".");
    return i < 0 ? [ref, null] : [ref.slice(0, i), ref.slice(i + 1)];
  }

  /* ============ Temporizadores y contadores ============ */
  // Un TIMER expone a la vez los miembros estilo Rockwell (EN, TT, DN, PRE, ACC)
  // y estilo IEC (IN, PT, Q, ET), para comparar ambos mundos.
  function timerEjecutar(tm, kind, entrada, pre, dt) {
    tm._kind = kind; tm.PRE = tm.PT = pre; tm.IN = tm.EN = entrada;
    if (kind === "TON" || kind === "RTO") {
      if (entrada) { if (tm.ACC < pre) tm.ACC = Math.min(pre, tm.ACC + dt); }
      else if (kind === "TON") tm.ACC = 0;
      tm.DN = tm.ACC >= pre && (entrada || kind === "RTO");
      tm.TT = entrada && tm.ACC < pre;
    } else if (kind === "TOF") {
      if (entrada) { tm.ACC = 0; tm.DN = true; tm.TT = false; }
      else if (tm.DN) {
        tm.ACC = Math.min(pre, tm.ACC + dt);
        tm.TT = tm.ACC < pre; if (tm.ACC >= pre) tm.DN = false;
      } else tm.TT = false;
    } else if (kind === "TP") {
      if (entrada && !tm._prev && !tm.TT) { tm.TT = true; tm.ACC = 0; }
      if (tm.TT) { tm.ACC = Math.min(pre, tm.ACC + dt); if (tm.ACC >= pre) tm.TT = false; }
      if (!entrada && !tm.TT) tm.ACC = 0;
      tm.DN = tm.TT; tm._prev = entrada;
    }
    tm.Q = tm.DN; tm.ET = tm.ACC;
  }
  function resetEstructura(v) {
    if ("ACC" in v) v.ACC = 0;
    ["DN", "TT", "EN", "Q", "CU", "CD"].forEach(k => { if (k in v) v[k] = false; });
    if ("CV" in v) v.CV = 0; if ("ET" in v) v.ET = 0;
  }

  /* ======================= Léxico común ======================= */
  const PALABRAS = new Set(["IF", "THEN", "ELSIF", "ELSE", "END_IF", "CASE", "OF", "END_CASE", "AND", "OR", "XOR", "NOT", "MOD", "TRUE", "FALSE", "FOR", "TO", "BY", "DO", "END_FOR"]);
  function lexer(src) {
    const toks = []; let i = 0, linea = 1;
    const push = (t, v) => toks.push({ t, v, linea });
    while (i < src.length) {
      const c = src[i];
      if (c === "\n") { linea++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "(" && src[i + 1] === "*") { const j = src.indexOf("*)", i + 2); const fin = j < 0 ? src.length : j + 2; linea += (src.slice(i, fin).match(/\n/g) || []).length; i = fin; continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (/[Tt]/.test(c) && src[i + 1] === "#") { // T#2s, T#1m30s, T#500ms
        let j = i + 2; while (j < src.length && /[0-9A-Za-z_.]/.test(src[j])) j++;
        push("num", parseTiempo(src.slice(i + 2, j), linea)); i = j; continue;
      }
      if (/[0-9]/.test(c)) { let j = i; while (j < src.length && /[0-9_.]/.test(src[j])) { if (src[j] === "." && src[j + 1] === ".") break; j++; } push("num", Number(src.slice(i, j).replace(/_/g, ""))); i = j; continue; }
      if (/[A-Za-z_]/.test(c)) { let j = i; while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++; const w = src.slice(i, j); const W = w.toUpperCase(); PALABRAS.has(W) ? push("kw", W) : push("id", w); i = j; continue; }
      const dos = src.substr(i, 2);
      if ([":=", "<=", ">=", "<>", "=>", ".."].includes(dos)) { push("op", dos); i += 2; continue; }
      if ("+-*/()<>=,;:.[]&".includes(c)) { push("op", c); i++; continue; }
      throw new ErrorPLC(`Carácter no válido «${c}»`, linea);
    }
    push("eof", null); return toks;
  }
  function parseTiempo(s, linea) {
    let ms = 0; const re = /([0-9.]+)(ms|h|m|s|d)/gi; let m, ok = false;
    while ((m = re.exec(s))) { ok = true; const v = parseFloat(m[1]); const u = m[2].toLowerCase(); ms += v * ({ ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 })[u]; }
    if (!ok) throw new ErrorPLC(`Tiempo no válido T#${s}`, linea);
    return ms;
  }

  /* =============== Texto Estructurado (parser) =============== */
  class ParserST {
    constructor(src) { this.k = lexer(src); this.p = 0; }
    get a() { return this.k[this.p]; }
    es(t, v) { const x = this.a; return x.t === t && (v === undefined || x.v === v); }
    tomar(t, v) { if (!this.es(t, v)) throw new ErrorPLC(`Se esperaba «${v || t}» y se encontró «${this.a.v ?? "fin"}»`, this.a.linea); return this.k[this.p++]; }
    opc(t, v) { if (this.es(t, v)) { this.p++; return true; } return false; }
    programa() { const s = this.bloque(() => this.es("eof")); return s; }
    bloque(fin) { const out = []; while (!fin()) { if (this.es("eof")) throw new ErrorPLC("Fin inesperado del programa", this.a.linea); const s = this.sentencia(); if (s) out.push(s); } return out; }
    sentencia() {
      const linea = this.a.linea;
      if (this.opc("op", ";")) return null;
      if (this.opc("kw", "IF")) {
        const ramas = []; let cond = this.expr(); this.tomar("kw", "THEN");
        let cuerpo = this.bloque(() => this.es("kw", "ELSIF") || this.es("kw", "ELSE") || this.es("kw", "END_IF"));
        ramas.push({ cond, cuerpo });
        while (this.opc("kw", "ELSIF")) { cond = this.expr(); this.tomar("kw", "THEN"); cuerpo = this.bloque(() => this.es("kw", "ELSIF") || this.es("kw", "ELSE") || this.es("kw", "END_IF")); ramas.push({ cond, cuerpo }); }
        let otro = null; if (this.opc("kw", "ELSE")) otro = this.bloque(() => this.es("kw", "END_IF"));
        this.tomar("kw", "END_IF"); this.opc("op", ";");
        return { s: "if", ramas, otro, linea };
      }
      if (this.opc("kw", "CASE")) {
        const sel = this.expr(); this.tomar("kw", "OF"); const casos = []; let otro = null;
        while (!this.es("kw", "END_CASE") && !this.es("kw", "ELSE")) {
          const etiquetas = [];
          do { const a = this.numeroConSigno(); if (this.opc("op", "..")) etiquetas.push([a, this.numeroConSigno()]); else etiquetas.push([a, a]); } while (this.opc("op", ","));
          this.tomar("op", ":");
          const cuerpo = this.bloque(() => this.es("kw", "END_CASE") || this.es("kw", "ELSE") || (this.es("num") && this.siguienteEsEtiqueta()) || (this.es("op", "-") && this.k[this.p + 1].t === "num"));
          casos.push({ etiquetas, cuerpo });
        }
        if (this.opc("kw", "ELSE")) otro = this.bloque(() => this.es("kw", "END_CASE"));
        this.tomar("kw", "END_CASE"); this.opc("op", ";");
        return { s: "case", sel, casos, otro, linea };
      }
      if (this.opc("kw", "FOR")) {
        const v = this.tomar("id").v; this.tomar("op", ":="); const ini = this.expr(); this.tomar("kw", "TO"); const fin = this.expr();
        let paso = { e: "num", v: 1 }; if (this.opc("kw", "BY")) paso = this.expr(); this.tomar("kw", "DO");
        const cuerpo = this.bloque(() => this.es("kw", "END_FOR")); this.tomar("kw", "END_FOR"); this.opc("op", ";");
        return { s: "for", v, ini, fin, paso, cuerpo, linea };
      }
      if (this.es("id")) {
        const ref = this.referencia();
        if (this.opc("op", ":=")) { const e = this.expr(); this.tomar("op", ";"); return { s: "asig", ref, e, linea }; }
        if (this.opc("op", "(")) {
          const params = {};
          if (!this.es("op", ")")) do { const n = this.tomar("id").v; this.tomar("op", ":="); params[n.toUpperCase()] = this.expr(); } while (this.opc("op", ","));
          this.tomar("op", ")"); this.tomar("op", ";");
          return { s: "fb", inst: ref, params, linea };
        }
        throw new ErrorPLC(`Después de «${ref}» se esperaba «:=» o «(»`, linea);
      }
      throw new ErrorPLC(`Sentencia no válida cerca de «${this.a.v}»`, linea);
    }
    siguienteEsEtiqueta() { // num seguido de ':' o ',' o '..'
      const n = this.k[this.p + 1]; return n && n.t === "op" && (n.v === ":" || n.v === "," || n.v === "..");
    }
    numeroConSigno() { const neg = this.opc("op", "-"); const n = this.tomar("num").v; return neg ? -n : n; }
    referencia() { let r = this.tomar("id").v; while (this.es("op", ".") && this.k[this.p + 1].t === "id") { this.p++; r += "." + this.tomar("id").v; } return r; }
    expr() { return this.bin(0); }
    bin(nivel) {
      const NIV = [["OR"], ["XOR"], ["AND", "&"], ["=", "<>"], ["<", ">", "<=", ">="], ["+", "-"], ["*", "/", "MOD"]];
      if (nivel >= NIV.length) return this.unario();
      let izq = this.bin(nivel + 1);
      for (;;) {
        const x = this.a; const v = x.v;
        if ((x.t === "kw" || x.t === "op") && NIV[nivel].includes(v)) { this.p++; const der = this.bin(nivel + 1); izq = { e: "bin", op: v === "&" ? "AND" : v, izq, der }; }
        else return izq;
      }
    }
    unario() {
      if (this.opc("kw", "NOT")) return { e: "not", x: this.unario() };
      if (this.opc("op", "-")) return { e: "neg", x: this.unario() };
      return this.primario();
    }
    primario() {
      const x = this.a;
      if (this.opc("op", "(")) { const e = this.expr(); this.tomar("op", ")"); return e; }
      if (x.t === "num") { this.p++; return { e: "num", v: x.v }; }
      if (this.opc("kw", "TRUE")) return { e: "num", v: true };
      if (this.opc("kw", "FALSE")) return { e: "num", v: false };
      if (x.t === "id") {
        if (this.k[this.p + 1].t === "op" && this.k[this.p + 1].v === "(") {
          const f = this.tomar("id").v.toUpperCase(); this.tomar("op", "("); const args = [];
          if (!this.es("op", ")")) do args.push(this.expr()); while (this.opc("op", ","));
          this.tomar("op", ")"); return { e: "fn", f, args, linea: x.linea };
        }
        return { e: "ref", ref: this.referencia(), linea: x.linea };
      }
      throw new ErrorPLC(`Expresión no válida cerca de «${x.v ?? "fin"}»`, x.linea);
    }
  }

  const FUNCIONES = {
    ABS: a => Math.abs(a), SQRT: a => Math.sqrt(a), MIN: (a, b) => Math.min(a, b), MAX: (a, b) => Math.max(a, b),
    LIMIT: (mn, v, mx) => Math.min(mx, Math.max(mn, v)), SEL: (g, a, b) => (g ? b : a), TRUNC: a => Math.trunc(a),
    INT_TO_REAL: a => a, REAL_TO_INT: a => Math.round(a), BOOL_TO_INT: a => (a ? 1 : 0), INT_TO_BOOL: a => a !== 0,
    SIN: Math.sin, COS: Math.cos
  };

  function evalExpr(n, ctx) {
    switch (n.e) {
      case "num": return n.v;
      case "ref": return ctx.leer(n.ref, n.linea);
      case "not": return !evalExpr(n.x, ctx);
      case "neg": return -evalExpr(n.x, ctx);
      case "fn": {
        const f = FUNCIONES[n.f]; if (!f) throw new ErrorPLC(`Función desconocida ${n.f}`, n.linea);
        return f(...n.args.map(a => evalExpr(a, ctx)));
      }
      case "bin": {
        const a = evalExpr(n.izq, ctx);
        if (n.op === "AND" && !a) return false;
        if (n.op === "OR" && a) return true;
        const b = evalExpr(n.der, ctx);
        switch (n.op) {
          case "AND": return !!b; case "OR": return !!b; case "XOR": return !!a !== !!b;
          case "=": return a == b; case "<>": return a != b; case "<": return a < b; case ">": return a > b; case "<=": return a <= b; case ">=": return a >= b;
          case "+": return a + b; case "-": return a - b; case "*": return a * b;
          case "/": if (b === 0) throw new ErrorPLC("División por cero"); return (Number.isInteger(a) && Number.isInteger(b)) ? Math.trunc(a / b) : a / b;
          case "MOD": return b === 0 ? 0 : a % b;
        }
      }
    }
    throw new ErrorPLC("Expresión no soportada");
  }

  function ejecutarST(lista, ctx) {
    for (const s of lista) {
      try {
        if (s.s === "asig") ctx.escribir(s.ref, evalExpr(s.e, ctx));
        else if (s.s === "if") {
          let hecho = false;
          for (const r of s.ramas) if (evalExpr(r.cond, ctx)) { ejecutarST(r.cuerpo, ctx); hecho = true; break; }
          if (!hecho && s.otro) ejecutarST(s.otro, ctx);
        } else if (s.s === "case") {
          const v = evalExpr(s.sel, ctx); let hecho = false;
          for (const c of s.casos) if (c.etiquetas.some(([a, b]) => v >= a && v <= b)) { ejecutarST(c.cuerpo, ctx); hecho = true; break; }
          if (!hecho && s.otro) ejecutarST(s.otro, ctx);
        } else if (s.s === "for") {
          const ini = evalExpr(s.ini, ctx), fin = evalExpr(s.fin, ctx), paso = evalExpr(s.paso, ctx) || 1; let guard = 0;
          for (let i = ini; paso > 0 ? i <= fin : i >= fin; i += paso) { ctx.escribir(s.v, i); ejecutarST(s.cuerpo, ctx); if (++guard > 10000) throw new ErrorPLC("FOR demasiado largo", s.linea); }
        } else if (s.s === "fb") ctx.llamarFB(s.inst, s.params, s.linea);
      } catch (e) { if (e instanceof ErrorPLC && e.linea === undefined) e.linea = s.linea; throw e; }
    }
  }

  /* Contexto de ejecución compartido por los tres lenguajes */
  class Contexto {
    constructor(tags) { this.tags = tags; this.dt = 0; }
    leer(ref, linea) {
      const base = dividir(ref)[0];
      if (!this.tags.existe(base)) { const e = new ErrorPLC(`El tag «${base}» no existe`, linea); throw e; }
      return this.tags.leer(ref);
    }
    escribir(ref, v) { this.tags.escribir(ref, v); }
    llamarFB(inst, params, linea) {
      const P = {}; for (const k in params) P[k] = evalExpr(params[k], this);
      let t = this.tags.tag(inst);
      const tipoPorParams = ("CU" in P || "CD" in P) ? "COUNTER" : ("CLK" in P ? "R_TRIG" : "TIMER");
      if (!t) t = this.tags.asegurar(inst, tipoPorParams);
      const v = t.valor;
      if (t.tipo === "TIMER") {
        const kind = v._kindST || "TON";
        timerEjecutar(v, kind, !!P.IN, P.PT !== undefined ? P.PT : v.PT, this.dt);
      } else if (t.tipo === "COUNTER") {
        if (P.PV !== undefined) v.PV = v.PRE = P.PV;
        if (P.R) { v.CV = v.ACC = 0; }
        else {
          if ("CU" in P) { if (P.CU && !v.CU) v.ACC++; v.CU = !!P.CU; }
          if ("CD" in P) { if (P.CD && !v.CD) v.ACC--; v.CD = !!P.CD; }
        }
        v.CV = v.ACC; v.Q = v.DN = v.ACC >= v.PRE;
      } else if (t.tipo === "R_TRIG") {
        v.Q = !!P.CLK && !v.M; v.M = !!P.CLK; v.CLK = !!P.CLK;
      } else if (t.tipo === "F_TRIG") {
        v.Q = !P.CLK && v.M; v.M = !!P.CLK; v.CLK = !!P.CLK;
      } else throw new ErrorPLC(`«${inst}» no es un bloque de función`, linea);
    }
  }

  /* Declaraciones de tipo de bloque en ST: «VAR T1 : TOF; END_VAR» opcional.
     Aquí se usa un atajo: el tipo IEC se deduce del nombre de la instancia
     si empieza por TOF_/TP_, o se declara en los tags del programa. */

  // Extrae los bloques VAR ... END_VAR (se reemplazan por espacios para conservar los números de línea)
  const TIPOS_DECL = { BOOL: "BOOL", INT: "INT", DINT: "DINT", SINT: "INT", UINT: "INT", REAL: "REAL", LREAL: "REAL", TIME: "DINT",
    TON: "TIMER", TOF: "TIMER", TP: "TIMER", CTU: "COUNTER", CTD: "COUNTER", R_TRIG: "R_TRIG", F_TRIG: "F_TRIG" };
  function extraerVar(src) {
    const decl = [];
    const limpio = src.replace(/\bVAR(?:_[A-Z]+)?\b([\s\S]*?)\bEND_VAR\b/gi, (blk, cuerpo, off) => {
      const linea0 = (src.slice(0, off).match(/\n/g) || []).length + 1;
      cuerpo.split(";").forEach(d => {
        const s = d.replace(/\(\*[\s\S]*?\*\)/g, "").replace(/\/\/.*$/gm, "").trim(); if (!s) return;
        const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z_]+)\s*(?::=\s*(.+))?$/.exec(s);
        if (!m) throw new ErrorPLC(`Declaración no válida «${s}»`, linea0);
        const T = m[2].toUpperCase(); if (!(T in TIPOS_DECL)) throw new ErrorPLC(`Tipo desconocido ${m[2]} en «${s}»`, linea0);
        let ini; if (m[3] !== undefined) { const lx = lexer(m[3]); const tk = lx[0]; ini = tk.t === "num" ? tk.v : tk.t === "kw" ? tk.v === "TRUE" : 0; }
        decl.push({ nombre: m[1], tipo: TIPOS_DECL[T], iec: T, ini });
      });
      return blk.replace(/[^\n]/g, " ");
    });
    return { limpio, decl };
  }
  function compilarST(src) { const p = new ParserST(src); return p.programa(); }
  function compilarSTconVar(src) { const { limpio, decl } = extraerVar(src); return { ast: compilarST(limpio), decl }; }

  /* ======================= Ladder ======================= */
  // Texto neutro: XIC(A)XIO(B)[XIC(C),XIC(D)]OTE(E);
  const INSTR = {
    XIC: 1, XIO: 1, OTE: 1, OTL: 1, OTU: 1, ONS: 1, TON: 3, TOF: 3, RTO: 3, CTU: 3, CTD: 3, RES: 1,
    MOV: 2, ADD: 3, SUB: 3, MUL: 3, DIV: 3, EQU: 2, NEQ: 2, GRT: 2, GEQ: 2, LES: 2, LEQ: 2, LIM: 3, AFI: 0, NOP: 0
  };
  const ES_SALIDA = new Set(["OTE", "OTL", "OTU", "TON", "TOF", "RTO", "CTU", "CTD", "RES", "MOV", "ADD", "SUB", "MUL", "DIV"]);

  function parsearRung(txt, nro) {
    const s = txt.trim().replace(/;$/, ""); let i = 0;
    const err = m => { throw new ErrorPLC(`Rung ${nro}: ${m}`, nro); };
    const espacio = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    function seq(finales) {
      const items = [];
      for (;;) {
        espacio(); if (i >= s.length || finales.includes(s[i])) return { t: "seq", items };
        if (s[i] === "[") {
          i++; const ramas = [seq([",", "]"])];
          while (s[i] === ",") { i++; ramas.push(seq([",", "]"])); }
          if (s[i] !== "]") err("falta «]» al cerrar la rama"); i++;
          items.push({ t: "rama", ramas });
        } else {
          const m = /^[A-Za-z]+/.exec(s.slice(i)); if (!m) err(`símbolo inesperado «${s[i]}»`);
          const op = m[0].toUpperCase(); i += m[0].length;
          if (!(op in INSTR)) err(`instrucción desconocida ${op}`);
          espacio(); if (s[i] !== "(") err(`falta «(» después de ${op}`); i++;
          let prof = 0, j = i; while (j < s.length && (s[j] !== ")" || prof)) { if (s[j] === "(") prof++; if (s[j] === ")") prof--; j++; }
          if (j >= s.length) err(`falta «)» en ${op}`);
          const args = s.slice(i, j).split(",").map(a => a.trim()).filter(a => a !== "");
          if (args.length !== INSTR[op]) err(`${op} necesita ${INSTR[op]} operando(s) y tiene ${args.length}`);
          i = j + 1; items.push({ t: "ins", op, args });
        }
      }
    }
    const r = seq([]); if (i < s.length) err(`texto sobrante «${s.slice(i)}»`);
    return r;
  }
  function textoRung(n) {
    if (n.t === "seq") return n.items.map(textoRung).join("");
    if (n.t === "rama") return "[" + n.ramas.map(textoRung).join(",") + "]";
    return `${n.op}(${n.args.join(",")})`;
  }

  function opnd(ctx, a, tipo) {
    if (/^-?[0-9.]+$/.test(a)) return Number(a);
    const base = dividir(a)[0];
    if (!ctx.tags.existe(base)) ctx.tags.asegurar(base, tipo || "BOOL");
    return ctx.tags.leer(a);
  }
  function ejecutarRung(n, ctx, p) {
    if (n.t === "seq") { for (const it of n.items) p = ejecutarRung(it, ctx, p); return p; }
    if (n.t === "rama") { let o = false; n.ramas.forEach(r => { o = ejecutarRung(r, ctx, p) || o; }); n.pin = p; n.pout = o; return o; }
    const a = n.args; let out = p; n.pin = p;
    const T = nm => ctx.tags.tag(nm) || ctx.tags.asegurar(nm, n.op === "CTU" || n.op === "CTD" ? "COUNTER" : "TIMER");
    switch (n.op) {
      case "XIC": out = p && !!opnd(ctx, a[0]); break;
      case "XIO": out = p && !opnd(ctx, a[0]); break;
      case "OTE": ensureBool(ctx, a[0]); ctx.escribir(a[0], p); break;
      case "OTL": ensureBool(ctx, a[0]); if (p) ctx.escribir(a[0], true); break;
      case "OTU": ensureBool(ctx, a[0]); if (p) ctx.escribir(a[0], false); break;
      case "ONS": { ensureBool(ctx, a[0]); const prev = !!ctx.tags.leer(a[0]); out = p && !prev; ctx.escribir(a[0], p); break; }
      case "TON": case "TOF": case "RTO": { const t = T(a[0]); timerEjecutar(t.valor, n.op, p, opnd(ctx, a[1], "INT"), ctx.dt); break; }
      case "CTU": case "CTD": {
        const v = T(a[0]).valor; v.PRE = v.PV = opnd(ctx, a[1], "INT");
        if (n.op === "CTU") { if (p && !v.CU) v.ACC++; v.CU = p; } else { if (p && !v.CD) v.ACC--; v.CD = p; }
        v.CV = v.ACC; v.DN = v.Q = v.ACC >= v.PRE; break;
      }
      case "RES": if (p) { const t = ctx.tags.tag(a[0]); if (!t) throw new ErrorPLC(`RES: «${a[0]}» no existe`); resetEstructura(t.valor); } break;
      case "MOV": if (p) { ensureNum(ctx, a[1]); ctx.escribir(a[1], opnd(ctx, a[0], "INT")); } break;
      case "ADD": case "SUB": case "MUL": case "DIV": if (p) {
        const x = opnd(ctx, a[0], "INT"), y = opnd(ctx, a[1], "INT"); ensureNum(ctx, a[2]);
        const r = n.op === "ADD" ? x + y : n.op === "SUB" ? x - y : n.op === "MUL" ? x * y : (y === 0 ? 0 : x / y);
        ctx.escribir(a[2], r);
      } break;
      case "EQU": out = p && opnd(ctx, a[0], "INT") == opnd(ctx, a[1], "INT"); break;
      case "NEQ": out = p && opnd(ctx, a[0], "INT") != opnd(ctx, a[1], "INT"); break;
      case "GRT": out = p && opnd(ctx, a[0], "INT") > opnd(ctx, a[1], "INT"); break;
      case "GEQ": out = p && opnd(ctx, a[0], "INT") >= opnd(ctx, a[1], "INT"); break;
      case "LES": out = p && opnd(ctx, a[0], "INT") < opnd(ctx, a[1], "INT"); break;
      case "LEQ": out = p && opnd(ctx, a[0], "INT") <= opnd(ctx, a[1], "INT"); break;
      case "LIM": { const lo = opnd(ctx, a[0], "INT"), v = opnd(ctx, a[1], "INT"), hi = opnd(ctx, a[2], "INT"); out = p && v >= lo && v <= hi; break; }
      case "AFI": out = false; break;
      case "NOP": break;
    }
    n.pout = out;
    if (["XIC", "XIO", "EQU", "NEQ", "GRT", "GEQ", "LES", "LEQ", "LIM", "ONS"].includes(n.op)) n.verdad = p ? out : (n.op === "XIC" ? !!opnd(ctx, a[0]) : n.op === "XIO" ? !opnd(ctx, a[0]) : n.verdad);
    return out;
  }
  function ensureBool(ctx, ref) { const b = dividir(ref)[0]; if (!ctx.tags.existe(b)) ctx.tags.asegurar(b, "BOOL"); }
  function ensureNum(ctx, ref) { const b = dividir(ref)[0]; if (!ctx.tags.existe(b)) ctx.tags.asegurar(b, "INT"); }

  /* ======================= GRAFCET ======================= */
  // Modelo: { pasos:[{id, inicial, acciones:["N Motor", "S Valvula", "P Cuenta := Cuenta + 1", "N Banda [NOT S1]"]}],
  //           transiciones:[{de:["E0"], a:["E1"], cond:"PB_Marcha"}] }
  function compilarGrafcet(g) {
    const ids = new Set(g.pasos.map(p => p.id.toLowerCase()));
    if (!g.pasos.some(p => p.inicial)) throw new ErrorPLC("El GRAFCET necesita al menos una etapa inicial");
    const pasos = g.pasos.map(p => ({
      id: p.id, inicial: !!p.inicial,
      acciones: (p.acciones || []).filter(x => x.trim()).map(txt => {
        const m = /^\s*([NSRP])\s+(.+?)\s*(?:\[(.+)\])?\s*$/i.exec(txt);
        if (!m) throw new ErrorPLC(`Etapa ${p.id}: acción no válida «${txt}». Usa N, S, R o P seguido de la acción`);
        const q = m[1].toUpperCase(), cuerpo = m[2].trim(), cond = m[3] ? parseExprST(m[3], p.id) : null;
        const simple = /^[A-Za-z_][A-Za-z0-9_]*$/.test(cuerpo);
        if (!simple && q !== "P" && q !== "N") throw new ErrorPLC(`Etapa ${p.id}: con ${q} la acción debe ser un tag BOOL`);
        return { q, txt, objetivo: simple ? cuerpo : null, st: simple ? null : compilarSTSeguro(cuerpo.endsWith(";") ? cuerpo : cuerpo + ";", p.id), cond };
      })
    }));
    const trans = g.transiciones.map((t, k) => {
      [...t.de, ...t.a].forEach(x => { if (!ids.has(x.toLowerCase())) throw new ErrorPLC(`Transición ${k + 1}: la etapa «${x}» no existe`); });
      if (!t.de.length || !t.a.length) throw new ErrorPLC(`Transición ${k + 1}: debe tener etapas de origen y de destino`);
      return { de: t.de, a: t.a, cond: t.cond, ast: parseExprST(t.cond || "TRUE", `T${k + 1}`) };
    });
    return { pasos, trans };
  }
  function parseExprST(txt, donde) {
    try { const p = new ParserST(txt); const e = p.expr(); if (!p.es("eof")) throw new ErrorPLC(`texto sobrante «${p.a.v}»`); return e; }
    catch (e) { throw new ErrorPLC(`${donde}: condición no válida «${txt}» (${e.message})`); }
  }
  function compilarSTSeguro(txt, donde) {
    try { return compilarST(txt); } catch (e) { throw new ErrorPLC(`${donde}: ${e.message}`); }
  }

  /* ======================= CPU ======================= */
  class CPU {
    constructor() { this.tags = new Tags(); this.ctx = new Contexto(this.tags); this.programa = null; this.modo = "PROG"; this.escaneos = 0; this.falla = null; }
    cargar(lenguaje, fuente) {
      // Compila sin tocar el estado; si falla, lanza ErrorPLC.
      let prog;
      if (lenguaje === "LD") prog = { lenguaje, rungs: fuente.map((r, k) => ({ texto: r.texto, comentario: r.comentario || "", ast: parsearRung(r.texto, k) })) };
      else if (lenguaje === "ST") { const c = compilarSTconVar(fuente); prog = { lenguaje, ast: c.ast, decl: c.decl }; }
      else if (lenguaje === "SFC") prog = { lenguaje, g: compilarGrafcet(fuente) };
      else throw new ErrorPLC("Lenguaje desconocido");
      this.programa = prog; this.falla = null; this.inicializarMemoria();
      if (prog.decl) for (const d of prog.decl) {
        let t = this.tags.tag(d.nombre);
        if (t && t.io !== "mem" && t.tipo !== d.tipo) throw new ErrorPLC(`«${d.nombre}» ya es una E/S de tipo ${t.tipo}`);
        if (!t || t.tipo !== d.tipo) t = this.tags.definir(d.nombre, d.tipo, { desc: "Declarado en VAR" });
        if (d.tipo === "TIMER") t.valor._kindST = d.iec;
        if (d.ini !== undefined && typeof t.valor !== "object") this.tags.escribir(d.nombre, d.ini);
      }
      return prog;
    }
    inicializarMemoria() {
      // Al descargar: reinicia la memoria interna (no la de E/S)
      for (const t of this.tags.lista()) if (t.io !== "in") { t.valor = nuevoValor(t.tipo); }
      this.tags.lista().filter(t => t.auto || t.tipo === "STEP").forEach(t => this.tags.map.delete(this.tags.clave(t.nombre)));
      if (this.programa && this.programa.lenguaje === "SFC") {
        for (const p of this.programa.g.pasos) { const t = this.tags.definir(p.id, "STEP", { desc: "Etapa GRAFCET" }); t.valor.X = p.inicial; t.valor.T = 0; p._prev = false; }
        this._salidasN = new Set(); this.programa.g.pasos.forEach(p => p.acciones.forEach(a => { if (a.q === "N" && a.objetivo) this._salidasN.add(a.objetivo); }));
      }
      this.escaneos = 0;
    }
    escanear(dt) {
      if (!this.programa || this.modo !== "RUN" || this.falla) return;
      this.ctx.dt = dt;
      try {
        const P = this.programa;
        if (P.lenguaje === "LD") for (const r of P.rungs) ejecutarRung(r.ast, this.ctx, true);
        else if (P.lenguaje === "ST") ejecutarST(P.ast, this.ctx);
        else this.escanearGrafcet(dt);
        this.escaneos++;
      } catch (e) {
        this.falla = e instanceof ErrorPLC ? e : new ErrorPLC(String(e.message || e));
        this.modo = "FALLA";
      }
    }
    escanearGrafcet(dt) {
      const g = this.programa.g, tags = this.tags;
      const activo = id => tags.tag(id).valor.X;
      // 1) Evolución: se franquean a la vez todas las transiciones validadas cuya receptividad es verdadera
      const franqueables = g.trans.filter(t => t.de.every(activo) && evalExpr(t.ast, this.ctx));
      if (franqueables.length) {
        const des = new Set(), act = new Set();
        franqueables.forEach(t => { t.de.forEach(x => des.add(x.toLowerCase())); t.a.forEach(x => act.add(x.toLowerCase())); });
        des.forEach(id => { if (!act.has(id)) { const v = tags.tag(id).valor; v.X = false; v.T = 0; } });
        act.forEach(id => { const v = tags.tag(id).valor; if (!v.X) { v.X = true; v.T = 0; } });
      }
      // 2) Tiempo de etapa
      g.pasos.forEach(p => { const v = tags.tag(p.id).valor; if (v.X) v.T += dt; });
      // 3) Acciones
      this._salidasN.forEach(o => { ensureBool(this.ctx, o); tags.escribir(o, false); });
      (this._pulsos || []).forEach(o => tags.escribir(o, false)); this._pulsos = [];
      for (const p of g.pasos) {
        const v = tags.tag(p.id).valor, entra = v.X && !p._prev;
        if (v.X) for (const a of p.acciones) {
          const habil = !a.cond || evalExpr(a.cond, this.ctx);
          if (a.q === "N") { if (a.objetivo) { if (habil) tags.escribir(a.objetivo, true); } else if (habil) ejecutarST(a.st, this.ctx); }
          else if (a.q === "S" && habil) { ensureBool(this.ctx, a.objetivo); tags.escribir(a.objetivo, true); }
          else if (a.q === "R" && habil) { ensureBool(this.ctx, a.objetivo); tags.escribir(a.objetivo, false); }
          else if (a.q === "P" && entra && habil) { if (a.objetivo) { ensureBool(this.ctx, a.objetivo); tags.escribir(a.objetivo, true); this._pulsos.push(a.objetivo); } else ejecutarST(a.st, this.ctx); }
        }
        p._prev = v.X;
      }
    }
  }

  G.PLC = { CPU, Tags, ErrorPLC, parsearRung, textoRung, compilarST, compilarSTconVar, compilarGrafcet, lexer, parseTiempo, ES_SALIDA, INSTR, nuevoValor, timerEjecutar };
})(typeof window !== "undefined" ? window : globalThis);
