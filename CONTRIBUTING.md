# Contributing to MAGNUS Studio

Start with the [local setup](README.md#run-locally). For a substantial feature or a change to saved layouts, open an issue first so we can agree on the behavior. Small fixes can go straight to a pull request.

## Reproduce the problem

Include the desk size, accessories, camera angle and steps from a blank desk. A setup link is useful if you are comfortable sharing the configuration publicly. For rendering problems, include the browser, operating system and whether WebGL 2 works.

## Make a focused change

1. Fork the repository and create a branch from `main`.
2. Use the [code map](AGENTS.md#where-to-work) to find the feature. Keep geometry calculations separate from rendering.
3. For new measurements, link the relevant manufacturer drawing or manual and give its page number. Mark estimates clearly. Use millimetres for dimensions and metres in the 3D scene.
4. Add a regression test under `tests/` for behavior changes. Keep saved setups and existing share links readable.
5. Include a source and redistribution terms for new assets. See [third-party materials](THIRD_PARTY.md).

## Pull request policy

Contributors should submit one focused change per pull request against `main`. Describe the problem, the intended behavior and any compatibility risks. Link the relevant issue if one exists. Use a draft while the implementation, testing or visual evidence is incomplete.

### Before requesting review

Run `npm test`, `npm run build` and `git diff --check`. Use `npm run preview` to inspect the production build. Test affected interactions at desktop and narrow widths. For layout changes, check undo, reload and shared links.

Include **before and after screenshots** for visible changes, with matching setups and camera angles. Include a **short recording** for motion or interaction changes. Label each capture and describe any checks you could not run. Documentation-only changes need no screenshots.

Reviewers should be able to reproduce the result without your saved browser state. Keep unrelated formatting, generated builds and local settings out of the pull request.

### Review and merge

The [GitHub ruleset for main](https://github.com/nneeranjun/magnus-visualizer/rules/29944292) requires one approving review, resolved conversations and a passing `verify` check. New commits dismiss stale approvals. Reviewers check visual evidence and sources manually.

- The **Verify visualizer** workflow's `verify` job must pass on the latest revision before merging. It runs the tests, TypeScript checks and production build.
- A maintainer must review and approve outside contributions, including dependency updates. Only repository administrators have a bypass. Administrators merging their own work should still run the checks and provide the same evidence.
- Address review feedback and resolve conversations before merging. Request another review if the implementation changes after approval.
- Maintainers make the final merge decision. Check the Netlify preview for user-facing changes when available. If the preview fails, investigate and document the cause before merging.

### Licensing

By submitting original code or documentation, you agree to make your contribution available under the [MIT License](LICENSE).
