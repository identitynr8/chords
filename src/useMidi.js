import { useEffect, useState } from 'react'

const supported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator

/**
 * Connects to Web MIDI and reports note events through `onEvent`, which receives
 * { type: 'noteOn' | 'noteOff', note } or { type: 'allOff' }. It should be stable (e.g. a dispatch).
 * inputId: 'all' or the id of a single input; if that input is not connected, all inputs are used.
 */
export function useMidi(inputId, onEvent) {
  const [status, setStatus] = useState(supported ? 'pending' : 'unsupported')
  const [access, setAccess] = useState(null)
  const [inputs, setInputs] = useState([])

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    let midiAccess = null
    navigator.requestMIDIAccess().then(
      (a) => {
        if (cancelled) return
        midiAccess = a
        const refresh = () =>
          setInputs([...a.inputs.values()].map((i) => ({ id: i.id, name: i.name, state: i.state })))
        refresh()
        a.onstatechange = refresh
        setAccess(a)
        setStatus('ready')
      },
      () => !cancelled && setStatus('denied'),
    )
    return () => {
      cancelled = true
      if (midiAccess) midiAccess.onstatechange = null
    }
  }, [])

  useEffect(() => {
    if (!access) return
    const all = [...access.inputs.values()]
    const chosen = all.filter((i) => i.id === inputId && i.state === 'connected')
    const ports = chosen.length > 0 ? chosen : all
    const onMessage = (e) => {
      const [status, note, velocity] = e.data
      const type = status & 0xf0
      if (type === 0x90 && velocity > 0) onEvent({ type: 'noteOn', note })
      else if (type === 0x80 || (type === 0x90 && velocity === 0)) onEvent({ type: 'noteOff', note })
      else if (type === 0xb0 && (note === 120 || note === 123)) onEvent({ type: 'allOff' })
    }
    ports.forEach((p) => (p.onmidimessage = onMessage))
    return () => {
      ports.forEach((p) => (p.onmidimessage = null))
      onEvent({ type: 'allOff' })
    }
  }, [access, inputs, inputId, onEvent])

  return { status, inputs }
}
