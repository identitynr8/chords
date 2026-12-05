# Chord Trainer

A browser page for practising chord progressions on a MIDI keyboard. Pick a key, and the page gives you an endless stream of chords from that key. Play each one on your MIDI keyboard. The page waits until you play the right chord, then moves to the next one.

It is a purely frontend app (React + Vite). There is no backend: MIDI input comes straight from the browser through the [Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API).

## Features

- **Any key:** pick it on a circle of fifths (major keys outside, relative minors inside). Note names are spelled for the key (E♭ major uses A♭ and B♭; G♯ minor's raised 7th is F𝄪).
- **Key signature:** drawn on a treble staff under the key name, with the sharps or flats listed below it, followed by the notes of the scale.
- **Endless chord stream:** common progressions played back to back (I–V–vi–IV, ii–V–I, i–iv–V–i, …), including some with suspended chords that resolve (I–Vsus4–V–I, Isus2–I–IVsus2–IV, …), or random chords from the key. The page shows three cards: the chord just played, the chord to play now (under a fixed arrow) and the one after it. When you move on, the cards slide left under the arrow. In minor keys, the progressions that use V take it from harmonic minor.
- **Chord detection:** a chord counts when you hold exactly its notes, in any voicing, inversion or octave, with doubled notes allowed. The sustain pedal is ignored, so only keys you are holding count. Once the chord is right, its card turns green; release all keys to move on to the next chord. The page also names whatever you are playing, e.g. `Am/C` or `Gsus4`, including sus2, sus4 and 7sus4 chords.
- **Chord types:** triads, seventh chords, or a mix where each chord is randomly one or the other. With seventh chords, a Vsus4 becomes V7sus4; sus2 chords stay triads.
- **Options:**
  - Show chord names: turn off to see only Roman numerals.
  - Highlight scale: tints the keys of the selected scale light blue on the on-screen keyboard (natural minor in minor keys).
- **MIDI inputs:** listen to all inputs or pick one. Devices can be plugged in or unplugged while the page is open.
- **On-screen keyboard:** five octaves (C2–C7), widened if you play outside them. It shows the keys you are holding: green if the note belongs to the current chord, red if it does not. It is display only: a MIDI keyboard is required.

## Browser support

Web MIDI works in Chrome, Edge and Opera, and in Firefox after it asks for permission. Safari does not support it. The page needs a secure context, which `localhost` counts as. The browser asks for permission to use MIDI on the first visit.

## Development

```sh
npm install
npm run dev      # start the dev server
npm run build    # production build into dist/
npm run preview  # serve the production build
npm run lint     # oxlint
```

The output of `npm run build` is a set of static files: you can host them on any static host.

## Deployment

`.github/workflows/deploy.yml` lints and builds the app, then publishes it to GitHub Pages. It runs on every push to `main`, or by hand from the Actions tab. The base path is set automatically: `/<repo>/` for a project site, `/` for a user or organization site.

One-time setup: in the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**.

## Project structure

| File | Purpose |
| --- | --- |
| `src/theory.js` | Key spelling, diatonic chords, progressions, chord matching and naming |
| `src/trainer.js` | Reducer for trainer state: held notes, the queue of chords and progress |
| `src/useMidi.js` | Web MIDI hook: access, input list, note on and off events |
| `src/Keyboard.jsx` | On-screen piano keyboard |
| `src/KeySignature.jsx` | Key signature on a treble staff |
| `src/CircleOfFifths.jsx` | Circle-of-fifths key picker |
| `src/App.jsx` | The page: settings, chord cards, status |
| `src/App.css`, `src/index.css` | Styles; the warm colour palette (light and dark) is in `index.css` |
| `public/favicon.svg` | Favicon |
