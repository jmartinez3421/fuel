const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconDay = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l2.5 2.5" />
  </svg>
);
export const IconWeek = () => (
  <svg {...base}>
    <rect x="4" y="5" width="16" height="15" rx="3" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </svg>
);
export const IconTrend = () => (
  <svg {...base}>
    <path d="M4 17l5-5 4 3 7-7" />
    <path d="M15 8h5v5" />
  </svg>
);
export const IconUser = () => (
  <svg {...base}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
  </svg>
);
export const IconPlus = () => (
  <svg {...base}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconShuffle = () => (
  <svg {...base}>
    <path d="M4 7h3c4 0 6 10 10 10h3M4 17h3c1.5 0 2.7-1.4 3.8-3.2M14 9.6C15 8.2 16 7 17 7h3M18 4l3 3-3 3M18 14l3 3-3 3" />
  </svg>
);
export const IconCheck = () => (
  <svg {...base}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const IconLock = ({ open }: { open?: boolean }) => (
  <svg {...base}>
    <rect x="5" y="11" width="14" height="9" rx="2.5" />
    <path d={open ? 'M8 11V8a4 4 0 0 1 7.5-2' : 'M8 11V8a4 4 0 0 1 8 0v3'} />
  </svg>
);
export const IconChevron = () => (
  <svg {...base} width={20} height={20}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);
export const IconCart = () => (
  <svg {...base}>
    <path d="M3 4h2.2l2.1 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6.1" />
    <circle cx="10" cy="20" r="1.2" />
    <circle cx="17" cy="20" r="1.2" />
  </svg>
);
export const IconMinus = () => (
  <svg {...base}>
    <path d="M5 12h14" />
  </svg>
);
export const IconBack = () => (
  <svg {...base}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
);
export const IconRecipe = () => (
  <svg {...base}>
    <path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2V4zM6 18a2 2 0 0 1 2-2h10M10 8h5M10 11h4" />
  </svg>
);
export const IconClock = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l2.5 2" />
  </svg>
);
export const IconHeart = ({ filled }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z" />
  </svg>
);
export const IconThumbDown = () => (
  <svg {...base}>
    <path d="M17 4v10M17 14h2.2a.8.8 0 0 0 .8-.8V4.8a.8.8 0 0 0-.8-.8H8.6a2 2 0 0 0-2 1.6l-1.5 7A2 2 0 0 0 7 15h4l-.8 3.6a1.6 1.6 0 0 0 3 1L17 14" />
  </svg>
);
export const IconBell = () => (
  <svg {...base}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16zM10 20a2 2 0 0 0 4 0" />
  </svg>
);
