// Ngjyrat e programit: pamje e çelët, profesionale, e rehatshme për turn të gjatë
export const C = {
  bg:          '#F5F6F7',
  surface:     '#FFFFFF',
  text:        '#202A30',
  text2:       '#52616A',
  muted:       '#6B7A82',
  line:        '#DCE2E4',
  lineSoft:    '#EBEFF0',
  hover:       '#EEF1F2',
  primary:     '#216568',
  primaryDark: '#174B4D',
  primarySoft: '#E5EFEF',
  success:     '#2E7D4F',
  successSoft: '#EAF4EE',
  warn:        '#946010',
  warnSoft:    '#FBF3E3',
  danger:      '#B3402A',
  dangerSoft:  '#FBEDEA',
}

export const AVATAR_COLORS = ['#216568', '#2E7D4F', '#946010', '#5B5F97', '#B3402A', '#3F6E8C', '#7A5C2E', '#8A4F6B']

const OLD = {
  '#2563eb': '#3F6E8C', '#3b82f6': '#3F6E8C', '#16a34a': '#2E7D4F', '#22c55e': '#2E7D4F',
  '#f97316': '#946010', '#8b5cf6': '#5B5F97', '#ef4444': '#B3402A', '#dc2626': '#B3402A',
  '#06b6d4': '#216568', '#f59e0b': '#946010', '#ec4899': '#8A4F6B',
  '#9a5b2a': '#216568', '#4f7d47': '#2E7D4F', '#c97a2c': '#946010', '#7d5a8c': '#5B5F97',
  '#c2532f': '#B3402A', '#3f7f84': '#216568', '#a9731b': '#946010', '#b4566e': '#8A4F6B', '#b06d36': '#216568',
}

export function avatarColor(c) {
  if (!c) return AVATAR_COLORS[0]
  return OLD[String(c).toLowerCase()] || c
}
