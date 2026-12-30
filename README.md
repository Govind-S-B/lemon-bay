# Lemon Bay

[**Play Lemon Bay**](https://govind-s-b.github.io/lemon-bay/) · [Wiki](https://govind-s-b.github.io/lemon-bay/wiki/)

Grow a village in the Glade, starting with one free lemonade stand. Arrange businesses to share perks, hire a crew and upgrade the Vault. The game runs in a WebGL 2 browser and saves each village on that device.

## Play

Place the free Lemonade Stand. Each sale earns $1. After 15 seconds the stand holds $5 and stops. Tap it to collect, then open **Shop** to build another stand. Hire an employee to bank each sale automatically, including while away.

| Business | First building | Sale at level 1 | Capacity | Hire |
| --- | ---: | ---: | ---: | ---: |
| Lemonade Stand | Free, then $5 | $1 every 3 s | $5 | $36 |
| Newspaper Stall | $45 | $9 every 5 s | $45 | $135 |
| Pizza Shop | $260 | $64 every 8 s | $320 | $680 |
| Coffee Shop | $1,500 | $480 every 12 s | $1,920 | $3,300 |
| Supermarket | $9,000 | $3,600 every 18 s | $14,400 | $18,000 |
| Factory | $56,000 | $28,000 every 26 s | $112,000 | $98,000 |
| Corporate Tower | $365,000 | $220,000 every 40 s | $660,000 | $620,000 |

**Next 3** previews perks for the next three buildings of that design. Stacked icons mean several perks. A dash means no visible perk. Any paid build can still reveal a Legendary when you confirm. A paid purchase advances the sequence. Moving, cancelling and reloading keep it intact.

Drag a shop to see its golden range ring, projected village income and changes to nearby shops. A sparkle beside a new shop's income means Lucky Lemon is in range. New builds preview income at 1× before any Legendary bonus. Moving an existing shop preserves its actual multiplier. Tap a perk in building details to inspect its partners.

Confirm a purchase with **Build** or a move with **Place**. Only moves offer **Undo**. Press **Escape** to cancel placement. Open the book to read the wiki in a separate tab. Pan on open grass, pinch or scroll to zoom, and tap a person to follow them. Press **1** for the map, **H** for the village and **I** to toggle the interface.

## Progression and perks

Each of the first eight Vault levels unlocks five shop levels. From Vault 9 on, the limit is the cost of each upgrade after discounts. Upgrading the Vault increases storage and raises that limit. The [progression formulas](src/mechanics/progression.js) continue beyond level 40. Money uses whole-dollar BigInts. The [formatter](src/interface/format.js) displays named amounts such as **$1.234 Million**.

Neighbour perks reach up to five tiles between plot edges. One owner can activate a pair or a row. A benefit applies once per shop, and different perks can combine.

| Perk | Required neighbours | Chance per paid building | Effect |
| --- | --- | --- | --- |
| Lemonade Row | 3 Lemonade Stands | Stand 40% | 50% faster sales |
| Lunch Rush | Pizza + Coffee, or a perk owner near a Factory or Tower | Pizza 35%, Coffee 25% | 25% faster sales for the food pair. Nearby Factories and Towers get the boost from an owner even without a pair |
| Morning Edition | Newspaper Stall + Corporate Tower | Newspaper 40%, Tower 15% | 15% off upgrades |
| Local Supply | Factory + Supermarket | Factory 20%, Supermarket 30% | 20% more per sale |
| Industrial Supply | Supplier near another shop | Factory 30%, Supermarket 20% | 10% off construction and upgrades for neighbouring shops |
| Corporate Sponsorship | Tower near different non-Tower businesses | Guaranteed on every Tower | Tower sales multiply by 1.31 per different type. Each neighbour receives its strongest nearby Tower multiplier once |
| Lucky Lemon | Free stand + new paid build | Guaranteed on the free stand only | 50% higher legendary chance |

**Legendary** gives 10×, 25× or 100× sales. Only Legendary odds halve after every 10 paid purchases of that design, up to four times. [Perk rules](src/mechanics/perks.js) define the odds and multipliers.

**Rush Hour** starts with a visiting coach. Tap the clock over the chosen business to play its mini-game. Scoring 2,000 points earns that business 10× sales and till capacity for ten minutes. Each additional 200 points adds 1×, up to 100×.

## Local saves and replay

Each village has a UUID. IndexedDB stores the current snapshot, summary, Vault records and a [compressed action history](src/storage/journal.js). Recording runs silently. Inactive villages catch up when loaded. Archived villages stay frozen until resumed.

Open the browser console and run `lemonDebug.saves.open()` to manage villages, compare local runs and watch replays. These controls are available only through the console.

```js
const s = lemonDebug.saves
const id = s.id
await s.list()
await s.replay(id)
```

| Console command | Result |
| --- | --- |
| `await s.newGame('Glade')` | Start from $0 with a new UUID and keep the previous file |
| `await s.load(id)` | Select a saved village or resume an archive |
| `await s.archive(id)` | Freeze that village at its current state |
| `await s.delete(id)` | Confirm permanent removal of the selected file |
| `await s.state(id)` | Read a detached copy of the current simulation |
| `await s.stats(id)` | Get lifetime measurements and a `vaults` array with one row per level |
| `await s.history(id, { action: 'demolish' })` | Inspect demolished shops, lost perks, cash and income changes |
| `await s.at(id, 10)` | Get state immediately after the tenth recorded action. Index 0 is the initial village |
| `await s.atTime(id, 60000)` | Get state one minute into the running game clock |
| `await s.replay(id, { vault: 3 })` | Open the time-lapse at Vault 3 |
| `await s.replay(id, { index: 10 })` | Watch from a specific decision found in `history()` |
| `await s.leaderboard('peakRate', { vault: 2 })` | Rank all villages that reached Vault 2 by their best production there |
| `await s.leaderboard('elapsedMs', { vault: 1, ascending: true, completedOnly: true })` | Compare completed Vault 1 times, fastest first |
| `s.legacy()` and `s.deleteLegacy(key)` | List incompatible local-storage files and confirm removal of one exact key |

Time filters use elapsed milliseconds. History also accepts `action`, `kind` and `vault`. Replays reconstruct timed actions, rolls and rewards. Version 6 stores exact BigInt balances in binary. The game saves each decision and any completed history pages or Vault records together. Between snapshots it writes only recent actions and the clock. Loading the active village replays at most 15 actions. Replays decode 512 actions at a time as you watch. Page summaries let you jump to a time, decision or Vault level. For long recordings the game can store one extra snapshot per 8,192 actions when the snapshot is small enough to keep the log compact.

The `historyBytes` field measures the encoded actions and page summaries. A full save also includes its keys, snapshots, Vault records and directory entry. IndexedDB storage on disk includes the browser’s own overhead.

Version 5 saves stay in the browser and appear as incompatible. The game starts a fresh village if it cannot resume a compatible one. You can remove older files individually from the console manager. Keep the same browser profile and origin to return to your villages. Clearing site data removes them.

If IndexedDB fails to open within 30 seconds or a save cannot be read, the game starts a temporary village and logs a warning in the console. Temporary progress lasts only for that tab and never replaces the stored village. Once storage is available, reload to reopen the saved game.

Active time counts up to 60 seconds after opening the village, returning to its tab or interacting with it while visible. The rest of the running clock counts as passive time. Multiple open tabs share progress, so their overlapping activity is an estimate. Use one tab for timing a run.

## Run locally

With Python 3 installed, run `python3 build/serve.py` and open [the village](http://127.0.0.1:4175/). You can also run `npm start`. Playing from source requires no package installation.

The live site, local source and build preview each have separate saves. To measure a running village, use `await lemonDebug.start()`, `lemonDebug.snapshot()` and `lemonDebug.stop()` in the console.

## Test and build

Use Node.js 24 or later. Run these commands from the project root.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run preview
```

Open the [build preview](http://127.0.0.1:4197/). The packer creates `dist/` and reports the initial and total sizes. Move an existing `dist/` aside before rebuilding, or choose a fresh output directory with `node build/pack.mjs . another-directory`.

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) tests and builds pull requests to `main`. On pushes to `main`, it also deploys the contents of `dist/` after both checks pass. You can rerun it from the [Actions tab](https://github.com/Govind-S-B/lemon-bay/actions/workflows/pages.yml). Generated files stay out of Git.

For a fork, set **Settings → Pages → Source** to **GitHub Actions** and run the workflow on `main`. All game URLs are relative, including the terrain worker.

## Wiki

Edit the pages in [`wiki/`](wiki/) directly. The build copies the pages and images into `dist/wiki/` and minifies the scripts and stylesheet. Opening the book loads the wiki separately. The wiki uses the game’s fonts and two SVG icons. Its menu, search bar, mobile quick facts and screenshot viewer live in [`wiki.js`](wiki/assets/wiki.js). Serve the project root so the shared files are available.

## Source guide

[`src/runtime/main.js`](src/runtime/main.js) starts the game. The source is grouped by responsibility.

| Directory | Contents |
| --- | --- |
| [runtime](src/runtime/) | Startup, game loop and village sessions |
| [mechanics](src/mechanics/) | Economy, progression, perks, combinations and Rush Hour |
| [rendering](src/rendering/) | WebGL engine, meshes, geometry, lighting and portraits |
| [scenery](src/scenery/) | Glade, camera presets, terrain worker and WebAssembly kernel |
| [characters](src/characters/) | Employees, villagers, visitor movement and the coach |
| [buildings](src/buildings/) | Business models, the Vault and plot details |
| [minigames](src/minigames/) | Rush Hour mini-games |
| [interface](src/interface/) | Panels, placement, formatting and styles |
| [storage](src/storage/) | IndexedDB, snapshots, records and journal |
| [devtools](src/devtools/) | Diagnostics, save management and replay |

The game and wiki share [icons](art/) and [fonts](vendor/fonts/). [Tests](tests/) run against the source. The [static packer](build/pack.mjs) builds both sites into `dist/`.

[Glade](src/scenery/glade.js) generates the landscape. Terrain generation runs locally on the main thread when a worker is unavailable. The [grain kernel](src/scenery/kernels/grain.wat) is embedded in [raster.js](src/scenery/raster.js) with a [JavaScript fallback](src/scenery/fallback.js). After editing the kernel, run `node src/scenery/kernels/rebuild.mjs` with WABT 1.0.39 installed. Add `--check` to verify the embedded bytes.

The local Three.js subset supports the three Euler rotation orders used in Glade (XYZ, YXZ and ZXY).

The release includes the licenses for [Three.js](vendor/three.LICENSE), [Bay Display and Nunito](vendor/fonts/OFL.txt).
