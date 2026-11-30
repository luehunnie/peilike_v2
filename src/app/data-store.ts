import type { TimetableData } from '../domain/types';
import { parseTimetable } from '../domain/timetable';

/*
 * 课表数据的本地缓存与同源拉取（issue #8 / PRD §4）。
 * 缓存放 localStorage：全校数据约 0.2MB，远小于 5MB 配额，且同步读取让首帧直接渲染缓存、
 * 不必为首次出图引入异步等待；隐私模式等存储不可用时静默退回网络。
 */

const CACHE_KEY = 'peili-timetable';

/** 读缓存：JSON 损坏或形状不对一律当作没有缓存 */
export function readTimetableCache(): TimetableData | null {
  try {
    return parseTimetable(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

export function writeTimetableCache(data: TimetableData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* 存储满 / 隐私模式：静默，本次会话照常看课表 */
  }
}

/** 拉取同源 timetable.json：HTTP 非 2xx 或形状不对都按失败处理 */
export async function fetchTimetable(): Promise<TimetableData> {
  const r = await fetch('timetable.json');
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = parseTimetable(await r.json());
  if (!d) throw new Error('timetable.json 形状不合法');
  return d;
}
