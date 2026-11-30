import { addDays, dateOf, fromDate, toDate, weekdayOf } from '../domain/dates';
import type { Semester } from '../domain/types';

/** 月份游标与已选日分离，固定六行以免翻月时导航跳动。 */
export function monthDays(month: string): string[] {
  const first = `${month.slice(0, 7)}-01`;
  const start = addDays(first, 1 - weekdayOf(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function shiftMonth(month: string, delta: number): string {
  const date = toDate(`${month.slice(0, 7)}-01`);
  date.setMonth(date.getMonth() + delta);
  return fromDate(date);
}

/** 周箭头、周选择、横滑共用：目标周保留所选日的星期。 */
export function dateInWeek(sem: Pick<Semester, 'startDate'>, selectedDate: string, week: number): string {
  return dateOf(sem, week, weekdayOf(selectedDate));
}
