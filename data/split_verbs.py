import argparse
import json
import math
from pathlib import Path

QUESTIONS_PER_VERB = 72


def extract_items(data):
    """Obtiene la lista principal de preguntas/registros desde el JSON."""
    if isinstance(data, list):
        return data, None
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, list):
                return value, key
    raise ValueError("El JSON no contiene una lista en la raíz ni en sus claves principales.")


def split_json(input_path: Path, output_dir: Path, verbs_per_split: int, wrap_key: str | None):
    if verbs_per_split <= 0:
        raise ValueError("La cantidad de verbos por split (-n) debe ser mayor que 0.")

    with input_path.open("r", encoding="utf-8") as f:
        data = json.load(f)

    items, detected_key = extract_items(data)
    key_to_use = wrap_key or detected_key

    total_questions = len(items)
    exact_verbs = total_questions / QUESTIONS_PER_VERB
    full_verbs = total_questions // QUESTIONS_PER_VERB
    remainder_questions = total_questions % QUESTIONS_PER_VERB

    # Mostrar al comienzo el cálculo de verbos posibles según total_preguntas / 72
    print(f"Total de preguntas: {total_questions}")
    print(f"Preguntas por verbo: {QUESTIONS_PER_VERB}")
    if remainder_questions == 0:
        print(f"Verbos posibles ({total_questions} / {QUESTIONS_PER_VERB}): {full_verbs}")
    else:
        print(
            f"Verbos posibles ({total_questions} / {QUESTIONS_PER_VERB}): "
            f"{exact_verbs:.2f} ({full_verbs} completos + {remainder_questions} preguntas sobrantes)"
        )
    print("-" * 50)

    questions_per_chunk = verbs_per_split * QUESTIONS_PER_VERB
    total_chunks = math.ceil(total_questions / questions_per_chunk) if total_questions > 0 else 0

    output_dir.mkdir(parents=True, exist_ok=True)
    stem = input_path.stem

    for idx in range(total_chunks):
        start = idx * questions_per_chunk
        end = start + questions_per_chunk
        batch_items = items[start:end]
        verbs_in_chunk = len(batch_items) / QUESTIONS_PER_VERB

        payload = {key_to_use: batch_items} if key_to_use else batch_items
        out_file = output_dir / f"{stem}_part_{idx + 1:02d}_of_{total_chunks:02d}.json"

        with out_file.open("w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

        print(
            f"Generado: {out_file} -> {len(batch_items)} preguntas "
            f"({verbs_in_chunk:g} verbos)"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Divide un JSON de preguntas en bloques de N verbos (72 preguntas por verbo)."
    )
    parser.add_argument("input_json", type=Path, help="Ruta al archivo JSON original")
    parser.add_argument(
        "-n",
        type=int,
        default=2,
        help="Cantidad de verbos por archivo split (por defecto: 2 -> 144 preguntas)",
    )
    parser.add_argument(
        "-o",
        "--output-dir",
        type=Path,
        default=Path("splits"),
        help="Carpeta de salida (por defecto: splits)",
    )
    args = parser.parse_args()

    split_json(args.input_json, args.output_dir, args.n, None)

