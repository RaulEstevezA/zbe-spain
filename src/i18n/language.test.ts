/** Tests for the site-wide language order: stored language, browser language, English. */
import { describe, expect, it } from 'vitest'
import { LANGUAGE_STORAGE_KEY, readStoredLanguage, resolveLanguage, storeLanguage } from './language'

describe('resolveLanguage', () => {
  it('uses the stored language first', () => {
    expect(resolveLanguage('en', 'es-ES')).toBe('en')
    expect(resolveLanguage('es', 'en-GB')).toBe('es')
  })

  it('falls back to the browser language when nothing valid is stored', () => {
    expect(resolveLanguage(null, 'es-ES')).toBe('es')
    expect(resolveLanguage('fr', 'ES')).toBe('es')
  })

  it('uses English when the browser language is not available', () => {
    expect(resolveLanguage(null, 'fr-FR')).toBe('en')
    expect(resolveLanguage(null, '')).toBe('en')
  })
})

describe('language storage', () => {
  it('reads and writes the shared lang key', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    }
    storeLanguage(storage, 'es')
    expect(values.get(LANGUAGE_STORAGE_KEY)).toBe('es')
    expect(readStoredLanguage(storage)).toBe('es')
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
    expect(readStoredLanguage(blocked)).toBeNull()
    expect(() => storeLanguage(blocked, 'en')).not.toThrow()
  })
})
