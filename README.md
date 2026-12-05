# Chord Trainer

A browser page for learning common chords and chord progressions in every key on a MIDI keyboard. Pick a key, and the page gives you an endless stream of chords from that key. Play each one on your MIDI keyboard. The page waits until you play the right chord, then moves to the next one. It can move through all the keys for you, drill one progression in all 12 keys, ask for inversions and smooth bass lines, take chords as block or broken chords, and keep track of which chords and keys take you longest and how that changes over time.

It is a purely frontend app (React + Vite). There is no backend: MIDI input comes straight from the browser through the [Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API).

## Features

- **Any key:** pick it on a circle of fifths (major keys outside, relative minors inside). Note names are spelled for the key (E♭ major uses A♭ and B♭; G♯ minor's raised 7th is F𝄪).
- **Key signature:** drawn on a treble staff under the key name, with the sharps or flats listed below it, followed by the notes of the scale.
- **Endless chord stream:** common progressions played back to back, one progression drilled in every key, or random chords from the key. The page shows three cards: the chord just played, the chord to play now (under a fixed arrow) and the one after it. When you move on, the cards slide left under the arrow.
- **Progressions:** over 40, each shown under the cards with its name (if it has one) and its numerals, with the current chord highlighted. They include:
  - the everyday ones: I–IV–V–I, the pop progression I–V–vi–IV, ii–V–I, the 50s progression, the turnaround I–vi–ii–V, the circle progression, the Andalusian cadence i–VII–VI–V, …
  - suspended chords that resolve: I–Vsus4–V–I, Isus2–I–IVsus2–IV, …
  - borrowed chords: ♭VII, ♭VI, ♭III and iv in major keys (I–♭VII–IV–I, the minor plagal cadence I–IV–iv–I, the Aeolian cadence I–♭VI–♭VII–I); Dorian IV and the Picardy third in minor keys
  - secondary dominants: V7/V, V7/vi, V7/ii, V7/IV in major; V7/iv, V7/III in minor; the extended turnaround iii–VI7–ii–V–I
  - more well-known sequences: the royal road IV–V–iii–vi, the deceptive cadence, Pachelbel's canon progression, the backdoor ii–V (iv7–♭VII7–I), the changes of the 12-bar blues (I7–IV7–I7–V7–IV7–I7) and the minor blues, the minor turnaround, the Aeolian vamp i–VI–VII–i and the Dorian vamp i7–IV7
  - in minor keys, V and vii° come from harmonic minor.
- **One progression in every key:** choose "One progression" and pick a progression from the list. It is played once in each key, round the circle of fifths or in a shuffled order that covers all 12 keys before repeating, with a "Key 3 of 12" counter.
- **Chord detection:** a chord counts when you hold exactly its notes, in any voicing, inversion or octave, with doubled notes allowed (unless a bass note is asked for, see Bass). The sustain pedal is ignored, so only keys you are holding count. Once the chord is right, its card turns green; release all keys to move on to the next chord. You don't have to let go of everything: pressing a key that isn't in the chord also moves on (so you can keep a shared bass note down, e.g. D from Dm to G/D), as does letting go of keys so that the ones still held form the next chord. The page also names whatever you are playing, e.g. `Am/C`, `Gsus4` or `Fmaj9`.
- **Chord types:**
  - Triads, or Sevenths. With sevenths, a Vsus4 becomes V7sus4; sus2 chords stay triads.
  - Extended: each chord becomes a 6, add9 or 9 chord (C6, Dm(add9), Fmaj9, G9, …) that fits the key, or a seventh chord where none does.
  - Mixed: each chord is randomly a triad, a seventh or an extended chord.
  - Secondary dominants are always seventh chords, and borrowed chords in minor keys are always triads.
- **Playing:**
  - Block chords: hold all the chord's notes at once.
  - Broken chords: play the notes one after another, in any order and octave; you don't have to hold them.
    - When a bass note is asked for (see Bass), it must be the first note.
    - Correct notes turn green and stay lit after you release them; they are also listed under the cards.
    - A wrong note (not in the chord, or a chord tone played before the bass note) turns red while you hold it and doesn't count. It doesn't undo anything: the correct notes you played before it still count and stay green.
    - Broken chords are not timed (see Your times).
- **Bass:**
  - Any: any voicing counts.
  - Inversions: each chord asks for a bass note (C/E, G7/F), which must be the lowest note you play. With chord names hidden, the card says which inversion instead.
  - Smooth bass line: like Inversions, but each bass note is the chord tone nearest the previous one, so the bass moves by step (C – G/B – Am – F/A), the way chords are voiced in songs.
  - Added 6ths and 9ths are never asked for in the bass. On the on-screen keyboard, a wrong lowest note is red.
- **Change key:** move to a new key every 1, 2, 4 or 8 progressions, either round the circle of fifths or at random (staying major or minor). The heading, key signature, circle and scale follow the key you are playing, and the first card in a new key is labelled with it. When drilling one progression, the key changes after every pass, so "Off" is not offered.
- **Options:**
  - Show chord names: turn off to see only Roman numerals.
  - Highlight scale: tints the keys of the selected scale light blue on the on-screen keyboard (natural minor in minor keys).
  - Show chord tones when stuck: after 5 seconds on a chord, shows its tones as intervals above the root (1 – ♭3 – 5 – ♭7), and which one is in the bass. On by default.
- **Your times:** a panel under the keyboard with one tab per key you have practised.
  - Each tab shows the key's average time, and opens a chart of your average time per day in that key (the last 30 days you practised it; hover a column for its numbers) and a list of that key's chords, slowest first.
  - Tabs are in a fixed order: major keys round the circle of fifths, then minor keys.
  - The panel shows the key you are playing, following key changes, until you pick a tab yourself.
  - A block chord is timed from when it becomes current until you play it, and the average follows your last 10 or so attempts. Pauses over 15 seconds count as 15 seconds. Broken chords are not timed, as the time would measure finger speed as much as knowing the chord.
  - Chords are timed per key: G in C major is timed separately from G in G major.
  - Times, and a year of daily history, are saved in the browser's local storage, so there is no account and nothing leaves your computer. Reset clears them.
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
npm test         # unit tests (Vitest)
npm run test:watch
```

The tests cover the music theory (spelling, chords, progressions, the chord stream, key changes, inversions, chord naming), the trainer state, and the saved settings and practice times. The deploy workflow runs them before building.

The output of `npm run build` is a set of static files: you can host them on any static host.

## Deployment

`.github/workflows/deploy.yml` lints, tests and builds the app, then publishes it to GitHub Pages. It runs on every push to `main`, or by hand from the Actions tab. The base path is set automatically: `/<repo>/` for a project site, `/` for a user or organization site.

One-time setup: in the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**.

## Project structure

| File | Purpose |
| --- | --- |
| `src/theory.js` | Key spelling, chords (diatonic, borrowed, dominant and secondary dominant 7ths), progressions, the chord stream with key changes and drills, inversions and bass lines, chord matching, naming and formulas |
| `src/trainer.js` | Reducer for trainer state: held notes, the queue of chords and progress |
| `src/settings.js` | Saves and restores settings, the current key and the MIDI input |
| `src/stats.js` | Practice times per chord (in each key) and per key, and daily history, saved in local storage |
| `src/Stats.jsx` | "Your times" panel: a tab per key with a progress chart and the slowest chords |
| `src/theory.test.js`, `src/trainer.test.js`, `src/storage.test.js` | Unit tests for the theory, the trainer state, and saved settings and times |
| `src/useMidi.js` | Web MIDI hook: access, input list, note on and off events |
| `src/Keyboard.jsx` | On-screen piano keyboard |
| `src/KeySignature.jsx` | Key signature on a treble staff |
| `src/CircleOfFifths.jsx` | Circle-of-fifths key picker |
| `src/App.jsx` | The page: settings, chord cards, status |
| `src/App.css`, `src/index.css` | Styles; the warm colour palette (light and dark) is in `index.css` |
| `public/favicon.svg` | Favicon |
