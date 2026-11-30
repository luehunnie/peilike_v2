/**
 * timetable.json 数据契约。生成脚本（scripts/）与前端共用一份。
 * 形状见 issue #1「数据契约」一节。
 */

/** 一节课的作息时间 */
export interface Period {
  /** 节次序号，从 1 开始 */
  index: number;
  /** 上课时刻，HH:mm */
  start: string;
  /** 下课时刻，HH:mm */
  end: string;
}

/** 学期与节次表配置 */
export interface Semester {
  /** 学期名，如「2026-2027学年第一学期」 */
  name: string;
  /** 开学日期（第 1 周周一），YYYY-MM-DD */
  startDate: string;
  /** 总周数 */
  totalWeeks: number;
  /** 节次表；超出节次表的节次只画序号不画时刻 */
  periods: Period[];
}

/** 一个班的一次上课安排 */
export interface Session {
  /** 课程名 */
  course: string;
  /** 教师名，可为空字符串（如网络公选课） */
  teacher: string;
  /** 地点，可为空字符串 */
  location: string;
  /** 星期，1=周一 … 6=周六 7=周日 */
  weekday: number;
  /** 起始节次 */
  startPeriod: number;
  /** 结束节次 */
  endPeriod: number;
  /** 上课周次，升序去重 */
  weeks: number[];
}

/** 一个班的课表 */
export interface ClassTimetable {
  /** 班级名，即唯一标识 */
  name: string;
  sessions: Session[];
}

/** 一个院系及其班级 */
export interface Department {
  /** 院系名；无法归属的班级归入「其他」，排在最后 */
  name: string;
  classes: ClassTimetable[];
}

/** timetable.json 顶层结构 */
export interface TimetableData {
  /** 数据版本，生成时间字符串，用于缓存版本比对 */
  version: string;
  /** 生成时间 */
  generatedAt: string;
  semester: Semester;
  departments: Department[];
}

/* ---------------- 前端领域层用的基础类型 ---------------- */

/** 一天内的时刻，从 00:00 起的分钟数 */
export type Minutes = number;

/** 本地日期，'YYYY-MM-DD' */
export type LocalDate = string;

/** 作息节次在纵轴上的时间段（节次表的时刻转成分钟后供周视图布局） */
export interface TimeSlot {
  index: number;
  start: Minutes;
  end: Minutes;
}
