# English Voice Practice

Aplicación web hecha con **HTML, CSS y JavaScript** para practicar *listening* y *speaking* en inglés. Puedes escuchar frases o preguntas, responder usando el micrófono y recibir una evaluación de tu pronunciación/transcripción. También incluye un creador de ejercicios JSON con Gemini.

## Funcionalidades

- Reproduce el texto en inglés con síntesis de voz (TTS), varias voces disponibles en el navegador y tres velocidades: 0.75x, 0.95x y 1.2x.
- Oculta inicialmente el texto para que puedas escuchar antes de leerlo; puedes mostrarlo cuando quieras.
- Usa el reconocimiento de voz del navegador para transcribir tus respuestas y evaluarlas.
- Evalúa frases y respuestas esperadas localmente. Las preguntas abiertas pueden evaluarse con Gemini.
- Permite cargar ejercicios desde los ejemplos del proyecto, archivos `.json` o datasets guardados en el navegador.
- Genera, previsualiza, edita, guarda y exporta datasets con el creador JSON integrado.
- Incluye ejercicios de vocabulario visual con imágenes incrustadas.

## Requisitos

- Un navegador moderno con soporte para síntesis y reconocimiento de voz (Web Speech API). La disponibilidad de voces y reconocimiento puede variar según el navegador y el sistema operativo.
- Permiso para usar el micrófono.
- Una clave de API de Gemini solo si vas a generar JSON con IA o practicar preguntas abiertas.

> La clave de Gemini se guarda en el almacenamiento local del navegador y se usa desde el cliente. No la incluyas en archivos del repositorio ni uses una clave personal en dispositivos compartidos.

## Ejecutar localmente

No se requiere instalación de dependencias ni proceso de compilación. Desde la carpeta del proyecto, inicia un servidor estático:

```bash
python -m http.server 8000
```

Abre [http://localhost:8000](http://localhost:8000) en el navegador. El uso de `localhost` permite solicitar el acceso al micrófono en un contexto local seguro.

## Cómo practicar

1. Abre la pestaña **Practice** y elige una fuente: **Server**, **Saved** o **File**.
2. Selecciona o carga un dataset JSON y ajusta la voz y la velocidad.
3. Pulsa **Next Item** para escuchar un ejercicio. Intenta comprenderlo sin mostrar el texto.
4. Pulsa **Speak** y responde en inglés. Revisa la transcripción, la calificación y la retroalimentación; usa **Repeat** para volver a escuchar.

Para usar el creador, abre **AI JSON Creator**, selecciona un tipo de estructura, escribe un nombre y un tema o instrucciones, y pulsa **Generate JSON with Gemini**. Puedes revisar y editar el resultado antes de guardarlo en el navegador o exportarlo como archivo.

## Tipos de JSON compatibles

Cada archivo debe ser un **array JSON en la raíz** (`[...]`), no un objeto contenedor como `{ "items": [...] }`. Usa una estructura consistente por archivo.

### 1. Preguntas con respuestas esperadas (`qa_closed`)

La aplicación compara la respuesta hablada con las variantes indicadas. No necesita Gemini para evaluar estos ejercicios.

```json
[
  {
    "question": "How do you say 'No lo sé' in English?",
    "answers": ["I don't know", "I do not know"]
  },
  {
    "question": "What is the past tense of 'go'?",
    "answers": ["went", "I went"]
  }
]
```

Cada elemento requiere `question` (texto del ejercicio) y `answers` (array de respuestas válidas). También se admite `answer` como respuesta individual.

### 2. Frases para repetir (`phrases`)

Útil para practicar pronunciación, fluidez y *shadowing*. El objetivo es repetir la frase escuchada.

```json
[
  { "phrase": "Could you speak a little more slowly, please?" },
  { "phrase": "I am looking forward to hearing from you." }
]
```

Cada elemento requiere `phrase`.

### 3. Preguntas abiertas (`qa_open`)

Para conversación libre. No incluyas `answer` ni `answers`; Gemini evalúa la respuesta transcrita. Se necesita configurar una clave de Gemini.

```json
[
  { "question": "What do you usually do on weekends?" },
  { "question": "Why are you learning English?" }
]
```

### 4. Vocabulario con imágenes (`image_vocab`)

Muestra una imagen para que nombres el objeto en inglés. `image` debe contener una imagen codificada en Base64 (se recomienda un Data URI); la respuesta puede ser `answer` o `answers`.

```json
[
  {
    "image": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjAgMTIwIj48Y2lyY2xlIGN4PSI2MCIgY3k9IjYwIiByPSI0MCIgZmlsbD0iI2VmNDQ0NCIvPjwvc3ZnPg==",
    "answer": "red circle"
  }
]
```

### Reglas para los datasets

- Guarda el contenido como UTF-8 y usa la extensión `.json`.
- La raíz debe ser un array JSON válido y no vacío.
- No mezcles tipos de ejercicio en un mismo archivo; la app identifica el formato por las claves de cada elemento (`image`, `phrase` o `question`).
- En vocabulario visual, usa un Data URI Base64, por ejemplo `data:image/png;base64,...` o `data:image/svg+xml;base64,...`.

## Datasets incluidos

En `data/` encontrarás ejemplos de preguntas y respuestas, frases, vocabulario de cocina con imágenes y ejercicios de verbos. También puedes abrir `english_practice.json` desde la opción **File**.

La guía detallada de uso y formatos está en [`english-voice-practice-guide.html`](./english-voice-practice-guide.html), y las instrucciones para generar datasets con una IA están en [`english-voice-practice-json-skill.md`](./english-voice-practice-json-skill.md).

## Tecnologías

- HTML5
- CSS3
- JavaScript
- Web Speech API (TTS y reconocimiento de voz)
- Gemini API (opcional, para generación y evaluación de preguntas abiertas)
