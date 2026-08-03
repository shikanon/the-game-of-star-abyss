import type { LayerId } from '../game/types'

type Cue = 'select' | 'confirm' | 'alert' | 'ascend'

const tracks: Record<LayerId, { src: string; volume: number }> = {
  1: { src: '/assets/audio/l2-awakened-council-source.mp3', volume: 0.22 },
  2: { src: '/assets/audio/l2-awakened-council-source.mp3', volume: 0.25 },
  3: { src: '/assets/audio/l2-awakened-council-source.mp3', volume: 0.27 },
  4: { src: '/assets/audio/l2-awakened-council-source.mp3', volume: 0.3 },
  5: { src: '/assets/audio/l5-victory-source.mp3', volume: 0.32 },
}

/**
 * Audio starts only from an explicit player gesture. This respects mobile
 * autoplay policies and keeps remote BGM out of the first render critical path.
 * UI cues use Web Audio oscillators, avoiding dozens of tiny network assets.
 */
class GameAudio {
  private enabled = false
  private musicVolume = .6
  private music: HTMLAudioElement | null = null
  private context: AudioContext | null = null

  enableForLayer(layer: LayerId) {
    this.enabled = true
    this.playLayer(layer)
    this.playCue('confirm')
  }

  toggle(layer: LayerId) {
    this.enabled = !this.enabled
    if (this.enabled) this.playLayer(layer)
    else this.music?.pause()
    return this.enabled
  }

  setMusicVolume(value: number) {
    this.musicVolume = Math.min(1, Math.max(0, value))
    if (this.music) this.music.volume = this.trackVolume(this.music.src)
  }

  playLayer(layer: LayerId) {
    if (!this.enabled) return
    const track = tracks[layer]
    if (!this.music) {
      this.music = new Audio()
      this.music.loop = true
      this.music.preload = 'metadata'
    }
    this.music.volume = track.volume * this.musicVolume
    if (!this.music.src.endsWith(track.src)) {
      this.music.src = track.src
      this.music.currentTime = 0
    }
    void this.music.play().catch(() => {
      // A restored save has no fresh gesture. The visible audio toggle lets the
      // player start it later; failure is not a simulation failure.
    })
  }

  playCue(cue: Cue) {
    if (!this.enabled || typeof window === 'undefined') return
    const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext
    if (!AudioContextCtor) return
    this.context ??= new AudioContextCtor()
    void this.context.resume().catch(() => undefined)
    const now = this.context.currentTime
    const frequencies: Record<Cue, [number, number, number]> = {
      select: [420, 510, 0.045],
      confirm: [420, 720, 0.11],
      alert: [250, 180, 0.12],
      ascend: [340, 1040, 0.32],
    }
    const [from, to, duration] = frequencies[cue]
    const oscillator = this.context.createOscillator()
    const gain = this.context.createGain()
    oscillator.type = cue === 'alert' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(from, now)
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(cue === 'ascend' ? 0.07 : 0.045, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(gain).connect(this.context.destination)
    oscillator.start(now)
    oscillator.stop(now + duration + 0.02)
  }

  dispose() {
    this.music?.pause()
    this.music = null
    void this.context?.close()
    this.context = null
  }

  private trackVolume(source: string) {
    const track = Object.values(tracks).find((candidate) => source.endsWith(candidate.src))
    return (track?.volume ?? .25) * this.musicVolume
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}

export const gameAudio = new GameAudio()
