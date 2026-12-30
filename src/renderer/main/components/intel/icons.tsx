// Line icons drawn for the scanner's menu
const paths = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10',
  apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  running: 'M3 12h4l3-7 4 14 3-7h4',
  battery: 'M3 8h15v8H3zM21 11v2M6 11v2M9 11v2',
  network:
    'M4 9a12 12 0 0 1 16 0M7 12.5a8 8 0 0 1 10 0M10 16a4 4 0 0 1 4 0M12 19h.01',
  permissions: 'M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z',
  changes: 'M4 12a8 8 0 1 0 3-6M4 4v4h4M12 8v4l3 2',
  reports: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
  preferences: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  devices: 'M8 3h8v18H8zM11 18h2',
  screen: 'M3 5h18v12H3zM9 21h6M12 17v4',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2',
  moon: 'M19 14A8 8 0 0 1 10 5a8 8 0 1 0 9 9z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19',
  chevron: 'M9 6l6 6-6 6',
}

export type IconName = keyof typeof paths

export default function Icon(props: { name: IconName; size?: number }) {
  const size = props.size ?? 17

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      <path d={paths[props.name]} />
    </svg>
  )
}
