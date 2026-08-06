# design/

The product's **visual language** source. Authoritative for appearance
wherever `specs/` is silent — see the source-of-truth precedence in
`CLAUDE.md`.

## configurator/

`Agent Configurator (standalone).html` — a dc-runtime single-file bundle of
the agent configurator: black/amber military-terminal aesthetic, Chakra Petch
+ JetBrains Mono, chamfered panels, and procedurally generated pixel-art unit
sprites.

This supersedes `prototype/`'s green-on-`#0c0d0f` look. The prototype remains
authoritative for *fleet behavior* only.

```
configurator/
  Agent Configurator (standalone).html   vendored bundle (the source)
  extracted/
    template.html   decoded page template — markup, tokens, @font-face
    app.dc.js       application logic — palettes, facet data, state
```

Regenerate the extracted sources (they are committed, and derived — never
edit them by hand):

```sh
python3 tools/extract_bundle.py \
  "design/configurator/Agent Configurator (standalone).html" \
  design/configurator/extracted
```

Add `--fonts apps/web/public/fonts` to also decode the 22 woff2 subsets. Those
are gitignored build input, regenerated rather than committed.

## What reads this

| Spec | Covers |
|------|--------|
| [`specs/02-design-system.md`](../specs/02-design-system.md) | tokens, type, primitives, voice, enforcement |
| [`specs/03-unit-identity.md`](../specs/03-unit-identity.md) | sprites, liveries, chassis, gems, serials |

Both are distilled from `extracted/`. When they disagree with the bundle, the
bundle is right and the spec has a bug — fix the spec.
