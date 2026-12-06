/**
 * Errors of the external services used to plan a route (OSRM and Nominatim), with a
 * reason the interface can explain, and the fetch helper that produces them.
 */

/** Why a request to an external service failed. */
export type ServiceErrorKind = 'offline' | 'timeout' | 'network' | 'rate_limit' | 'http' | 'format' | 'not_found'

/** Error raised by the routing and search services. */
export class ServiceError extends Error {
  readonly kind: ServiceErrorKind

  constructor(kind: ServiceErrorKind, message: string) {
    super(message)
    this.name = 'ServiceError'
    this.kind = kind
  }
}

/** Longest wait for a routing or search response. */
const TIMEOUT_MS = 15_000

/**
 * Requests a JSON document and turns every failure into a {@link ServiceError}.
 *
 * @param fetchFn The fetch implementation, normally the browser's `fetch`.
 * @param url Address to request.
 * @param online Whether the browser reports a connection.
 * @returns The parsed JSON body.
 * @throws {ServiceError} When the request fails, the service refuses it or the body is not JSON.
 */
export async function fetchJson(fetchFn: typeof fetch, url: URL, online: boolean): Promise<unknown> {
  if (!online) throw new ServiceError('offline', 'The browser is offline.')
  let response: Response
  try {
    response = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new ServiceError('timeout', `${url.host} took too long.`)
    throw new ServiceError('network', `${url.host} could not be reached.`)
  }
  if (response.status === 429) throw new ServiceError('rate_limit', `${url.host} refused the request: too many requests.`)
  // OSRM answers "no route" with status 400 and a JSON body, so 400 is read like a success.
  if (!response.ok && response.status !== 400) throw new ServiceError('http', `${url.host} answered with status ${response.status}.`)
  try {
    return await response.json()
  } catch {
    throw new ServiceError('format', `${url.host} did not answer with JSON.`)
  }
}
