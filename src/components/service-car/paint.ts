/** Options of the colour dropdown in the vehicle form. */
export const VEHICLE_COLORS = [
  { name: 'Preto', hex: '#15181c' },
  { name: 'Branco', hex: '#f1f3f5' },
  { name: 'Prata', hex: '#b4bcc4' },
  { name: 'Grafite', hex: '#474e56' },
  { name: 'Cinza', hex: '#7d858d' },
  { name: 'Vermelho', hex: '#c01822' },
  { name: 'Vinho', hex: '#5d1020' },
  { name: 'Azul', hex: '#1d5fa6' },
  { name: 'Azul-marinho', hex: '#12305a' },
  { name: 'Verde', hex: '#1f6b45' },
  { name: 'Amarelo', hex: '#f0b90b' },
  { name: 'Laranja', hex: '#e8681a' },
  { name: 'Dourado', hex: '#b8964a' },
  { name: 'Bege', hex: '#cdbb9a' },
  { name: 'Marrom', hex: '#5b3d2a' },
  { name: 'Roxo', hex: '#5b3a8c' },
  { name: 'Rosa', hex: '#d9679a' },
]

// Old vehicles have only the free text typed by the customer ("Prata", "azul escuro").
const PAINTS: [RegExp, string][] = [
  [/pret|black/, '#15181c'],
  [/branc|white|perola/, '#f1f3f5'],
  [/prat|silver/, '#b4bcc4'],
  [/grafite|chumbo/, '#474e56'],
  [/cinz|gr[ae]y/, '#7d858d'],
  [/vinho|bordo/, '#5d1020'],
  [/vermelh|\bred\b/, '#c01822'],
  [/laranj|orange/, '#e8681a'],
  [/amarel|yellow/, '#f0b90b'],
  [/dourad|gold/, '#b8964a'],
  [/bege|champanhe|areia/, '#cdbb9a'],
  [/marrom|bronze|brown/, '#5b3d2a'],
  [/verde|green/, '#1f6b45'],
  [/rox|violeta|lilas/, '#5b3a8c'],
  [/rosa|pink/, '#d9679a'],
  [/azul.*(escur|marinho)/, '#12305a'],
]

/** Takes Vehicle.colorHex or the colour name. Brand blue for "azul" and for anything not recognised. */
export function paintFor(color = '') {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color
  const name = color.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return PAINTS.find(([pattern]) => pattern.test(name))?.[1] ?? '#1d5fa6'
}
