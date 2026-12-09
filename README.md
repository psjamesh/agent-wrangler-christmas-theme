# Agent Wrangler Christmas theme

An [Agent Wrangler](https://github.com/PortSwigger/agent-wrangler) extension that adds a Christmas
theme. It shows a snowy night sky with a moon and falling snow. Layered snowdrifts with pine trees
run along the bottom, coloured fairy lights flash across the top, and every few minutes Santa and
his reindeer fly across the screen.

![The board with the Christmas theme](docs/board.png)

## Install

This repository is private, so Agent Wrangler's machine needs git access to it first:

```
gh auth login
gh auth setup-git
```

Then in Agent Wrangler, open **Settings › Extensions › + Add extension**, switch to **Git URL** and
paste:

```
https://github.com/psjamesh/agent-wrangler-christmas-theme
```

To try a commit that is not on `main` yet, enter its full 40-character SHA in the optional ref
field.

Choose **Christmas** in **Settings › Appearance**. Requires Agent Wrangler host API 2.0.0 or later.

## How it works

`styles/christmas/theme.json` sets the palette and the night-sky gradient. It also sets the
`christmas-scene` colour variable, which tells the board half that the theme is in use.
`public/index.js` draws the scene only while that variable is on the page, and removes it as soon as
another theme is chosen or the extension is turned off.

- The scene sits behind the board (`z-index: -1`) and ignores the pointer, so every click goes to
  the board. Tiles and cards are translucent, so the scene shows through while text stays readable.
- All the movement is CSS animation of `transform` and `opacity`, which the browser runs off the main
  thread. The snow is three tiled layers rather than one element per flake. In Chrome, the board
  uses about 0.7 ms of main-thread time a second with the theme on, against 0.1 ms with Dark, with
  no script or layout work while it runs.
- When the tab is hidden, the animations pause and Santa's next flight is put off.
- With **Reduce motion** turned on in the operating system, the snow stays still, the lights stay
  lit and Santa does not fly.

| Santa's fly-by | Reduced motion |
| --- | --- |
| ![Santa and reindeer crossing the sky](docs/santa.png) | ![The still scene](docs/reduced-motion.png) |

![Settings › Appearance with the Christmas theme selected](docs/settings.png)

## Develop

`npm test` checks the manifest and the drawing helpers. To see the theme without installing it, copy
the repository to `<data dir>/extensions/christmas-theme/` of a separate Agent Wrangler instance
(`AW_DATA_DIR` and `AW_PORT`), start it and choose Christmas.

## Licence

Apache-2.0. See [LICENSE](LICENSE). All artwork is drawn in code in this repository.
