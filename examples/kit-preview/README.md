# Kit preview

Renders the screens in `design/send-message.ts` with the components in
`examples/basic-kit`. Run `pnpm design` from the repository root.

To preview another kit, replace the `@example/kit` dependency, wrap `App.tsx`
with any providers or fonts the kit needs, and set `kit` in the design source to
its extracted manifest. See [the designer guide](../../docs/DESIGNER.md).
