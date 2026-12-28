# Author examples once

Edit the HTML, descriptions, styles, and metadata here, then run
`npm run examples:build`. Commit the generated demo pages, stylesheet, behavior
entry point, and `catalog.json`. `npm run examples:check` reports stale output
without changing it. Read [the demo guide](../demo/README.md) for shared-shell
ownership and Code-first tabs.

`index.json` selects three pages and their ordered examples. Each example’s
metadata references files relative to its own directory. Its complete native
table supplies both the live example and displayed source excerpts. Keep
captions, region names, column lists, translated labels, and stable IDs aligned.
Source `include` and `highlight` ranges use original one-based line numbers.
French examples put language metadata on their code and live containers, not
inside the displayed markup.

`styles.css` owns the example styles; the component injects no CSS. The existing
[table stylesheet](../demo/tables.css) remains available for the README’s
standalone integration. Shared layout and enhancement belong in the starter,
not these files.

The event-log module exports `mount(root) => cleanup`. It queries only its
example root, displays event values as text, keeps five entries, and removes its
listener on cleanup. Static demos mount it independently of optional code
enhancement. Catalog adapters import `behaviorPath` relative to the package’s
generated `demo/` base and call cleanup before remounting or disposing.
Do not execute displayed source or evaluate the catalog’s behavior text.
Package consumers can import `mount` from
`@aarongustafson/table-modifiable/examples/column-events/behavior.js`.
Registration happens at document scope, separately from mounting.
CDN examples use their own registration modules and set `storybook: false`.

`npm run pages:build` stages only declared public files, shared demo assets,
generated demos, and the event-log module under ignored `_site/`. It does not
copy dependencies, tests, or authoring files, and does not deploy. The catalog
and event module are explicitly included in the npm package.
The catalog is build-time adapter input distributed through npm, not a runtime
Pages endpoint. Static demos do not fetch it; they import their staged behavior
modules directly. Adapters load the published catalog and resolve its module
paths against the package’s demo base. Browser tests serve the checkout’s catalog
as a fixture, not as part of the deployed site.

The version hook updates the authored esm.sh pin, regenerates and stages all
compiler outputs, and retains the existing postversion push. Ordinary builds
do not stage Git files or change versions. Run the existing lint, unit, and
browser checks after editing; browser tests do not establish assistive-technology
compatibility.
