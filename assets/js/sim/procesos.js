/*
 * LAB AUTO · Simulador educativo de PLC
 * Modelos de los procesos: bandas, sensores, objetos, robots y tanques.
 * No dependen del dibujo: las escenas 3D leen el estado de aquí.
 * Unidades: metros, segundos. Ejes: x a la derecha, y hacia arriba, z hacia el observador.
 */
(function (G) {
  "use strict";
  const suave = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const lerp = (a, b, u) => a + (b - a) * u;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let SEMILLA = 7; const azar = () => { SEMILLA = (SEMILLA * 16807) % 2147483647; return SEMILLA / 2147483647; };

  /* ======================= Bandas y objetos ======================= */
  class Banda {
    constructor(o) {
      Object.assign(this, { id: "B", origen: [0, 0.7, 0], dir: [1, 0, 0], largo: 3, ancho: 0.3, vel: 0.3, final: "quitar", separacion: 0.02, tipo: "banda" }, o);
      this.on = false; this.avance = 0;
    }
    punto(s, l = 0) { // centro sobre la superficie a la distancia s; l: desplazamiento lateral
      const [dx, , dz] = this.dir; return [this.origen[0] + dx * s - dz * l, this.origen[1], this.origen[2] + dz * s + dx * l];
    }
    proyectar(p) { const [dx, , dz] = this.dir; const vx = p[0] - this.origen[0], vz = p[2] - this.origen[2]; return { s: vx * dx + vz * dz, l: -vx * dz + vz * dx }; }
  }
  class Mundo {
    constructor() { this.bandas = {}; this.objetos = []; this.sec = 0; this.eventos = []; }
    banda(o) { const b = new Banda(o); this.bandas[b.id] = b; return b; }
    crear(o) { const ob = Object.assign({ id: ++this.sec, tam: [0.1, 0.1, 0.1], color: 0xb08a5a, estado: "cinta", s: 0, l: 0, pos: [0, 0, 0], yaw: 0, hijos: null }, o); this.objetos.push(ob); this.ubicar(ob); return ob; }
    quitar(ob) { this.objetos = this.objetos.filter(x => x !== ob && x.padre !== ob); }
    largoEnBanda(ob, b) { return Math.abs(b.dir[0]) > 0.5 ? ob.tam[0] : ob.tam[2]; }
    ubicar(ob) {
      if (ob.estado === "cinta") { const b = this.bandas[ob.cinta]; const p = b.punto(ob.s, ob.l); ob.pos = [p[0], p[1] + ob.tam[1] / 2 + (ob.base || 0), p[2]]; }
      else if (ob.estado === "sobre" && ob.padre) { const P = ob.padre; ob.pos = [P.pos[0] + ob.rel[0], P.pos[1] + P.tam[1] / 2 + ob.rel[1], P.pos[2] + ob.rel[2]]; }
    }
    libreEn(bid, s, largo) { const b = this.bandas[bid]; return !this.objetos.some(o => o.estado === "cinta" && o.cinta === bid && Math.abs(o.s - s) < (this.largoEnBanda(o, b) + largo) / 2 + b.separacion); }
    avanzar(dt) {
      for (const b of Object.values(this.bandas)) {
        if (!b.on) continue; b.avance += b.vel * dt;
        const lista = this.objetos.filter(o => o.estado === "cinta" && o.cinta === b.id).sort((p, q) => q.s - p.s);
        let tope = Infinity; // posición máxima permitida para el borde delantero
        for (const o of lista) {
          const d = this.largoEnBanda(o, b);
          let s = o.s + b.vel * dt;
          if (b.final === "detener") s = Math.min(s, b.largo - d / 2);
          s = Math.min(s, tope - d / 2 - b.separacion);
          o.s = Math.max(o.s, s);
          tope = o.s - d / 2;
          if (b.final === "quitar" && o.s - d / 2 > b.largo) { const hijos = this.objetos.filter(x => x.padre === o).length; this.quitar(o); this.eventos.push({ tipo: "salida", banda: b.id, ob: o, hijos }); }
        }
      }
      for (const o of this.objetos) this.ubicar(o);
    }
    detecta(bid, s, filtro) { const b = this.bandas[bid]; return this.objetos.find(o => o.estado === "cinta" && o.cinta === bid && Math.abs(o.s - s) <= this.largoEnBanda(o, b) / 2 && (!filtro || filtro(o))); }
  }

  /* ======================= Robot de 6 ejes tipo IRB 140 ======================= */
  // Modelo cinemático simplificado: giro de base, hombro, codo; la muñeca mantiene la herramienta vertical.
  class Robot6 {
    constructor(o) {
      Object.assign(this, { nombre: "R1", base: [0, 0, 0], h1: 0.352, a2: 0.36, a3: 0.42, herramienta: 0.18, vmax: [2.2, 1.8, 2.2], yaw0: 0 }, o);
      this.casa = this.base.slice(); this.q = [0, 1.2, -2.0]; this.qHome = null; this.estado = "reposo"; this.fin = false; this.carga = null;
      this.tray = []; this.prevIniciar = false; this.reloj = 0;
    }
    hombro() { return [this.base[0], this.base[1] + this.h1, this.base[2]]; }
    fk(q = this.q) {
      const [y, al, t2] = q; const u = [Math.cos(y), 0, -Math.sin(y)]; const S = this.hombro();
      const E = [S[0] + this.a2 * Math.cos(al) * u[0], S[1] + this.a2 * Math.sin(al), S[2] + this.a2 * Math.cos(al) * u[2]];
      const be = al + t2; const W = [E[0] + this.a3 * Math.cos(be) * u[0], E[1] + this.a3 * Math.sin(be), E[2] + this.a3 * Math.cos(be) * u[2]];
      return { S, E, W, T: [W[0], W[1] - this.herramienta, W[2]] };
    }
    ik(p) {
      const S = this.hombro(); const W = [p[0], p[1] + this.herramienta, p[2]];
      const dx = W[0] - S[0], dz = W[2] - S[2]; const y = Math.atan2(-dz, dx); const r = Math.hypot(dx, dz), h = W[1] - S[1];
      let D = (r * r + h * h - this.a2 * this.a2 - this.a3 * this.a3) / (2 * this.a2 * this.a3); const alcanzable = Math.abs(D) <= 1; D = Math.max(-1, Math.min(1, D));
      const t2 = -Math.acos(D); const al = Math.atan2(h, r) - Math.atan2(this.a3 * Math.sin(t2), this.a2 + this.a3 * Math.cos(t2));
      return { q: [y, al, t2], alcanzable };
    }
    agregar(qObj, accion) {
      const q0 = this.tray.length ? this.tray[this.tray.length - 1].q1 : this.q.slice();
      // giro de base por el camino más corto
      let dy = qObj[0] - q0[0]; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; const q1 = [q0[0] + dy, qObj[1], qObj[2]];
      const T = Math.max(0.25, ...q1.map((v, i) => Math.abs(v - q0[i]) / this.vmax[i]));
      this.tray.push({ q0, q1, T, t: 0, accion });
    }
    trabajo(pick, place, mundo, alSoltar) {
      const arriba = (p, h) => [p[0], p[1] + h, p[2]];
      const segs = [[arriba(pick, 0.15)], [pick, "agarrar"], [arriba(pick, 0.15)], [arriba(place, 0.15)], [place, "soltar"], [arriba(place, 0.15)]];
      for (const [p, a] of segs) this.agregar(this.ik(p).q, a);
      this.agregar(this.qHome, null);
      this.mundo = mundo; this.alSoltar = alSoltar; this.puntoPick = pick;
    }
    paso(dt, iniciar, solicitud) {
      if (this.estado === "falla") return;
      if (iniciar && !this.prevIniciar && this.estado === "reposo") { const s = solicitud(); if (s) { this.trabajo(s.pick, s.place, s.mundo, s.alSoltar); this.estado = "ejecutando"; } }
      this.prevIniciar = iniciar;
      if (this.estado === "ejecutando") {
        const sg = this.tray[0];
        if (sg) {
          sg.t += dt; const u = suave(sg.t / sg.T); this.q = sg.q0.map((v, i) => lerp(v, sg.q1[i], u));
          if (sg.t >= sg.T) {
            this.tray.shift();
            if (sg.accion === "agarrar") {
              const T = this.fk().T; const ob = this.mundo.objetos.find(o => o.estado === "cinta" && dist([o.pos[0], o.pos[1] + o.tam[1] / 2, o.pos[2]], T) < 0.07);
              if (ob) { ob.estado = "robot"; ob.robot = this.nombre; this.carga = ob; }
            } else if (sg.accion === "soltar" && this.carga) { this.alSoltar(this.carga, this.fk().T); this.carga = null; }
          }
        }
        if (!this.tray.length) { this.estado = "fin"; this.fin = true; }
      } else if (this.estado === "fin" && !iniciar) { this.estado = "reposo"; this.fin = false; }
      if (this.carga) { const T = this.fk().T; this.carga.pos = [T[0], T[1] - this.carga.tam[1] / 2, T[2]]; this.carga.yaw = this.q[0]; }
    }
    get listo() { return this.estado === "reposo" && !this.prevIniciar; }
  }

  /* ======================= Robot delta ======================= */
  class Delta {
    constructor(o) {
      Object.assign(this, { base: [0, 1.6, 0], rb: 0.2, re: 0.05, L: 0.3, l: 0.75, v: 1.6 }, o);
      this.p = [this.base[0], this.base[1] - 0.62, this.base[2]]; this.casa = this.p.slice(); this.tray = []; this.estado = "reposo"; this.fin = false; this.carga = null; this.prevIniciar = false;
    }
    brazos(p = this.p) {
      // IK del robot delta. Para cada brazo k: pivote F (radio rb), codo J (brazo L), unión con la plataforma E (radio re).
      // Restricción |E - J| = l  =>  d_r cos(th) - d_y sin(th) = K,  con th positivo hacia abajo.
      const out = [];
      for (let k = 0; k < 3; k++) {
        const fi = Math.PI / 2 + k * 2 * Math.PI / 3; const e = [Math.cos(fi), 0, Math.sin(fi)], tg = [-Math.sin(fi), 0, Math.cos(fi)];
        const F = [this.base[0] + this.rb * e[0], this.base[1], this.base[2] + this.rb * e[2]];
        const E = [p[0] + this.re * e[0], p[1], p[2] + this.re * e[2]];
        const d = [E[0] - F[0], E[1] - F[1], E[2] - F[2]];
        const dr = d[0] * e[0] + d[2] * e[2], dt = d[0] * tg[0] + d[2] * tg[2], dy = d[1];
        const K = (dr * dr + dt * dt + dy * dy + this.L * this.L - this.l * this.l) / (2 * this.L);
        const R = Math.hypot(dr, dy), psi = Math.atan2(dy, dr);
        const th = -psi - Math.acos(Math.max(-1, Math.min(1, K / R)));
        const J = [F[0] + this.L * Math.cos(th) * e[0], F[1] - this.L * Math.sin(th), F[2] + this.L * Math.cos(th) * e[2]];
        out.push({ F, J, E, th, alcanzable: Math.abs(K / R) <= 1 });
      }
      return out;
    }
    agregar(p1, accion) { const p0 = this.tray.length ? this.tray[this.tray.length - 1].p1 : this.p.slice(); const T = Math.max(0.12, dist(p0, p1) / this.v); this.tray.push({ p0, p1, T, t: 0, accion }); }
    trabajo(pick, place, mundo, alSoltar) {
      const up = (p, h) => [p[0], p[1] + h, p[2]];
      [[up(pick, 0.08)], [pick, "agarrar"], [up(pick, 0.1)], [up(place, 0.1)], [place, "soltar"], [up(place, 0.08)], [this.casa]].forEach(([p, a]) => this.agregar(p, a));
      this.mundo = mundo; this.alSoltar = alSoltar;
    }
    paso(dt, iniciar, solicitud) {
      if (iniciar && !this.prevIniciar && this.estado === "reposo") { const s = solicitud(); if (s) { this.trabajo(s.pick, s.place, s.mundo, s.alSoltar); this.estado = "ejecutando"; } }
      this.prevIniciar = iniciar;
      if (this.estado === "ejecutando") {
        const sg = this.tray[0];
        if (sg) {
          sg.t += dt; const u = suave(sg.t / sg.T); this.p = sg.p0.map((v, i) => lerp(v, sg.p1[i], u));
          if (sg.t >= sg.T) {
            this.tray.shift();
            if (sg.accion === "agarrar") { const ob = this.mundo.objetos.find(o => o.estado === "cinta" && dist([o.pos[0], o.pos[1] + o.tam[1] / 2, o.pos[2]], this.p) < 0.06); if (ob) { ob.estado = "robot"; this.carga = ob; } }
            else if (sg.accion === "soltar" && this.carga) { this.alSoltar(this.carga, this.p); this.carga = null; }
          }
        }
        if (!this.tray.length) { this.estado = "fin"; this.fin = true; }
      } else if (this.estado === "fin" && !iniciar) { this.estado = "reposo"; this.fin = false; }
      if (this.carga) this.carga.pos = [this.p[0], this.p[1] - this.carga.tam[1] / 2, this.p[2]];
    }
    get listo() { return this.estado === "reposo" && !this.prevIniciar; }
  }

  /* ======================= Pórtico XYZ (tres servoejes) ======================= */
  class Portico extends Delta {
    constructor(o) { super(Object.assign({ v: 0.9 }, o)); this.p = (o.casa || [0, 1.2, 0]).slice(); this.casa = this.p.slice(); }
    trabajo(pick, place, mundo, alSoltar) {
      const alto = 1.25, up = (p) => [p[0], alto, p[2]];
      [[up(pick)], [pick, "agarrar"], [up(pick)], [up(place)], [place, "soltar"], [up(place)], [this.casa]].forEach(([p, a]) => this.agregar(p, a));
      this.mundo = mundo; this.alSoltar = alSoltar;
    }
  }

  /* ======================= Clase base de proceso ======================= */
  class Proceso {
    constructor() { this.panel = {}; this.cfg = {}; this.falla = null; this.t = 0; this.estadisticas = {}; this.config.forEach(c => this.cfg[c.clave] = c.valor); }
    get config() { return []; }
    leerPanel(tag) { return !!this.panel[tag]; }
    entradasPanel() { // pulsadores NA y NC del panel de operador
      const e = {}; for (const b of this.botones) e[b.tag] = b.nc ? !this.leerPanel(b.tag) : this.leerPanel(b.tag); return e;
    }
  }

  /* ---------- 1. Banda transportadora con sensores ---------- */
  class ProcBanda extends Proceso {
    get config() { return [
      { clave: "intervalo", etiqueta: "Aparece una caja cada (s)", tipo: "num", min: 1, max: 20, paso: 0.5, valor: 4 },
      { clave: "vel", etiqueta: "Velocidad de la banda (m/s)", tipo: "num", min: 0.05, max: 0.8, paso: 0.05, valor: 0.3 },
      { clave: "retiro", etiqueta: "El operario retira la caja al final", tipo: "bool", valor: true },
      { clave: "tRetiro", etiqueta: "Tiempo que tarda en retirarla (s)", tipo: "num", min: 0.5, max: 10, paso: 0.5, valor: 2 },
      { clave: "aparecer", etiqueta: "Aparecen cajas automáticamente", tipo: "bool", valor: true }]; }
    constructor() {
      super(); this.nombre = "Banda transportadora con sensores";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }, { tag: "PB_Reset", etiqueta: "Reiniciar conteo", color: "gris" }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC: vale 1 cuando NO está pulsado)"], ["PB_Reset", "BOOL", "Pulsador para reiniciar el conteo (NA)"], ["S1_Entrada", "BOOL", "Fotocelda a la entrada de la banda"], ["S2_Salida", "BOOL", "Fotocelda al final de la banda"]];
      this.salidas = [["M_Banda", "BOOL", "Motor de la banda"], ["H_Marcha", "BOOL", "Piloto verde: sistema en marcha"], ["H_Fin", "BOOL", "Piloto ámbar: caja esperando al final"]];
      this.reset();
    }
    reset() {
      SEMILLA = 7; this.t = 0; this.m = new Mundo(); this.falla = null;
      this.banda = this.m.banda({ id: "B", origen: [-1.5, 0.7, 0], dir: [1, 0, 0], largo: 3, ancho: 0.32, final: "detener" });
      this.sensores = [{ id: "S1_Entrada", banda: "B", s: 0.35 }, { id: "S2_Salida", banda: "B", s: 2.92 }];
      this.tSpawn = this.cfg.intervalo - 0.5; this.tFinal = 0; this.estadisticas = { cajas: 0, retiradas: 0 }; this.salidasActuales = {};
    }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o; this.banda.vel = this.cfg.vel; this.banda.on = !!o.M_Banda;
      this.tSpawn += dt;
      if (this.cfg.aparecer && this.tSpawn >= this.cfg.intervalo && this.m.libreEn("B", 0.08, 0.16)) { this.m.crear({ cinta: "B", s: 0.08, tam: [0.16, 0.12, 0.16], color: azar() < 0.5 ? 0xb5895a : 0x9c7448 }); this.tSpawn = 0; this.estadisticas.cajas++; }
      this.m.avanzar(dt);
      const enFinal = this.m.detecta("B", 2.92);
      if (enFinal && this.cfg.retiro && !this.banda.on) { this.tFinal += dt; if (this.tFinal >= this.cfg.tRetiro) { this.m.quitar(enFinal); this.tFinal = 0; this.estadisticas.retiradas++; } } else this.tFinal = 0;
      const e = this.entradasPanel(); for (const s of this.sensores) e[s.id] = !!this.m.detecta(s.banda, s.s); return e;
    }
  }

  /* ---------- 2. Llenado y mezcla de un tanque ---------- */
  class ProcTanque extends Proceso {
    get config() { return [
      { clave: "qin", etiqueta: "Caudal de llenado (%/s)", tipo: "num", min: 1, max: 20, paso: 1, valor: 8 },
      { clave: "qout", etiqueta: "Caudal de vaciado (%/s)", tipo: "num", min: 1, max: 20, paso: 1, valor: 10 },
      { clave: "consumo", etiqueta: "Consumo continuo aguas abajo (%/s)", tipo: "num", min: 0, max: 5, paso: 0.5, valor: 0 }]; }
    constructor() {
      super(); this.nombre = "Llenado y mezcla de un tanque";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC)"], ["LSL", "BOOL", "Sensor de nivel bajo: 1 si el líquido lo cubre (10 %)"], ["LSH", "BOOL", "Sensor de nivel alto: 1 si el líquido lo cubre (85 %)"], ["LT_Nivel", "REAL", "Transmisor de nivel, 0 a 100 %"]];
      this.salidas = [["XV_Entrada", "BOOL", "Válvula de entrada"], ["XV_Salida", "BOOL", "Válvula de salida"], ["M_Agitador", "BOOL", "Motor del agitador"]];
      this.reset();
    }
    reset() { this.t = 0; this.nivel = 5; this.mezcla = 0; this.ang = 0; this.falla = null; this.estadisticas = { lotes: 0 }; this._vaciando = false; this.salidasActuales = {}; }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o;
      const antes = this.nivel;
      this.nivel += ((o.XV_Entrada ? this.cfg.qin : 0) - (o.XV_Salida ? this.cfg.qout : 0) - this.cfg.consumo) * dt;
      if (this.nivel > 100) { this.nivel = 100; this.falla = this.falla || "Rebose: el tanque llegó al 100 %"; }
      this.nivel = Math.max(0, this.nivel);
      if (o.XV_Entrada) this.mezcla = Math.max(0, this.mezcla - 0.4 * dt * (this.cfg.qin / Math.max(5, this.nivel)));
      if (o.M_Agitador && this.nivel > 15) { this.mezcla = Math.min(1, this.mezcla + dt / 4); this.ang += dt * 6; }
      if (o.XV_Salida && antes > 10 && this.nivel <= 10) this.estadisticas.lotes++;
      return Object.assign(this.entradasPanel(), { LSL: this.nivel >= 10, LSH: this.nivel >= 85, LT_Nivel: Math.round(this.nivel * 10) / 10 });
    }
  }

  /* ---------- 3. Celda con dos robots y bandas cruzadas ---------- */
  class ProcCelda extends Proceso {
    get config() { return [
      { clave: "intervalo", etiqueta: "Aparece una caja cada (s)", tipo: "num", min: 3, max: 20, paso: 0.5, valor: 5 },
      { clave: "pRojo", etiqueta: "Proporción de cajas rojas (0 a 1)", tipo: "num", min: 0, max: 1, paso: 0.1, valor: 0.5 },
      { clave: "velL", etiqueta: "Velocidad banda superior (m/s)", tipo: "num", min: 0.1, max: 0.6, paso: 0.05, valor: 0.3 }]; }
    constructor() {
      super(); this.nombre = "Celda robótica: dos robots y bandas cruzadas";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC)"], ["S_L1", "BOOL", "Caja en la posición de toma del robot 1 (banda superior)"], ["C1_Rojo", "BOOL", "Sensor de color en la posición 1: 1 si la caja es roja"], ["S_L2", "BOOL", "Caja en la posición de toma del robot 2 (banda superior)"], ["C2_Azul", "BOOL", "Sensor de color en la posición 2: 1 si la caja es azul"], ["S_P_Fin", "BOOL", "Caja al final de la banda inferior"], ["R1_Listo", "BOOL", "Robot 1 en reposo y listo"], ["R1_Fin", "BOOL", "Robot 1 terminó el ciclo"], ["R2_Listo", "BOOL", "Robot 2 en reposo y listo"], ["R2_Fin", "BOOL", "Robot 2 terminó el ciclo"]];
      this.salidas = [["M_BandaL", "BOOL", "Motor de la banda superior (larga)"], ["M_BandaP", "BOOL", "Motor de la banda inferior (entre los robots)"], ["R1_Iniciar", "BOOL", "Orden de ciclo al robot 1"], ["R2_Iniciar", "BOOL", "Orden de ciclo al robot 2"]];
      this.reset();
    }
    reset() {
      SEMILLA = 11; this.t = 0; this.m = new Mundo(); this.falla = null; this.salidasActuales = {};
      // Banda inferior P: entre los robots, de atrás hacia adelante; pasa 20 cm por debajo de la banda superior
      this.P = this.m.banda({ id: "P", origen: [0, 0.55, -1.0], dir: [0, 0, 1], largo: 2.0, ancho: 0.3, vel: 0.25, final: "quitar" });
      // Banda superior L: larga, cruza sobre P; la parte inferior de su estructura queda a 0.75 m (0.20 m sobre P)
      this.L = this.m.banda({ id: "L", origen: [-1.8, 0.83, 0.35], dir: [1, 0, 0], largo: 3.6, ancho: 0.3, vel: 0.3, final: "quitar", estructura: 0.08 });
      this.huelgo = this.L.origen[1] - this.L.estructura - this.P.origen[1];
      this.pos1 = 1.25; this.pos2 = 2.35; this.sFin = 1.9; this.sPlace = 0.62;
      const mk = (n, x) => { const r = new Robot6({ nombre: n, base: [x, 0.3, -0.15] }); const c = r.ik([x * 0.6, 1.05, 0.1]).q; r.q = c.slice(); r.qHome = c; return r; };
      this.R1 = mk("R1", -0.55); this.R2 = mk("R2", 0.55);
      this.tSpawn = this.cfg.intervalo - 1; this.estadisticas = { entregadas: 0, rojas: 0, azules: 0 };
    }
    solicitud(robot, sPick) {
      const pick = this.L.punto(sPick); pick[1] += 0.12; const place = this.P.punto(this.sPlace); place[1] += 0.12;
      return { pick, place, mundo: this.m, alSoltar: (ob, T) => { const pr = this.P.proyectar(T); ob.estado = "cinta"; ob.cinta = "P"; ob.s = Math.max(this.sPlace - 0.05, pr.s); ob.l = 0; ob.yaw = 0; } };
    }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o;
      if (this.falla) { this.L.on = this.P.on = false; return this.ultimas || {}; }
      this.L.vel = this.cfg.velL; this.L.on = !!o.M_BandaL; this.P.on = !!o.M_BandaP;
      this.tSpawn += dt;
      if (this.tSpawn >= this.cfg.intervalo && this.m.libreEn("L", 0.1, 0.12)) { const roja = azar() < this.cfg.pRojo; this.m.crear({ cinta: "L", s: 0.1, tam: [0.11, 0.12, 0.11], color: roja ? 0xc0392b : 0x2c6fb7, roja }); this.tSpawn = 0; }
      const antes = this.m.objetos.length; this.m.avanzar(dt);
      this.m.eventos.splice(0).forEach(ev => { if (ev.banda === "P") { this.estadisticas.entregadas++; ev.ob.roja ? this.estadisticas.rojas++ : this.estadisticas.azules++; } });
      this.R1.paso(dt, !!o.R1_Iniciar, () => this.solicitud(this.R1, this.pos1));
      this.R2.paso(dt, !!o.R2_Iniciar, () => this.solicitud(this.R2, this.pos2));
      // Zona compartida: la toma/descarga sobre la banda inferior
      const zona = this.P.punto(this.sPlace); const enZona = r => { const T = r.fk().T; return Math.hypot(T[0] - zona[0], T[2] - zona[2]) < 0.28 && T[1] < 1.0; };
      if (enZona(this.R1) && enZona(this.R2)) { this.falla = "Colisión: los dos robots entraron a la vez en la zona de descarga"; this.R1.estado = this.R2.estado = "falla"; }
      const d1 = this.m.detecta("L", this.pos1), d2 = this.m.detecta("L", this.pos2);
      this.ultimas = Object.assign(this.entradasPanel(), {
        S_L1: !!d1, C1_Rojo: !!(d1 && d1.roja), S_L2: !!d2, C2_Azul: !!(d2 && !d2.roja), S_P_Fin: !!this.m.detecta("P", this.sFin),
        R1_Listo: this.R1.listo, R1_Fin: this.R1.fin, R2_Listo: this.R2.listo, R2_Fin: this.R2.fin
      });
      return this.ultimas;
    }
  }

  /* ---------- 4. Paletizado con pórtico de tres ejes ---------- */
  class ProcPaletizado extends Proceso {
    get config() { return [
      { clave: "intervalo", etiqueta: "Aparece una caja cada (s)", tipo: "num", min: 2, max: 20, paso: 0.5, valor: 4 },
      { clave: "vPortico", etiqueta: "Velocidad del pórtico (m/s)", tipo: "num", min: 0.3, max: 2, paso: 0.1, valor: 1.0 }]; }
    constructor() {
      super(); this.nombre = "Paletizado con pórtico de tres servoejes";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC)"], ["S_Pick", "BOOL", "Caja en el tope de la banda de entrada"], ["S_Pallet_Pos", "BOOL", "Estiba en posición de carga"], ["G_Listo", "BOOL", "Pórtico en reposo y listo"], ["G_Fin", "BOOL", "Pórtico terminó el ciclo"]];
      this.salidas = [["M_Entrada", "BOOL", "Motor de la banda de entrada"], ["M_Pallet", "BOOL", "Motor del transportador de estibas"], ["G_Iniciar", "BOOL", "Orden de ciclo al pórtico"], ["G_Pos", "INT", "Posición en la estiba (1 a 8)"]];
      this.reset();
    }
    reset() {
      SEMILLA = 3; this.t = 0; this.m = new Mundo(); this.falla = null; this.salidasActuales = {};
      this.E = this.m.banda({ id: "E", origen: [-2.2, 0.6, 0], dir: [1, 0, 0], largo: 1.8, ancho: 0.4, vel: 0.35, final: "detener" });
      this.T = this.m.banda({ id: "T", origen: [0.55, 0.3, -1.7], dir: [0, 0, 1], largo: 3.4, ancho: 0.7, vel: 0.3, final: "quitar", tipo: "rodillos" });
      this.sPick = 1.76; this.sPallet = 1.7;
      this.G = new Portico({ casa: [-0.55, 1.25, 0], v: this.cfg.vPortico });
      this.tSpawn = this.cfg.intervalo - 1; this.estadisticas = { cajas: 0, estibas: 0 };
    }
    ranura(n) { const k = Math.max(1, Math.min(8, n)) - 1; const capa = Math.floor(k / 4), i = k % 4; return [(i % 2 ? 0.17 : -0.17), 0.09 + capa * 0.18, (i < 2 ? -0.14 : 0.14)]; }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o; this.E.on = !!o.M_Entrada; this.T.on = !!o.M_Pallet; this.G.v = this.cfg.vPortico;
      this.tSpawn += dt;
      if (this.tSpawn >= this.cfg.intervalo && this.m.libreEn("E", 0.15, 0.26)) { this.m.crear({ cinta: "E", s: 0.15, tam: [0.26, 0.18, 0.26], color: 0xb5895a }); this.tSpawn = 0; }
      if (this.m.libreEn("T", 0.35, 0.62)) this.m.crear({ cinta: "T", s: 0.35, tam: [0.8, 0.12, 0.6], color: 0x8a6a3e, estiba: true });
      this.m.avanzar(dt);
      // Tramo de salida con motor propio: las estibas que ya pasaron la zona de carga siguen solas hasta el final
      this.m.objetos.filter(x => x.estiba && x.estado === "cinta" && x.s > this.sPallet + 0.68).forEach(x => { x.s += 0.3 * dt; if (x.s - 0.3 > this.T.largo) { const hijos = this.m.objetos.filter(y => y.padre === x).length; this.m.quitar(x); this.m.eventos.push({ ob: x, hijos }); } else this.m.ubicar(x); });
      this.m.objetos.filter(x => x.padre).forEach(x => this.m.ubicar(x));
      this.m.eventos.splice(0).forEach(ev => { if (ev.ob.estiba && ev.hijos >= 8) this.estadisticas.estibas++; });
      const estiba = this.m.detecta("T", this.sPallet, x => x.estiba);
      this.G.paso(dt, !!o.G_Iniciar, () => {
        const caja = this.m.detecta("E", this.sPick); if (!estiba || !caja) return null;
        const pick = [caja.pos[0], caja.pos[1] + caja.tam[1] / 2, caja.pos[2]]; const r = this.ranura(o.G_Pos || 1);
        const place = [estiba.pos[0] + r[0], estiba.pos[1] + 0.06 + r[1] + 0.09, estiba.pos[2] + r[2]];
        return { pick, place, mundo: this.m, alSoltar: (ob) => { ob.estado = "sobre"; ob.padre = estiba; ob.rel = [r[0], r[1], r[2]]; this.estadisticas.cajas++; } };
      });
      return Object.assign(this.entradasPanel(), { S_Pick: !!this.m.detecta("E", this.sPick), S_Pallet_Pos: !!estiba && Math.abs(estiba.s - this.sPallet) < 0.08, G_Listo: this.G.listo, G_Fin: this.G.fin });
    }
  }

  /* ---------- 5. Robot delta con dos bandas ---------- */
  class ProcDelta extends Proceso {
    get config() { return [
      { clave: "intervalo", etiqueta: "Aparece un producto cada (s)", tipo: "num", min: 0.6, max: 10, paso: 0.2, valor: 1.6 },
      { clave: "vDelta", etiqueta: "Velocidad del robot delta (m/s)", tipo: "num", min: 0.5, max: 4, paso: 0.1, valor: 2.0 }]; }
    constructor() {
      super(); this.nombre = "Robot delta: pick and place entre dos bandas";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC)"], ["S_Prod", "BOOL", "Producto en la zona de toma"], ["S_Bandeja", "BOOL", "Bandeja en posición de llenado"], ["D_Listo", "BOOL", "Robot delta en reposo y listo"], ["D_Fin", "BOOL", "Robot delta terminó el ciclo"]];
      this.salidas = [["M_Productos", "BOOL", "Motor de la banda de productos"], ["M_Bandejas", "BOOL", "Motor de la banda de bandejas"], ["D_Iniciar", "BOOL", "Orden de ciclo al robot delta"], ["D_Ranura", "INT", "Ranura de la bandeja (1 a 4)"]];
      this.reset();
    }
    reset() {
      SEMILLA = 5; this.t = 0; this.m = new Mundo(); this.falla = null; this.salidasActuales = {};
      this.C1 = this.m.banda({ id: "C1", origen: [-1.6, 0.75, -0.25], dir: [1, 0, 0], largo: 3.2, ancho: 0.22, vel: 0.25, final: "quitar" });
      this.C2 = this.m.banda({ id: "C2", origen: [-1.6, 0.75, 0.27], dir: [1, 0, 0], largo: 3.2, ancho: 0.3, vel: 0.2, final: "quitar" });
      this.sProd = 1.5; this.sBand = 1.62; this.D = new Delta({ base: [0, 1.55, 0], v: this.cfg.vDelta });
      this.tSpawn = 0; this.estadisticas = { productos: 0, bandejas: 0, perdidos: 0 };
    }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o; this.C1.on = !!o.M_Productos; this.C2.on = !!o.M_Bandejas; this.D.v = this.cfg.vDelta;
      this.tSpawn += dt;
      if (this.tSpawn >= this.cfg.intervalo && this.m.libreEn("C1", 0.06, 0.07)) { this.m.crear({ cinta: "C1", s: 0.06, tam: [0.07, 0.045, 0.07], color: [0xd35400, 0x27ae60, 0x8e44ad][Math.floor(azar() * 3)], producto: true }); this.tSpawn = 0; }
      if (this.m.libreEn("C2", 0.2, 0.32)) this.m.crear({ cinta: "C2", s: 0.2, tam: [0.32, 0.03, 0.24], color: 0xdedede, bandeja: true });
      this.m.avanzar(dt);
      this.m.eventos.splice(0).forEach(ev => { if (ev.ob.bandeja) { if (ev.hijos >= 4) this.estadisticas.bandejas++; } else if (ev.ob.producto) this.estadisticas.perdidos++; });
      const band = this.m.detecta("C2", this.sBand, x => x.bandeja);
      this.D.paso(dt, !!o.D_Iniciar, () => {
        const pick = this.C1.punto(this.sProd); pick[1] += 0.045; if (!band) return null;
        const k = Math.max(1, Math.min(4, o.D_Ranura || 1)) - 1; const r = [(k % 2 ? 0.075 : -0.075), 0, (k < 2 ? -0.055 : 0.055)];
        const place = [band.pos[0] + r[0], band.pos[1] + 0.015 + 0.045, band.pos[2] + r[2]];
        return { pick, place, mundo: this.m, alSoltar: (ob) => { ob.estado = "sobre"; ob.padre = band; ob.rel = [r[0], 0.0225, r[2]]; this.estadisticas.productos++; } };
      });
      return Object.assign(this.entradasPanel(), { S_Prod: !!this.m.detecta("C1", this.sProd, x => x.producto), S_Bandeja: !!band && Math.abs(band.s - this.sBand) < 0.04, D_Listo: this.D.listo, D_Fin: this.D.fin });
    }
  }

  /* ---------- 6. Arranque estrella-triángulo ---------- */
  class ProcEstrellaTriangulo extends Proceso {
    get config() { return [
      { clave: "carga", etiqueta: "Carga mecánica (0 a 1, en p. u.)", tipo: "num", min: 0, max: 0.9, paso: 0.1, valor: 0.4 },
      { clave: "termico", etiqueta: "Simular disparo del relé térmico", tipo: "bool", valor: false }]; }
    constructor() {
      super(); this.nombre = "Arranque estrella-triángulo de un motor trifásico";
      this.botones = [{ tag: "PB_Marcha", etiqueta: "Marcha", color: "verde" }, { tag: "PB_Paro", etiqueta: "Paro", color: "rojo", nc: true }];
      this.entradas = [["PB_Marcha", "BOOL", "Pulsador de marcha (NA)"], ["PB_Paro", "BOOL", "Pulsador de paro (NC)"], ["F_Termico", "BOOL", "Contacto NC del relé térmico: 1 = sin sobrecarga"]];
      this.salidas = [["KM_Linea", "BOOL", "Contactor de línea"], ["KM_Estrella", "BOOL", "Contactor de estrella"], ["KM_Triangulo", "BOOL", "Contactor de triángulo"]];
      this.reset();
    }
    reset() { this.t = 0; this.w = 0; this.ang = 0; this.I = 0; this.falla = null; this.estadisticas = { picoA: 0 }; this.salidasActuales = {}; this.modo = "parado"; this.k = { KM_Linea: { c: false, t: 0 }, KM_Estrella: { c: false, t: 0 }, KM_Triangulo: { c: false, t: 0 } }; }
    paso(dt, o) {
      this.t += dt; this.salidasActuales = o;
      // Dinámica de los contactores: cierran en ~25 ms y abren en ~45 ms (el arco tarda en extinguirse)
      for (const n in this.k) { const c = this.k[n], orden = !!o[n]; if (orden !== c.c) { c.t += dt; if (c.t >= (orden ? 0.025 : 0.045)) { c.c = orden; c.t = 0; } } else c.t = 0; }
      const K = n => this.k[n].c; this.contactos = { KM_Linea: K("KM_Linea"), KM_Estrella: K("KM_Estrella"), KM_Triangulo: K("KM_Triangulo") };
      if (K("KM_Estrella") && K("KM_Triangulo")) this.falla = this.falla || "Cortocircuito: los contactos de estrella y de triángulo quedaron cerrados a la vez. Faltan el enclavamiento o la pausa de transición.";
      const In = 10, s = 1 - this.w;
      let modo = "parado";
      if (!this.falla && K("KM_Linea") && K("KM_Estrella")) modo = "estrella"; else if (!this.falla && K("KM_Linea") && K("KM_Triangulo")) modo = "triangulo";
      this.modo = modo;
      const kloss = s <= 0 ? 0 : 2 * 2.6 * s * 0.22 / (s * s + 0.22 * 0.22);
      const Tm = modo === "triangulo" ? kloss : modo === "estrella" ? kloss / 3 : 0;
      const Tl = this.cfg.carga * this.w * this.w + 0.03 * Math.sign(this.w);
      this.w = Math.max(0, Math.min(1, this.w + (Tm - Tl) / 1.1 * dt));
      const Id = In * (0.45 + 5.7 * Math.pow(Math.min(1, Math.max(0, s) / 0.35), 0.8));
      this.I = modo === "triangulo" ? Id : modo === "estrella" ? Id / 3 : 0;
      this.estadisticas.picoA = Math.max(this.estadisticas.picoA, this.I);
      this.ang += this.w * 40 * dt;
      return Object.assign(this.entradasPanel(), { F_Termico: !this.cfg.termico });
    }
  }

  G.PROCESOS = { ProcBanda, ProcTanque, ProcCelda, ProcPaletizado, ProcDelta, ProcEstrellaTriangulo, Robot6, Delta, Portico, Mundo, Banda };
})(typeof window !== "undefined" ? window : globalThis);
