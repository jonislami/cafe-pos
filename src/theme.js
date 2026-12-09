// Ngjyrat e avatarëve në stilin "kafene". Punonjësit e vjetër kanë ngjyra të
// ruajtura në databazë (blu, vjollcë...): ato shfaqen me ngjyrën e ngrohtë përkatëse.
export const AVATAR_COLORS = ['#9a5b2a', '#4f7d47', '#c97a2c', '#7d5a8c', '#c2532f', '#3f7f84', '#a9731b', '#b4566e']

const OLD = {
  '#2563eb': '#9a5b2a', '#3b82f6': '#9a5b2a', '#16a34a': '#4f7d47', '#22c55e': '#4f7d47',
  '#f97316': '#c97a2c', '#8b5cf6': '#7d5a8c', '#ef4444': '#c2532f', '#dc2626': '#c2532f',
  '#06b6d4': '#3f7f84', '#f59e0b': '#a9731b', '#ec4899': '#b4566e',
}

export function avatarColor(c) {
  if (!c) return AVATAR_COLORS[0]
  return OLD[String(c).toLowerCase()] || c
}
