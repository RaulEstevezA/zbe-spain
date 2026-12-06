/** Tests for the saved environmental label. */
import { describe, expect, it } from 'vitest'
import { LABEL_STORAGE_KEY, readLabel, storeLabel } from './label-preference'

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

describe('label preference', () => {
  it('saves and reads a label', () => {
    const storage = memoryStorage()
    storeLabel(storage, 'ECO')
    expect(storage.values.get(LABEL_STORAGE_KEY)).toBe('ECO')
    expect(readLabel(storage)).toBe('ECO')
  })

  it('ignores missing or unknown values', () => {
    expect(readLabel(memoryStorage())).toBeNull()
    expect(readLabel(memoryStorage({ [LABEL_STORAGE_KEY]: 'Z' }))).toBeNull()
  })

  it('does not fail when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readLabel(blocked)).toBeNull()
    expect(() => storeLabel(blocked, 'B')).not.toThrow()
  })
})
