import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

class SilentAudio {
  static srcs: string[] = []
  preload = ''
  playbackRate = 0
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(src: string) {
    SilentAudio.srcs.push(src)
  }
  play() {
    return Promise.resolve()
  }
  pause() {}
  removeAttribute() {}
  load() {}
}

async function voiceWith(env: Record<string, string>) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  vi.stubGlobal('Audio', SilentAudio)
  SilentAudio.srcs = []
  vi.resetModules()
  return import('../src/cosette/voice')
}

test('VITE_COSETTE_VOICE_URL switches the voice on and serves the clips from that place', async () => {
  const { speak, speaking, stopVoice } = await voiceWith({ VITE_COSETTE_VOICE: '', VITE_COSETTE_VOICE_URL: 'https://vps.example/cosette/voice' })
  speak(['hello', 'n.2'])
  expect(speaking()).toBe(true)
  expect(SilentAudio.srcs).toEqual(['https://vps.example/cosette/voice/hello.ogg', 'https://vps.example/cosette/voice/n.2.ogg'])
  stopVoice()
  expect(speaking()).toBe(false)
})

test('VITE_COSETTE_VOICE=on serves the clips with the site', async () => {
  const { speak, stopVoice } = await voiceWith({ VITE_COSETTE_VOICE: 'on', VITE_COSETTE_VOICE_URL: '' })
  speak(['hello'])
  expect(SilentAudio.srcs).toEqual(['/mnemo/voice/hello.ogg'])
  stopVoice()
})

test('any other value keeps her silent', async () => {
  const { speak, speaking } = await voiceWith({ VITE_COSETTE_VOICE: 'yes', VITE_COSETTE_VOICE_URL: '  ' })
  speak(['hello'])
  expect(speaking()).toBe(false)
  expect(SilentAudio.srcs).toEqual([])
})
