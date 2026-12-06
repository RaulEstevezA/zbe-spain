/**
 * Downloads the zones from Atlas ZBE (https://datos.atlaszbe.es/v1/).
 *
 * The files are read on every visit, so new zones and boundary changes appear without
 * publishing the demo again. Atlas ZBE allows requests from any origin (CORS) and needs
 * no key. The fetch function is a parameter so the loader can be tested without network.
 */
import { parseAtlasZones, ZoneFormatError } from './atlas-zbe-parser'
import type { ZoneDataset } from './zone'

/** Base address of version 1 of the Atlas ZBE open data. */
export const ATLAS_ZBE_BASE_URL = 'https://datos.atlaszbe.es/v1/'

/** Longest wait for the zones file (1.4 MB, about 250 KB compressed) before giving up. */
const TIMEOUT_MS = 20_000

/** Why the zones could not be loaded, so the interface can say what to do. */
export type ZoneLoadErrorKind = 'offline' | 'timeout' | 'network' | 'http' | 'format'

/** Error raised by {@link loadAtlasZones}. */
export class ZoneLoadError extends Error {
  readonly kind: ZoneLoadErrorKind
  /** HTTP status when `kind` is `http`. */
  readonly status?: number

  constructor(kind: ZoneLoadErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'ZoneLoadError'
    this.kind = kind
    this.status = status
  }
}

/**
 * Reads the generation date from `meta.json`. It is optional: if it fails, the zones are
 * still shown, only without their date.
 */
async function loadGeneratedAt(fetchFn: typeof fetch, signal: AbortSignal): Promise<string | null> {
  try {
    const response = await fetchFn(new URL('meta.json', ATLAS_ZBE_BASE_URL), { signal })
    if (!response.ok) return null
    const meta: unknown = await response.json()
    const value = typeof meta === 'object' && meta !== null ? (meta as Record<string, unknown>).generatedAt : null
    return typeof value === 'string' ? value : null
  } catch {
    return null
  }
}

/**
 * Downloads and reads every zone.
 *
 * @param fetchFn The fetch implementation, normally the browser's `fetch`.
 * @param online Whether the browser reports a connection, normally `navigator.onLine`.
 * @returns The zones, their credits and the generation date.
 * @throws {ZoneLoadError} When the zones cannot be downloaded or read.
 */
export async function loadAtlasZones(fetchFn: typeof fetch = fetch, online = navigator.onLine): Promise<ZoneDataset> {
  if (!online) throw new ZoneLoadError('offline', 'The browser is offline.')

  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const generatedAt = loadGeneratedAt(fetchFn, signal)

  let response: Response
  try {
    response = await fetchFn(new URL('zonas.json', ATLAS_ZBE_BASE_URL), { signal })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ZoneLoadError('timeout', 'Atlas ZBE took too long to respond.')
    }
    throw new ZoneLoadError('network', 'Atlas ZBE could not be reached.')
  }
  if (!response.ok) throw new ZoneLoadError('http', `Atlas ZBE answered with status ${response.status}.`, response.status)

  try {
    return parseAtlasZones(await response.json(), await generatedAt)
  } catch (error) {
    if (error instanceof ZoneFormatError || error instanceof SyntaxError) {
      throw new ZoneLoadError('format', 'The Atlas ZBE file does not have the expected format.')
    }
    throw error
  }
}
