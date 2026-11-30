/** 按班级整学期去重课名稳定分配色组，同课跨周不变。 */
export interface CourseColor { background: string; foreground: string; accent: string }

interface ColorSpec {
  readonly rgb: readonly [number, number, number];
  readonly foreground: string;
  readonly accent: string;
}

const LIGHT_COLORS: readonly ColorSpec[] = [
  { rgb: [224, 237, 252], foreground: '#234e7b', accent: '#5b8fbe' },
  { rgb: [253, 233, 219], foreground: '#7a4227', accent: '#c88858' },
  { rgb: [225, 241, 228], foreground: '#2d5e3a', accent: '#6c9d74' },
  { rgb: [237, 229, 249], foreground: '#55367a', accent: '#9a78be' },
  { rgb: [250, 229, 237], foreground: '#79374f', accent: '#c67e99' },
  { rgb: [220, 242, 242], foreground: '#265e63', accent: '#65a4a9' },
  { rgb: [250, 241, 209], foreground: '#6d531e', accent: '#bda04d' },
  { rgb: [231, 236, 245], foreground: '#3d516e', accent: '#8395b3' },
  { rgb: [251, 228, 222], foreground: '#7c3b2e', accent: '#c78070' },
  { rgb: [224, 241, 235], foreground: '#315e4e', accent: '#75a58c' },
];

const DARK_COLORS: readonly ColorSpec[] = [
  { rgb: [31, 46, 66], foreground: '#b8d7f7', accent: '#6fa7de' },
  { rgb: [61, 41, 31], foreground: '#f6cbb0', accent: '#da9464' },
  { rgb: [31, 52, 39], foreground: '#b8e3c4', accent: '#6eb37e' },
  { rgb: [48, 35, 68], foreground: '#dbc4f8', accent: '#a982dc' },
  { rgb: [61, 34, 47], foreground: '#f5bfd3', accent: '#d682a2' },
  { rgb: [28, 51, 55], foreground: '#b0e2e5', accent: '#63b4ba' },
  { rgb: [57, 48, 28], foreground: '#efe0a8', accent: '#ccb05a' },
  { rgb: [39, 45, 59], foreground: '#cad6ea', accent: '#8ca1c4' },
  { rgb: [62, 37, 34], foreground: '#f7c4ba', accent: '#d88878' },
  { rgb: [30, 52, 46], foreground: '#b5e3d3', accent: '#6db59c' },
];

export function courseColors(
  courses: readonly string[],
  theme: 'light' | 'dark' = 'light',
): Map<string, CourseColor> {
  const palette = theme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const ceiling = theme === 'dark' ? 104 : 255;
  const names = [...new Set(courses)].sort();
  return new Map(names.map((name, i) => {
    const { rgb, foreground, accent } = palette[i % palette.length];
    // 课程超过色组数量时继续拉亮，保持同班不同课的背景不相同。
    const round = Math.floor(i / palette.length);
    const tint = round / (round + 4);
    const background = `rgb(${rgb.map(v => Math.round(v + (ceiling - v) * tint)).join(', ')})`;
    return [name, { background, foreground, accent }];
  }));
}
