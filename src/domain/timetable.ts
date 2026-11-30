import type { TimetableData } from './types';

/*
 * timetable.json 的形状校验（issue #8 / PRD §4）：缓存与网络拿到的都是不可信 JSON，
 * 关键字段缺失或类型不对按损坏处理返回 null——缓存损坏退回网络，网络损坏走错误态。
 * 只校验顶层契约字段，不深校验院系与课次内容。
 */

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** 未知来源的 JSON → 契约对象；形状不对返回 null */
export function parseTimetable(v: unknown): TimetableData | null {
  if (!isObj(v)) return null;
  const { version, generatedAt, semester, departments } = v;
  if (typeof version !== 'string' || version === '' || typeof generatedAt !== 'string') return null;
  if (!isObj(semester)) return null;
  if (
    typeof semester.name !== 'string' ||
    typeof semester.startDate !== 'string' ||
    typeof semester.totalWeeks !== 'number' ||
    !Array.isArray(semester.periods)
  ) {
    return null;
  }
  if (!Array.isArray(departments)) return null;
  return v as unknown as TimetableData;
}
