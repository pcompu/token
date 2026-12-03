// Nivel A — La máquina te imita.
// Un modelo de n-gramas (trigramas → bigramas → palabras frecuentes) que se entrena
// en vivo con el texto que escribe la persona y apuesta cuál será su próxima palabra.

import { estado, guardarEstado, registrar, dice, termino, seg, esc, barraSuperior } from "./comun.js";

const COMUNES = ["de", "la", "que", "el", "en", "y", "a", "los", "me", "mi", "un", "una", "se", "con", "por", "para", "no", "las", "es", "lo", "muy", "fue", "al", "del", "y"];

const TEMAS = [
  "cómo fue tu día de ayer",
  "qué harías un sábado perfecto",
  "tu comida favorita y cómo se prepara",
  "qué harías si ganaras un viaje a cualquier lugar",
  "cómo es tu barrio",
];

function normalizar(p) {
  return p.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function separar(texto) {
  const re = /[\p{L}\p{N}]+/gu;
  const palabras = [];
  let m;
  while ((m = re.exec(texto)) !== null) palabras.push({ cruda: m[0], fin: m.index + m[0].length });
  // La última palabra está "terminada" solo si después hay otro carácter.
  const terminadas = palabras.filter((p) => p.fin < texto.length);
  return terminadas.map((p) => p.cruda);
}

// Cuenta qué palabra vino después de cada contexto.
function contar(palabras) {
  const tri = new Map(), bi = new Map(), uni = new Map();
  const sumar = (mapa, clave, sig, i) => {
    if (!mapa.has(clave)) mapa.set(clave, new Map());
    const m = mapa.get(clave);
    const v = m.get(sig) || { n: 0, ultimo: -1 };
    v.n += 1; v.ultimo = i;
    m.set(sig, v);
  };
  palabras.forEach((p, i) => {
    const u = uni.get(p) || { n: 0, ultimo: -1 };
    u.n += 1; u.ultimo = i; uni.set(p, u);
    if (i >= 1) sumar(bi, palabras[i - 1], p, i);
    if (i >= 2) sumar(tri, palabras[i - 2] + " " + palabras[i - 1], p, i);
  });
  return { tri, bi, uni };
}

function mejor(m) {
  let top = null;
  for (const [pal, v] of m) {
    if (!top || v.n > top.v.n || (v.n === top.v.n && v.ultimo > top.v.ultimo)) top = { pal, v };
  }
  return top;
}

// Predice la palabra número palabras.length a partir de las anteriores.
function predecir(palabras) {
  const { tri, bi, uni } = contar(palabras);
  const n = palabras.length;
  if (n >= 2) {
    const ctx = palabras[n - 2] + " " + palabras[n - 1];
    if (tri.has(ctx)) {
      const t = mejor(tri.get(ctx));
      return { pal: t.pal, fuente: "tri", ctx: [palabras[n - 2], palabras[n - 1]], conteos: tri.get(ctx) };
    }
  }
  if (n >= 1 && bi.has(palabras[n - 1])) {
    const t = mejor(bi.get(palabras[n - 1]));
    return { pal: t.pal, fuente: "bi", ctx: [palabras[n - 1]], conteos: bi.get(palabras[n - 1]) };
  }
  const u = mejor(uni);
  if (u && u.v.n >= 2) return { pal: u.pal, fuente: "uni", ctx: [], conteos: null };
  // Sin datos propios: palabras frecuentes del castellano, evitando repetir la anterior.
  const ultima = palabras[n - 1];
  const pal = COMUNES.find((c) => c !== ultima) || "de";
  return { pal, fuente: "comunes", ctx: [], conteos: null };
}

export function iniciar(app, volver) {
  const META = seg(25, 40);
  const tema = TEMAS[Math.floor(Math.random() * TEMAS.length)];

  intro();

  function intro() {
    app.innerHTML = `
      ${barraSuperior("Nivel A · La máquina te imita")}
      <h2>La máquina te imita</h2>
      ${dice(`
        <p>${seg(
          "Vas a escribir un texto. Antes de cada palabra, yo voy a intentar adivinar cuál vas a escribir.",
          "Vas a escribir un texto sobre lo que quieras. Antes de cada palabra, yo hago una apuesta secreta: intento adivinar cuál vas a escribir."
        )}</p>
        <p>Si acierto, sumo un punto yo. Si fallo, sumás vos. No te muestro mi apuesta hasta que terminás la palabra.</p>
        <p>Una idea para empezar: <strong>${esc(tema)}</strong>. Escribí al menos <strong>${META} palabras</strong>.</p>
      `)}
      <div class="acciones"><button id="jugar">Empezar a escribir</button></div>`;
    app.querySelector("#jugar").addEventListener("click", juego);
  }

  function juego() {
    let palabras = [];        // normalizadas
    let crudas = [];          // como las escribió la persona
    let registros = [];       // { pred, fuente, acierto }
    let apuesta = predecir([]);

    app.innerHTML = `
      ${barraSuperior("Nivel A · La máquina te imita")}
      <div class="marcador">
        <div class="lado token"><div class="num" id="pt-token">0</div><div class="etq">Token adivinó</div></div>
        <div class="lado"><div class="num" id="pt-vos">0</div><div class="etq">Te escapaste</div></div>
      </div>
      <div class="apuesta" id="apuesta"><span class="token-pj chico" aria-hidden="true"></span><span>Ya hice mi apuesta para tu primera palabra. 🔒</span></div>
      <label for="texto" class="chico">Tu texto (${esc(tema)})</label>
      <textarea id="texto" placeholder="Empezá a escribir acá…" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>
      <div class="progreso"><div id="barra" style="width:0%"></div></div>
      <div class="chico" id="cuenta">0 de ${META} palabras</div>
      <div class="puntitos" id="puntitos" aria-hidden="true"></div>
      <div class="acciones"><button id="terminar" disabled>Ver resultado</button></div>`;

    const ta = app.querySelector("#texto");
    const cajaApuesta = app.querySelector("#apuesta");
    ta.focus();

    ta.addEventListener("input", () => {
      const nuevas = separar(ta.value);
      const norm = nuevas.map(normalizar);

      // Si se borró texto, recortamos y volvemos a apostar.
      let comun = 0;
      while (comun < palabras.length && comun < norm.length && palabras[comun] === norm[comun]) comun++;
      if (comun < palabras.length) {
        palabras = palabras.slice(0, comun);
        crudas = crudas.slice(0, comun);
        registros = registros.slice(0, comun);
        apuesta = predecir(palabras);
        mostrarApuesta(null);
      }

      for (let i = palabras.length; i < norm.length; i++) {
        const acierto = apuesta.pal === norm[i];
        registros.push({ ...apuesta, acierto, real: nuevas[i] });
        palabras.push(norm[i]);
        crudas.push(nuevas[i]);
        mostrarApuesta(registros[registros.length - 1]);
        apuesta = predecir(palabras);
      }
      actualizar();
    });

    function mostrarApuesta(r) {
      if (!r) {
        cajaApuesta.className = "apuesta";
        cajaApuesta.innerHTML = `<span class="token-pj chico" aria-hidden="true"></span><span>Ya hice mi nueva apuesta. 🔒</span>`;
        return;
      }
      cajaApuesta.className = "apuesta fade-in " + (r.acierto ? "acierto" : "fallo");
      cajaApuesta.innerHTML = r.acierto
        ? `<span class="token-pj chico" aria-hidden="true"></span><span>Aposté <span class="sobre">${esc(r.pal)}</span> ¡y acerté! Ya tengo la próxima apuesta. 🔒</span>`
        : `<span class="token-pj chico" aria-hidden="true"></span><span>Aposté <span class="sobre">${esc(r.pal)}</span> y escribiste «${esc(r.real)}». Ya tengo la próxima apuesta. 🔒</span>`;
    }

    function actualizar() {
      const aciertos = registros.filter((r) => r.acierto).length;
      app.querySelector("#pt-token").textContent = aciertos;
      app.querySelector("#pt-vos").textContent = registros.length - aciertos;
      app.querySelector("#barra").style.width = Math.min(100, (registros.length / META) * 100) + "%";
      app.querySelector("#cuenta").textContent = `${registros.length} de ${META} palabras`;
      app.querySelector("#puntitos").innerHTML = registros.map((r) => `<span class="${r.acierto ? "si" : ""}"></span>`).join("");
      app.querySelector("#terminar").disabled = registros.length < META;
    }

    app.querySelector("#terminar").addEventListener("click", () => {
      resultado({ palabras, crudas, registros });
    });
  }

  function resultado(partida) {
    const { registros } = partida;
    const total = registros.length;
    const aciertos = registros.filter((r) => r.acierto).length;
    const porcentaje = Math.round((aciertos / total) * 100);

    const frec = new Map();
    registros.filter((r) => r.acierto).forEach((r) => frec.set(r.pal, (frec.get(r.pal) || 0) + 1));
    const topAdiv = [...frec.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    let comentario;
    if (porcentaje >= 30) comentario = "Sos bastante predecible… para mí. No te preocupes: casi todo el mundo lo es.";
    else if (porcentaje >= 15) comentario = "Te adiviné una buena parte. Las palabras que más se repiten son las más fáciles.";
    else comentario = "¡Te me escapaste bastante! Igual, con más texto te iba a ir conociendo mejor.";

    estado.resultados.A = { total, aciertos, porcentaje };
    guardarEstado();
    registrar("fin_nivel", { nivel: "A", total, aciertos, porcentaje });

    app.innerHTML = `
      ${barraSuperior("Nivel A · Resultado")}
      <div class="fade-in">
        <div class="marcador">
          <div class="lado token"><div class="num">${aciertos}</div><div class="etq">Token adivinó</div></div>
          <div class="lado"><div class="num">${total - aciertos}</div><div class="etq">Te escapaste</div></div>
        </div>
        <h2>Te adiviné ${porcentaje}% de las palabras.</h2>
        ${dice(`<p>${comentario}</p>${topAdiv.length ? `<p>Las que más te adiviné: ${topAdiv.map(([p]) => `<span class="chip top">${esc(p)}</span>`).join(" ")}</p>` : ""}`)}
        <div class="acciones">
          <button id="que-paso">¿Qué acaba de pasar?</button>
          <button class="secundario" id="otra">Jugar de nuevo</button>
        </div>
      </div>`;
    app.querySelector("#que-paso").addEventListener("click", () => explicacion(partida));
    app.querySelector("#otra").addEventListener("click", () => juego());
  }

  function explicacion(partida) {
    const { palabras, crudas, registros } = partida;
    const N = palabras.length;

    // Un ejemplo concreto de la partida: un acierto que salió de los conteos.
    // Preferimos un acierto con muchos casos contados y más de una opción, para que se vea la elección.
    const riqueza = (r) => {
      const vals = [...r.conteos.values()];
      return vals.reduce((s, v) => s + v.n, 0) + (vals.length > 1 ? 100 : 0) + (r.acierto ? 1000 : 0);
    };
    const candidatos = registros.filter((r) => r.fuente === "tri" || r.fuente === "bi");
    const ejemplo = candidatos.sort((a, b) => riqueza(b) - riqueza(a))[0];
    let htmlEjemplo = "";
    if (ejemplo) {
      const filas = [...ejemplo.conteos.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 5)
        .map(([p, v], i) => `<span class="chip${i === 0 ? " top" : ""}">${esc(p)} ×${v.n}</span>`).join("");
      htmlEjemplo = `
        <div class="paso fade-in">
          <div class="num-paso">Un ejemplo de tu partida</div>
          <p>Justo antes tenías escrito «<strong>${esc(ejemplo.ctx.join(" "))}</strong>». Busqué en tu texto las veces anteriores en que escribiste eso y miré qué vino después:</p>
          <p>${filas}</p>
          <p>Aposté por la más frecuente: <span class="chip top">${esc(ejemplo.pal)}</span>. Y escribiste «${esc(ejemplo.real)}». ${ejemplo.acierto ? "¡Acerté!" : "Esta vez fallé."}</p>
        </div>`;
    }

    // Tabla de conteos: las palabras más usadas como contexto.
    const { bi } = contar(palabras);
    const contextos = [...bi.entries()]
      .map(([ctx, m]) => ({ ctx, total: [...m.values()].reduce((s, v) => s + v.n, 0), sig: [...m.entries()].sort((a, b) => b[1].n - a[1].n) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
    const tabla = contextos.map((c) => `<tr><td><span class="chip">${esc(c.ctx)}</span></td><td>${c.sig.slice(0, 5).map(([p, v], i) => `<span class="chip${i === 0 ? " top" : ""}">${esc(p)} ×${v.n}</span>`).join("")}</td></tr>`).join("");

    const texto = crudas.map((c, i) => `<span class="pal${registros[i].acierto ? " adivinada" : ""}">${esc(c)}</span>`).join(" ");

    // Escala: si tus palabras ocuparan 1 mm…
    const tokensLLM = 15e12; // del orden de los textos usados para entrenar modelos grandes (por ejemplo, Llama 3)
    const km = (tokensLLM / Math.max(N, 1)) / 1e6;
    const comparaciones = [
      { km: 384400, txt: "la distancia de la Tierra a la Luna" },
      { km: 40075, txt: "una vuelta al mundo" },
      { km: 500, txt: "ir de Montevideo a Salto" },
    ];
    const comp = comparaciones.find((c) => km >= c.km * 0.5) || comparaciones[comparaciones.length - 1];
    const veces = km / comp.km;
    const vecesTxt = veces >= 1.5 ? `unas ${Math.round(veces)} veces ${comp.txt}` : `más o menos ${comp.txt}`;

    app.innerHTML = `
      ${barraSuperior("Nivel A · ¿Qué acaba de pasar?")}
      <h2>¿Qué acaba de pasar?</h2>
      ${dice(`<p>No leo mentes. Tampoco entiendo lo que escribiste. Lo que hago es buscar ${termino("patrones", "patrón")}: contar qué palabra suele venir después de otras.</p>`)}

      <div class="paso">
        <div class="num-paso">Paso 1 · Miro el ${termino("contexto")}</div>
        <p>Antes de cada palabra miro las <strong>dos últimas</strong> que escribiste. Ese pedazo de texto anterior se llama ${termino("contexto")}.</p>
      </div>
      <div class="paso">
        <div class="num-paso">Paso 2 · Busco y cuento</div>
        <p>Busco en todo lo que ya escribiste las veces en que apareció ese mismo contexto, y cuento qué palabra vino después en cada caso. Si no lo encuentro, pruebo solo con la última palabra. Y si tampoco, apuesto por una palabra muy común, como «de» o «que».</p>
      </div>
      <div class="paso">
        <div class="num-paso">Paso 3 · Apuesto por la más frecuente</div>
        <p>Elijo la palabra que más veces vino después. Es una forma simple de ${termino("predecir")}.</p>
      </div>
      ${htmlEjemplo}

      <h3 style="margin-top:28px">Lo que aprendí de vos</h3>
      <p class="muted">Esta es mi tabla de conteos: después de cada palabra (izquierda), qué escribiste a continuación y cuántas veces.</p>
      <table class="tabla-conteos"><thead><tr><th>Después de…</th><th>escribiste</th></tr></thead><tbody>${tabla}</tbody></table>

      <h3>Tu texto, con mis aciertos</h3>
      <div class="texto-marcado">${texto}</div>

      <h3 style="margin-top:28px">Esto ya es un ${termino("modelo de lenguaje")}</h3>
      <p>Lo que usé se llama modelo de ${termino("n-gramas", "n-grama")}: aprende contando secuencias de palabras. Mi ${termino("entrenamiento")} fue leer tus ${N} palabras. Ese texto fue mi ${termino("corpus")}.</p>
      <p>Un ${termino("LLM")} como los de ChatGPT o Gemini hace la misma tarea de base: <strong>predecir lo que viene</strong>. Pero aprendió de muchísimo más texto.</p>
      <div class="paso">
        <div class="num-paso">Una comparación de tamaño</div>
        <p>Si tus ${N} palabras ocuparan <strong>1 milímetro</strong>, los textos con los que se entrena un LLM grande (unos 15 billones de ${termino("tokens", "tokens")}) ocuparían unos <strong>${Math.round(km).toLocaleString("es-UY")} km</strong>: ${vecesTxt}.</p>
      </div>
      <p>Y hay otra diferencia importante: un LLM no usa una tabla de conteos como la mía. Usa una red neuronal que aprende patrones mucho más ricos. Eso lo vamos a ver en los próximos niveles.</p>
      ${dice(`<p>En el próximo nivel cambiamos los roles: <strong>vos vas a ser el modelo de lenguaje</strong>.</p>`)}
      <div class="acciones">
        <button id="siguiente">Ir al nivel B</button>
        <button class="secundario" data-accion="mapa">Volver al mapa</button>
      </div>`;
    app.querySelector("#siguiente").addEventListener("click", () => {
      window.scrollTo(0, 0);
      import("./nivelB.js").then((m) => m.iniciar(app, volver));
    });
  }
}
