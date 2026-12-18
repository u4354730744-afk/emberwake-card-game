# EMBERWAKE

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/u4354730744-afk/emberwake-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/u4354730744-afk/emberwake-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete original tactical card game: read the guardians' intentions, weave elemental combinations, and rekindle the last lighthouse. Play starts at the table, with large illustrated cards, a visible opponent hand, and an in-game field guide.

![EMBERWAKE gameplay: an illustrated elemental hand against the Reef Warden](screenshots/1-gameplay.jpg)

## Run it

```sh
node serve.ts
```

Open **http://127.0.0.1:8080** in a current desktop browser. Node.js 22.18 or newer is needed only for the convenience server and submission exporter. The game itself is static HTML, CSS, SVG and JavaScript: serve `game/` with any static HTTP server, with no build or dependency installation.

## Play

Start each turn with **3 energy and 5 cards**. Click a card or press its number, then end your turn when you are ready. The guardian's face-up intention tells you exactly what is coming: an attack, armor and a lighter attack, or a crushing wave. Block expires after the enemy acts, so defend when the forecast calls for it.

- **Prism Chain:** play three different suits consecutively to deal 6 bonus damage and recover 1 energy, once each turn.
- **Resonance:** play a matching pair of suits consecutively to gain 3 block and bonus score. The order of your cards matters.
- **Special effects:** burn bypasses armor before the guardian acts; weaken reduces incoming attacks; draw, energy, healing and exhaust cards create tactical tradeoffs.
- **Deckbuilding:** between guardians, choose one of three cards or keep a lean deck for bonus score. Health carries between battles, with limited recovery.
- **Complete voyage:** defeat the Reef Warden, Glassfin Oracle and Drowned Sun, or fall beneath the waves. Both endings show a score and offer a fresh crossing.

Three modes are available from the table: **Expedition** is a three-guardian crossing, **Tempest** has tougher guardians and less recovery, and **Endless** keeps escalating beyond the lighthouse. There are 16 original cards across four suits, a browsable card atlas, a draw-pile inspector, a captain's log, local best scores and automatic voyage saving. Suits have both colors and distinct symbols. Card reveals, highlights and floating feedback need no sound; a reduced-motion control is available.

| Input | Action |
| --- | --- |
| Click a card / **1–8** | Play that card from your current hand |
| **Space** | End your turn |
| **?** / field guide button | Open the in-game tutorial |
| **Escape** | Close the open dialog |

Number keys always refer to the hand's current positions; playing a card may shift the remaining cards.

All illustrations are original procedural SVG and CSS. The game loads no external fonts, libraries or services and needs no account, network connection or payment.

## Source

The game lives in `game/`, with presentation, illustrations, interaction and rules in separate files. `serve.ts` is a small local static server. `main.ts` exports the game and screenshots using the bounty kit's unchanged `vendor/makefun-game.ts` dossier library. Screenshots are real browser renders of this game's own code.

To reproduce the entry's output in PowerShell:

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts
```

The resulting `out/` contains `game/`, `screenshots/` and `dossier.json`. No keys, logins or session recordings belong in this repository. License: MIT.

## Validation

```sh
npm test
```

The rules tests cover seeded reproducibility, resources, special effects, both combo systems, progression, victory, defeat and saved-state validation. Browser QA exercised a complete winning voyage with 32 card plays, a losing voyage, all three modes, help, keyboard controls and save restoration. The browser recorded no console errors and no external requests. Two separate exports matched byte for byte, including the dossier.

The four entry screenshots are direct 1280 × 840 browser renders: [gameplay](screenshots/1-gameplay.jpg), [Prism Chain](screenshots/2-prism-chain.jpg), [victory](screenshots/3-victory.jpg) and [defeat](screenshots/4-defeat.jpg). No image was composited or retouched.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r7hcn6d3&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
