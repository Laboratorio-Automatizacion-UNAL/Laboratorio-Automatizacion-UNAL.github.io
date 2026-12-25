/*
 * LAB AUTO · Tema claro/oscuro compartido por el sitio y el simulador.
 * Se carga en <head> para aplicar el tema guardado antes de pintar la página.
 */
(function () {
  "use strict";
  var CLAVE = "labauto-tema", raiz = document.documentElement;
  function leer() { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } }
  raiz.setAttribute("data-tema", leer() === "oscuro" ? "oscuro" : "claro");

  function etiquetas() {
    var oscuro = raiz.getAttribute("data-tema") === "oscuro";
    document.querySelectorAll("[data-tema-texto]").forEach(function (el) { el.textContent = oscuro ? "Modo claro" : "Modo oscuro"; });
    document.querySelectorAll("[data-tema-alternar]").forEach(function (el) { el.setAttribute("aria-pressed", oscuro ? "true" : "false"); });
  }
  var TEMA = window.LABTEMA = {
    actual: function () { return raiz.getAttribute("data-tema"); },
    poner: function (t) {
      raiz.setAttribute("data-tema", t);
      try { localStorage.setItem(CLAVE, t); } catch (e) { /* sin almacenamiento: el tema dura hasta recargar */ }
      etiquetas();
      document.dispatchEvent(new CustomEvent("labauto-tema", { detail: t }));
      window.dispatchEvent(new Event("resize"));
    },
    alternar: function () { TEMA.poner(TEMA.actual() === "oscuro" ? "claro" : "oscuro"); }
  };

  document.addEventListener("DOMContentLoaded", function () {
    etiquetas();
    document.querySelectorAll("[data-tema-alternar]").forEach(function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); TEMA.alternar(); }); });
    // Menú desplegable del sitio
    var boton = document.querySelector(".menu-boton"), nav = document.getElementById("navegacion");
    if (!boton || !nav) return;
    function abrir(si) { nav.classList.toggle("abierta", si); boton.setAttribute("aria-expanded", si ? "true" : "false"); }
    boton.addEventListener("click", function (ev) { ev.stopPropagation(); abrir(!nav.classList.contains("abierta")); });
    nav.addEventListener("click", function (ev) { if (ev.target.closest("a")) abrir(false); });
    document.addEventListener("click", function (ev) { if (!nav.contains(ev.target)) abrir(false); });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && nav.classList.contains("abierta")) { abrir(false); boton.focus(); } });
  });
})();
