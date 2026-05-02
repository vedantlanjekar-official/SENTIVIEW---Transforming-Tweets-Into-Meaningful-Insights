export const SENTIMENTS = /** @type {const} */ (['positive', 'neutral', 'negative'])

export function sentimentColor(label) {
  switch (label) {
    case 'positive':
      return 'rgb(var(--positive))'
    case 'negative':
      return 'rgb(var(--negative))'
    default:
      return 'rgb(var(--neutral))'
  }
}

export function sentimentBadgeClasses(label) {
  switch (label) {
    case 'positive':
      return 'bg-positive/15 text-positive border-positive/30'
    case 'negative':
      return 'bg-negative/15 text-negative border-negative/30'
    default:
      return 'bg-neutral/15 text-neutral border-neutral/30'
  }
}

