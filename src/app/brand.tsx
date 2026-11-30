import { useEffect, useId, useState } from 'react';
import './brand.css';

type LogoTheme = 'light' | 'dark';

interface LogoPalette {
  frame: [string, string, string];
  well: [string, string];
  blockPrimary: [string, string];
  blockSecondary: [string, string];
  spark: [string, string];
  sheenColor: string;
  sheenPeakOpacity: number;
  gridStroke: string;
  pillsFill: string;
}

const WELL_PATH = 'M 17 62 H 89 V 100 A 10 10 0 0 1 79 110 H 27 A 10 10 0 0 1 17 100 Z';
const GRID_PATH = 'M 41 62 V 110 M 65 62 V 110 M 17 86 H 89';
const SPARK_PATH =
  'M 92.75 14.9 Q 94.5 10.5 96.25 14.9 C 100.9 26.6 102.4 28.1 114.1 32.75 Q 118.5 34.5 114.1 36.25 C 102.4 40.9 100.9 42.4 96.25 54.1 Q 94.5 58.5 92.75 54.1 C 88.1 42.4 86.6 40.9 74.9 36.25 Q 70.5 34.5 74.9 32.75 C 86.6 28.1 88.1 26.6 92.75 14.9 Z';

const LOGO_PALETTES: Record<LogoTheme, LogoPalette> = {
  light: {
    frame: ['#530A95', '#6510AD', '#8128CF'],
    well: ['#FCF9FF', '#F2E6FB'],
    blockPrimary: ['#7B31C2', '#A361E3'],
    blockSecondary: ['#B08ED7', '#C9ACEA'],
    spark: ['#EB6B24', '#FFA630'],
    sheenColor: '#FFFFFF',
    sheenPeakOpacity: 0.72,
    gridStroke: '#DFC9F0',
    pillsFill: '#FAF5FF',
  },
  dark: {
    frame: ['#B98DF4', '#D2B0FC', '#E7D1FF'],
    well: ['#371C53', '#27123E'],
    blockPrimary: ['#B88AF3', '#E1C4FF'],
    blockSecondary: ['#7B4EA9', '#9A6ECA'],
    spark: ['#FF8642', '#FFD062'],
    sheenColor: '#F2E2FF',
    sheenPeakOpacity: 0.34,
    gridStroke: '#5E4080',
    pillsFill: '#4C2676',
  },
};

