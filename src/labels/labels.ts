/**
 * Environmental labels of the DGT (Spanish traffic authority).
 *
 * The codes are the ones used by the Atlas ZBE rules (`reglas[].etiquetas`): `A` means
 * a vehicle without a label. The list goes from the least to the most restricted label,
 * the order in which the menu and the map show them.
 */
import type { Language } from '../i18n/language'

/** Label code as published by Atlas ZBE. */
export type LabelCode = '0' | 'ECO' | 'C' | 'B' | 'A'

/** A label with the texts the interface shows for it. */
export interface Label {
  code: LabelCode
  /** Name shown on the label card. */
  name: Record<Language, string>
  /** Which vehicles usually carry it. Indicative: the official label is the DGT's. */
  vehicles: Record<Language, string>
}

/** Every label, from the least to the most restricted. */
export const LABELS: readonly Label[] = [
  {
    code: '0',
    name: { es: 'Cero emisiones', en: 'Zero emissions' },
    vehicles: {
      es: 'Eléctricos e híbridos enchufables con más de 40 km de autonomía.',
      en: 'Electric and plug-in hybrid vehicles with over 40 km of electric range.',
    },
  },
  {
    code: 'ECO',
    name: { es: 'ECO', en: 'ECO' },
    vehicles: {
      es: 'Híbridos, enchufables con menos de 40 km de autonomía y vehículos de gas.',
      en: 'Hybrids, plug-in hybrids with under 40 km of electric range and gas vehicles.',
    },
  },
  {
    code: 'C',
    name: { es: 'Etiqueta C', en: 'Label C' },
    vehicles: {
      es: 'Por lo general, gasolina desde 2006 y diésel desde septiembre de 2015.',
      en: 'Usually petrol cars from 2006 and diesel cars from September 2015.',
    },
  },
  {
    code: 'B',
    name: { es: 'Etiqueta B', en: 'Label B' },
    vehicles: {
      es: 'Por lo general, gasolina desde 2001 y diésel desde 2006.',
      en: 'Usually petrol cars from 2001 and diesel cars from 2006.',
    },
  },
  {
    code: 'A',
    name: { es: 'Sin etiqueta', en: 'No label' },
    vehicles: {
      es: 'Por lo general, gasolina anteriores a 2001 y diésel anteriores a 2006.',
      en: 'Usually petrol cars before 2001 and diesel cars before 2006.',
    },
  },
]

/**
 * Checks whether a value is a known label code.
 *
 * @param value Any value, usually read from storage.
 * @returns `true` when the value is one of the codes in {@link LABELS}.
 */
export function isLabelCode(value: unknown): value is LabelCode {
  return LABELS.some((label) => label.code === value)
}
