# Chord Trainer

A browser page for practising chord progressions on a MIDI keyboard. Pick a key, and the page gives you a sequence of chords from that key. Play each one on your MIDI keyboard to move to the next.

It is a purely frontend app (React + Vite). There is no backend: MIDI input comes straight from the browser through the [Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API).

## Features

- **Any key:** all 12 tonics, major or minor, with note names spelled for the key (E♭ major uses A♭ and B♭; G♯ minor's raised 7th is F𝄪).
- **Sequences:** common progressions (I–V–vi–IV, ii–V–I, i–iv–V–i, …) or random chords from the key (3–8 chords). In minor keys, the progressions that use V take it from harmonic minor.
- **Chord detection:** a chord counts when you hold exactly its notes, in any voicing, inversion or octave, with doubled notes allowed. The sustain pedal is ignored, so only keys you are holding count. The page also names whatever you are playing, e.g. `Am/C`.
- **Options:**
  - Seventh chords.
  - Show chord names: turn off to see only Roman numerals.
  - Root in bass: only root position counts.
  - Hints: shows the target notes on the on-screen keyboard and colours held keys green or red.
- **Progress:** each sequence is timed. The page shows sequences completed and your best time for the session.
- **MIDI inputs:** listen to all inputs or pick one. Devices can be plugged in or unplugged while the page is open.
- **No device?** Click the on-screen keys to toggle notes on and off.

Keyboard shortcut: <kbd>Enter</kbd> starts a new sequence.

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
| `src/trainer.js` | Reducer for trainer state: held notes, current sequence, progress and stats |
| `src/useMidi.js` | Web MIDI hook: access, input list, note on and off events |
| `src/Keyboard.jsx` | On-screen piano keyboard |
| `src/App.jsx` | The page: settings, chord cards, status |
