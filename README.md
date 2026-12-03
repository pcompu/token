# Token

Un juego web para que estudiantes y docentes entiendan cómo funcionan los modelos de lenguaje (LLM) como ChatGPT o Gemini. Está inspirado en *El juego de la predicción* de El Gato y La Caja.

Se juega en: https://pcompu.github.io/token/

## Recorrido

| Nivel | Nombre | Estado |
| --- | --- | --- |
| A | La máquina te imita (n-gramas en vivo) | Prototipo |
| B | Vos sos el LLM (distribución de probabilidad, tokens) | Prototipo, con datos provisorios |
| C | Subile el contexto (contexto y atención) | Pendiente |
| D | La perilla de la creatividad (temperatura, alucinaciones) | Pendiente |
| E | Pensar en voz alta (chain of thought) | Pendiente |
| F | De modelo a asistente (harness) | Pendiente |

Cada nivel sigue el mismo formato: jugar → resultado → «¿Qué acaba de pasar?».

## Estructura

- `index.html`, `css/`, `js/`: sitio estático, sin dependencias ni compilación.
- `data/nivelB.json`: probabilidades del nivel B.
- `scripts/frases_nivel_b.json`: frases del nivel B (editables).
- `scripts/generar_nivel_b.py`: calcula las probabilidades reales con Ollama.

## Generar los datos del nivel B con Ollama

Con Ollama corriendo y el modelo descargado:

```bash
python3 scripts/generar_nivel_b.py --modelo qwen3.5:4b
```

El script reescribe `data/nivelB.json` con `"provisorio": false`, y la app deja de mostrar el aviso de datos aproximados.

## Probar localmente

```bash
python3 -m http.server 8000
```

Y abrir http://localhost:8000 (abrir `index.html` con doble clic no funciona, porque el navegador bloquea la carga de los datos).

## Datos

Por ahora el juego no guarda nada en un servidor: la edad, si es la primera vez y los resultados quedan solo en la pestaña del navegador (`sessionStorage`) y en la consola (`registrar()` en `js/comun.js`), listos para conectar a un sistema de registro más adelante.
