<!-- Read the "Pull requests" section of CONTRIBUTING.md before opening a pull request. -->

## What and why

<!-- The problem this solves, and the issue it closes (Closes #123). -->

## How it was tested

<!-- The commands you ran and their result, for example: pnpm lint, pnpm typecheck, pnpm test:unit, pnpm test:sdk. -->

## Checklist

- [ ] `pnpm lint` and `pnpm typecheck` pass
- [ ] This pull request makes one change, and its title says what it does
- [ ] A bug fix or a behaviour change comes with a test that fails without the change and passes with it (or I explain why none can)
- [ ] Where the TypeScript, Python and Go SDKs share the changed function, all three behave the same (or I say which still differ)
- [ ] Public behaviour changes are documented in `docs/` and listed under "Unreleased" in `CHANGELOG.md`, and what they say is true of the code
- [ ] Breaking changes and new migrations are called out in `CHANGELOG.md`
- [ ] No secrets, personal data, or third-party content without a compatible license
- [ ] Every commit is signed off (`git commit -s`, Developer Certificate of Origin), as described in CONTRIBUTING.md
