// LAB AUTO · arma las listas del sitio a partir de assets/js/datos.js
(function () {
  "use strict";
  var datos = window.LAB_AUTO || {};

  function el(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }
  function enlace(href, texto, clase) {
    var a = el("a", clase, texto);
    a.href = href;
    return a;
  }
  function iniciales(nombre) {
    var p = nombre.split(/\s+/).filter(Boolean);
    var ap = p.length >= 4 ? p[2] : (p[1] || "");
    return ((p[0] || "")[0] + (ap[0] || "")).toUpperCase();
  }

  // Proyectos de curso
  var cajaProyectos = document.getElementById("lista-proyectos");
  (datos.proyectosDeCurso || []).forEach(function (p) {
    var t = el("article", "tarjeta");
    if (p.imagen) {
      var fig = el("div", "tarjeta__imagen");
      var img = el("img");
      img.src = p.imagen; img.alt = p.titulo; img.loading = "lazy";
      fig.appendChild(img); t.appendChild(fig);
    }
    t.appendChild(el("p", "etiqueta", p.curso));
    t.appendChild(el("h3", "", p.titulo));
    t.appendChild(el("p", "", p.descripcion));
    if (p.enlace) t.appendChild(enlace(p.enlace, "Ver proyecto →", "enlace"));
    cajaProyectos.appendChild(t);
  });

  // Trabajos de grado
  var cajaTrabajos = document.getElementById("lista-trabajos");
  var trabajos = (datos.trabajosDeGrado || []).slice().sort(function (a, b) { return (b.anio || 0) - (a.anio || 0); });
  if (!trabajos.length) {
    var v = el("div", "vacio");
    v.appendChild(el("strong", "", "Aún no hay trabajos de grado registrados."));
    v.appendChild(document.createTextNode("Si desarrollaste o estás desarrollando tu trabajo de grado en el laboratorio, escribe a la coordinación para que aparezca aquí."));
    cajaTrabajos.appendChild(v);
  }
  trabajos.forEach(function (w) {
    var t = el("article", "trabajo");
    var h = el("h4");
    if (w.enlace) h.appendChild(enlace(w.enlace, w.titulo)); else h.textContent = w.titulo;
    t.appendChild(h);
    var fin = /finaliz/i.test(w.estado || "");
    t.appendChild(el("span", "trabajo__estado" + (fin ? " trabajo__estado--finalizado" : ""), (w.estado || "") + (w.anio ? " · " + w.anio : "")));
    var meta = [(w.autores || []).join(", "), w.director ? "Director: " + w.director : "", w.programa, w.modalidad].filter(Boolean).join(" · ");
    t.appendChild(el("p", "trabajo__meta", meta));
    if (w.resumen) t.appendChild(el("p", "trabajo__resumen", w.resumen));
    cajaTrabajos.appendChild(t);
  });

  // Profesores
  var cajaProf = document.getElementById("lista-profesores");
  (datos.profesores || []).forEach(function (p) {
    var t = el("article", "tarjeta persona" + (/coordinador/i.test(p.rol) ? " persona--coordinador" : ""));
    t.appendChild(el("div", "persona__iniciales", iniciales(p.nombre)));
    var c = el("div");
    c.appendChild(el("h3", "", p.nombre));
    c.appendChild(el("p", "persona__rol", p.rol));
    if (p.cursos && p.cursos.length) {
      var ul = el("ul", "persona__cursos");
      p.cursos.forEach(function (x) { ul.appendChild(el("li", "", x)); });
      c.appendChild(ul);
    }
    if (p.correo) c.appendChild(enlace("mailto:" + p.correo, p.correo));
    if (p.enlace) { c.appendChild(el("br")); c.appendChild(enlace(p.enlace, "Perfil →")); }
    t.appendChild(c);
    cajaProf.appendChild(t);
  });

  // Equipo de apoyo
  var cajaApoyo = document.getElementById("lista-apoyo");
  (datos.apoyo || []).forEach(function (a) {
    var li = el("li");
    li.appendChild(el("strong", "", a.nombre));
    li.appendChild(document.createTextNode(" · " + a.rol));
    cajaApoyo.appendChild(li);
  });

  // Menú en pantallas pequeñas
  var boton = document.querySelector(".menu-boton");
  var nav = document.getElementById("navegacion");
  boton.addEventListener("click", function () {
    var abierto = nav.classList.toggle("abierta");
    boton.setAttribute("aria-expanded", abierto ? "true" : "false");
  });
  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { nav.classList.remove("abierta"); boton.setAttribute("aria-expanded", "false"); }
  });
})();
