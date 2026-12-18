# Working on MAGNUS Studio

This standalone app uses React, TypeScript, Zustand, React Three Fiber and Three.js.

## Where to work

- Keep navigation and viewport coordination in `src/App.tsx`. Extract feature controls into panels. Keep calculations independent of React so tests can exercise them directly.
- Start with `src/catalog.ts` for desk data and `src/geometry.ts` for coordinates. Follow the existing split between accessory specifications and scene components rendered by `src/DeskScene.tsx`.
- Check `src/contact.ts` for collision rules and `src/useSceneDrag.ts` for input. Apply the same physical constraints to direct manipulation and menu changes.
- Update `src/setup.ts` for defaults, parsing and migrations. Use `src/store.ts` for edits and history. Keep older saved setups readable.
- Use `src/sharing/` for the library, link codec and model downloads. Preserve the frozen compression dictionary for existing links. Version incompatible changes and test decoding earlier links.
- Keep US product mappings in `src/shop/`. Verify variants against the selected size, finish and accessory options. Flag unavailable items instead of guessing a replacement.

## Modeling and interaction

Record dimensions in millimetres and convert to scene metres with `mm()`. Positive Y points up and positive Z faces the user. Cite manufacturer measurements near the data and label inferred geometry as estimated. Check asset provenance and redistribution rights before adding artwork.

Preserve the camera when changing tabs or desk sizes. Prefer direct dragging and visible snap feedback. Check minimum and maximum positions, both finishes, and interaction with the tray and riser.

## Before handing off

1. Install with `npm ci`. Use `npm run dev` for local iteration.
2. Add regression tests in `tests/` for changed behavior. Run `npm test`, `npm run build` and `git diff --check`.
3. Inspect affected flows in a WebGL 2 browser at desktop and narrow widths. For setup changes, check undo, reload, share and clone. Report any checks you could not run.
4. Keep generated builds out of Git. Push only when requested. Netlify handles deployment from GitHub.

## Pull requests

Follow the [pull request policy](CONTRIBUTING.md#pull-request-policy) and use the [PR template](.github/pull_request_template.md). Keep the PR in draft while required checks or evidence are pending.

### Visual evidence

PRs that change what users see or how they interact with the visualizer must include visual evidence in the PR description.

- For layout, geometry, lighting or material changes, include before and after screenshots using the same setup, camera and viewport. Show both desktop and narrow widths when responsive behavior changes.
- For dragging, snapping, collisions, animation or other behavior that depends on motion, include a short recording showing the interaction and its result.
- Label each capture with the setup and steps needed to reproduce it. Attach the media or link to a recording or image reviewers can access. If capture is blocked, explain why and mark the evidence as pending.

Documentation and internal changes with no visible effect do not need captures.
