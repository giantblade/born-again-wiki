# Born Again Wiki

The community wiki for **Born Again**: every item, ability, class, enemy, blessing, hat and pet, with the same
tooltips the game shows, kept in step with the live game. Guides and notes are written by players.

Talk about the wiki in `#wiki` on the [Born Again Discord](https://discord.gg/bornagain).

## How it works

- **Stack:** [Astro](https://astro.build) with [Starlight](https://starlight.astro.build), TypeScript, static HTML.
  Search is [Pagefind](https://pagefind.app), built at build time. Served at https://wiki.bornagain.gg.
- **Game data** comes from the CDN the game client downloads its content from. `npm run sync`
  (`scripts/sync.ts`) reads the live content version, then writes:
  - `src/data/definitions.json`: items, enemies, classes, blessings, hats, pets, ...
  - `src/data/strings.json`: the game's English text (tooltip wording, stat, rarity and status names)
  - `public/sprites/*.png`: each sprite those use, cut from the game's sprite atlas
- **Auto sync:** `.github/workflows/sync.yml` runs it every hour and commits when the game's content changes, which
  redeploys the site. The commit history is a changelog of the game's content.
- **Drops** (`src/data/drops.json`, what each enemy can drop, without the chances) come from the game's loot tables,
  which aren't on the CDN: they're C# in the private the game's data source repository. `npm run drops -- <path to the game's data source>`
  (`scripts/drops.ts`) builds its Logic.dll and has `tools/drops-export` (.NET 10) read the tables out of it, so
  rerun it and commit when loot changes; the hourly sync doesn't. Item pages show where each item drops, enemy pages
  what each enemy drops (`src/lib/drops.ts`).
- **Tooltips** (`src/lib/tooltip.ts`) are a port of the game client's tooltip code, reading the data with the game's
  own parsing rules (`src/lib/model.ts`), so damage, ranges, cooldowns and effects read as they do in game.
- **Interface art** (stat and status icons, the scroll frames) is built into the client rather than the CDN. It's in
  `public/ui/`, cut by `scripts/extract-client-ui.ts` from a client checkout; rerun that when the art changes.

## Contributing

- **Notes on a game page:** `src/content/notes/<section>/<page>.md` (`items/jade-bow.md`, `classes/warrior.md`,
  `enemies/akuji-mozuki.md`). Every page's *Edit page* link opens its notes file on GitHub.
- **Guides:** Markdown files in `src/content/docs/guides/`.
- **Code:** pages are in `src/pages/`, shared pieces in `src/components/` and `src/lib/`.

## Running it

Node.js 22.18 or later.

```sh
npm install
npm run sync      # fetch the game's current data
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
```

`npm run sync -- --force` re-syncs an unchanged version; `--version <v>` syncs a given one.

## Hosting

The site is a private S3 bucket behind CloudFront in the the production AWS account AWS account, described by
`infra/wiki-stack.yml` (stack `born-again-wiki`, us-east-1). It shares nothing with the game's stacks but the
account's GitHub OIDC provider and the `bornagain.gg` zone, where it owns `wiki.bornagain.gg`.

`.github/workflows/deploy.yml` builds every push and pull request, and publishes pushes to `main`. It runs in the
GitHub Environment `prod` (deployment branches: `main`), whose variables are the stack's outputs: `AWS_ROLE_ARN`
(`DeployRoleArn`), `BUCKET` and `DISTRIBUTION_ID`. The deploy role trusts only that environment of this repository.

To change the hosting, edit the template and run, signed in to the production AWS account:

```sh
aws cloudformation deploy --region us-east-1 --stack-name born-again-wiki \
  --template-file infra/wiki-stack.yml --capabilities CAPABILITY_NAMED_IAM
```

`npm run build` gives a static site in `dist/` that any static host serves. Set `SITE_URL` (and `SITE_BASE` when it
isn't served from the root) to build it for another address.
