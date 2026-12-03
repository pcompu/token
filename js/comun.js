// Utilidades compartidas por todas las pantallas.

export const estado = {
  edad: null,
  primeraVez: null,
  resultados: {},
};

const CLAVE = "token-juego-v1";

export function guardarEstado() {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch (e) { /* almacenamiento no disponible: seguimos en memoria */ }
}

export function cargarEstado() {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    if (crudo) Object.assign(estado, JSON.parse(crudo));
  } catch (e) { /* nada */ }
}

// Gancho para registrar datos más adelante (por ahora solo consola).
export function registrar(evento, datos = {}) {
  const fila = { evento, edad: estado.edad, primeraVez: estado.primeraVez, ...datos, t: new Date().toISOString() };
  console.log("[token]", fila);
}

// ¿Lectura simple? Para menores de 13 años usamos frases más cortas.
export function simple() {
  return estado.edad !== null && estado.edad < 13;
}
export function seg(textoSimple, textoNormal) {
  return simple() ? textoSimple : textoNormal;
}

export function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Glosario de términos técnicos clave.
export const GLOSARIO = {
  "modelo de lenguaje": "Un programa que aprendió, a partir de muchísimos textos, a predecir qué palabra (o pedazo de palabra) viene después.",
  "LLM": "Sigla en inglés de «modelo de lenguaje grande» (Large Language Model). ChatGPT, Gemini y Claude funcionan con uno.",
  "token": "El pedacito de texto con el que trabaja un modelo. Puede ser una palabra entera, una parte de una palabra o un signo.",
  "tokens": "Los pedacitos de texto con los que trabaja un modelo. Pueden ser palabras enteras, partes de palabras o signos.",
  "predecir": "Adivinar qué viene después a partir de lo que ya pasó.",
  "contexto": "El texto anterior que el modelo mira para decidir qué viene después.",
  "corpus": "El conjunto de textos con el que se entrena un modelo.",
  "entrenamiento": "El proceso en el que un modelo aprende patrones a partir de un corpus de textos.",
  "n-grama": "Una secuencia de n palabras seguidas. Un modelo de n-gramas cuenta qué palabra suele venir después de cada secuencia.",
  "probabilidad": "Un número entre 0% y 100% que indica qué tan esperable es que algo pase.",
  "distribución de probabilidad": "La lista de todas las opciones posibles, cada una con su probabilidad. Entre todas suman 100%.",
  "patrón": "Algo que se repite y que permite anticipar lo que viene.",
};

export function termino(palabra, clave) {
  const k = clave || palabra;
  const def = GLOSARIO[k] || "";
  return `<span class="termino" tabindex="0">${esc(palabra)}<span class="def" role="tooltip">${esc(def)}</span></span>`;
}

export function dice(html, chico = false) {
  return `<div class="dice fade-in"><span class="token-pj${chico ? " chico" : ""}" aria-hidden="true"></span><div class="globo">${html}</div></div>`;
}

export function barraSuperior(titulo) {
  return `<div class="barra-superior"><span>${esc(titulo)}</span><button class="link" data-accion="mapa">Volver al mapa</button></div>`;
}

export function mezclar(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pct(p) {
  if (p >= 0.1) return `${Math.round(p * 100)}%`;
  if (p >= 0.01) return `${(p * 100).toFixed(1)}%`;
  return "<1%";
}
