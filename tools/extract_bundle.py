#!/usr/bin/env python3
"""Extract readable sources from a "dc-runtime" single-file HTML bundle.

Both design sources in this repo ship as the same bundle format:

  prototype/Fleet Control.html              — fleet behavior authority
  design/configurator/Agent Configurator…   — visual language authority

A bundle carries two oversized JSON lines:

  * a **manifest** — object mapping resource UUIDs to gzip+base64 payloads
    (the dc-runtime loader, React, ReactDOM, and woff2 font subsets)
  * a **template** — JSON-encoded string holding the page markup (custom DSL:
    <x-dc>, <sc-for>, <sc-if>, {{ bindings }}) plus a <script data-dc-script>
    block with the application logic

Their line numbers differ per bundle (375/387 in the prototype, 381/393 in the
configurator), so they are *detected* rather than hardcoded.

Outputs (overwritten on each run):
  <outdir>/template.html   full decoded page template
  <outdir>/app.dc.js       the dc-script application logic
  <fontdir>/*.woff2        with --fonts: decoded font subsets, named
                           <family>-<weight>-<subset>.woff2 from the
                           @font-face rules that reference them
  <fontdir>/fonts.css      with --fonts: the bundle's @font-face rules with
                           UUID urls rewritten to the decoded filenames and
                           every unicode-range preserved

Usage:
  python3 tools/extract_bundle.py prototype/Fleet\\ Control.html prototype/extracted
  python3 tools/extract_bundle.py design/configurator/Agent\\ Configurator\\ \\(standalone\\).html \\
      design/configurator/extracted --fonts apps/web/public/fonts
"""

from __future__ import annotations

import argparse
import base64
import gzip
import json
import pathlib
import re
import sys

# Bundle lines are enormous; anything shorter cannot be the manifest/template.
MIN_PAYLOAD_CHARS = 2000


def find_payloads(lines: list[str]) -> tuple[dict, str]:
    """Return (manifest, template) by scanning for the two oversized JSON lines."""
    manifest: dict | None = None
    template: str | None = None
    for line in lines:
        if len(line) < MIN_PAYLOAD_CHARS:
            continue
        try:
            value = json.loads(line.strip())
        except (ValueError, TypeError):
            continue
        if isinstance(value, dict) and manifest is None:
            manifest = value
        elif isinstance(value, str) and "<" in value[:200] and template is None:
            template = value
    if manifest is None:
        raise SystemExit("no JSON manifest line found — is this a dc-runtime bundle?")
    if template is None:
        raise SystemExit("no JSON template line found — is this a dc-runtime bundle?")
    return manifest, template


def extract_script(template: str) -> str:
    m = re.search(r"<script[^>]*data-dc-script[^>]*>", template)
    if not m:
        raise SystemExit("no <script data-dc-script> found in template")
    end = template.find("</script>", m.end())
    if end < 0:
        raise SystemExit("unterminated <script data-dc-script> block")
    return template[m.end() : end]


def decode(resource: dict) -> bytes:
    raw = base64.b64decode(resource["data"])
    return gzip.decompress(raw) if resource.get("compressed") else raw


