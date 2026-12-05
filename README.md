# Chord Trainer

A browser page for learning common chords and chord progressions in every key on a MIDI keyboard. Pick a key, and the page gives you an endless stream of chords from that key. Play each one on your MIDI keyboard. The page waits until you play the right chord, then moves to the next one. It can move through all the keys for you, and it keeps track of which chords and keys take you longest.

It is a purely frontend app (React + Vite). There is no backend: MIDI input comes straight from the browser through the [Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API).

## Features

- **Any key:** pick it on a circle of fifths (major keys outside, relative minors inside). Note names are spelled for the key (E♭ major uses A♭ and B♭; G♯ minor's raised 7th is F𝄪).
- **Key signature:** drawn on a treble staff under the key name, with the sharps or flats listed below it, followed by the notes of the scale.
- **Endless chord stream:** common progressions played back to back, or random chords from the key. The page shows three cards: the chord just played, the chord to play now (under a fixed arrow) and the one after it. When you move on, the cards slide left under the arrow.
- **Progressions:** over 30, each shown under the cards with its name (if it has one) and its numerals, with the current chord highlighted. They include:
  - the everyday ones: I–IV–V–I, the pop progression I–V–vi–IV, ii–V–I, the 50s progression, the turnaround I–vi–ii–V, the circle progression, the Andalusian cadence i–VII–VI–V, …
  - suspended chords that resolve: I–Vsus4–V–I, Isus2–I–IVsus2–IV, …
  - borrowed chords: ♭VII, ♭VI, ♭III and iv in major keys (I–♭VII–IV–I, the minor plagal cadence I–IV–iv–I, the Aeolian cadence I–♭VI–♭VII–I); Dorian IV and the Picardy third in minor keys
  - secondary dominants: V7/V, V7/vi, V7/ii, V7/IV in major; V7/iv, V7/III in minor
  - in minor keys, V and vii° come from harmonic minor.
- **Chord detection:** a chord counts when you hold exactly its notes, in any voicing, inversion or octave, with doubled notes allowed. The sustain pedal is ignored, so only keys you are holding count. Once the chord is right, its card turns green; release all keys to move on to the next chord. The page also names whatever you are playing, e.g. `Am/C`, `Gsus4` or `Fmaj9`.
- **Chord types:**
  - Triads, or Sevenths. With sevenths, a Vsus4 becomes V7sus4; sus2 chords stay triads.
  - Extended: each chord becomes a 6, add9 or 9 chord (C6, Dm(add9), Fmaj9, G9, …) that fits the key, or a seventh chord where none does.
  - Mixed: each chord is randomly a triad, a seventh or an extended chord.
  - Secondary dominants are always seventh chords, and borrowed chords in minor keys are always triads.
- **Change key:** move to a new key every 1, 2, 4 or 8 progressions, either round the circle of fifths or at random (staying major or minor). The heading, key signature, circle and scale follow the key you are playing, and the first card in a new key is labelled with it.
- **Options:**
  - Show chord names: turn off to see only Roman numerals.
  - Highlight scale: tints the keys of the selected scale light blue on the on-screen keyboard (natural minor in minor keys).
  - Focus on weak spots: picks slow chords, progressions and (with random key changes) keys more often. Chords and keys you have not played yet count as slow.
- **Your times:** a panel under the keyboard with one tab per key you have practised.
  - Each tab shows the key's average time, and opens a list of that key's chords, slowest first.
  - Tabs are in a fixed order: major keys round the circle of fifths, then minor keys.
  - The panel shows the key you are playing, following key changes, until you pick a tab yourself.
  - A chord is timed from when it becomes current until you play it, and the average follows your last 10 or so attempts. Pauses over 15 seconds count as 15 seconds.
  - Chords are timed per key: G in C major is timed separately from G in G major.
  - Times are saved in the browser's local storage, so there is no account and nothing leaves your computer. Reset clears them.
- **MIDI inputs:** listen to all inputs or pick one. Devices can be plugged in or unplugged while the page is open. If the input you picked is not connected, the page listens to all inputs.
- **Remembers your settings:** all settings, the key you are playing (also after automatic key changes) and the MIDI input are saved in local storage, so a refresh carries on where you left off.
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
| `src/theory.js` | Key spelling, chords (diatonic, borrowed, secondary dominants), progressions, the chord stream with key changes, chord matching and naming |
| `src/trainer.js` | Reducer for trainer state: held notes, the queue of chords and progress |
| `src/settings.js` | Saves and restores settings, the current key and the MIDI input |
| `src/stats.js` | Practice times per chord (in each key) and per key, saved in local storage |
| `src/Stats.jsx` | "Your times" panel, with a tab per key |
| `src/useMidi.js` | Web MIDI hook: access, input list, note on and off events |
| `src/Keyboard.jsx` | On-screen piano keyboard |
| `src/KeySignature.jsx` | Key signature on a treble staff |
| `src/CircleOfFifths.jsx` | Circle-of-fifths key picker |
| `src/App.jsx` | The page: settings, chord cards, status |
| `src/App.css`, `src/index.css` | Styles; the warm colour palette (light and dark) is in `index.css` |
| `public/favicon.svg` | Favicon |