function readDocumentTheme(): LogoTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function PeilikeLogoMark({
  theme,
  isPlaying,
  playCycle,
}: {
  theme: LogoTheme;
  isPlaying: boolean;
  playCycle: number;
}) {
  const uid = useId().replace(/:/g, '');
  const palette = LOGO_PALETTES[theme];

  const frameId = `${uid}-frame`;
  const wellId = `${uid}-well`;
  const blockPrimaryId = `${uid}-block-primary`;
  const blockSecondaryId = `${uid}-block-secondary`;
  const sparkId = `${uid}-spark`;
  const sheenId = `${uid}-sheen`;
  const wellClipId = `${uid}-well-clip`;
  const boardMaskId = `${uid}-board-mask`;

  return (
    <svg
      className={isPlaying ? 'peilike-logo-mark is-playing' : 'peilike-logo-mark'}
      data-logo-theme={theme}
      viewBox="0 0 128 128"
      width="36"
      height="36"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={frameId} x1="14" y1="114" x2="92" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.frame[0]} />
          <stop offset="0.54" stopColor={palette.frame[1]} />
          <stop offset="1" stopColor={palette.frame[2]} />
        </linearGradient>
        <linearGradient id={wellId} x1="53" y1="62" x2="53" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.well[0]} />
          <stop offset="1" stopColor={palette.well[1]} />
        </linearGradient>
        <linearGradient id={blockPrimaryId} x1="22" y1="105" x2="60" y2="67" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.blockPrimary[0]} />
          <stop offset="1" stopColor={palette.blockPrimary[1]} />
        </linearGradient>
        <linearGradient id={blockSecondaryId} x1="22" y1="105" x2="84" y2="91" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.blockSecondary[0]} />
          <stop offset="1" stopColor={palette.blockSecondary[1]} />
        </linearGradient>
        <linearGradient id={sparkId} x1="76" y1="53" x2="113" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.spark[0]} />
          <stop offset="1" stopColor={palette.spark[1]} />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={palette.sheenColor} stopOpacity="0" />
          <stop offset="0.5" stopColor={palette.sheenColor} stopOpacity={palette.sheenPeakOpacity} />
          <stop offset="1" stopColor={palette.sheenColor} stopOpacity="0" />
        </linearGradient>
        <clipPath id={wellClipId}>
          <path d={WELL_PATH} />
        </clipPath>
        <mask id={boardMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
          <rect width="128" height="128" fill="white" />
          <path d={SPARK_PATH} fill="black" stroke="black" strokeWidth="6.4" strokeLinejoin="round" />
        </mask>
      </defs>
      <g key={playCycle}>
        <g className="peilike-logo-board">
          <g mask={`url(#${boardMaskId})`}>
            <rect x="11" y="42" width="84" height="74" rx="16" fill={`url(#${frameId})`} />
            <path fill={`url(#${wellId})`} d={WELL_PATH} />
            <path d={GRID_PATH} fill="none" stroke={palette.gridStroke} strokeWidth="1.6" />
            <g fill={palette.pillsFill}>
              <rect className="peilike-logo-pill-1" x="24" y="49.8" width="10" height="4.4" rx="2.2" />
              <rect className="peilike-logo-pill-2" x="48" y="49.8" width="10" height="4.4" rx="2.2" />
              <rect className="peilike-logo-pill-3" x="72" y="49.8" width="10" height="4.4" rx="2.2" />
            </g>
            <g>
              <rect className="peilike-logo-course-1" x="21.5" y="67" width="15" height="14" rx="4" fill={`url(#${blockPrimaryId})`} />
              <rect className="peilike-logo-course-2" x="21.5" y="91" width="15" height="14" rx="4" fill={`url(#${blockSecondaryId})`} />
              <rect className="peilike-logo-course-3" x="45.5" y="74" width="15" height="31" rx="4" fill={`url(#${blockPrimaryId})`} />
              <rect className="peilike-logo-course-4" x="69.5" y="91" width="15" height="14" rx="4" fill={`url(#${blockSecondaryId})`} />
            </g>
            <g clipPath={`url(#${wellClipId})`}>
              <rect className="peilike-logo-sheen" x="42" y="58" width="22" height="56" fill={`url(#${sheenId})`} />
            </g>
          </g>
        </g>
        <g>
          <path className="peilike-logo-spark" fill={`url(#${sparkId})`} d={SPARK_PATH} />
        </g>
      </g>
    </svg>
  );
}

/** 培黎课程表的公共品牌，用于目录、课表及数据加载状态。 */
export function SchoolBrand() {
  const [theme, setTheme] = useState<LogoTheme>(readDocumentTheme);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playCycle, setPlayCycle] = useState(0);

  useEffect(() => {
    let current = readDocumentTheme();
    setTheme(current);
    const observer = new MutationObserver(() => {
      const next = readDocumentTheme();
      if (next === current) return;
      current = next;
      setTheme(next);
      setIsPlaying(false);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  const handleMouseEnter = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setPlayCycle((cycle) => cycle + 1);
    setIsPlaying(true);
  };

  const handleMouseLeave = () => {
    setIsPlaying(false);
  };

  return (
    <a
      className="identity"
      href="./"
      aria-label="peilike · 北京培黎职业学院首页"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <PeilikeLogoMark theme={theme} isPlaying={isPlaying} playCycle={playCycle} />
      <span className="brand-copy">
        <span className="wordmark" aria-hidden="true">peili<span className="wordmark-accent">ke.</span></span>
        <span className="school-name">北京培黎职业学院</span>
      </span>
    </a>
  );
}
