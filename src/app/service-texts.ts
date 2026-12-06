/**
 * Explanations of the failures of the address search (Nominatim) and the route service
 * (OSRM), each with what the visitor can do.
 */
import type { Language } from '../i18n/language'
import type { ServiceErrorKind } from '../routing/service-error'

/** Which service failed. */
export type Service = 'search' | 'route' | 'parking'

/** Why a request failed: a {@link ServiceErrorKind}, or a bug in the demo. */
export type ServiceFailure = ServiceErrorKind | 'unexpected'

const NAMES: Record<Service, Record<Language, string>> = {
  search: { es: 'El buscador de direcciones', en: 'The address search' },
  route: { es: 'El servicio de rutas', en: 'The route service' },
  parking: { es: 'La búsqueda de aparcamientos', en: 'The car park search' },
}

/**
 * Explains a failure.
 *
 * @param service The service that failed.
 * @param failure Why it failed.
 * @param language The page language.
 */
export function failureText(service: Service, failure: ServiceFailure, language: Language): string {
  const name = NAMES[service][language]
  const en = language === 'en'
  switch (failure) {
    case 'offline':
      return en ? 'There is no internet connection. Connect and try again.' : 'No hay conexión a Internet. Conéctate y vuelve a intentarlo.'
    case 'timeout':
      return en ? `${name} took too long to respond. Try again.` : `${name} ha tardado demasiado en responder. Vuelve a intentarlo.`
    case 'rate_limit':
      return en
        ? `${name} is receiving too many requests. Wait a minute and try again.`
        : `${name} está recibiendo demasiadas peticiones. Espera un minuto y vuelve a intentarlo.`
    case 'network':
    case 'http':
      return en
        ? `${name} is not available right now. Try again in a few minutes.`
        : `${name} no está disponible ahora mismo. Vuelve a intentarlo en unos minutos.`
    case 'format':
      return en ? `${name} gave an answer the demo cannot read.` : `${name} ha dado una respuesta que la demo no puede leer.`
    case 'not_found':
      return service === 'route'
        ? en
          ? 'There is no road route between these two points. Try points closer to a street.'
          : 'No hay ruta por carretera entre estos dos puntos. Prueba con puntos más cerca de una calle.'
        : en
          ? 'Nothing found. Try another address or pick the point on the map.'
          : 'No se ha encontrado nada. Prueba con otra dirección o marca el punto en el mapa.'
    case 'unexpected':
      return en ? 'An unexpected error occurred. Reload the page.' : 'Ha ocurrido un error inesperado. Recarga la página.'
  }
}
