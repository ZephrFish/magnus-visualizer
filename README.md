# MAGNUS Studio

[Open the visualizer](https://magnus-visualizer.netlify.app) to plan a Secretlab MAGNUS Pro setup in 3D. Choose from four desk sizes, drag monitors and accessories into position, and open the tray to inspect cable routes.

- Save setups in your browser. Share a link so someone else can preview and clone your layout. Clones are temporary until you choose **Save copy**. Reloading before saving restores your previous workspace.
- Download a GLB for textured previews, an OBJ with materials, or an STL for geometry only.
- Open a Secretlab US cart with supported products. Check the selections before ordering.

This independent project uses estimated geometry where measurements are unavailable. Check **Dimensions & sources** and confirm critical clearances before buying. Exports are visual models and may need repair before printing.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Run `npm test` for the test suite and `npm run build` for type checking and a production build. Use `npm run preview` to inspect the build.

## Contributing

[Report a bug or request a feature](https://github.com/nneeranjun/magnus-visualizer/issues/new/choose). For code changes, see the [contribution guide](CONTRIBUTING.md), [pull request policy](CONTRIBUTING.md#pull-request-policy) and [code map](AGENTS.md#where-to-work). Pull requests run tests and a production build through GitHub Actions.

Report security concerns [privately](SECURITY.md). Setup links contain your configuration, so use a sample setup when posting one publicly.

## License and assets

The original code and documentation are available under the [MIT License](LICENSE). This license excludes third-party artwork, photography and branding. See [third-party materials](THIRD_PARTY.md) for product images, textures and branding. MAGNUS Studio is independent of Secretlab.
