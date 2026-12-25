/*
 * Datos editables del sitio de LAB AUTO.
 * Para agregar un profesor, un proyecto o un trabajo de grado, copia uno de los
 * bloques { ... } de la lista correspondiente, cambia los valores y guarda.
 * Respeta las comillas y las comas entre bloques. No hace falta tocar el HTML.
 */
window.LAB_AUTO = {

  /* ---------- Profesores asociados al laboratorio ---------- */
  profesores: [
    {
      nombre: "Víctor Hugo Grisales Palacio",
      rol: "Coordinador del laboratorio",
      cursos: ["Servomecanismos (2017288)"],
      correo: "vhgrisalesp@unal.edu.co",
      enlace: ""
    },
    {
      nombre: "Eduardo Barrera Gualdrón",
      rol: "Profesor",
      cursos: ["Comunicaciones Industriales y SCADA (2027339)"],
      correo: "ebarrerag@unal.edu.co",
      enlace: ""
    }
  ],

  /* ---------- Equipo de apoyo (monitores, laboratoristas) ---------- */
  apoyo: [
    { nombre: "Jorge Nicolás Garzón Acevedo", rol: "Monitor Becario Asistente Docente de Servomecanismos · diseño y desarrollo del sitio web, el simulador y los repositorios" }
  ],

  /* ---------- Proyectos de curso desarrollados por estudiantes ---------- */
  proyectosDeCurso: [
    {
      titulo: "Mecanismo controlado",
      curso: "Servomecanismos · proyecto académico",
      descripcion: "Dimensionamiento, modelado, control y simulación de un servomecanismo: integración de mecanismo, actuador y lazo de control.",
      imagen: "",
      enlace: "https://github.com/Laboratorio-Automatizacion-UNAL/Servomecanismos/tree/main/01-proyecto-academico"
    },
    {
      titulo: "Formadora de cajas",
      curso: "Servomecanismos · proyecto industrial",
      descripcion: "Secuencia de tres ejes en Ladder con perfiles de movimiento, ejecutada en un PAC emulado y validada contra su gemelo digital en NX MCD.",
      imagen: "",
      enlace: "https://github.com/Laboratorio-Automatizacion-UNAL/Servomecanismos/tree/main/02-proyecto-industrial"
    },
    {
      titulo: "Máquina etiquetadora",
      curso: "Servomecanismos · material complementario",
      descripcion: "PAC CompactLogix físico, tres servomotores Kinetix y gemelo digital coordinados. Proyecto abierto para quien quiera profundizar.",
      imagen: "",
      enlace: "https://github.com/Laboratorio-Automatizacion-UNAL/Servomecanismos/tree/main/03-proyecto-maquina-etiquetadora"
    },
    {
      titulo: "Proyecto integrador PLC – robot – SCADA",
      curso: "Comunicaciones Industriales y SCADA",
      descripcion: "Solución que reutiliza la base PLC, robot ABB y tablero Node-RED, y le añade un componente IIoT o una aplicación inteligente.",
      imagen: "",
      enlace: "https://github.com/Laboratorio-Automatizacion-UNAL/Comunicaciones-Industriales-y-SCADA/tree/main/proyecto-final"
    }
  ],

  /* ---------- Trabajos de grado ----------
   * Ejemplo de un bloque. Cópialo dentro de los corchetes de trabajosDeGrado,
   * sin los asteriscos del inicio de cada línea:
   *
   * {
   *   titulo: "Título del trabajo de grado",
   *   autores: ["Nombre Apellido"],
   *   director: "Nombre del director",
   *   programa: "Ingeniería Mecatrónica",
   *   modalidad: "Trabajo de grado",   // o "Tesis de maestría", "Pasantía"...
   *   anio: 2027,
   *   estado: "En curso",              // o "Finalizado"
   *   resumen: "Una o dos líneas sobre el problema y el resultado.",
   *   enlace: ""                       // repositorio, documento o video
   * }
   */
  trabajosDeGrado: [
  ]
};
