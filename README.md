# MAGNUS Setup Builder

Independent research for a standalone Secretlab MAGNUS Pro desk configurator. M1 is a standalone web app for the four MAGNUS Pro sizes. It includes desk height and finish selection, an interactive tray, camera presets and orbit controls, and named local setups with JSON import and export.

- [M0 findings and open questions](research/m0/FINDINGS.md)
- [Product registry](research/m0/catalog.tsv) and [observed SKU identifiers](research/m0/observed-skus.tsv)
- [Dimensional evidence](research/m0/specifications.tsv) and [compatibility](research/m0/compatibility.tsv)
- [Bundle contents](research/m0/bundle-components.tsv), [market checks](research/m0/regions.tsv), and [source index](research/m0/sources.tsv)
- [Asset and license audit](research/m0/ASSET_AUDIT.md)
- [Implementation plan](research/m0/IMPLEMENTATION_PLAN.md)

## Run locally

Requires Node.js 22.12 or newer and a WebGL 2 browser for the 3D preview.

```sh
npm ci
npm run dev
```

Run `npm test` for the numerical and persistence tests and `npm run build` for the production bundle. Vite builds the static app to `dist/`.

The desk envelope, height and rear cover depth come from Secretlab's published drawing. Tray envelope values come from Secretlab support. The leg profiles, cover mechanism, internal tray details, outlet and XXL brace are clearly marked estimates. The tray preview does not establish physical clearance.

Saved setups are stored in the current browser. Export a setup as JSON to move it between browsers or machines. Camera presets and editing controls work without an account.

The project is independent of Secretlab and the apartment planner reference.
