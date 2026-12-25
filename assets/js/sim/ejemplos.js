/*
 * LAB AUTO · Simulador educativo de PLC
 * Ejemplos: cada uno trae su proceso y el mismo control escrito en
 * Ladder (LD), Texto Estructurado (ST) y GRAFCET (SFC).
 */
(function (G) {
  "use strict";
  const R = (texto, comentario) => ({ texto, comentario });
  const SELLO = R("[XIC(PB_Marcha),XIC(Sistema)]XIC(PB_Paro)OTE(Sistema);", "Marcha y paro con enclavamiento (autorretención). PB_Paro es NC: vale 1 mientras no se pulse.");

  G.EJEMPLOS = [
    /* ------------------------------------------------------------------ */
    {
      id: "banda", titulo: "1 · Banda transportadora con sensores", proceso: "ProcBanda", nivel: "Básico",
      resumen: "Arranque y paro con enclavamiento, una fotocelda que detiene la banda y un contador de cajas.",
      descripcion: `<p>Una banda lleva cajas desde la entrada hasta el final. Las cajas aparecen según la configuración de la animación. Cuando una caja llega a la fotocelda <code>S2_Salida</code>, la banda se detiene y enciende el piloto ámbar hasta que el operario la retira.</p>
        <p><b>Conceptos:</b> autorretención, contacto NC del pulsador de paro, contador por flanco.</p>
        <p><b>Retos:</b> 1) que la banda no arranque si hay una caja al final; 2) apagar todo si se cuentan 10 cajas; 3) hacer parpadear el piloto ámbar con un temporizador.</p>`,
      tags: [["Sistema", "BOOL", "Memoria: sistema en marcha"]],
      LD: { rungs: [SELLO,
        R("XIC(Sistema)XIO(S2_Salida)OTE(M_Banda);", "La banda corre si el sistema está en marcha y no hay caja al final."),
        R("XIC(Sistema)OTE(H_Marcha);", "Piloto verde de marcha."),
        R("XIC(S2_Salida)OTE(H_Fin);", "Piloto ámbar: caja esperando a ser retirada."),
        R("XIC(S1_Entrada)CTU(Cajas,100,0);", "Cuenta cada caja que entra (el contador detecta el flanco de subida)."),
        R("XIC(PB_Reset)RES(Cajas);", "Reinicia el contador.")] },
      ST: { codigo: `(* Banda transportadora con sensores *)
VAR
  Cajas : CTU;      (* contador IEC: CU, R, PV -> Q, CV *)
END_VAR

Sistema  := (PB_Marcha OR Sistema) AND PB_Paro;   (* autorretención *)
M_Banda  := Sistema AND NOT S2_Salida;
H_Marcha := Sistema;
H_Fin    := S2_Salida;
Cajas(CU := S1_Entrada, R := PB_Reset, PV := 100);
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N M_Banda", "N H_Marcha"] },
          { id: "E2", acciones: ["N H_Marcha", "N H_Fin", "P CajasFin := CajasFin + 1"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro" },
          { de: ["E1"], a: ["E2"], cond: "S2_Salida" },
          { de: ["E2"], a: ["E1"], cond: "NOT S2_Salida" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E2"], a: ["E0"], cond: "NOT PB_Paro" }],
        tags: [["CajasFin", "INT", "Cajas que llegaron al final"]] },
      prueba: { segundos: 60, ok: p => p.estadisticas.retiradas >= 6 }
    },
    /* ------------------------------------------------------------------ */
    {
      id: "tanque", titulo: "2 · Llenado y mezcla de un tanque", proceso: "ProcTanque", nivel: "Básico",
      resumen: "Secuencia de lotes: llenar hasta el nivel alto, mezclar 5 s y vaciar hasta el nivel bajo.",
      descripcion: `<p>Un proceso por lotes típico de la industria de alimentos y química. El tanque se llena hasta <code>LSH</code>, el agitador mezcla durante 5 s y luego se vacía hasta que <code>LSL</code> deja de detectar líquido. El ciclo se repite mientras no se pulse paro.</p>
        <p><b>Conceptos:</b> secuencia con registro de paso (<code>Paso</code>), temporizador TON, sensores de nivel discretos y analógico.</p>
        <p><b>Retos:</b> 1) usar <code>LT_Nivel</code> en lugar de <code>LSH</code> para parar el llenado al 70 %; 2) agregar consumo continuo en la configuración y mantener el nivel entre 40 y 60 % (control todo o nada con histéresis).</p>`,
      tags: [["Paso", "INT", "Paso actual de la secuencia"]],
      LD: { rungs: [
        R("XIC(PB_Marcha)XIC(PB_Paro)EQU(Paso,0)MOV(1,Paso);", "Paso 0 → 1: arranque del lote."),
        R("EQU(Paso,1)OTE(XV_Entrada);", "Paso 1: llenar."),
        R("EQU(Paso,1)XIC(LSH)MOV(2,Paso);", "Paso 1 → 2: nivel alto alcanzado."),
        R("EQU(Paso,2)OTE(M_Agitador)TON(T_Mezcla,5000,0);", "Paso 2: mezclar durante 5 s."),
        R("EQU(Paso,2)XIC(T_Mezcla.DN)MOV(3,Paso);", "Paso 2 → 3: terminó la mezcla."),
        R("EQU(Paso,3)OTE(XV_Salida);", "Paso 3: vaciar."),
        R("EQU(Paso,3)XIO(LSL)MOV(1,Paso);", "Paso 3 → 1: tanque vacío, nuevo lote."),
        R("XIO(PB_Paro)MOV(0,Paso);", "Paro: vuelve al reposo.")] },
      ST: { codigo: `(* Llenado y mezcla por lotes *)
VAR
  T_Mezcla : TON;
END_VAR

IF NOT PB_Paro THEN Paso := 0; END_IF;

CASE Paso OF
  0: IF PB_Marcha AND PB_Paro THEN Paso := 1; END_IF;   (* reposo *)
  1: IF LSH THEN Paso := 2; END_IF;                     (* llenar *)
  2: IF T_Mezcla.Q THEN Paso := 3; END_IF;              (* mezclar *)
  3: IF NOT LSL THEN Paso := 1; END_IF;                 (* vaciar *)
END_CASE;

T_Mezcla(IN := Paso = 2, PT := T#5s);
XV_Entrada := Paso = 1;
M_Agitador := Paso = 2;
XV_Salida  := Paso = 3;
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N XV_Entrada"] },
          { id: "E2", acciones: ["N M_Agitador"] },
          { id: "E3", acciones: ["N XV_Salida"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro" },
          { de: ["E1"], a: ["E2"], cond: "LSH" },
          { de: ["E2"], a: ["E3"], cond: "E2.T >= T#5s" },
          { de: ["E3"], a: ["E1"], cond: "NOT LSL" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E2"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E3"], a: ["E0"], cond: "NOT PB_Paro" }], tags: [] },
      prueba: { segundos: 120, ok: p => p.estadisticas.lotes >= 3 && !p.falla }
    },
    /* ------------------------------------------------------------------ */
    {
      id: "celda", titulo: "3 · Celda robótica: dos robots y bandas cruzadas", proceso: "ProcCelda", nivel: "Intermedio",
      resumen: "Dos robots de 6 ejes clasifican cajas por color; la banda entre ellos pasa 20 cm por debajo de la otra.",
      descripcion: `<p>Representa una celda como la del laboratorio de robótica de la universidad: dos robots de 6 ejes compactos, una banda larga que trae cajas rojas y azules, y una banda inferior que pasa entre los dos robots, <b>20 cm por debajo</b> de la banda larga. El robot 1 toma las cajas rojas, el robot 2 las azules, y ambos las dejan en la banda inferior.</p>
        <p>El PLC no mueve los ejes: le da a cada robot una orden de ciclo y espera su respuesta. Es el intercambio de señales (<i>handshake</i>) típico entre un PLC y un controlador de robot: <code>Iniciar</code> → <code>Listo</code> cae → <code>Fin</code> → <code>Iniciar</code> cae.</p>
        <p><b>Conceptos:</b> handshake, enclavamiento de zona compartida (si los dos robots entran a la vez a la zona de descarga, la simulación marca colisión), prioridad.</p>
        <p><b>Retos:</b> 1) quita el enclavamiento <code>XIO(R2_Iniciar)</code> y observa la colisión; 2) cuenta por separado cajas rojas y azules.</p>`,
      tags: [["Sistema", "BOOL", "Memoria: sistema en marcha"], ["Pick1", "BOOL", "Caja roja esperando al robot 1"], ["Pick2", "BOOL", "Caja azul esperando al robot 2"]],
      LD: { rungs: [SELLO,
        R("XIC(S_L1)XIC(C1_Rojo)OTE(Pick1);", "Caja roja en la posición del robot 1."),
        R("XIC(S_L2)XIC(C2_Azul)OTE(Pick2);", "Caja azul en la posición del robot 2."),
        R("XIC(Sistema)XIO(Pick1)XIO(Pick2)OTE(M_BandaL);", "La banda superior se detiene mientras haya una caja esperando a un robot."),
        R("XIC(Sistema)OTE(M_BandaP);", "La banda inferior corre siempre que el sistema está en marcha."),
        R("XIC(Sistema)XIC(Pick1)XIC(R1_Listo)XIC(R2_Listo)XIO(R2_Iniciar)OTL(R1_Iniciar);", "Orden al robot 1. Enclavamiento: el robot 2 debe estar en reposo y sin orden."),
        R("XIC(R1_Fin)OTU(R1_Iniciar);", "Handshake: al recibir Fin se retira la orden."),
        R("XIC(Sistema)XIC(Pick2)XIC(R2_Listo)XIC(R1_Listo)XIO(R1_Iniciar)OTL(R2_Iniciar);", "Orden al robot 2, con el mismo enclavamiento."),
        R("XIC(R2_Fin)OTU(R2_Iniciar);", "Handshake del robot 2."),
        R("XIC(S_P_Fin)CTU(Entregadas,9999,0);", "Cuenta las cajas que salen por la banda inferior.")] },
      ST: { codigo: `(* Celda con dos robots y bandas cruzadas *)
VAR
  Entregadas : CTU;
END_VAR

Sistema  := (PB_Marcha OR Sistema) AND PB_Paro;
Pick1    := S_L1 AND C1_Rojo;
Pick2    := S_L2 AND C2_Azul;
M_BandaL := Sistema AND NOT Pick1 AND NOT Pick2;
M_BandaP := Sistema;

(* Handshake con enclavamiento de la zona de descarga compartida *)
IF Sistema AND Pick1 AND R1_Listo AND R2_Listo AND NOT R2_Iniciar THEN
  R1_Iniciar := TRUE;
END_IF;
IF R1_Fin THEN R1_Iniciar := FALSE; END_IF;

IF Sistema AND Pick2 AND R2_Listo AND R1_Listo AND NOT R1_Iniciar THEN
  R2_Iniciar := TRUE;
END_IF;
IF R2_Fin THEN R2_Iniciar := FALSE; END_IF;

Entregadas(CU := S_P_Fin, PV := 9999);
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N M_BandaP", "N M_BandaL [NOT (S_L1 AND C1_Rojo) AND NOT (S_L2 AND C2_Azul)]"] },
          { id: "E10", inicial: true, acciones: [] },
          { id: "E11", acciones: ["N R1_Iniciar"] },
          { id: "E20", inicial: true, acciones: [] },
          { id: "E21", acciones: ["N R2_Iniciar"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E10"], a: ["E11"], cond: "E1.X AND S_L1 AND C1_Rojo AND R1_Listo AND R2_Listo AND E20.X" },
          { de: ["E11"], a: ["E10"], cond: "R1_Fin" },
          { de: ["E20"], a: ["E21"], cond: "E1.X AND S_L2 AND C2_Azul AND R2_Listo AND R1_Listo AND E10.X AND NOT (S_L1 AND C1_Rojo)" },
          { de: ["E21"], a: ["E20"], cond: "R2_Fin" }], tags: [] },
      prueba: { segundos: 120, ok: p => p.estadisticas.entregadas >= 8 && !p.falla }
    },
    /* ------------------------------------------------------------------ */
    {
      id: "paletizado", titulo: "4 · Paletizado con pórtico de tres servoejes", proceso: "ProcPaletizado", nivel: "Intermedio",
      resumen: "Un pórtico XYZ arma estibas de 8 cajas (2 × 2 × 2) y el transportador cambia la estiba llena.",
      descripcion: `<p>Las cajas llegan por una banda hasta un tope. Un pórtico de tres servoejes las toma y las ubica en una estiba de 2 × 2 cajas por capa y dos capas. Cuando la estiba completa 8 cajas, el transportador de rodillos la saca y trae una vacía.</p>
        <p>El PLC indica en qué posición dejar cada caja con <code>G_Pos</code> (1 a 8): así se trabaja con robots y pórticos que tienen trayectorias programadas y reciben un número de posición o de programa.</p>
        <p><b>Conceptos:</b> contador de piezas, registro de posición, cambio de estiba con memoria.</p>
        <p><b>Retos:</b> 1) estibas de 3 capas (12 cajas); 2) un piloto que avise cuando falten 2 cajas para completar.</p>`,
      tags: [["Sistema", "BOOL", "Memoria: sistema en marcha"], ["Cuenta", "INT", "Cajas puestas en la estiba actual"], ["Cambio", "BOOL", "Estiba llena: se está cambiando"]],
      LD: { rungs: [SELLO,
        R("XIC(Sistema)XIO(S_Pick)OTE(M_Entrada);", "La banda de entrada lleva cajas hasta el tope."),
        R("XIC(Sistema)XIC(S_Pick)XIC(S_Pallet_Pos)XIC(G_Listo)XIO(G_Iniciar)XIO(Cambio)LES(Cuenta,8)[ADD(Cuenta,1,G_Pos),OTL(G_Iniciar)];", "Si hay caja, estiba y pórtico libre: indica la posición y da la orden."),
        R("XIC(G_Iniciar)XIC(G_Fin)[ADD(Cuenta,1,Cuenta),OTU(G_Iniciar)];", "Handshake: el pórtico terminó; suma la caja y retira la orden."),
        R("GEQ(Cuenta,8)OTL(Cambio);", "Estiba completa."),
        R("XIC(Cambio)XIO(S_Pallet_Pos)[MOV(0,Cuenta),OTU(Cambio)];", "La estiba llena salió de la posición: reinicia la cuenta."),
        R("XIC(Sistema)[XIC(Cambio),XIO(S_Pallet_Pos)]OTE(M_Pallet);", "El transportador corre para sacar la estiba llena o para traer una vacía.")] },
      ST: { codigo: `(* Paletizado 2 x 2 x 2 con pórtico XYZ *)
Sistema   := (PB_Marcha OR Sistema) AND PB_Paro;
M_Entrada := Sistema AND NOT S_Pick;

IF Sistema AND S_Pick AND S_Pallet_Pos AND G_Listo AND NOT G_Iniciar
   AND NOT Cambio AND Cuenta < 8 THEN
  G_Pos := Cuenta + 1;
  G_Iniciar := TRUE;
END_IF;

IF G_Iniciar AND G_Fin THEN
  Cuenta := Cuenta + 1;
  G_Iniciar := FALSE;
END_IF;

IF Cuenta >= 8 THEN Cambio := TRUE; END_IF;
IF Cambio AND NOT S_Pallet_Pos THEN
  Cuenta := 0;
  Cambio := FALSE;
END_IF;

M_Pallet := Sistema AND (Cambio OR NOT S_Pallet_Pos);
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N M_Entrada [NOT S_Pick]"] },
          { id: "E10", inicial: true, acciones: ["N M_Pallet [E1.X AND NOT S_Pallet_Pos]"] },
          { id: "E11", acciones: ["P G_Pos := Cuenta + 1", "N G_Iniciar"] },
          { id: "E12", acciones: ["P Cuenta := Cuenta + 1"] },
          { id: "E13", acciones: ["N M_Pallet"] },
          { id: "E14", acciones: ["N M_Pallet", "P Cuenta := 0"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E10"], a: ["E11"], cond: "E1.X AND S_Pick AND S_Pallet_Pos AND G_Listo AND Cuenta < 8" },
          { de: ["E11"], a: ["E12"], cond: "G_Fin" },
          { de: ["E12"], a: ["E10"], cond: "Cuenta < 8" },
          { de: ["E12"], a: ["E13"], cond: "Cuenta >= 8" },
          { de: ["E13"], a: ["E14"], cond: "NOT S_Pallet_Pos" },
          { de: ["E14"], a: ["E10"], cond: "S_Pallet_Pos" }],
        tags: [["Cuenta", "INT", "Cajas puestas en la estiba actual"]] },
      prueba: { segundos: 160, ok: p => p.estadisticas.estibas >= 2 && !p.falla }
    },
    /* ------------------------------------------------------------------ */
    {
      id: "delta", titulo: "5 · Robot delta: pick and place entre dos bandas", proceso: "ProcDelta", nivel: "Intermedio",
      resumen: "Un robot delta toma productos de una banda y llena bandejas de 4 en otra banda.",
      descripcion: `<p>Los robots delta (paralelos) son los más rápidos para tomar y ubicar piezas livianas, por ejemplo en empaque de alimentos. Aquí una banda trae productos, el robot los toma en la zona del sensor <code>S_Prod</code> y los deja en bandejas de 4 ranuras que avanzan por la segunda banda.</p>
        <p><b>Conceptos:</b> sincronización de dos bandas, conteo por ranuras, handshake con el robot.</p>
        <p><b>Retos:</b> 1) baja el intervalo de productos en la configuración hasta que se acumulen y propón una solución; 2) bandejas de 6 ranuras.</p>`,
      tags: [["Sistema", "BOOL", "Memoria: sistema en marcha"], ["Ranura", "INT", "Productos puestos en la bandeja actual"], ["Cambio", "BOOL", "Bandeja llena: se está cambiando"]],
      LD: { rungs: [SELLO,
        R("XIC(Sistema)XIO(S_Prod)OTE(M_Productos);", "La banda de productos se detiene con un producto en la zona de toma."),
        R("XIC(Sistema)XIC(S_Prod)XIC(S_Bandeja)XIC(D_Listo)XIO(D_Iniciar)XIO(Cambio)LES(Ranura,4)[ADD(Ranura,1,D_Ranura),OTL(D_Iniciar)];", "Orden al robot con el número de ranura."),
        R("XIC(D_Iniciar)XIC(D_Fin)[ADD(Ranura,1,Ranura),OTU(D_Iniciar)];", "Handshake: el robot terminó."),
        R("GEQ(Ranura,4)OTL(Cambio);", "Bandeja llena."),
        R("XIC(Cambio)XIO(S_Bandeja)[MOV(0,Ranura),OTU(Cambio)];", "La bandeja llena salió: reinicia la cuenta."),
        R("XIC(Sistema)[XIC(Cambio),XIO(S_Bandeja)]OTE(M_Bandejas);", "Avanza la banda de bandejas para sacar la llena o traer una vacía.")] },
      ST: { codigo: `(* Robot delta: pick and place *)
Sistema     := (PB_Marcha OR Sistema) AND PB_Paro;
M_Productos := Sistema AND NOT S_Prod;

IF Sistema AND S_Prod AND S_Bandeja AND D_Listo AND NOT D_Iniciar
   AND NOT Cambio AND Ranura < 4 THEN
  D_Ranura := Ranura + 1;
  D_Iniciar := TRUE;
END_IF;
IF D_Iniciar AND D_Fin THEN
  Ranura := Ranura + 1;
  D_Iniciar := FALSE;
END_IF;

IF Ranura >= 4 THEN Cambio := TRUE; END_IF;
IF Cambio AND NOT S_Bandeja THEN Ranura := 0; Cambio := FALSE; END_IF;
M_Bandejas := Sistema AND (Cambio OR NOT S_Bandeja);
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N M_Productos [NOT S_Prod]"] },
          { id: "E10", inicial: true, acciones: ["N M_Bandejas [E1.X AND NOT S_Bandeja]"] },
          { id: "E11", acciones: ["P D_Ranura := Ranura + 1", "N D_Iniciar"] },
          { id: "E12", acciones: ["P Ranura := Ranura + 1"] },
          { id: "E13", acciones: ["N M_Bandejas"] },
          { id: "E14", acciones: ["N M_Bandejas", "P Ranura := 0"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro" },
          { de: ["E10"], a: ["E11"], cond: "E1.X AND S_Prod AND S_Bandeja AND D_Listo AND Ranura < 4" },
          { de: ["E11"], a: ["E12"], cond: "D_Fin" },
          { de: ["E12"], a: ["E10"], cond: "Ranura < 4" },
          { de: ["E12"], a: ["E13"], cond: "Ranura >= 4" },
          { de: ["E13"], a: ["E14"], cond: "NOT S_Bandeja" },
          { de: ["E14"], a: ["E10"], cond: "S_Bandeja" }],
        tags: [["Ranura", "INT", "Productos puestos en la bandeja actual"]] },
      prueba: { segundos: 90, ok: p => p.estadisticas.bandejas >= 5 && p.estadisticas.perdidos === 0 }
    },
    /* ------------------------------------------------------------------ */
    {
      id: "estrella", titulo: "6 · Arranque estrella-triángulo", proceso: "ProcEstrellaTriangulo", nivel: "Básico",
      resumen: "El arranque clásico de motores trifásicos: estrella 4 s, pausa de transición y triángulo.",
      descripcion: `<p>Al arrancar en estrella, cada devanado recibe la tensión de fase (<i>V</i>/√3), y la corriente y el par de arranque bajan a un tercio de los de un arranque directo en triángulo. Después de unos segundos el PLC abre la estrella y cierra el triángulo.</p>
        <p>Los contactores de estrella y de triángulo <b>nunca</b> pueden estar cerrados a la vez: sería un cortocircuito. En el programa las dos bobinas cambian en el mismo ciclo de escaneo, pero un contactor real tarda unos milisegundos más en abrir que en cerrar, porque el arco debe extinguirse. La simulación modela esos tiempos (cierre ≈ 25 ms, apertura ≈ 45 ms): por eso, además del enclavamiento, se deja una pausa de 100 ms en la transición. El amperímetro de la animación muestra el pico de corriente.</p>
        <p><b>Conceptos:</b> temporizadores en cascada, enclavamiento eléctrico entre contactores, contacto NC del relé térmico.</p>
        <p><b>Retos:</b> 1) quita la pausa <code>T_Pausa</code> y observa la falla; 2) compara el pico de corriente con un arranque directo en triángulo.</p>`,
      tags: [],
      LD: { rungs: [
        R("[XIC(PB_Marcha),XIC(KM_Linea)]XIC(PB_Paro)XIC(F_Termico)OTE(KM_Linea);", "Contactor de línea con autorretención. El térmico (NC) abre el circuito si hay sobrecarga."),
        R("XIC(KM_Linea)TON(T_Estrella,4000,0);", "Tiempo en estrella: 4 s."),
        R("XIC(KM_Linea)XIO(T_Estrella.DN)XIO(KM_Triangulo)OTE(KM_Estrella);", "Estrella, enclavada con el triángulo."),
        R("XIC(T_Estrella.DN)TON(T_Pausa,100,0);", "Pausa de transición de 100 ms."),
        R("XIC(KM_Linea)XIC(T_Pausa.DN)XIO(KM_Estrella)OTE(KM_Triangulo);", "Triángulo, enclavado con la estrella.")] },
      ST: { codigo: `(* Arranque estrella-triángulo *)
VAR
  T_Estrella : TON;
  T_Pausa    : TON;
END_VAR

KM_Linea := (PB_Marcha OR KM_Linea) AND PB_Paro AND F_Termico;
T_Estrella(IN := KM_Linea, PT := T#4s);
T_Pausa(IN := T_Estrella.Q, PT := T#100ms);

KM_Estrella  := KM_Linea AND NOT T_Estrella.Q AND NOT KM_Triangulo;
KM_Triangulo := KM_Linea AND T_Pausa.Q AND NOT KM_Estrella;
` },
      SFC: { pasos: [
          { id: "E0", inicial: true, acciones: [] },
          { id: "E1", acciones: ["N KM_Linea", "N KM_Estrella"] },
          { id: "E2", acciones: ["N KM_Linea"] },
          { id: "E3", acciones: ["N KM_Linea", "N KM_Triangulo"] }],
        transiciones: [
          { de: ["E0"], a: ["E1"], cond: "PB_Marcha AND PB_Paro AND F_Termico" },
          { de: ["E1"], a: ["E2"], cond: "E1.T >= T#4s" },
          { de: ["E2"], a: ["E3"], cond: "E2.T >= T#100ms" },
          { de: ["E1"], a: ["E0"], cond: "NOT PB_Paro OR NOT F_Termico" },
          { de: ["E2"], a: ["E0"], cond: "NOT PB_Paro OR NOT F_Termico" },
          { de: ["E3"], a: ["E0"], cond: "NOT PB_Paro OR NOT F_Termico" }], tags: [] },
      prueba: { segundos: 15, ok: p => p.w > 0.9 && p.modo === "triangulo" && !p.falla && p.estadisticas.picoA < 30 }
    }
  ];

  /* Utilidad compartida: arma la CPU de un ejemplo en un lenguaje */
  G.armarEjemplo = function (ej, lenguaje, proceso, fuente) {
    const cpu = new G.PLC.CPU();
    proceso.entradas.forEach(([n, t, d]) => cpu.tags.definir(n, t, { io: "in", desc: d }));
    proceso.salidas.forEach(([n, t, d]) => cpu.tags.definir(n, t, { io: "out", desc: d }));
    const extra = (ej[lenguaje] && ej[lenguaje].tags) || [];
    [...ej.tags, ...extra].forEach(([n, t, d]) => { if (!cpu.tags.existe(n)) cpu.tags.definir(n, t, { desc: d }); });
    const src = fuente !== undefined ? fuente : (lenguaje === "LD" ? ej.LD.rungs : lenguaje === "ST" ? ej.ST.codigo : ej.SFC);
    cpu.cargar(lenguaje, src);
    return cpu;
  };
  /* Un ciclo de simulación: entradas → escaneo → salidas → física */
  G.cicloSimulacion = function (cpu, proceso, dt, entradasPrevias) {
    const e = entradasPrevias || {};
    for (const k in e) { const t = cpu.tags.tag(k); if (t && t.io === "in") cpu.tags.escribir(k, e[k]); }
    cpu.escanear(dt * 1000);
    const o = {}; for (const t of cpu.tags.lista()) if (t.io === "out") o[t.nombre] = t.valor;
    return proceso.paso(dt, o);
  };
})(typeof window !== "undefined" ? window : globalThis);
