import type { Session } from './types';

/*
 * 本班课程搜索（issue #7 / PRD §3.4）：按课程名、老师、地点做子串匹配，
 * 结果分课程、老师、教室三组（互斥：先课程后老师再教室）。
 * 分组与互斥语义自上游 RealApp.tsx 的 SearchPalette 搬运；数据源改为本项目的课次列表。
 */

export type SearchGroup = 'course' | 'teacher' | 'room';

export interface SearchHit {
  /** 课程名（同名课次合并为一条） */
  course: string;
  /** 命中的组 */
  group: SearchGroup;
  /** 展示用的首个时段（按星期、起始节次排序） */
  first: Session;
  /** 该课程去重后的地点（副文本展示用） */
  locations: string[];
  teacher: string;
}

export interface SearchResults {
  courses: SearchHit[];
  teachers: SearchHit[];
  rooms: SearchHit[];
}

const MAX_PER_GROUP = 8;

function hit(v: string | undefined, s: string): boolean {
  return !!v && v.toLowerCase().includes(s);
}

/**
 * 课次列表 → 三组搜索结果。
 * - 空白关键词返回空结果
 * - 课程名命中的归「课程」；老师命中且课程名未命中的归「老师」；地点命中且前两者都未命中的归「教室」（上游互斥顺序）
 * - 同名课次合并为一条，展示首个时段
 */
export function searchSessions(sessions: readonly Session[], q: string): SearchResults {
  const s = q.trim().toLowerCase();
  const empty: SearchResults = { courses: [], teachers: [], rooms: [] };
  if (!s) return empty;

  /* 同名课次合并：保留排序后的首个时段与全部地点 */
  const byCourse = new Map<string, Session[]>();
  for (const x of sessions) {
    const arr = byCourse.get(x.course) ?? [];
    arr.push(x);
    byCourse.set(x.course, arr);
  }
  const merged = [...byCourse.entries()].map(([course, list]) => {
    const sorted = list.slice().sort((a, b) => a.weekday - b.weekday || a.startPeriod - b.startPeriod);
    return {
      course,
      first: sorted[0],
      teacher: sorted[0].teacher,
      locations: [...new Set(list.map((x) => x.location).filter(Boolean))],
    };
  });

  const mk = (g: SearchGroup, list: typeof merged): SearchHit[] =>
    list.slice(0, MAX_PER_GROUP).map((m) => ({ course: m.course, group: g, first: m.first, locations: m.locations, teacher: m.teacher }));

  const courses = merged.filter((m) => hit(m.course, s));
  const teachers = merged.filter((m) => !hit(m.course, s) && hit(m.teacher, s));
  const rooms = merged.filter(
    (m) => !hit(m.course, s) && !hit(m.teacher, s) && m.locations.some((l) => hit(l, s)),
  );
  return { courses: mk('course', courses), teachers: mk('teacher', teachers), rooms: mk('room', rooms) };
}
