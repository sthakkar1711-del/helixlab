# HelixLab

An interactive virtual genetics laboratory that runs entirely in the browser. It is made for beginners: turn a DNA helix, change a letter, and watch what happens to the amino acid chain.

Built from the brief in the *HelixLab Build Guide* by `@hinnazeejah`, with some additions listed below.

## What is in it

| View | What you can do |
| --- | --- |
| DNA Explorer | Turn and zoom a 3D helix, pick any base, separate the strands, toggle labels, switch to a flat drawing |
| Mutation Laboratory | Substitute, insert or delete a base, compare codons and chains, undo, reset, save results side by side |
| Gel Electrophoresis | Load samples A to D beside a size ladder, then play, pause, scrub or reset the run |
| Gene Expression | Follow the edited gene through transcription and translation to a finished chain |
| Gene Editing, DNA Extraction | Short concept animations with no protocols, quantities or designs |
| Quiz | Eight generated questions per round, with explanations |

There is also a guided demo, a cinematic mode for screen recordings (wide or 9:16 vertical), and a reduced-motion setting.

**Added beyond the guide:** the quiz, saved experiments, typed-in sequences, the vertical recording frame, and one real example. The real example is the first 15 codons of human KRAS with the G12D, G12V and G13D variants. It is labelled as real wherever it is selected. Every other sequence is invented.

## Setup

You need Node.js 22.12 or newer and a browser with WebGL 2. Without WebGL 2 the helix is drawn flat and everything else works.

```bash
npm ci
npm run dev
```

Open the address printed in the terminal.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit tests for the genetics, gel, helix and quiz logic |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run build:single` | Packs the whole app into one file, `dist-single/helixlab.html` |

## Try the main demonstration

1. Open **Mutation Laboratory**.
2. Select base 7 in the lower row. Choose **Substitute**, then **T**, then **Apply**.
3. `GAA` becomes `TAA`. The chain shortens from `M-A-E-F-P-K-STOP` to `M-A-STOP`.
4. Open **Gene Expression** and press **Play** to see the ribosome meet the early stop.

## Architecture

```
src/
  lib/         Pure logic with no React. Everything here is unit tested.
    genetics.ts   pairing, genetic code, translation, edits, classification
    sequences.ts  built-in sequences, examples, input checking
    gel.ts        fragment sizes and the migration curve
    helix.ts      geometry of the double helix
    quiz.ts       question generator
  state/       One Zustand store shared by every view, plus hooks
  three/       The 3D helix (React Three Fiber), loaded on demand
  components/  Layout, controls, guided demo, flat helix fallback
  views/       One file per lab
```

How an edit flows through the app:

1. Each base is stored as a cell that remembers its original position, so changes can still be pointed out after insertions and deletions shift everything along.
2. `applyEdit` returns a new array of cells. The previous one goes on the undo stack.
3. `translate` reads the strand in threes from the first base and stops at the first in-frame stop codon.
4. `classify` compares the original and modified chains to name the mutation.
5. The helix, both strands, the chains and Gene Expression all read from the same store, so they update together.

Performance: bases, backbone parts and bonds are instanced meshes, and their positions are only rewritten when something moves. The 3D view renders on demand. The gel draws to a canvas straight from the store, so React does not re-render on each frame.

## Deploy to Vercel

1. Push this folder to a GitHub repository, including `package.json` and `package-lock.json`.
2. Import the repository in Vercel. If the app sits in a subfolder, choose that folder as the root.
3. Use the Vite preset, `npm run build` as the build command and `dist` as the output directory.
4. Deploy, then open the public address and try the helix, a mutation, the gel and gene expression.

It is a static site with no backend and no API keys, so any static host works.

## Limitations

- Sequences are fictional unless marked as real, and every experiment is a simplified teaching simulation.
- Translation starts at the first base and needs an opening `ATG`. Introns, untranslated regions, alternative starts and RNA processing are left out.
- A sequence alone does not predict how a protein folds or works, and the app does not try to.
- Gel distances follow a simple logarithmic curve. They are not measured data.
- The KRAS example is for teaching and is not for clinical use.
- Saved experiments live in this browser only.
