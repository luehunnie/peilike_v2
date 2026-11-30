/** 按班级整学期去重课名稳定分配浅色组，同课跨周不变。 */
export interface CourseColor { background: string; foreground: string; accent: string }

// 仅课程使用多色；背景与深色正文配对，品牌与选班仍使用主题紫。
const COLORS = [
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
] as const;

export function courseColors(courses: readonly string[]): Map<string, CourseColor> {
  const names = [...new Set(courses)].sort();
  return new Map(names.map((name, i) => {
    const { rgb, foreground, accent } = COLORS[i % COLORS.length];
    // 课程超过色组数量时继续提亮，保持同班不同课的背景不相同。
    const round = Math.floor(i / COLORS.length);
    const tint = round / (round + 4);
    const background = `rgb(${rgb.map(v => Math.round(v + (255 - v) * tint)).join(', ')})`;
    return [name, { background, foreground, accent }];
  }));
}
