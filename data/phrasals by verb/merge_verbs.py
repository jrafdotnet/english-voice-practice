import argparse
import json
from pathlib import Path


def extract_array_and_key(data):
    """Extrae la lista de un JSON (directa o dentro de una clave) y devuelve (lista, clave)."""
    if isinstance(data, list):
        return data, None
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, list):
                return value, key
    raise ValueError("El archivo JSON no contiene un array ni en la raíz ni en sus claves.")


def merge_json_arrays(input_dir: Path, output_file: Path, pattern: str, dedup_key: str | None):
    files = sorted(input_dir.glob(pattern))
    if not files:
        raise FileNotFoundError(
            f"No se encontraron archivos en '{input_dir}' con el patrón '{pattern}'."
        )

    merged_items = []
    wrapper_key = None
    seen = set()

    for file_path in files:
        with file_path.open("r", encoding="utf-8") as f:
            data = json.load(f)

        items, detected_key = extract_array_and_key(data)
        if wrapper_key is None and detected_key is not None:
            wrapper_key = detected_key

        for item in items:
            if dedup_key and isinstance(item, dict) and dedup_key in item:
                marker = json.dumps(item[dedup_key], ensure_ascii=False, sort_keys=True)
                if marker in seen:
                    continue
                seen.add(marker)
            merged_items.append(item)

        print(f"Leído: {file_path.name} ({len(items)} elementos)")

    payload = {wrapper_key: merged_items} if wrapper_key else merged_items
    output_file.parent.mkdir(parents=True, exist_ok=True)

    with output_file.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"\nMerge completado -> {output_file} (total: {len(merged_items)} elementos)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Une varios archivos JSON con arrays en un solo archivo.")
    parser.add_argument(
        "input_dir",
        type=Path,
        nargs="?",
        default=Path("splits"),
        help="Carpeta donde están los JSON divididos (por defecto: splits)",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("merged_verbs.json"),
        help="Ruta del archivo JSON resultante (por defecto: merged_verbs.json)",
    )
    parser.add_argument(
        "-p",
        "--pattern",
        type=str,
        default="*.json",
        help="Patrón de archivos a unir (por defecto: *.json)",
    )
    parser.add_argument(
        "--dedup-key",
        type=str,
        default=None,
        help="Campo opcional para evitar duplicados (ej. 'id' o 'phrase')",
    )

    args = parser.parse_args()
    merge_json_arrays(args.input_dir, args.output, args.pattern, args.dedup_key)

