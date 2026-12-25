# Sitio web de LAB AUTO

Página de LAB AUTO, el Laboratorio de Automatización de Máquinas de la Universidad Nacional de Colombia, Sede Bogotá. Se publica con GitHub Pages en **https://laboratorio-automatizacion-unal.github.io**.

## Páginas

| Página | Contenido |
| --- | --- |
| `index.html` | Inicio: el laboratorio, áreas de trabajo, guías con imágenes, cursos, proyectos y trabajos de grado, profesores, normas, aviso legal y contacto |
| `teoria.html` | Mecanismos (cadenas abiertas y cerradas, levas, transmisiones), mando de motores monofásicos y trifásicos, servomotores y control de servomecanismos (tiempo, frecuencia, tiempo discreto, espacio de estados, prealimentación, tendencias y consenso distribuido), con figuras interactivas |
| `plc.html` | Programación de PLC: ciclo de scan, IEC 61131-3, ISA-95 e ISA-88, los cinco lenguajes, Ladder, Texto Estructurado, GRAFCET/SFC y su traducción a Ladder |
| `simulador.html` | Simulador educativo de PLC con seis procesos animados en 3D, programables en Ladder, GRAFCET/SFC y Texto Estructurado |

## Estructura

```text
assets/css/estilos.css      estilos del sitio: paleta clara, un solo color de acento (#005E88)
assets/css/simulador.css    estilos del simulador
assets/js/datos.js          DATOS EDITABLES: profesores, equipo de apoyo, proyectos de curso, trabajos de grado
assets/js/main.js           arma las listas del inicio a partir de datos.js
assets/js/tema.js           modo claro/oscuro y menú desplegable, compartido por el sitio y el simulador
assets/js/teoria.js         figuras interactivas, cronogramas y renderizado de Ladder y GRAFCET en las páginas de teoría
assets/js/esquemas.js       esquemas eléctricos de mando y potencia (SVG)
assets/js/sim/nucleo.js     núcleo del PLC simulado: tags, Ladder, Texto Estructurado y GRAFCET
assets/js/sim/procesos.js   modelos físicos de los procesos (bandas, robots, tanque, motor…)
assets/js/sim/ejemplos.js   los seis ejemplos con su programa en los tres lenguajes
assets/js/sim/vistas.js     dibujo de rungs Ladder y GRAFCET en SVG
assets/js/sim/escenas.js    animaciones 3D (three.js)
assets/js/sim/app.js        interfaz del simulador
assets/vendor/              three.js y KaTeX (licencia MIT, con su archivo LICENSE)
assets/img/                 fotos del laboratorio, imágenes de las guías y captura del simulador
.nojekyll                   publica los archivos tal cual, sin procesarlos con Jekyll
```

## Cómo actualizar el contenido

Casi todo lo que cambia con el tiempo está en `assets/js/datos.js`:

- **Agregar un profesor:** copia un bloque `{ nombre, rol, cursos, correo, enlace }` dentro de `profesores`.
- **Agregar un trabajo de grado:** copia el bloque de ejemplo que está comentado dentro de `trabajosDeGrado`. Los trabajos se ordenan solos por año, del más reciente al más antiguo. Mientras la lista esté vacía, la página muestra un aviso para invitar a registrarlos.
- **Agregar un proyecto de curso:** copia un bloque dentro de `proyectosDeCurso`.

Se puede editar desde la web de GitHub (lápiz ✏️ sobre el archivo → *Commit changes*); la página se actualiza en uno o dos minutos.

Para agregar un ejemplo al simulador se añade un objeto a `assets/js/sim/ejemplos.js` y, si es un proceso nuevo, su modelo en `procesos.js` y su escena en `escenas.js`.

## Ver la página en tu computador

`index.html` se abre con doble clic. Las páginas de teoría y el simulador cargan varios scripts, así que conviene servir la carpeta, por ejemplo con `python -m http.server` dentro de ella, y abrir `http://localhost:8000`.

## Modo oscuro

El menú del sitio y el menú **Ver** del simulador tienen la opción de modo oscuro. La elección se guarda en el navegador y se comparte entre el sitio y el simulador (`assets/js/tema.js`). Los colores de cada tema están en las variables CSS de `estilos.css` y `simulador.css`; las figuras SVG se dibujan con los colores del modo claro y el CSS los traduce al oscuro.

## Créditos

Diseño y desarrollo del sitio web, de sus páginas de teoría, del simulador de PLC y de los repositorios de LAB AUTO: **Jorge Nicolás Garzón Acevedo**, estudiante de Ingeniería Mecatrónica y Monitor Becario Asistente Docente de Servomecanismos ([jngarzona@unal.edu.co](mailto:jngarzona@unal.edu.co) · [LinkedIn](https://www.linkedin.com/in/nicolas-garz%C3%B3n-acevedo/)), con la coordinación del prof. Víctor Hugo Grisales Palacio.

## Aviso legal

El sitio no distribuye software comercial ni licencias; la [guía de software y licencias](https://github.com/Laboratorio-Automatizacion-UNAL/Servomecanismos/blob/main/guias-pac-y-servomecanismos/00-instalacion-software/01-software-y-licencias.md) indica las fuentes oficiales. El simulador es un desarrollo propio con fines educativos y no está afiliado a ningún fabricante. Los nombres de productos y marcas pertenecen a sus titulares.
