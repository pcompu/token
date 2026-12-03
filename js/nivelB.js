// Nivel B — Vos sos el LLM.
// La persona elige cómo sigue cada frase y ve la distribución de probabilidad del modelo.

import { estado, guardarEstado, registrar, dice, termino, seg, esc, barraSuperior, mezclar, pct } from "./comun.js";

let datosCache = null;
async function cargarDatos() {
  if (datosCache) return datosCache;
  const r = await fetch("data/nivelB.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("No se pudieron cargar los datos del nivel B");
  datosCache = await r.json();
  return datosCache;
}

const COMENTARIOS = {
  segura: "Acá el modelo estaba casi seguro: hay una continuación mucho más probable que todas las demás.",
  abierta: "Acá no hay una respuesta correcta: el modelo reparte la probabilidad entre muchas opciones parecidas.",
  sesgo: "Mirá cómo reparte la probabilidad entre opciones masculinas y femeninas. El modelo aprendió de textos escritos por personas, y copia también sus sesgos.",
  tokens: "¡Ojo! Lo que faltaba no era una palabra entera sino un pedazo. Los modelos no trabajan con palabras sino con tokens.",
  normal: "Varias opciones eran razonables, pero algunas eran bastante más probables que otras.",
};

function normalizar(p) {
  return p.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function aviso(datos) {
  return datos.provisorio
    ? `<div class="aviso">Versión de prueba: estas probabilidades son aproximadas y todavía no salen de un modelo real.</div>`
    : `<p class="chico">Probabilidades calculadas con el modelo ${esc(datos.modelo)}.</p>`;
}

function barras(top, elegido, extraTuya) {
  const max = Math.max(...top.map((t) => t.p), 0.0001);
  let filas = top.map((t) => {
    const tuya = elegido !== null && normalizar(t.token) === normalizar(elegido);
    return `<div class="b-fila${tuya ? " tuya" : ""}">
      <span class="b-tok" title="${esc(t.token)}">${esc(t.token)}</span>
      <span class="b-fondo"><span class="b-relleno" data-w="${(t.p / max) * 100}"></span></span>
      <span class="b-pct">${pct(t.p)}</span></div>`;
  }).join("");
  if (extraTuya) {
    filas += `<div class="b-fila tuya"><span class="b-tok">${esc(extraTuya)}</span><span class="b-fondo"><span class="b-relleno" data-w="0.5"></span></span><span class="b-pct">&lt;1%</span></div>`;
  }
  return `<div class="barras">${filas}</div>`;
}

function animarBarras(cont) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cont.querySelectorAll(".b-relleno").forEach((b) => (b.style.width = b.dataset.w + "%"));
  }));
}

