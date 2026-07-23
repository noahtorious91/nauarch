#!/usr/bin/env python3
"""Extract readable sources from the bundled prototype `Fleet Control.html`.

The prototype is a "dc-runtime" single-file bundle:
  - line 376 (index 375): JSON manifest mapping resource UUIDs to gzip+base64
    payloads (the dc-runtime loader, React, ReactDOM, and woff2 fonts)
  - line 388 (index 387): JSON-encoded page template containing the UI markup
    (custom DSL: <x-dc>, <sc-for>, <sc-if>, {{ bindings }}) and a
    <script data-dc-script> block holding the application logic

Outputs (overwritten on each run):
  extracted/template.html  - full decoded page template (design source of truth)
  extracted/app.dc.js      - the dc-script application logic (behavior source of truth)
"""
import json
import pathlib
import re

HERE = pathlib.Path(__file__).parent
BUNDLE = HERE / "Fleet Control.html"
OUT = HERE / "extracted"

MANIFEST_LINE = 375  # 0-indexed
TEMPLATE_LINE = 387


def main() -> None:
    lines = BUNDLE.read_text(encoding="utf-8").split("\n")
    template = json.loads(lines[TEMPLATE_LINE])

    OUT.mkdir(exist_ok=True)
    (OUT / "template.html").write_text(template, encoding="utf-8")

    m = re.search(r"<script[^>]*data-dc-script[^>]*>", template)
    if not m:
        raise SystemExit("no <script data-dc-script> found in template")
    js = template[m.end() : template.find("</script>", m.end())]
    (OUT / "app.dc.js").write_text(js, encoding="utf-8")

    manifest = json.loads(lines[MANIFEST_LINE])
    print(f"template.html: {len(template):,} chars")
    print(f"app.dc.js:     {len(js):,} chars")
    print(f"bundle manifest: {len(manifest)} resources (loader, react, fonts) — not extracted")


if __name__ == "__main__":
    main()
