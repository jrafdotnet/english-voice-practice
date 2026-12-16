---
name: english-voice-practice-json-creator
description: Genera datasets JSON válidos y optimizados para la aplicación English Voice Practice (listening & speaking) en cualquiera de sus 4 estructuras soportadas: Q&A cerrado, Frases, Preguntas abiertas (evaluadas por IA) y Vocabulario con imágenes SVG/Base64.
---

# Skill: Generador de Datasets JSON para English Voice Practice

Usa esta skill cuando el usuario solicite crear ejercicios, listas de vocabulario, preguntas o frases en formato JSON compatibles con la aplicación **English Voice Practice**.

## 1. Reglas Generales de Salida
1. El archivo debe ser un **array JSON válido** (`[ ... ]`) no vacío.
2. No envuelvas el contenido en objetos contenedores (como `{"items": [...]}`); la raíz debe ser directamente el array `[...]`.
3. Todas las cadenas de texto en inglés deben ser naturales, gramaticalmente correctas y calibradas al nivel solicitado (CEFR A1–B2, por defecto A1–B2 progresivo si no se especifica).
4. Si generas un archivo descargable, usa extensión `.json` con codificación UTF-8.

---

## 2. Estructuras JSON Soportadas (4 Formatos)

La aplicación normaliza cada objeto del array inspeccionando sus propiedades en el siguiente orden de prioridad: `image` → `phrase` → `question`. Elige **un solo formato consistente** por archivo según la intención del usuario.

### Formato A: Q&A Cerrado (`qa_closed`)
Ideal para conjugaciones verbales, traducciones dirigidas, gramática o preguntas con respuestas esperadas concretas. La app evalúa mediante coincidencia ordenada de palabras (LCS) y expansión automática de contracciones.

* **Claves exactas:**
  * `"question"` *(string, obligatorio)*: Enunciado que el sistema leerá en voz alta (TTS) y mostrará al revelar.
  * `"answers"` *(array de strings, obligatorio)*: Entre 2 y 4 variaciones válidas y naturales en inglés. Incluye formas con y sin contracción si aplica (aunque la app normaliza contracciones comunes, incluir variantes mejora la cobertura).

```json
[
  {
    "question": "Conjugate: Verb: be | Simple Present | 3rd Person Negative (with a complement)",
    "answers": [
      "he is not ready",
      "he isn't ready",
      "she is not here"
    ]
  },
  {
    "question": "How do you ask politely for the bill in a restaurant?",
    "answers": [
      "Could I have the bill, please?",
      "Can I get the check, please?",
      "May I have the bill, please?"
    ]
  }
]
```

### Formato B: Frases para Repetición (`phrases`)
Ideal para shadowing, pronunciación, fluidez, phrasal verbs en contexto y expresiones cotidianas.

* **Claves exactas:**
  * `"phrase"` *(string, obligatorio)*: Oración o expresión completa en inglés que el usuario escuchará y deberá repetir exactamente.

```json
[
  {
    "phrase": "I am looking forward to hearing from you soon."
  },
  {
    "phrase": "We ran out of coffee, so I need to go to the store."
  },
  {
    "phrase": "Could you speak a little more slowly, please?"
  }
]
```

### Formato C: Preguntas Abiertas con Evaluación IA (`qa_open`)
Ideal para práctica conversacional libre. Al no incluir `answers`, la aplicación envía la pregunta y la transcripción del usuario a Gemini para calificar relevancia, orden y naturalidad (0 a 5 estrellas).

* **Claves exactas:**
  * `"question"` *(string, obligatorio)*: Pregunta abierta conversacional en inglés. **No** incluyas `"answer"` ni `"answers"`.

```json
[
  {
    "question": "What do you usually do on weekends to relax?"
  },
  {
    "question": "Tell me about a challenging project you worked on recently."
  },
  {
    "question": "If you could visit any country next year, where would you go and why?"
  }
]
```

### Formato D: Vocabulario Visual (`image_vocab`)
Ideal para asociación visual directa sin audio inicial. Muestra una imagen y oculta la palabra esperada hasta que el usuario responde o pulsa *Show*.

* **Claves exactas:**
  * `"image"` *(string, obligatorio)*: Data URI en Base64 (`data:image/svg+xml;base64,...` o `data:image/png;base64,...`) o cadena Base64 PNG pura.
  * `"answer"` *(string, obligatorio)* o `"answers"` *(array de strings)*: Palabra o frase corta en inglés que describe la imagen.

* **Instrucción para generar imágenes vectoriales limpias:**
  1. Diseña un `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">...</svg>` autocontenido, con formas geométricas claras y alto contraste.
  2. Codifica el SVG en Base64 UTF-8 y antepón el prefijo `data:image/svg+xml;base64,`.

```json
[
  {
    "image": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjAgMTIwIj48Y2lyY2xlIGN4PSI2MCIgY3k9IjYwIiByPSI0MCIgZmlsbD0iI2VmNDQ0NCIvPjwvc3ZnPg==",
    "answer": "red circle"
  }
]
```

---

## 3. Lista de Verificación antes de Entregar
- [ ] ¿La raíz del JSON es un array `[...]` sin claves envolventes?
- [ ] ¿Todos los objetos usan exclusivamente las claves del formato elegido (`question` + `answers`, `phrase`, `question`, o `image` + `answer`)?
- [ ] ¿No hay cadenas vacías (`""`) ni valores `null`?
- [ ] En `image_vocab`, ¿el campo `"image"` contiene un Data URI Base64 válido (`data:image/...;base64,...`) y no una URL externa rota ni código `<svg>` crudo sin codificar?
