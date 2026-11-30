import type { ClassTimetable, Department } from './types';

/*
 * 班级选择与排序（issue #5 / PRD §3.5）：院系按数据顺序（「其他」在数据里已排最后），
 * 班级按年级从新到旧再按名称。纯函数，供选择页与班级列表渲染。
 */

/** 从班级名取年级数字，如「2025级软件技术1班」→ 2025；取不到返回 0 */
export function gradeOf(name: string): number {
  const m = /^(\d{4})级/.exec(name);
  return m ? Number(m[1]) : 0;
}

/** 班级排序：年级降序（新年级在前），同年按名称码点序（确定序，不随 ICU 环境变） */
export function compareClasses(a: ClassTimetable, b: ClassTimetable): number {
  return gradeOf(b.name) - gradeOf(a.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

/** 院系列表：保持数据顺序，班级按年级降序再按名称排序 */
export function departmentsOrdered(departments: readonly Department[]): Department[] {
  return departments.map((d) => ({ name: d.name, classes: [...d.classes].sort(compareClasses) }));
}

/** 按班级名找班：班级名即唯一标识 */
export function findClass(departments: readonly Department[], name: string): ClassTimetable | null {
  for (const dep of departments) {
    const hit = dep.classes.find((c) => c.name === name);
    if (hit) return hit;
  }
  return null;
}
