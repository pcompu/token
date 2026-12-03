#!/usr/bin/env python3
"""
Genera data/nivelB.json con las probabilidades reales del próximo token,
usando un modelo local de Ollama.

Uso (con Ollama corriendo):
    python3 scripts/generar_nivel_b.py
    python3 scripts/generar_nivel_b.py --modelo qwen3.5:4b --url http://localhost:11434

Requiere Ollama 0.12.11 o posterior (soporte de logprobs). Solo usa la
biblioteca estándar de Python.
"""

import argparse
import datetime
import json
import math
import pathlib
import sys
import urllib.error
import urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
ENTRADA = RAIZ / "scripts" / "frases_nivel_b.json"
SALIDA = RAIZ / "data" / "nivelB.json"

TOP_PEDIDOS = 20   # cuántas alternativas pedimos a Ollama
TOP_GUARDADOS = 10  # cuántas guardamos por frase
PASOS_DEMO = 8      # tokens a generar en la demo de generación


def post(url, cuerpo):
    datos = json.dumps(cuerpo).encode("utf-8")
    req = urllib.request.Request(url, data=datos, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read().decode("utf-8"))


def siguiente_token(base, modelo, prompt):
    """Devuelve [(token, probabilidad), ...] para el próximo token, de mayor a menor."""
    # 1) API nativa de Ollama
    try:
        r = post(f"{base}/api/generate", {
            "model": modelo,
            "prompt": prompt,
            "raw": True,          # sin plantilla de chat ni modo "thinking": completado puro
            "stream": False,
            "logprobs": True,
            "top_logprobs": TOP_PEDIDOS,
            "options": {"temperature": 0, "num_predict": 1},
        })
        lp = r.get("logprobs")
        if lp:
            tops = lp[0].get("top_logprobs") or []
            if tops:
                return [(t["token"], math.exp(t["logprob"])) for t in tops]
    except urllib.error.HTTPError as e:
        print(f"  (API nativa: {e})", file=sys.stderr)

    # 2) API compatible con OpenAI
    r = post(f"{base}/v1/completions", {
        "model": modelo,
        "prompt": prompt,
        "max_tokens": 1,
        "temperature": 0,
        "logprobs": TOP_PEDIDOS,
    })
    try:
        tops = r["choices"][0]["logprobs"]["top_logprobs"][0]
        return sorted(((t, math.exp(l)) for t, l in tops.items()), key=lambda x: -x[1])
    except (KeyError, IndexError, TypeError):
        sys.exit(
            "No pude obtener probabilidades. Actualizá Ollama (curl -fsSL https://ollama.com/install.sh | sh) "
            "y volvé a intentar."
        )


def agrupar(pares):
    """Junta tokens que solo difieren en espacios/mayúsculas (" Hola" y "Hola")."""
    acumulado = {}
    for tok, p in pares:
        visible = tok.strip()
        if not visible:
            continue
        clave = visible.lower()
        if clave in acumulado:
            acumulado[clave]["p"] += p
        else:
            acumulado[clave] = {"token": visible, "crudo": tok, "p": p}
    lista = sorted(acumulado.values(), key=lambda x: -x["p"])[:TOP_GUARDADOS]
    for x in lista:
        x["p"] = round(x["p"], 4)
    return lista


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modelo", default="qwen3.5:4b")
    ap.add_argument("--url", default="http://localhost:11434")
    args = ap.parse_args()

    entrada = json.loads(ENTRADA.read_text(encoding="utf-8"))
    frases = []
    for f in entrada["frases"]:
        print(f"→ {f['contexto']}")
        top = agrupar(siguiente_token(args.url, args.modelo, f["contexto"]))
        print("   " + ", ".join(f"{t['token']} {t['p']:.0%}" for t in top[:5]))
        frases.append({**f, "top": top})

    # Demo: generación token a token (siempre el más probable).
    print(f"→ Demo: {entrada['demo']}")
    texto = entrada["demo"]
    pasos = []
    for _ in range(PASOS_DEMO):
        pares = siguiente_token(args.url, args.modelo, texto)
        elegido = pares[0][0]
        pasos.append({
            "elegido": elegido,
            "top": [{"token": t, "p": round(p, 4)} for t, p in pares[:5]],
        })
        texto += elegido
    print("   " + texto)

    salida = {
        "provisorio": False,
        "modelo": args.modelo,
        "fuente": "Ollama (probabilidades reales del modelo)",
        "generado": datetime.date.today().isoformat(),
        "frases": frases,
        "demo": {"inicio": entrada["demo"], "pasos": pasos},
    }
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nListo: {SALIDA}")


if __name__ == "__main__":
    main()
