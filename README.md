# Sitio web de LAB AUTO

Página de LAB AUTO, el Laboratorio de Automatización de Máquinas de la Universidad Nacional de Colombia, Sede Bogotá. Se publica con GitHub Pages en **https://laboratorio-automatizacion-unal.github.io**.

## Estructura

```text
index.html               secciones de la página (laboratorio, áreas, cursos, proyectos, profesores, normas, contacto)
assets/css/estilos.css   estilos: paleta clara, un solo color de acento (#005E88)
assets/js/datos.js       DATOS EDITABLES: profesores, equipo de apoyo, proyectos de curso, trabajos de grado
assets/js/main.js        arma las listas a partir de datos.js (no hace falta tocarlo)
assets/img/              fotos del laboratorio
.nojekyll                publica los archivos tal cual, sin procesarlos con Jekyll
```

## Cómo actualizar el contenido

Casi todo lo que cambia con el tiempo está en `assets/js/datos.js`:

- **Agregar un profesor:** copia un bloque `{ nombre, rol, cursos, correo, enlace }` dentro de `profesores`.
- **Agregar un trabajo de grado:** copia el bloque de ejemplo que está comentado dentro de `trabajosDeGrado`. Los trabajos se ordenan solos por año, del más reciente al más antiguo. Mientras la lista esté vacía, la página muestra un aviso para invitar a registrarlos.
- **Agregar un proyecto de curso:** copia un bloque dentro de `proyectosDeCurso`.

Se puede editar desde la web de GitHub (lápiz ✏️ sobre el archivo → *Commit changes*); la página se actualiza en uno o dos minutos.

## Ver la página en tu computador

Abre `index.html` con doble clic en el navegador. No necesita servidor ni instalación.