def font_names(template: str) -> dict[str, str]:
    """Map each font UUID to a readable `<family>-<weight>-<subset>` stem.

    The subset comes from the `/* comment */` preceding each @font-face in the
    bundled Google Fonts CSS. A variable font is served as one file per subset
    referenced by several weight-specific rules; those are named `-var-` rather
    than after whichever weight happened to be parsed last.
    """
    seen: dict[str, list[tuple[str, str, str]]] = {}  # uuid → [(family, weight, subset)]
    pattern = re.compile(
        r"(?:/\*\s*([\w-]+)\s*\*/\s*)?@font-face\s*\{([^}]*)\}", re.MULTILINE
    )
    for subset, block in pattern.findall(template):
        family = re.search(r"font-family:\s*'([^']+)'", block)
        weight = re.search(r"font-weight:\s*(\d+)", block)
        uuid = re.search(r'src:\s*url\("([^"]+)"\)', block)
        if not (family and weight and uuid):
            continue
        seen.setdefault(uuid.group(1), []).append(
            (family.group(1), weight.group(1), subset or "default")
        )

    names: dict[str, str] = {}
    used: set[str] = set()
    for uuid, faces in seen.items():
        family, _, subset = faces[0]
        weights = {w for _, w, _ in faces}
        axis = "var" if len(weights) > 1 else faces[0][1]
        stem = f"{family.replace(' ', '')}-{axis}-{subset}"
        candidate, n = stem, 2
        while candidate in used:
            candidate, n = f"{stem}-{n}", n + 1
        used.add(candidate)
        names[uuid] = candidate
    return names


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("bundle", type=pathlib.Path, help="path to the .html bundle")
    parser.add_argument("outdir", type=pathlib.Path, help="directory for template.html + app.dc.js")
    parser.add_argument(
        "--fonts",
        type=pathlib.Path,
        metavar="DIR",
        help="also decode woff2 font subsets into DIR",
    )
    args = parser.parse_args()

    if not args.bundle.is_file():
        raise SystemExit(f"no such bundle: {args.bundle}")

    lines = args.bundle.read_text(encoding="utf-8").split("\n")
    manifest, template = find_payloads(lines)
    script = extract_script(template)

    args.outdir.mkdir(parents=True, exist_ok=True)
    (args.outdir / "template.html").write_text(template, encoding="utf-8")
    (args.outdir / "app.dc.js").write_text(script, encoding="utf-8")

    print(f"{args.bundle.name}")
    print(f"  template.html : {len(template):>9,} chars → {args.outdir}")
    print(f"  app.dc.js     : {len(script):>9,} chars → {args.outdir}")

    fonts = {k: v for k, v in manifest.items() if v.get("mime") == "font/woff2"}
    if args.fonts is None:
        print(f"  manifest      : {len(manifest)} resources ({len(fonts)} fonts) — pass --fonts to decode")
        return

    names = font_names(template)
    args.fonts.mkdir(parents=True, exist_ok=True)
    written = 0
    for uuid, resource in fonts.items():
        payload = decode(resource)
        if payload[:4] != b"wOF2":
            print(f"  ! {uuid} is not woff2 — skipped", file=sys.stderr)
            continue
        (args.fonts / f"{names.get(uuid, uuid)}.woff2").write_bytes(payload)
        written += 1

    css = write_font_css(template, names, args.fonts)
    print(f"  fonts         : {written:>9} woff2 → {args.fonts}")
    print(f"  fonts.css     : {css:>9} faces → {args.fonts / 'fonts.css'}")


def write_font_css(template: str, names: dict[str, str], outdir: pathlib.Path) -> int:
    """Emit the bundle's @font-face rules with urls pointing at local files.

    Generated rather than hand-written so filenames and rules cannot drift.
    """
    rules: list[str] = []
    pattern = re.compile(r"(?:/\*\s*([\w-]+)\s*\*/\s*)?(@font-face\s*\{[^}]*\})", re.MULTILINE)
    for subset, block in pattern.findall(template):
        uuid = re.search(r'src:\s*url\("([^"]+)"\)', block)
        if not uuid or uuid.group(1) not in names:
            continue
        rewritten = block.replace(
            f'url("{uuid.group(1)}")', f'url("/fonts/{names[uuid.group(1)]}.woff2")'
        )
        rules.append(f"/* {subset or 'default'} */\n{rewritten}")
    header = (
        "/* GENERATED by tools/extract_bundle.py --fonts — do not edit.\n"
        "   Self-hosted from design/configurator/. No CDN request. */\n\n"
    )
    (outdir / "fonts.css").write_text(header + "\n".join(rules) + "\n", encoding="utf-8")
    return len(rules)


if __name__ == "__main__":
    main()
