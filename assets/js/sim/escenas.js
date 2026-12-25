/*
 * LAB AUTO · Escenas 3D de los procesos (three.js).
 * Solo dibujan: leen el estado de los modelos de procesos.js.
 */
(function (G) {
  "use strict";
  const T = () => G.THREE;
  const COL = { suelo: 0xeef0f2, estructura: 0x9aa3ad, banda: 0x2b2f36, robot: 0xe9ebee, robotOscuro: 0x5b636e, pedestal: 0xd9772b, acento: 0x005e88, verde: 0x22c55e, ambar: 0xf59e0b, rojo: 0xef4444, apagado: 0x4b5563 };

  function mat(color, o) { return new (T().MeshStandardMaterial)(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, o || {})); }
  function caja(w, h, d, color, o) { const m = new (T().Mesh)(new (T().BoxGeometry)(w, h, d), mat(color, o)); m.castShadow = true; m.receiveShadow = true; return m; }
  function cil(r1, r2, h, color, seg, o) { const m = new (T().Mesh)(new (T().CylinderGeometry)(r1, r2, h, seg || 24), mat(color, o)); m.castShadow = true; m.receiveShadow = true; return m; }
  function entre(mesh, a, b) { // orienta un cilindro (eje Y) entre dos puntos
    const A = new (T().Vector3)(...a), B = new (T().Vector3)(...b); const d = B.clone().sub(A); const L = d.length();
    mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.scale.set(1, Math.max(L, 1e-4), 1);
    mesh.quaternion.setFromUnitVectors(new (T().Vector3)(0, 1, 0), d.normalize());
  }

  class Escena {
    constructor(contenedor) {
      const THREE = T(); this.c = contenedor;
      this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(2, G.devicePixelRatio || 1)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      contenedor.appendChild(this.renderer.domElement);
      this.etiquetas = document.createElement("div"); this.etiquetas.className = "esc-etiquetas"; contenedor.appendChild(this.etiquetas);
      this.camara = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
      this.orbita = { theta: -0.6, phi: 0.95, r: 5.2, objetivo: new THREE.Vector3(0, 0.6, 0) };
      this.controles(); this.redimensionar();
      G.addEventListener("resize", () => this.redimensionar());
      if (G.ResizeObserver) new ResizeObserver(() => this.redimensionar()).observe(contenedor);
    }
    controles() {
      const el = this.renderer.domElement; let arr = null;
      el.addEventListener("pointerdown", e => { arr = { x: e.clientX, y: e.clientY, b: e.button, shift: e.shiftKey }; el.setPointerCapture(e.pointerId); });
      el.addEventListener("pointerup", () => arr = null);
      el.addEventListener("pointermove", e => {
        if (!arr) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY;
        if (arr.b === 2 || arr.shift) { const s = this.orbita.r * 0.0015; const t = this.orbita.theta; this.orbita.objetivo.x -= (Math.cos(t) * dx) * s; this.orbita.objetivo.z -= (-Math.sin(t) * dx) * s; this.orbita.objetivo.y += dy * s; }
        else { this.orbita.theta -= dx * 0.006; this.orbita.phi = Math.max(0.15, Math.min(1.5, this.orbita.phi - dy * 0.005)); }
      });
      el.addEventListener("contextmenu", e => e.preventDefault());
      el.addEventListener("wheel", e => { e.preventDefault(); this.orbita.r = Math.max(1.5, Math.min(14, this.orbita.r * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
    }
    redimensionar() { const w = this.c.clientWidth || 400, h = this.c.clientHeight || 300; this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = w + "px"; this.renderer.domElement.style.height = h + "px"; this.camara.aspect = w / h; this.camara.updateProjectionMatrix(); }
    montar(proc) {
      const THREE = T(); this.proc = proc; this.escena = new THREE.Scene();
      const oscuro = document.documentElement.getAttribute("data-tema") === "oscuro"; // el modo oscuro solo cambia fondo, piso y rejilla
      this.escena.background = new THREE.Color(oscuro ? 0x161c23 : 0xf4f6f8);
      this.escena.add(new THREE.HemisphereLight(0xffffff, oscuro ? 0x50585f : 0xb8c0c8, oscuro ? 0.95 : 1.1));
      const sol = new THREE.DirectionalLight(0xffffff, 1.6); sol.position.set(3, 6, 4); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
      Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 }); this.escena.add(sol);
      const suelo = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat(oscuro ? 0x1c222a : COL.suelo, { roughness: 0.95 })); suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; this.escena.add(suelo);
      const grid = new THREE.GridHelper(16, 32, oscuro ? 0x46505c : 0xc9ced4, oscuro ? 0x323a45 : 0xdde1e5); grid.position.y = 0.001; this.escena.add(grid);
      this.objMesh = new Map(); this.etiquetas.innerHTML = ""; this.listaEtiquetas = []; this.dinamicos = [];
      const tipo = proc.constructor.name;
      ({ ProcBanda: () => this.escBanda(), ProcTanque: () => this.escTanque(), ProcCelda: () => this.escCelda(), ProcPaletizado: () => this.escPaletizado(), ProcDelta: () => this.escDelta(), ProcEstrellaTriangulo: () => this.escEstrella() })[tipo]();
    }
    etiqueta(texto, pos, clase) { const el = document.createElement("div"); el.className = "esc-et " + (clase || ""); el.textContent = texto; this.etiquetas.appendChild(el); const e = { el, pos: typeof pos === "function" ? pos : () => pos }; this.listaEtiquetas.push(e); return e; }

    /* ---------- piezas ---------- */
    banda(b, opc) {
      const THREE = T(); const g = new THREE.Group(); const o = Object.assign({ patas: true }, opc || {});
      const ang = Math.atan2(-b.dir[2], b.dir[0]);
      const marco = caja(b.largo, 0.07, b.ancho + 0.06, COL.estructura, { metalness: 0.4 }); marco.position.set(b.largo / 2, -0.045, 0); g.add(marco);
      if (b.tipo === "rodillos") {
        const rod = []; for (let s = 0.05; s < b.largo; s += 0.09) { const r = cil(0.025, 0.025, b.ancho, 0xb8bec6, 16, { metalness: 0.6 }); r.rotation.x = Math.PI / 2; r.position.set(s, -0.01, 0); g.add(r); rod.push(r); }
        this.dinamicos.push(() => rod.forEach(r => r.rotation.y = -b.avance / 0.025));
      } else {
        const cinta = caja(b.largo, 0.012, b.ancho, COL.banda, { roughness: 0.9 }); cinta.position.set(b.largo / 2, -0.006, 0); g.add(cinta);
        const tablillas = []; const paso = 0.12; for (let s = 0; s < b.largo; s += paso) { const t = caja(0.012, 0.004, b.ancho * 0.96, 0x4a515c); t.position.set(s, 0.002, 0); g.add(t); tablillas.push(t); }
        this.dinamicos.push(() => tablillas.forEach((t, i) => { t.position.x = ((i * paso + b.avance) % b.largo + b.largo) % b.largo; }));
      }
      if (o.patas) for (const s of [0.15, b.largo / 2, b.largo - 0.15]) for (const l of [-1, 1]) { const h = b.origen[1] - 0.08; const p = caja(0.04, h, 0.04, COL.estructura, { metalness: 0.4 }); p.position.set(s, -0.08 - h / 2, l * (b.ancho / 2 + 0.01)); g.add(p); }
      g.position.set(...b.origen); g.rotation.y = ang; this.escena.add(g); return g;
    }
    sensor(b, s, tag, lado) {
      const THREE = T(); const p = b.punto(s, (b.ancho / 2 + 0.07) * (lado || 1)); const q = b.punto(s, -(b.ancho / 2 + 0.07) * (lado || 1));
      const poste = caja(0.03, 0.16, 0.03, 0x2f3640); poste.position.set(p[0], p[1] + 0.06, p[2]); this.escena.add(poste);
      const refl = caja(0.02, 0.08, 0.03, 0x9aa3ad); refl.position.set(q[0], q[1] + 0.08, q[2]); this.escena.add(refl);
      const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), new THREE.MeshBasicMaterial({ color: COL.rojo, transparent: true, opacity: 0.35 }));
      entre(haz, [p[0], p[1] + 0.08, p[2]], [q[0], q[1] + 0.08, q[2]]); this.escena.add(haz);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: COL.apagado })); led.position.set(p[0], p[1] + 0.15, p[2]); this.escena.add(led);
      this.etiqueta(tag, [p[0], p[1] + 0.22, p[2]], "sensor");
      this.dinamicos.push(() => { const v = this.entradas && this.entradas[tag]; haz.material.opacity = v ? 0.9 : 0.25; led.material.color.setHex(v ? COL.verde : COL.apagado); });
    }
    piloto(pos, colores) { // torre de luces
      const THREE = T(); const g = new THREE.Group(); const poste = cil(0.015, 0.015, 0.5, 0x2f3640); poste.position.y = 0.25; g.add(poste);
      const luces = colores.map(([tag, c], i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 20), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, transparent: true, opacity: 0.85 })); m.position.y = 0.55 + i * 0.075; g.add(m); return [tag, m]; });
      g.position.set(...pos); this.escena.add(g);
      this.dinamicos.push(() => luces.forEach(([tag, m]) => { const on = this.salidas && this.salidas[tag]; m.material.emissiveIntensity = on ? 1.2 : 0.02; m.material.opacity = on ? 1 : 0.45; }));
    }
    robot6(r, etiqueta) {
      const THREE = T(); const ped = cil(0.17, 0.19, r.base[1], COL.pedestal, 6); ped.position.set(r.base[0], r.base[1] / 2, r.base[2]); this.escena.add(ped);
      const base = cil(0.12, 0.13, 0.1, COL.robotOscuro); base.position.set(r.base[0], r.base[1] + 0.05, r.base[2]); this.escena.add(base);
      const torre = new THREE.Group(); torre.position.set(r.base[0], r.base[1] + 0.1, r.base[2]); this.escena.add(torre);
      const cuerpo = caja(0.2, r.h1 - 0.1, 0.2, COL.robot); cuerpo.position.y = (r.h1 - 0.1) / 2; torre.add(cuerpo);
      const motorH = cil(0.075, 0.075, 0.26, COL.robot); motorH.rotation.x = Math.PI / 2; motorH.position.y = r.h1 - 0.1; torre.add(motorH);
      const brazo = cil(0.055, 0.05, 1, COL.robot), ante = cil(0.045, 0.038, 1, COL.robot), muneca = cil(0.04, 0.04, 0.08, COL.robotOscuro);
      const codo = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), mat(COL.robot)); const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), mat(COL.robotOscuro));
      const herr = cil(0.018, 0.018, 1, 0x3a4150), pinza = caja(0.07, 0.03, 0.03, 0x3a4150);
      [brazo, ante, codo, muneca, m2, herr, pinza].forEach(m => this.escena.add(m));
      this.etiqueta(etiqueta, () => { const k = r.fk(); return [k.E[0], k.E[1] + 0.15, k.E[2]]; }, "robot");
      this.dinamicos.push(() => {
        const k = r.fk(); torre.rotation.y = r.q[0];
        entre(brazo, k.S, k.E); entre(ante, k.E, k.W); codo.position.set(...k.E); m2.position.set(...k.W);
        entre(herr, k.W, [k.T[0], k.T[1] + 0.03, k.T[2]]); pinza.position.set(k.T[0], k.T[1] + 0.02, k.T[2]); pinza.rotation.y = r.q[0];
        const falla = r.estado === "falla"; brazo.material.color.setHex(falla ? 0xfca5a5 : COL.robot);
      });
    }
    objetos() {
      const THREE = T(); const vivos = new Set();
      for (const o of this.proc.m.objetos) {
        vivos.add(o.id); let m = this.objMesh.get(o.id);
        if (!m) {
          if (o.producto) m = cil(o.tam[0] / 2, o.tam[0] / 2, o.tam[1], o.color, 20);
          else if (o.estiba) { m = new THREE.Group(); for (const zz of [-0.25, 0, 0.25]) { const t = caja(0.8, 0.03, 0.1, o.color); t.position.set(0, 0.045, zz); m.add(t); } for (const xx of [-0.35, 0, 0.35]) { const p = caja(0.1, 0.09, 0.6, 0x7a5c34); p.position.set(xx, -0.015, 0); m.add(p); } }
          else if (o.bandeja) { m = new THREE.Group(); const b = caja(o.tam[0], 0.008, o.tam[2], o.color); b.position.y = -0.011; m.add(b); for (const [x, z, w, d] of [[0, -o.tam[2] / 2, o.tam[0], 0.006], [0, o.tam[2] / 2, o.tam[0], 0.006], [-o.tam[0] / 2, 0, 0.006, o.tam[2]], [o.tam[0] / 2, 0, 0.006, o.tam[2]], [0, 0, 0.004, o.tam[2]], [0, 0, o.tam[0], 0.004]]) { const p = caja(w, o.tam[1], d, 0xc4c9cf); p.position.set(x, 0, z); m.add(p); } }
          else { m = caja(o.tam[0], o.tam[1], o.tam[2], o.color, { roughness: 0.85 }); if (!o.roja && o.roja !== false) { const cinta = caja(o.tam[0] * 1.01, 0.012, 0.03, 0xd8c39a); cinta.position.y = o.tam[1] / 2 - 0.004; m.add(cinta); } }
          this.escena.add(m); this.objMesh.set(o.id, m);
        }
        m.position.set(...o.pos); m.rotation.y = o.yaw || 0;
      }
      for (const [id, m] of this.objMesh) if (!vivos.has(id)) { this.escena.remove(m); this.objMesh.delete(id); }
    }

    /* ---------- escenas ---------- */
    escBanda() {
      const p = this.proc; this.banda(p.banda); p.sensores.forEach(s => this.sensor(p.banda, s.s, s.id));
      this.piloto([1.75, 0, -0.45], [["H_Fin", COL.ambar], ["H_Marcha", COL.verde]].reverse());
      const motor = cil(0.07, 0.07, 0.18, COL.acento); motor.rotation.x = Math.PI / 2; motor.position.set(1.42, 0.55, -0.27); this.escena.add(motor);
      this.etiqueta("M_Banda", [1.42, 0.72, -0.3], "salida"); this.etiqueta("H_Marcha / H_Fin", [1.75, 0.85, -0.45], "salida");
      Object.assign(this.orbita, { theta: -0.3, phi: 1.0, r: 3.6, objetivo: new (T().Vector3)(0.1, 0.55, 0) });
    }
    escTanque() {
      const THREE = T(); const p = this.proc; const R = 0.45, H = 1.2, y0 = 0.5;
      const patas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const l = caja(0.05, y0, 0.05, COL.estructura); l.position.set(a * 0.3, y0 / 2, b * 0.3); this.escena.add(l); return l; });
      const fondo = cil(R, R, 0.04, 0xb8bec6, 40, { metalness: 0.5 }); fondo.position.y = y0; this.escena.add(fondo);
      const vidrio = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8d4de, transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.1 })); vidrio.position.y = y0 + H / 2; this.escena.add(vidrio);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 48), mat(0x9aa3ad, { metalness: 0.6 })); aro.rotation.x = Math.PI / 2; aro.position.y = y0 + H; this.escena.add(aro);
      const liquido = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.01, R - 0.01, 1, 48), new THREE.MeshStandardMaterial({ color: 0x3b82c4, transparent: true, opacity: 0.8, roughness: 0.2 })); this.escena.add(liquido);
      const eje = cil(0.012, 0.012, H + 0.2, 0x7b8490); eje.position.y = y0 + H / 2 + 0.15; this.escena.add(eje);
      const motor = cil(0.08, 0.08, 0.18, COL.acento); motor.position.y = y0 + H + 0.3; this.escena.add(motor);
      const aspas = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = caja(0.32, 0.02, 0.06, 0x7b8490); a.rotation.y = i * Math.PI / 3 * 2; a.position.set(0, 0, 0); a.translateX(0.16); aspas.add(a); } aspas.position.y = y0 + 0.2; this.escena.add(aspas);
      const tubo = (a, b, r) => { const m = cil(r || 0.035, r || 0.035, 1, 0xa7b0ba, 16, { metalness: 0.5 }); entre(m, a, b); this.escena.add(m); return m; };
      tubo([-1.2, y0 + H + 0.12, 0], [-0.2, y0 + H + 0.12, 0]); tubo([-0.2, y0 + H + 0.12, 0], [-0.2, y0 + H - 0.05, 0]);
      tubo([0, y0 - 0.02, 0], [0, 0.25, 0]); tubo([0, 0.25, 0], [1.2, 0.25, 0]);
      const valvula = (pos, tag) => { const v = caja(0.12, 0.1, 0.1, COL.apagado); v.position.set(...pos); this.escena.add(v); this.dinamicos.push(() => v.material.color.setHex(this.salidas && this.salidas[tag] ? COL.verde : COL.apagado)); this.etiqueta(tag, [pos[0], pos[1] + 0.13, pos[2]], "salida"); };
      valvula([-0.75, y0 + H + 0.12, 0], "XV_Entrada"); valvula([0.6, 0.25, 0], "XV_Salida");
      const chorro = cil(0.025, 0.025, 1, 0x3b82c4, 12, { transparent: true, opacity: 0.6 }); this.escena.add(chorro);
      const sensorN = (frac, tag) => { const s = caja(0.06, 0.04, 0.06, COL.apagado); s.position.set(R + 0.03, y0 + H * frac, 0); this.escena.add(s); this.etiqueta(tag, [R + 0.25, y0 + H * frac, 0], "sensor"); this.dinamicos.push(() => s.material.color.setHex(this.entradas && this.entradas[tag] ? COL.verde : COL.apagado)); };
      sensorN(0.1, "LSL"); sensorN(0.85, "LSH");
      this.etiqueta("M_Agitador", [0, y0 + H + 0.5, 0], "salida");
      const nivelEt = this.etiqueta("", [-R - 0.35, y0 + H / 2, 0], "valor");
      const cA = new THREE.Color(0x3b82c4), cB = new THREE.Color(0x16a34a);
      this.dinamicos.push(() => {
        const h = Math.max(0.002, H * p.nivel / 100); liquido.scale.y = h; liquido.position.y = y0 + 0.02 + h / 2;
        liquido.material.color.copy(cA).lerp(cB, p.mezcla); aspas.rotation.y = p.ang; eje.rotation.y = p.ang;
        const abre = this.salidas && this.salidas.XV_Entrada; chorro.visible = !!abre; if (abre) entre(chorro, [-0.2, y0 + H - 0.05, 0], [-0.2, y0 + 0.02 + h, 0]);
        nivelEt.el.textContent = `LT_Nivel ${p.nivel.toFixed(1)} %`;
      });
      Object.assign(this.orbita, { theta: -0.5, phi: 1.18, r: 4.0, objetivo: new THREE.Vector3(0, 1.1, 0) });
    }
    escCelda() {
      const p = this.proc; this.banda(p.P); this.banda(p.L, { patas: true });
      // soporte de la banda superior sobre la inferior (puente)
      this.sensor(p.L, p.pos1, "S_L1", 1); this.sensor(p.L, p.pos2, "S_L2", 1); this.sensor(p.P, p.sFin, "S_P_Fin", 1);
      this.robot6(p.R1, "R1"); this.robot6(p.R2, "R2");
      const z = p.P.punto(p.sPlace); const zona = new (T().Mesh)(new (T().RingGeometry)(0.22, 0.28, 40), new (T().MeshBasicMaterial)({ color: 0xf59e0b, transparent: true, opacity: 0.35, side: T().DoubleSide })); zona.rotation.x = -Math.PI / 2; zona.position.set(z[0], 0.01, z[2]); this.escena.add(zona);
      this.etiqueta("Banda superior (L)", p.L.punto(0.3).map((v, i) => i === 1 ? v + 0.25 : v), "banda");
      this.etiqueta("Banda inferior (P)", p.P.punto(1.85).map((v, i) => i === 1 ? v + 0.2 : v), "banda");
      this.etiqueta(`Huelgo entre bandas: ${(p.huelgo * 100).toFixed(0)} cm`, [0.0, 0.7, 0.62], "valor");
      Object.assign(this.orbita, { theta: -0.42, phi: 0.92, r: 3.1, objetivo: new (T().Vector3)(0, 0.62, 0.1) });
    }
    escPaletizado() {
      const THREE = T(); const p = this.proc; this.banda(p.E); this.banda(p.T); this.sensor(p.E, p.sPick, "S_Pick"); this.sensor(p.T, p.sPallet, "S_Pallet_Pos", -1);
      // estructura del pórtico
      const H = 1.55, x1 = -0.8, x2 = 1.0, zz = 0.75;
      for (const x of [x1, x2]) for (const z of [-zz, zz]) { const c = caja(0.07, H, 0.07, COL.acento); c.position.set(x, H / 2, z); this.escena.add(c); }
      for (const z of [-zz, zz]) { const r = caja(x2 - x1 + 0.07, 0.08, 0.08, COL.acento); r.position.set((x1 + x2) / 2, H, z); this.escena.add(r); }
      const puente = caja(0.1, 0.08, 2 * zz, 0xd0d5db, { metalness: 0.4 }), carro = caja(0.16, 0.12, 0.16, 0x3a4150), col = caja(0.06, 1, 0.06, 0xb8bec6, { metalness: 0.5 }), ventosa = cil(0.07, 0.09, 0.03, 0x2f3640);
      [puente, carro, col, ventosa].forEach(m => this.escena.add(m));
      this.etiqueta("Pórtico XYZ", [x2, H + 0.18, -zz], "robot");
      this.dinamicos.push(() => { const [x, y, z] = p.G.p; puente.position.set(x, H + 0.06, 0); carro.position.set(x, H + 0.0, z); col.scale.y = Math.max(0.05, H - y); col.position.set(x, (H + y) / 2, z); ventosa.position.set(x, y + 0.015, z); });
      const posEt = this.etiqueta("", () => [p.G.p[0], p.G.p[1] - 0.05, p.G.p[2] + 0.25], "valor");
      this.dinamicos.push(() => { posEt.el.textContent = `G_Pos = ${this.salidas ? this.salidas.G_Pos : 0}`; });
      Object.assign(this.orbita, { theta: -0.6, phi: 1.0, r: 4.7, objetivo: new THREE.Vector3(-0.2, 0.75, 0) });
    }
    escDelta() {
      const THREE = T(); const p = this.proc, D = p.D; this.banda(p.C1); this.banda(p.C2); this.sensor(p.C1, p.sProd, "S_Prod", -1); this.sensor(p.C2, p.sBand, "S_Bandeja", 1);
      // marco
      const Hm = D.base[1] + 0.12; for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) { const c = caja(0.06, Hm, 0.06, COL.estructura, { metalness: 0.4 }); c.position.set(x, Hm / 2, z); this.escena.add(c); }
      for (const z of [-0.6, 0.6]) { const v = caja(1.56, 0.06, 0.06, COL.estructura); v.position.set(0, Hm, z); this.escena.add(v); }
      const placa = cil(0.3, 0.3, 0.05, 0xd0d5db, 6, { metalness: 0.4 }); placa.position.set(D.base[0], D.base[1] + 0.06, D.base[2]); this.escena.add(placa);
      const v1 = caja(0.08, 0.06, 1.2, COL.estructura); v1.position.set(0, Hm, 0); this.escena.add(v1);
      const sup = [0, 1, 2].map(() => { const m = cil(0.022, 0.022, 1, COL.acento); this.escena.add(m); return m; });
      const motores = [0, 1, 2].map(() => { const m = cil(0.05, 0.05, 0.12, 0x3a4150); m.rotation.z = Math.PI / 2; this.escena.add(m); return m; });
      const inf = [0, 1, 2].map(() => [0, 1].map(() => { const m = cil(0.007, 0.007, 1, 0x9aa3ad, 8, { metalness: 0.6 }); this.escena.add(m); return m; }));
      const plat = cil(0.065, 0.065, 0.025, 0x3a4150); this.escena.add(plat); const vent = cil(0.012, 0.016, 0.04, 0x1f2937); this.escena.add(vent);
      this.etiqueta("Robot delta", [D.base[0] + 0.35, D.base[1] + 0.15, D.base[2]], "robot");
      this.dinamicos.push(() => {
        const b = D.brazos();
        b.forEach((a, k) => {
          entre(sup[k], a.F, a.J); motores[k].position.set(...a.F); motores[k].rotation.set(0, Math.atan2(-(a.F[2] - D.base[2]), a.F[0] - D.base[0]) + Math.PI / 2, Math.PI / 2);
          const fi = Math.PI / 2 + k * 2 * Math.PI / 3; const tg = [-Math.sin(fi) * 0.025, 0, Math.cos(fi) * 0.025];
          inf[k].forEach((rod, j) => { const sgn = j ? 1 : -1; entre(rod, [a.J[0] + sgn * tg[0], a.J[1], a.J[2] + sgn * tg[2]], [a.E[0] + sgn * tg[0], a.E[1], a.E[2] + sgn * tg[2]]); });
        });
        plat.position.set(D.p[0], D.p[1] + 0.03, D.p[2]); vent.position.set(D.p[0], D.p[1] + 0.005, D.p[2]);
      });
      Object.assign(this.orbita, { theta: -0.75, phi: 1.0, r: 3.0, objetivo: new THREE.Vector3(0, 1.0, 0) });
    }
    escEstrella() {
      const THREE = T(); const p = this.proc;
      // motor
      const carcasa = cil(0.22, 0.22, 0.5, 0x2f5d84, 32, { metalness: 0.3 }); carcasa.rotation.z = Math.PI / 2; carcasa.position.set(0.5, 0.42, 0); this.escena.add(carcasa);
      for (let i = 0; i < 10; i++) { const f = caja(0.46, 0.015, 0.03, 0x2f5d84); const a = i / 10 * Math.PI * 2; f.position.set(0.5, 0.42 + Math.sin(a) * 0.225, Math.cos(a) * 0.225); f.rotation.x = -a; this.escena.add(f); }
      const pata = caja(0.42, 0.18, 0.36, 0x2f5d84); pata.position.set(0.5, 0.11, 0); this.escena.add(pata);
      const caja_b = caja(0.16, 0.1, 0.16, 0x2f5d84); caja_b.position.set(0.5, 0.68, 0); this.escena.add(caja_b);
      const ejeM = cil(0.03, 0.03, 0.32, 0xb8bec6, 16, { metalness: 0.7 }); ejeM.rotation.z = Math.PI / 2; ejeM.position.set(0.88, 0.42, 0); this.escena.add(ejeM);
      const disco = new THREE.Group(); const aro = cil(0.16, 0.16, 0.04, 0xd9772b, 6); aro.rotation.z = Math.PI / 2; disco.add(aro); const marca = caja(0.05, 0.3, 0.04, 0xffffff); marca.position.x = 0.0; disco.add(marca); disco.position.set(1.06, 0.42, 0); this.escena.add(disco);
      // tablero de contactores
      const tablero = caja(1.2, 0.9, 0.06, 0xe5e7eb); tablero.position.set(-0.8, 0.95, -0.35); this.escena.add(tablero);
      const riel = caja(1.0, 0.035, 0.02, 0x9aa3ad, { metalness: 0.6 }); riel.position.set(-0.8, 1.0, -0.31); this.escena.add(riel);
      const nombres = [["KM_Linea", "KM1 Línea"], ["KM_Estrella", "KM2 Estrella"], ["KM_Triangulo", "KM3 Triángulo"]];
      nombres.forEach(([tag, txt], i) => {
        const x = -1.15 + i * 0.35; const cuerpo = caja(0.2, 0.26, 0.14, 0xf3f4f6); cuerpo.position.set(x, 1.0, -0.25); this.escena.add(cuerpo);
        const testigo = caja(0.06, 0.04, 0.02, COL.apagado); testigo.position.set(x, 1.06, -0.175); this.escena.add(testigo);
        this.etiqueta(txt, [x, 1.25, -0.25], "salida");
        this.dinamicos.push(() => { const c = p.contactos && p.contactos[tag]; testigo.material.color.setHex(c ? COL.verde : COL.apagado); cuerpo.position.z = c ? -0.255 : -0.25; });
      });
      const amp = this.etiqueta("", [-0.8, 0.62, -0.25], "valor grande");
      this.dinamicos.push(() => { disco.rotation.x = p.ang; ejeM.rotation.x = p.ang; amp.el.innerHTML = `Corriente ≈ ${p.I.toFixed(1)} A · pico ${p.estadisticas.picoA.toFixed(1)} A<br>Velocidad ${(p.w * 100).toFixed(0)} % · ${({ parado: "detenido", estrella: "en estrella", triangulo: "en triángulo" })[p.modo]}`; });
      this.etiqueta("Motor trifásico", [0.5, 0.85, 0], "robot");
      Object.assign(this.orbita, { theta: -0.15, phi: 1.2, r: 3.0, objetivo: new THREE.Vector3(-0.1, 0.7, -0.1) });
    }

    dibujar(entradas, salidas) {
      if (!this.escena) return; this.entradas = entradas; this.salidas = salidas;
      if (this.proc.m) this.objetos();
      for (const f of this.dinamicos) f();
      const o = this.orbita; this.camara.position.set(o.objetivo.x + o.r * Math.sin(o.phi) * Math.sin(o.theta), o.objetivo.y + o.r * Math.cos(o.phi), o.objetivo.z + o.r * Math.sin(o.phi) * Math.cos(o.theta)); this.camara.lookAt(o.objetivo);
      this.renderer.render(this.escena, this.camara);
      const w = this.c.clientWidth, h = this.c.clientHeight; const v = new (T().Vector3)();
      for (const e of this.listaEtiquetas) { v.set(...e.pos()).project(this.camara); const vis = v.z < 1; e.el.style.display = vis ? "" : "none"; e.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`; }
    }
  }
  G.Escena = Escena;
})(window);
