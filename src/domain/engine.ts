import type { ClassTimetable, Minutes, Period, Semester, Session, TimeSlot } from './types';

/*
 * 只读课表的当周展开与叠放。自上游 src/domain/engine.ts 裁剪：
 * 上游的 Occurrence 展开、覆盖与手动条目不迁移，输入类型改为本项目 timetable.json 契约。
 */

/** "HH:mm" → 从 00:00 起的分钟数 */
export function hhmm(s: string): Minutes {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

/**
 * 节次表 → 纵轴时间段；数据里超出节次表的节次（如第 9-11 节晚间公选课）
 * 按最后一节的时长加 10 分课间往后补（上游 extendGrid 的做法），只用来定位，不画时刻。
 */
export function timeGridOf(sem: Semester, maxPeriod: number): TimeSlot[] {
  const grid: TimeSlot[] = sem.periods.map((p) => ({ index: p.index, start: hhmm(p.start), end: hhmm(p.end) }));
  while (grid.length < maxPeriod) {
    const last = grid[grid.length - 1];
    const dur = last ? last.end - last.start : 45;
    const start = last ? last.end + 10 : 8 * 60;
    grid.push({ index: grid.length + 1, start, end: start + dur });
  }
  return grid;
}

/** 课次排序：起始节次升序，同起始按课名码点序（确定序，不随 ICU 环境变） */
function byStart(a: Session, b: Session): number {
  return a.startPeriod - b.startPeriod || (a.course < b.course ? -1 : a.course > b.course ? 1 : 0);
}

/**
 * 当周课次：weekday(1-7) → 本周实际上课的课次，按起始节次、课名排序。
 * 只含本周的课，非本周的不出现（PRD §3.1）。
 */
export function weekSessions(cls: ClassTimetable, week: number): Map<number, Session[]> {
  const m = new Map<number, Session[]>();
  for (let wd = 1; wd <= 7; wd++) m.set(wd, []);
  for (const s of cls.sessions) {
    if (!s.weeks.includes(week)) continue;
    m.get(s.weekday)?.push(s);
  }
  for (const list of m.values()) list.sort(byStart);
  return m;
}

/** 当周该班是否有周六课（决定要不要多出周六列） */
export function hasSaturday(byDay: ReadonlyMap<number, readonly Session[]>): boolean {
  return (byDay.get(6)?.length ?? 0) > 0;
}

export interface StackInfo {
  /** 组内层叠次序，0 在最上 */
  lane: number;
  /** 同组（叠放）课次数 */
  size: number;
  /** 同组课次，按起始节次排序；上游用同组前序卡片的底边算被遮高度 */
  cluster: Session[];
}

/**
 * 同一时段（节次区间重叠）的课次归为一个叠放组：组内按起始节次、课名排序决定层叠次序，
 * 上游按时间区间重叠 `x.start < o.end && o.start < x.end` 逐张独立算组，这里按节次等价改写。
 */
export function stackLanes(list: readonly Session[]): StackInfo[] {
  return list.map((o) => {
    const cluster = list
      .filter((x) => x.startPeriod <= o.endPeriod && o.startPeriod <= x.endPeriod)
      .sort(byStart);
    return { lane: cluster.indexOf(o), size: cluster.length, cluster };
  });
}

/** 当前节次：由节次表与当前时刻算出；课间、节次表外（含未配置时刻的节次）返回 null */
export function currentPeriod(periods: readonly Period[], minutes: Minutes): number | null {
  for (const p of periods) {
    if (minutes >= hhmm(p.start) && minutes < hhmm(p.end)) return p.index;
  }
  return null;
}
