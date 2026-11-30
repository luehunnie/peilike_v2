/*
 * 周次集合的展示文本（issue #6 / PRD §3.3）：照源数据写「2-5,7-18 周」，
 * 恰好等于全学期的全部单数周或全部双数周时写「单周」「双周」。
 * 语义对齐上游 src/domain/weeks.ts 的单双周写法；上游只有解析方向，格式化按本项目契约新写。
 */

/** 集合相等（输入为升序去重数组） */
function sameSet(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** 升序去重 */
function sortedUnique(weeks: readonly number[]): number[] {
  return [...new Set(weeks)].sort((x, y) => x - y);
}

/**
 * 周次集合 → 展示文本。
 * - `[2,3,4,5,7,…,18]` → `2-5,7-18 周`
 * - 恰好是 1..totalWeeks 的全部单数周 → `单周`；全部双数周 → `双周`
 * - 单个周次 → `3 周`；空集合 → 空串
 */
export function fmtWeeks(weeks: readonly number[], totalWeeks: number): string {
  const set = sortedUnique(weeks);
  if (set.length === 0) return '';

  const odd: number[] = [];
  const even: number[] = [];
  for (let w = 1; w <= totalWeeks; w++) (w % 2 ? odd : even).push(w);
  if (sameSet(set, odd)) return '单周';
  if (sameSet(set, even)) return '双周';

  const parts: string[] = [];
  let i = 0;
  while (i < set.length) {
    let j = i;
    while (j + 1 < set.length && set[j + 1] === set[j] + 1) j++;
    parts.push(i === j ? `${set[i]}` : `${set[i]}-${set[j]}`);
    i = j + 1;
  }
  return `${parts.join(',')} 周`;
}