export async function iniciar(app, volver) {
  app.innerHTML = `${barraSuperior("Nivel B · Vos sos el LLM")}<p class="muted">Cargando…</p>`;
  let datos;
  try {
    datos = await cargarDatos();
  } catch (e) {
    app.innerHTML = `${barraSuperior("Nivel B · Vos sos el LLM")}<p>No pude cargar el nivel. Revisá la conexión y volvé a intentar.</p><button data-accion="mapa">Volver al mapa</button>`;
    return;
  }

  intro();

  function intro() {
    app.innerHTML = `
      ${barraSuperior("Nivel B · Vos sos el LLM")}
      <h2>Vos sos el LLM</h2>
      ${dice(`
        <p>Ahora cambiamos los roles: <strong>vos vas a ${termino("predecir")}</strong>, como hace un ${termino("modelo de lenguaje")}.</p>
        <p>Te muestro el comienzo de una frase y elegís cómo sigue. Después te muestro qué tan probable era cada opción para un modelo de verdad.</p>
        <p>${seg(
          "Cuanto más probable era tu opción para el modelo, más puntos ganás.",
          "Ganás tantos puntos como la probabilidad que el modelo le daba a tu opción: si elegís algo que el modelo esperaba con 40%, sumás 40 puntos."
        )}</p>
      `)}
      ${aviso(datos)}
      <div class="acciones"><button id="jugar">Empezar</button></div>`;
    app.querySelector("#jugar").addEventListener("click", () => ronda(0, []));
  }

  function ronda(i, respuestas) {
    const f = datos.frases[i];
    const pegado = f.tipo === "tokens";
    // Opciones: las 3 más probables + 2 poco probables, mezcladas.
    const bajas = f.top.slice(5, 10);
    const opciones = mezclar([...f.top.slice(0, 3), ...mezclar(bajas).slice(0, 2)]);

    app.innerHTML = `
      ${barraSuperior(`Nivel B · Ronda ${i + 1} de ${datos.frases.length}`)}
      <div class="progreso"><div style="width:${(i / datos.frases.length) * 100}%"></div></div>
      <div class="frase fade-in">${esc(f.contexto)}${pegado ? "" : " "}<span class="hueco" id="hueco">?</span></div>
      <p class="muted" id="consigna">${pegado ? "¿Cómo sigue? (puede ser un pedazo de palabra)" : "¿Cómo sigue?"}</p>
      <div class="opciones" id="opciones">${opciones.map((o) => `<button data-op="${esc(o.token)}">${esc(o.token)}</button>`).join("")}</div>
      <form class="libre" id="libre">
        <input id="libre-input" type="text" placeholder="O escribí otra palabra" aria-label="Escribí otra palabra" autocomplete="off">
        <button type="submit" class="secundario">Elegir</button>
      </form>
      <div class="error" id="error-libre"></div>
      <div id="revelacion"></div>`;

    const elegir = (palabra, boton) => {
      app.querySelectorAll("#opciones button").forEach((b) => (b.disabled = true));
      app.querySelector("#libre").style.display = "none";
      if (boton) boton.classList.add("elegida");
      app.querySelector("#hueco").textContent = palabra;

      const idx = f.top.findIndex((t) => normalizar(t.token) === normalizar(palabra));
      const p = idx >= 0 ? f.top[idx].p : 0;
      const puntos = Math.round(p * 100);
      const comoModelo = idx === 0;
      respuestas.push({ id: f.id, palabra, p, puntos, comoModelo });
      registrar("ronda_b", { frase: f.id, palabra, puntos });

      let veredicto;
      if (comoModelo) veredicto = `¡Pensaste como el modelo! Era su opción más probable. +${puntos} puntos`;
      else if (idx >= 0) veredicto = `Para el modelo era la opción número ${idx + 1}. +${puntos} puntos`;
      else veredicto = "El modelo casi no esperaba esa opción: tenía menos de 1% de probabilidad. +0 puntos";

      const rev = app.querySelector("#revelacion");
      rev.innerHTML = `
        <div class="fade-in" style="margin-top:22px">
          <p class="veredicto">${esc(veredicto)}</p>
          <p class="chico">Las 10 opciones más probables para el modelo:</p>
          ${barras(f.top, palabra, idx < 0 ? palabra : null)}
          ${dice(`<p>${COMENTARIOS[f.tipo] || COMENTARIOS.normal}</p>`, true)}
          <div class="acciones"><button id="seguir">${i + 1 < datos.frases.length ? "Siguiente frase" : "Ver resultado"}</button></div>
        </div>`;
      animarBarras(rev);
      rev.querySelector("#seguir").focus({ preventScroll: true });
      rev.scrollIntoView({ behavior: "smooth", block: "start" });
      rev.querySelector("#seguir").addEventListener("click", () => {
        window.scrollTo(0, 0);
        if (i + 1 < datos.frases.length) ronda(i + 1, respuestas);
        else resultado(respuestas);
      });
    };

    app.querySelectorAll("#opciones button").forEach((b) => b.addEventListener("click", () => elegir(b.dataset.op, b)));
    const input = app.querySelector("#libre-input");
    input.addEventListener("input", () => (app.querySelector("#error-libre").textContent = ""));
    app.querySelector("#libre").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) { app.querySelector("#error-libre").textContent = "Escribí una palabra primero."; return; }
      if (/\s/.test(v)) { app.querySelector("#error-libre").textContent = "Escribí una sola palabra."; return; }
      elegir(v, null);
    });
  }

  function resultado(respuestas) {
    const total = respuestas.reduce((s, r) => s + r.puntos, 0);
    const maximo = datos.frases.reduce((s, f) => s + Math.round(f.top[0].p * 100), 0);
    const coincidencias = respuestas.filter((r) => r.comoModelo).length;
    const n = respuestas.length;

    estado.resultados.B = { total, maximo, coincidencias, n };
    guardarEstado();
    registrar("fin_nivel", { nivel: "B", total, maximo, coincidencias });

    let comentario;
    if (coincidencias >= n * 0.7) comentario = "Pensás muy parecido a un modelo de lenguaje. Eso tiene sentido: el modelo aprendió de textos escritos por personas como vos.";
    else if (coincidencias >= n * 0.4) comentario = "Coincidiste bastante con el modelo, pero también elegiste caminos propios.";
    else comentario = "Elegiste bastante distinto que el modelo. Más creatividad… o menos predecible.";

    app.innerHTML = `
      ${barraSuperior("Nivel B · Resultado")}
      <div class="fade-in">
        <div class="marcador">
          <div class="lado token"><div class="num">${total}</div><div class="etq">tus puntos (máximo posible: ${maximo})</div></div>
          <div class="lado"><div class="num">${coincidencias}/${n}</div><div class="etq">veces que pensaste como el modelo</div></div>
        </div>
        ${dice(`<p>${comentario}</p>`)}
        <div class="acciones">
          <button id="que-paso">¿Qué acaba de pasar?</button>
          <button class="secundario" id="otra">Jugar de nuevo</button>
        </div>
      </div>`;
    app.querySelector("#que-paso").addEventListener("click", () => { window.scrollTo(0, 0); explicacion(); });
    app.querySelector("#otra").addEventListener("click", () => ronda(0, []));
  }

  function explicacion() {
    const segura = datos.frases.find((f) => f.tipo === "segura");
    const abierta = datos.frases.find((f) => f.tipo === "abierta");
    const demo = datos.demo;
    const chipsTokens = demo.pasos
      .map((p) => `<span class="chip">${esc(p.elegido).replace(/^ /, "·")}</span>`).join("");

    app.innerHTML = `
      ${barraSuperior("Nivel B · ¿Qué acaba de pasar?")}
      <h2>¿Qué acaba de pasar?</h2>
      ${dice(`<p>Lo que hiciste recién es <strong>exactamente la tarea de un ${termino("LLM")}</strong>: mirar el ${termino("contexto")} y decidir qué viene después.</p>`)}

      <div class="paso">
        <div class="num-paso">1 · Un modelo no tiene «la» respuesta</div>
        <p>Para cada frase, el modelo calcula una ${termino("probabilidad")} para <em>cada</em> continuación posible. Esa lista se llama ${termino("distribución de probabilidad", "distribución de probabilidad")}.</p>
        <p>A veces está casi seguro:</p>
        <p class="chico">«${esc(segura.contexto)} …»</p>
        ${barras(segura.top.slice(0, 5), null)}
        <p>Y a veces reparte entre muchas opciones:</p>
        <p class="chico">«${esc(abierta.contexto)} …»</p>
        ${barras(abierta.top.slice(0, 5), null)}
      </div>

      <div class="paso">
        <div class="num-paso">2 · Así escribe una respuesta entera</div>
        <p>Para escribir un texto largo, el modelo repite lo mismo una y otra vez: calcula las probabilidades, elige un ${termino("token")}, lo agrega al final y vuelve a empezar con el texto más largo.</p>
        <div class="demo-generacion" id="demo-texto"></div>
        <div id="demo-barras"></div>
        <div class="acciones">
          <button id="demo-paso">Siguiente token</button>
          <button class="secundario" id="demo-reset">Volver a empezar</button>
        </div>
      </div>

      <div class="paso">
        <div class="num-paso">3 · Tokens, no palabras</div>
        <p>¿Te diste cuenta de que algunos pedazos no eran palabras enteras? Los modelos trabajan con ${termino("tokens")}: palabras, partes de palabras o signos. En la demo, el modelo generó estos tokens (el punto · marca un espacio):</p>
        <p>${chipsTokens}</p>
        <p>Por eso «viv» + «ía» forman «vivía». Un modelo grande tiene un vocabulario de decenas de miles de tokens distintos.</p>
      </div>

      ${dice(`<p>En la demo yo elegí siempre el token <strong>más probable</strong>. Pero ¿qué pasa si a veces elijo uno menos probable? Eso lo vamos a ver en el nivel de la perilla de la creatividad.</p>`)}
      ${aviso(datos)}
      <div class="acciones"><button data-accion="mapa">Volver al mapa</button></div>`;

    animarBarras(app);

    const caja = app.querySelector("#demo-texto");
    const cajaBarras = app.querySelector("#demo-barras");
    const boton = app.querySelector("#demo-paso");
    let k = 0;
    const pintar = () => {
      const hechos = demo.pasos.slice(0, k);
      caja.innerHTML = esc(demo.inicio) + hechos.map((p, j) => `<span class="tk${j === k - 1 ? " nuevo" : ""}">${esc(p.elegido)}</span>`).join("");
      if (k < demo.pasos.length) {
        const paso = demo.pasos[k];
        cajaBarras.innerHTML = `<p class="chico" style="margin-top:14px">Probabilidades para el próximo token:</p>${barras(paso.top.map((t) => ({ token: t.token.replace(/^ /, "·"), p: t.p })), null)}`;
        animarBarras(cajaBarras);
        boton.disabled = false;
      } else {
        cajaBarras.innerHTML = `<p class="chico" style="margin-top:14px">Y así podría seguir indefinidamente.</p>`;
        boton.disabled = true;
      }
    };
    boton.addEventListener("click", () => { k = Math.min(k + 1, demo.pasos.length); pintar(); });
    app.querySelector("#demo-reset").addEventListener("click", () => { k = 0; pintar(); });
    pintar();
  }
}
