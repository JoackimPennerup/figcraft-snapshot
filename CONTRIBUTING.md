# Contributing

Thanks for helping with FigCraft Snapshot. Bug reports, fixes and new capture support are all welcome. Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md), and security bugs go through the [security policy](SECURITY.md), not public issues.

## Reporting a bug

Most bugs are about one page pasting wrong, so the report needs enough to reproduce it:

- the page URL, or a small HTML file that shows the problem
- the element you picked
- your browser and its version
- what pasted in FigCraft, what you expected, and a screenshot of both if you can

Check the [known limits](AGENTS.md#known-limits) first: some things (box shadows, rotated elements, `<textarea>` text) don't paste yet on purpose.

## Setup

You need [bun](https://bun.sh) 1.3 or later.

```sh
bun install       # also generates WXT's types in .wxt/
bun run dev       # opens Chrome with the extension loaded, on FigCraft
```

`bun run dev:firefox` does the same in Firefox. Click the toolbar icon or press Alt+Shift+S on any page to open the picker.

[AGENTS.md](AGENTS.md) explains how the code is laid out, how FigCraft reads the `.fig` file, and how to test in a real browser. Read it before a larger change.

## Making a change

1. Fork the repo and branch from `main`.
2. Make the change, with tests.
3. Run the checks:

   ```sh
   bun run compile   # types
   bun run test      # vitest
   bun run check     # lint and format
   ```

4. Open a pull request.

Don't run `bun run fix` on code that handles bytes: its autofix has rewritten byte copies in ways that corrupt the output (see [Lint autofix](AGENTS.md#lint-autofix)). Fix what `check` reports by hand, and format with `bunx oxfmt <files>`.

### Code conventions

The full list is in [AGENTS.md](AGENTS.md#conventions). The ones people miss most:

- Import through the `@/` alias, never `./` or `../`.
- No comments outside tests, except TSDoc on exports and single-line `// SAFETY:` or `// WARNING:` notes.
- Every export has TSDoc, with `@param` and `@returns` on functions.
- Don't annotate return types: use `satisfies` or a typed variable at the return site.

### Tests

Tests sit next to the code as `*.test.ts`, with one behaviour per test, split into `// GIVEN`, `// WHEN` and `// THEN` sections:

```ts
it("reads pure red, which the canvas probe used to drop", () => {
  // GIVEN pure red as computed styles give it
  const css = "rgb(255, 0, 0)";

  // WHEN parsing it
  const color = parseRgb(css);

  // THEN it is red
  expect(color).toStrictEqual({ r: 1, g: 0, b: 0, a: 1 });
});
```

Import `describe`, `it` and `expect` from `@effect/vitest`.

If your change touches the `.fig` output, import a generated file with FigCraft's own code before opening the PR. [Checking output against FigCraft](AGENTS.md#checking-output-against-figcraft) shows how.

## Commits and pull requests

Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), as a subject line only:

```
fix: keep transparent gradient stops
feat: paste box shadows as drop shadow effects
```

`fix` and `feat` end up in the changelog, and release-please uses them to choose the next version. Use `chore`, `docs`, `test` or `refactor` for the rest. Don't edit `version` in `package.json` or `CHANGELOG.md`: releases do that.

Pull requests are squash-merged, so give the PR title the same format. Keep each PR to one change, and for capture changes add a before and after screenshot of the paste in FigCraft.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
