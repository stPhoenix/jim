# Canvas Color Palettes

## Obsidian native canvas colors

Obsidian `.canvas` schema: `color` field on nodes/edges is an optional string. Two accepted forms:

1. **Preset number** — string `"1"`–`"6"` resolving to theme-aware CSS variables. Theme-dependent exact RGB; default-theme references below.
2. **Hex string** — e.g. `"#ff6b6b"`. Used verbatim.

| Preset | Name   | Default-theme hex (approx) | CSS variable       |
| ------ | ------ | -------------------------- | ------------------ |
| `"1"`  | red    | `#fb464c`                  | `--canvas-color-1` |
| `"2"`  | orange | `#e9973f`                  | `--canvas-color-2` |
| `"3"`  | yellow | `#e0de71`                  | `--canvas-color-3` |
| `"4"`  | green  | `#44cf6e`                  | `--canvas-color-4` |
| `"5"`  | cyan   | `#53dfdd`                  | `--canvas-color-5` |
| `"6"`  | purple | `#a882ff`                  | `--canvas-color-6` |

Hex values resolved by Obsidian's default theme; user themes override them. Unset `color` → default node chrome (`--canvas-color-fallback`).

Leo `canvasJson.ts` validates `color` as `z.string().optional()` — both forms parse. Leo emits **hex only** (from palette presets below); never writes preset numbers.

## Leo canvas tool palette presets

Source: `src/agent/canvas/layouts/colorPalette.ts`. Six presets, six colors each. `coolVivid` = default. Selected via `CanvasPaletteId` on canvas tool calls; applied to node `color` by entity-type frequency rank (`buildEntityTypePalette` → `colorAtRank`).

| ID            | Label          | Colors                                                      |
| ------------- | -------------- | ----------------------------------------------------------- |
| `coolVivid`   | Cool Vivid     | `#00b4d8` `#0077b6` `#06d6a0` `#ffd166` `#ef476f` `#8338ec` |
| `forestSteel` | Forest & Steel | `#2d6a4f` `#1e6091` `#40916c` `#168aad` `#b08968` `#d4a373` |
| `pastelPlate` | Pastel Plate   | `#84d2f6` `#b8e0d2` `#c2c1f0` `#eac4d5` `#f6c391` `#d6eadf` |
| `rainbow`     | Rainbow        | `#ef476f` `#ff924c` `#ffd166` `#06d6a0` `#00b4d8` `#8338ec` |
| `monoOcean`   | Mono Ocean     | `#caf0f8` `#90e0ef` `#00b4d8` `#0077b6` `#023e8a` `#03045e` |
| `sunset`      | Sunset         | `#f72585` `#b5179e` `#7209b7` `#560bad` `#480ca8` `#3a0ca3` |

Constants: `CANVAS_PALETTE_SIZE = 6`, `DEFAULT_CANVAS_PALETTE_ID = 'coolVivid'`.

Assignment rule: rank entity types by frequency (descending; ties → lexicographic). Rank `r` → `colors[r % 6]`. Same logic for relation-type → edge color via `buildRelationTypePalette`.
