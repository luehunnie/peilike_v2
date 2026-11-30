import type { LocalDate, Semester } from './types';

/*
 * 本地日期工具：全部基于 'YYYY-MM-DD' 字符串与本地历法，不引入时区。
 * 自上游 src/domain/dates.ts 搬运裁剪（去掉假期与提醒相关）。
 */

export function toDate(d: LocalDate): Date {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd);
}

export function fromDate(d: Date): LocalDate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(d: LocalDate, n: number): LocalDate {
  const x = toDate(d);
  x.setDate(x.getDate() + n);
  return fromDate(x);
}

export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toDate(a).getTime() - toDate(b).getTime()) / 86400000);
}

/** 周一=1 … 周日=7 */
export function weekdayOf(d: LocalDate): number {
  const w = toDate(d).getDay();
  return w === 0 ? 7 : w;
}

/** 学期第几周；<1 学期前，>totalWeeks 学期后 */
export function weekOf(sem: Pick<Semester, 'startDate' | 'totalWeeks'>, d: LocalDate): number {
  return Math.floor(diffDays(d, sem.startDate) / 7) + 1;
}

/** 第 week 周 weekday（周一=1）对应日期 */
export function dateOf(sem: Pick<Semester, 'startDate'>, week: number, weekday: number): LocalDate {
  return addDays(sem.startDate, (week - 1) * 7 + (weekday - 1));
}

export function fmtMinutes(min: number): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(min / 60))}:${p(min % 60)}`;
}

/** 学期外的标记：周次夹到 [1, totalWeeks]，学期前/后给出相位（PRD §3.1：学期外显示第 1 周或最后一周并提示） */
export interface TermWeek {
  week: number;
  phase: 'before' | 'in' | 'after';
}

export function termWeek(sem: Pick<Semester, 'startDate' | 'totalWeeks'>, d: LocalDate): TermWeek {
  const w = weekOf(sem, d);
  if (w < 1) return { week: 1, phase: 'before' };
  if (w > sem.totalWeeks) return { week: sem.totalWeeks, phase: 'after' };
  return { week: w, phase: 'in' };
}

export const todayStr = (): LocalDate => fromDate(new Date());

export function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
