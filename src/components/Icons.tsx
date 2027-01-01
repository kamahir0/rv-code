interface IconProps {
  size?: number;
  className?: string;
}

function Svg({
  size = 16,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconSidebar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
    <path d="M5.5 2.5v11" />
  </Svg>
);

export const IconPullRequest = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="4.5" cy="3.8" r="1.6" />
    <circle cx="4.5" cy="12.2" r="1.6" />
    <circle cx="11.5" cy="12.2" r="1.6" />
    <path d="M4.5 5.4v5.2M11.5 10.6V6.4a2 2 0 0 0-2-2H8" />
    <path d="M9.5 2.8 7.8 4.4l1.7 1.6" />
  </Svg>
);

export const IconFiles = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 2.5h5l3 3v8H4z" />
    <path d="M9 2.5v3h3M6 8.2h4M6 10.8h4" />
  </Svg>
);

export const IconComment = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h11v7.5H7.2L4.2 13.5V11H2.5z" />
  </Svg>
);

export const IconTheme = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 2.5v11" />
    <path d="M8 5h3.5M8 8h4.5M8 11h3.5" />
  </Svg>
);

export const IconSettings = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.8 2h2.4l.4 1.7a4.6 4.6 0 0 1 1.2.7l1.6-.6 1.2 2.1-1.3 1.1a4.8 4.8 0 0 1 0 1.4l1.3 1.1-1.2 2.1-1.6-.6a4.6 4.6 0 0 1-1.2.7L9.2 14H6.8l-.4-1.7a4.6 4.6 0 0 1-1.2-.7l-1.6.6-1.2-2.1L3.7 9a4.8 4.8 0 0 1 0-1.4L2.4 6.5l1.2-2.1 1.6.6a4.6 4.6 0 0 1 1.2-.7z" />
    <circle cx="8" cy="8" r="1.9" />
  </Svg>
);

export const IconCircle = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5" />
  </Svg>
);

export const IconCheck = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.2 8.2 6.4 11.4l6.4-6.8" />
  </Svg>
);

export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Svg>
);

export const IconChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6l4 4 4-4" />
  </Svg>
);

export const IconChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 4l4 4-4 4" />
  </Svg>
);

export const IconChevronUp = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10l4-4 4 4" />
  </Svg>
);

export const IconArrowLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12.5 8H3.5M7 4.5 3.5 8 7 11.5" />
  </Svg>
);

export const IconArrowRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
  </Svg>
);

export const IconSplit = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2.5" width="12" height="11" rx="1.2" />
    <path d="M8 2.5v11" />
  </Svg>
);

export const IconUnified = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2.5" width="12" height="11" rx="1.2" />
    <path d="M4.5 6h7M4.5 9.8h7" />
  </Svg>
);

export const IconWrap = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 4h11M2.5 8h8.5a2 2 0 1 1 0 4H8.5M10 10.5 8.5 12l1.5 1.5" />
  </Svg>
);

export const IconSun = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2.8" />
    <path d="M8 1.8v1.5M8 12.7v1.5M1.8 8h1.5M12.7 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" />
  </Svg>
);

export const IconMoon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12.8 9.8A5.2 5.2 0 1 1 6.2 3.2a4.3 4.3 0 0 0 6.6 6.6z" />
  </Svg>
);

export const IconRefresh = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 8a5 5 0 1 1-1.5-3.6L13 6" />
    <path d="M13 2.5V6h-3.5" />
  </Svg>
);

export const IconWarning = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.4 14 13H2z" />
    <path d="M8 6.4v3.4M8 11.3v.1" />
  </Svg>
);

export const IconSearch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7" cy="7" r="4.2" />
    <path d="M10.2 10.2 13.5 13.5" />
  </Svg>
);

export const IconDiffLogo = ({ size = 16, className }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="currentColor"
    fillRule="evenodd"
    clipRule="evenodd"
    className={className}
    aria-hidden="true"
  >
    <path d="M25 16h50c8.8 0 14 5.2 14 14v31c0 8.8-5.2 14-14 14H34.5L23.5 85c-1.8 1.6-4.5.3-4.5-2.1v-8.8C13.6 72.1 11 67.3 11 61V30c0-8.8 5.2-14 14-14ZM26 25a7.5 7.5 0 0 0 0 15h48a7.5 7.5 0 0 0 0-15H26Zm0 23a7.5 7.5 0 0 0 0 15h48a7.5 7.5 0 0 0 0-15H26Z" />
    <rect x="21.5" y="30.6" width="11.5" height="3.8" rx="1.9" />
    <rect x="38" y="29.4" width="38.5" height="6.2" rx="3.1" />
    <path d="M27.25 49.4a1.9 1.9 0 0 1 1.9 1.9v2.3h2.3a1.9 1.9 0 1 1 0 3.8h-2.3v2.3a1.9 1.9 0 1 1-3.8 0v-2.3h-2.3a1.9 1.9 0 1 1 0-3.8h2.3v-2.3a1.9 1.9 0 0 1 1.9-1.9Z" />
    <rect x="38" y="52.4" width="38.5" height="6.2" rx="3.1" />
  </svg>
);

export const IconBranch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="4.5" cy="4" r="1.5" />
    <circle cx="4.5" cy="12" r="1.5" />
    <circle cx="11.5" cy="6" r="1.5" />
    <path d="M4.5 5.5v5M11.5 7.5c0 2.5-7 1.5-7 4" />
  </Svg>
);

export const IconExternal = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.5 3h3.5v3.5M13 3 7.5 8.5" />
    <path d="M12 9.5v3.5H3V4h3.5" />
  </Svg>
);

export const IconGitHub = ({ size = 16, className }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);
