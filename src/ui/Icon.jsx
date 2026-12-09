// Ikona të thjeshta me vija (pa emoji), në ngjyrën e tekstit përreth
const P = {
  tables:  'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  wallet:  'M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-3v3M16 13.5h1',
  lock:    'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  logout:  'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  back:    'M15 5l-7 7 7 7',
  close:   'M6 6l12 12M18 6L6 18',
  more:    'M5 12h.01M12 12h.01M19 12h.01',
  note:    'M4 20h4l10-10-4-4L4 16zM13 7l4 4',
  menu:    'M4 6h16M4 12h16M4 18h16',
  search:  'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  chevron: 'M9 6l6 6-6 6',
  collapse:'M15 6l-6 6 6 6M20 4v16',
  expand:  'M9 6l6 6-6 6M4 4v16',
  plus:    'M12 5v14M5 12h14',
  bag:     'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
}

export default function Icon({ name, size = 20, stroke = 2, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={name === 'more' ? 3.2 : stroke} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" style={{ flexShrink: 0, display: 'block', ...style }}>
      <path d={P[name]} />
    </svg>
  )
}
