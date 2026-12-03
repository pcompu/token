import { estado, guardarEstado, cargarEstado, registrar, dice, termino, seg, esc } from "./comun.js";
import * as nivelA from "./nivelA.js";
import * as nivelB from "./nivelB.js";

const app = document.getElementById("app");

const NIVELES = [
  { id: "A", titulo: "La máquina te imita", sub: "Token intenta adivinar tu próxima palabra.", modulo: nivelA },
  { id: "B", titulo: "Vos sos el LLM", sub: "Ahora predecís vos, como un modelo de lenguaje.", modulo: nivelB },
  { id: "C", titulo: "Subile el contexto", sub: "¿Cuánto texto hay que mirar para predecir bien?" },
  { id: "D", titulo: "La perilla de la creatividad", sub: "Temperatura, sorteo y respuestas inventadas." },
  { id: "E", titulo: "Pensar en voz alta", sub: "Por qué escribir los pasos ayuda a razonar." },
  { id: "F", titulo: "De modelo a asistente", sub: "Las capas que convierten un modelo en ChatGPT o Gemini." },
];

function pantallaInicio() {
  app.innerHTML = `
    <div class="fade-in">
      <span class="token-pj" aria-hidden="true"></span>
      <h1 style="margin-top:18px">Token</h1>
      <p style="font-size:1.2rem">Un juego para entender cómo funcionan los ${termino("modelos de lenguaje", "modelo de lenguaje")} como ChatGPT o Gemini.</p>
      <p class="muted">Hola, soy Token. Soy un programa que intenta ${termino("predecir", "predecir")} lo que viene. Antes de empezar, contame un poco de vos.</p>

      <div class="campo" style="margin-top:28px">
        <label for="edad">¿Cuántos años tenés?</label>
        <input type="number" id="edad" min="6" max="99" inputmode="numeric" value="${estado.edad ?? ""}">
        <div class="error" id="error-edad"></div>
      </div>

      <div class="campo">
        <span class="etiqueta" id="et-primera">¿Es la primera vez que jugás?</span>
        <div class="opciones-si-no" role="group" aria-labelledby="et-primera">
          <button type="button" data-pv="si" class="${estado.primeraVez === true ? "elegido" : ""}">Sí</button>
          <button type="button" data-pv="no" class="${estado.primeraVez === false ? "elegido" : ""}">No</button>
        </div>
        <div class="error" id="error-pv"></div>
      </div>

      <div class="acciones"><button id="empezar">Empezar</button></div>
      <p class="chico" style="margin-top:28px">No pedimos tu nombre. La edad sirve para adaptar el juego.</p>
    </div>`;

  let pv = estado.primeraVez;
  app.querySelectorAll("[data-pv]").forEach((b) =>
    b.addEventListener("click", () => {
      pv = b.dataset.pv === "si";
      app.querySelectorAll("[data-pv]").forEach((x) => x.classList.toggle("elegido", x === b));
      app.querySelector("#error-pv").textContent = "";
    })
  );
  const inputEdad = app.querySelector("#edad");
  inputEdad.addEventListener("input", () => (app.querySelector("#error-edad").textContent = ""));

  app.querySelector("#empezar").addEventListener("click", () => {
    const edad = parseInt(inputEdad.value, 10);
    let ok = true;
    if (!Number.isFinite(edad) || edad < 6 || edad > 99) {
      app.querySelector("#error-edad").textContent = "Escribí una edad entre 6 y 99.";
      ok = false;
    }
    if (pv === null || pv === undefined) {
      app.querySelector("#error-pv").textContent = "Elegí una opción.";
      ok = false;
    }
    if (!ok) return;
    estado.edad = edad;
    estado.primeraVez = pv;
    guardarEstado();
    registrar("inicio");
    pantallaMapa();
  });
}

function pantallaMapa() {
  const tarjetas = NIVELES.map((n) => {
    const hecho = estado.resultados[n.id];
    const disponible = Boolean(n.modulo);
    return `<button class="nivel-card${disponible ? "" : " bloqueado"}" data-nivel="${n.id}" ${disponible ? "" : "disabled aria-disabled=\"true\""}>
      <span class="letra">${n.id}</span>
      <span><span class="titulo">${esc(n.titulo)}</span><br><span class="sub">${esc(n.sub)}</span></span>
      <span class="estado">${!disponible ? "Próximamente" : hecho ? "✓ Jugado" : ""}</span>
    </button>`;
  }).join("");

  app.innerHTML = `
    <div class="barra-superior"><span>Token</span><button class="link" id="cambiar">Cambiar mis datos</button></div>
    ${dice(`<p>${seg(
      "Vamos a jugar por niveles. En cada uno primero jugás y después te cuento qué pasó.",
      "El recorrido tiene seis niveles. En cada uno primero jugás y después te cuento qué acaba de pasar. Empezá por el A: va de lo más simple a lo más parecido a ChatGPT."
    )}</p>`)}
    <div class="niveles">${tarjetas}</div>`;

  app.querySelector("#cambiar").addEventListener("click", pantallaInicio);
  app.querySelectorAll("[data-nivel]").forEach((b) =>
    b.addEventListener("click", () => {
      const n = NIVELES.find((x) => x.id === b.dataset.nivel);
      if (!n.modulo) return;
      registrar("abrir_nivel", { nivel: n.id });
      window.scrollTo(0, 0);
      n.modulo.iniciar(app, () => { window.scrollTo(0, 0); pantallaMapa(); });
    })
  );
}

// Botones "Volver al mapa" dentro de los niveles.
app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-accion='mapa']");
  if (b) { window.scrollTo(0, 0); pantallaMapa(); }
});

cargarEstado();
if (estado.edad && estado.primeraVez !== null) pantallaMapa();
else pantallaInicio();
