/**
 * Texts that explain each verdict, shared by the map legend and the zone panel.
 * A verdict is never shown by colour alone: these texts always go with it.
 */
import type { Language } from '../i18n/language'
import type { ConditionReason, Verdict } from './restriction'

/** Name and one-sentence explanation of a verdict. */
export interface VerdictText {
  name: string
  description: string
}

/** Verdict texts in each language, in the order the legend shows them. */
export const VERDICT_TEXTS: Record<Verdict, Record<Language, VerdictText>> = {
  blocked: {
    es: { name: 'Prohibida', description: 'Tu etiqueta no puede entrar ahora y se multa.' },
    en: { name: 'Forbidden', description: 'Your label cannot enter now and fines apply.' },
  },
  warning: {
    es: { name: 'Prohibida, en aviso', description: 'Tu etiqueta no puede entrar, pero aún no se multa.' },
    en: { name: 'Forbidden, warning period', description: 'Your label cannot enter, but no fines yet.' },
  },
  conditional: {
    es: { name: 'Con condiciones', description: 'Depende del horario, de episodios de contaminación u otras condiciones.' },
    en: { name: 'With conditions', description: 'Depends on the time, pollution episodes or other conditions.' },
  },
  allowed: {
    es: { name: 'Permitida', description: 'Ninguna regla publicada restringe ahora tu etiqueta.' },
    en: { name: 'Allowed', description: 'No published rule restricts your label now.' },
  },
  unknown: {
    es: { name: 'Sin reglas publicadas', description: 'La fuente no publica las reglas de esta zona.' },
    en: { name: 'No published rules', description: 'The source does not publish the rules of this zone.' },
  },
}

/** Explanation of each condition that keeps a rule from forbidding entry outright now. */
export const CONDITION_TEXTS: Record<ConditionReason, Record<Language, string>> = {
  schedule: { es: 'Solo en otro horario.', en: 'Only at other times.' },
  episodes: { es: 'Solo durante episodios de contaminación.', en: 'Only during pollution episodes.' },
  fuel: { es: 'Depende del combustible.', en: 'Depends on the fuel.' },
  conditional_access: {
    es: 'Acceso con condiciones (por ejemplo, un número de días al año).',
    en: 'Access with conditions (for example, a number of days a year).',
  },
  parking_only: { es: 'Solo para ir a un aparcamiento.', en: 'Only to reach a car park.' },
  signposted_streets: { es: 'Solo en las calles señalizadas.', en: 'Only in signposted streets.' },
}
