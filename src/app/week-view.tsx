import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { CARD_INSET, buildAxis, rowHeights } from '../domain/time-axis';
import { currentPeriod, hasSaturday, stackLanes, timeGridOf, weekSessions } from '../domain/engine';
import { courseColors } from '../domain/palette';
import { dateOf, nowMinutes, termWeek, todayStr, weekdayOf } from '../domain/dates';
import type { ClassTimetable, Semester, Session, TimeSlot, TimetableData } from '../domain/types';
import { WeekAxis, WeekCard, WeekLines } from './week-axis';
import { CourseDetailSheet } from './course-detail';
import { SearchPalette } from './search';
import { PAGE, WD, md } from './ui';
import { ClassDirectory } from './class-select';
import { SchoolBrand } from './brand';
import { CourseLegend } from './course-legend';
import { CalendarOverlay, MonthCalendar } from './calendar-navigation';
import { dateInWeek } from './calendar-dates';
import { useTheme, type Theme } from './theme';
import { ThemeToggle } from './theme-toggle';

/*
 * 周视图：交互（横滑翻周、叠放、当前节次定位）自上游嘎嘎课程表 src/app/RealApp.tsx 的
 * WeekGrid / WeekView 搬运裁剪（GPL-3.0）；隔离布局实验 #49 调整外观：
 * R3 #51 增加共享月历导航，#53 将共用班级目录接入右侧水平导航。
 */

/** 当前日期：每 30s 与回前台时重算，跨零点后自动变化（自上游 useToday 裁剪，去掉原生回前台回调） */
function useToday(): string {
  const [today, setToday] = useState(todayStr);
  useEffect(() => {
    const check = () => setToday((t) => { const n = todayStr(); return n === t ? t : n; });
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** 当前时刻（分）：每 30s 一次，回前台立即对时（自上游 useNowMinutes 裁剪，去掉原生回前台回调） */
function useNowMinutes(): number {
  const [now, setNow] = useState(nowMinutes());
  useEffect(() => {
    const check = () => setNow(nowMinutes());
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return now;
}

/** 一周的日期条 + 节次网格（纵轴见 domain/time-axis） */
function WeekGrid({ sem, cls, week, theme, today, selectedDate, now, isCurrentWeek, selectedCourse, hiddenCourses, active, onPick }: {
  sem: Semester;
  cls: ClassTimetable;
  week: number;
  theme: Theme;
  today: string;
  selectedDate: string;
  now: number;
  /** 显示的这周恰好是今天所在周且学期内：才亮当前节次行 */
  isCurrentWeek: boolean;
  selectedCourse: string | null;
  hiddenCourses: ReadonlySet<string>;
  active: boolean;
  /** 点卡片打开详情：带上该时段的叠放组 */
  onPick?: (s: Session, cluster: readonly Session[]) => void;
}) {
  const colors = useMemo(() => courseColors(cls.sessions.map(s => s.course), theme), [cls, theme]);
  const scheduled = useMemo(() => weekSessions(cls, week), [cls, week]);
  const byDay = useMemo(() => new Map([...scheduled].map(([day, sessions]) => [day, sessions.filter(s => !hiddenCourses.has(s.course))])), [scheduled, hiddenCourses]);
  /* 固定周一到周五，当周该班有周六课时多出周六一列 */
  const days = useMemo(() => (hasSaturday(scheduled) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]), [scheduled]);
  const dates = days.map((wd) => dateOf(sem, week, wd));

  /* 节次行数取节次表与数据最大节次的较大者；超出节次表的节次只画序号 */
  const grid = useMemo(() => {
    const maxPeriod = Math.max(sem.periods.length, ...[...scheduled.values()].flat().map((s) => s.endPeriod));
    return timeGridOf(sem, maxPeriod);
  }, [sem, scheduled]);
  const timed = useMemo(() => new Set(sem.periods.map((p) => p.index)), [sem]);
  const minOf = useCallback((idx: number, key: 'start' | 'end') => grid.find((t: TimeSlot) => t.index === idx)![key], [grid]);

  /* 列宽决定卡片里文字折几行；首次按视口估，挂载后用真实宽度 */
  const [colW, setColW] = useState(() => (window.innerWidth - 120) / days.length);

  /* 轴的范围跟着真实课程走：节次之外的早课、晚自习按真实时长延伸，不会溢出；行高按这一行卡片实际需要的高度来 */
  const axis = useMemo(() => {
    /* 显隐只影响课卡/可见叠放组，保留原周的列数与坐标，其他课不会因隐藏跳位。 */
    const all = [...scheduled.values()].flat();
    const cards = all.map((s) => ({ start: minOf(s.startPeriod, 'start'), end: minOf(s.endPeriod, 'end'), name: s.course, loc: s.location }));
    const span = all.length > 0 ? { start: Math.min(...cards.map((c) => c.start)), end: Math.max(...cards.map((c) => c.end)) } : undefined;
    return buildAxis(grid, span, rowHeights(grid, cards, colW));
  }, [grid, scheduled, colW, minOf]);
  const gridH = axis.height + 8;

  /* 当前节次整行高亮：只在显示的周是今天所在周时才有意义 */
  const reduced = useReducedMotion();
  const current = isCurrentWeek ? currentPeriod(sem.periods, now) : null;
  const curSeg = current != null ? axis.segs.find((s) => s.kind === 'period' && s.index === current) : undefined;
  const emptyMessage = [...scheduled.values()].every(sessions => sessions.length === 0)
    ? '本周没有课程安排'
    : [...byDay.values()].every(sessions => sessions.length === 0)
      ? '本周课程已全部隐藏，请在「本班课程」中点眼睛恢复显示'
      : null;

  const gridEl = useRef<HTMLDivElement | null>(null);
  const setGridEl = useCallback((el: HTMLDivElement | null) => {
    gridEl.current = el;
  }, []);
  useEffect(() => {
    const el = gridEl.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const w = (e.contentRect.width - 3 * (days.length - 1)) / days.length;
      if (w > 0) setColW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [days.length]);

  let cardOrder = 0;

  return (
    <>
      <div className="grid-dates flex items-center gap-[3px]">
        <div className="axis-label -mr-[3px] w-[38px] flex-none min-[760px]:w-[50px]">
          {Number(dates[0].slice(5, 7))}月
        </div>
        {dates.map((d) => {
          const isToday = d === today;
          const isSelected = d === selectedDate;
          return (
            <div key={d} className={`day flex-1 ${isToday ? 'today' : ''}${isSelected ? ' selected' : ''}`} aria-current={isToday ? 'date' : undefined}>
              <span>{WD[weekdayOf(d)]}</span>
              <b>{Number(d.slice(8))}</b>
            </div>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {emptyMessage && (
          <motion.p
            key={emptyMessage}
            className="empty-week"
            role="status"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.14 } }}
            transition={reduced ? { duration: 0.01 } : { duration: 0.2, ease: UI_EASE }}
          >
            {emptyMessage}
          </motion.p>
        )}
      </AnimatePresence>
      <div className="relative mt-2">
        <WeekLines axis={axis} />
        <AnimatePresence initial={false}>
          {curSeg && (
            <motion.div
              key="current-period"
              className="current-period-band pointer-events-none absolute right-0 left-[38px] min-[760px]:left-[50px] rounded-[8px] bg-(--lavender)"
              style={{ top: curSeg.y0 + 2, height: curSeg.y1 - curSeg.y0 - 4 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduced ? { duration: 0.01 } : { duration: 0.22, ease: UI_EASE }}
            />
          )}
        </AnimatePresence>
        <div className="flex pt-1.5">
          <WeekAxis axis={axis} timed={timed} current={current} />
          <div ref={setGridEl} className="relative flex flex-1 gap-[3px]" style={{ height: gridH }}>
            {dates.map((d) => {
              const list = byDay.get(weekdayOf(d)) ?? [];
              const lanes = stackLanes(list);
              return (
                <div key={d} className="day-column relative min-w-0 flex-1">
                  {list.map((s, i) => {
                    /* 冲突：同一时段的课按开始节次叠放，前一张在上，后一张右移露边，右上角标门数 */
                    const { lane, size, cluster } = lanes[i];
                    const stacked = size > 1;
                    const emphasized = selectedCourse === s.course;
                    /* 强调被叠住的课也需可读：只提升呈现层，取消后恢复原叠放。 */
                    const front = emphasized || (lane === 0 && !cluster.some(x => x.course === selectedCourse));
                    const top = axis.y(minOf(s.startPeriod, 'start')) + CARD_INSET;
                    const cellH = axis.y(minOf(s.endPeriod, 'end')) - top - CARD_INSET;
                    const covered = lane > 0 ? Math.max(0, ...cluster.slice(0, lane).map((x) => axis.y(minOf(x.endPeriod, 'end')) - CARD_INSET - top)) : 0;
                    const ring = stacked ? `inset 0 0 0 1.5px var(${lane > 0 ? '--conflict-muted' : '--conflict'})` : undefined;
                    const enterDelay = active ? Math.min(cardOrder++ * 18, 160) : 0;
                    return (
                      <div
                        key={cls.sessions.indexOf(s)}
                        className={`course-entry absolute${active ? ' entering' : ''}`}
                        style={{
                          top,
                          height: cellH,
                          left: lane * 5,
                          right: -lane * 5,
                          zIndex: stacked ? (emphasized ? 7 : 6 - lane) : undefined,
                          '--enter-delay': `${enterDelay}ms`,
                        } as CSSProperties}
                      >
                        <button
                          aria-label={`${s.course}，${s.location || '地点未提供'}，第 ${s.startPeriod}–${s.endPeriod} 节${stacked ? `，同时段 ${size} 门课` : ''}${selectedCourse === s.course ? '，已强调' : ''}`}
                          onClick={() => onPick?.(s, cluster)}
                          className="block h-full w-full transition-transform duration-150 active:scale-[.97]"
                        >
                          <WeekCard
                            emphasized={emphasized}
                            name={s.course}
                            loc={s.location || undefined}
                            teacher={s.teacher || undefined}
                            color={colors.get(s.course)!}
                            short={s.endPeriod - s.startPeriod < 2}
                            period={`${s.startPeriod}–${s.endPeriod} 节`}
                            ring={ring}
                            h={cellH}
                            w={colW}
                            textTop={emphasized ? 0 : Math.min(covered, cellH)}
                          />
                        </button>
                        {stacked && front && (
                          <span className="pointer-events-none absolute top-[-5px] right-[-6px] z-10 flex h-[14px] w-[14px] items-center justify-center rounded-full bg-(--conflict) text-[8.5px] leading-none font-bold text-(--conflict-ink) ring-[2px] ring-(--page)">
                            {size}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

/* 横滑翻周：方向锁定后手指跟随，松手按位移/速度吸附到相邻周（自上游搬运；clearPress 是长按菜单配套，不迁移） */
const SWIPE_LOCK = 8
const SWIPE_RATIO = 0.3
const SWIPE_VELOCITY = 0.5
const SWIPE_EASE = [0.25, 1, 0.5, 1] as const
const UI_EASE = [0.22, 1, 0.36, 1] as const

/** 周次下拉（参考样式表的 .week-picker）：5 列周次网格，选中周紫底、本周紫描边，点外部或 Esc 收起 */
function WeekPicker({ sem, week, thisWeek, onPick }: {
  sem: Semester;
  week: number;
  thisWeek: number;
  onPick: (w: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pick = (w: number) => {
    onPick(w);
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.sheet-panel, .calendar-overlay')) return;
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="week-picker">
      <button
        ref={triggerRef}
        type="button"
        className="week-picker-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={menuId}
        aria-label={`选择教学周，当前第 ${week} 周`}
        onClick={() => setOpen((v) => !v)}
      >
        第 {week} 周
        <small className="num">/ {sem.totalWeeks} 周</small>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="dialog"
            aria-label="选择教学周"
            className="week-menu origin-top-left min-[760px]:origin-top-right"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
            transition={reduced ? { duration: 0.01 } : { duration: 0.18, ease: UI_EASE }}
          >
            <strong>选择教学周</strong>
            <div className="week-options">
              {Array.from({ length: sem.totalWeeks }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => pick(n)}
                  aria-current={n === week || undefined}
                  className={`num${n === thisWeek ? ' this' : ''}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 日期标题的结束端：同月只写日，跨月带月份 */
function dateRangeLabel(sem: Semester, week: number): { start: string; end: string } {
  const ws = dateOf(sem, week, 1);
  const we = dateOf(sem, week, 7);
  const end = ws.slice(5, 7) === we.slice(5, 7) ? `${Number(we.slice(8))}日` : md(we);
  return { start: md(ws), end };
}

export function WeekView({ data, cls, selectedDate, onSelectDate, onPickClass }: {
  data: TimetableData;
  cls: ClassTimetable;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onPickClass: (cls: ClassTimetable) => void;
}) {
  const [menu, setMenu] = useState<'courses' | 'classes' | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  /* 阶段 B 只实现当前班内存显隐；跨访问恢复策略等待人类 A/B 决定，由阶段 D 落地。 */
  const [hiddenCourses, setHiddenCourses] = useState<ReadonlySet<string>>(() => new Set());
  const [month, setMonth] = useState(() => `${selectedDate.slice(0, 7)}-01`);
  const [datePicker, setDatePicker] = useState(false);
  const monthTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMonth(`${selectedDate.slice(0, 7)}-01`); }, [selectedDate]);
  const theme = useTheme();
  const reduced = useReducedMotion();
  const colors = useMemo(() => courseColors(cls.sessions.map(s => s.course), theme), [cls, theme]);
  const [isDesktop, setIsDesktop] = useState(() => matchMedia('(min-width: 760px)').matches);
  const pendingClass = useRef<ClassTimetable | null>(null);
  useEffect(() => {
    const media = matchMedia('(min-width: 760px)');
    const change = () => { setIsDesktop(media.matches); setMenu(null); setDatePicker(false); };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const openMenu = (value: 'courses' | 'classes') => {
    if (!isDesktop) window.scrollTo({ top: 0, behavior: 'instant' });
    setDatePicker(false);
    setMonth(`${selectedDate.slice(0, 7)}-01`);
    setMenu(menu === value ? null : value);
  };
  const selectCourse = (name: string) => setSelectedCourse(selectedCourse === name ? null : name);
  const toggleCourse = (name: string) => {
    setHiddenCourses(previous => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
    setSelectedCourse(previous => previous === name ? null : previous);
  };
  const applyClass = (next: ClassTimetable) => {
    setMenu(null);
    setSelectedCourse(null);
    onPickClass(next);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.class-switch-trigger')?.focus({ preventScroll: true }));
  };
  const pickClass = (next: ClassTimetable) => {
    if (pendingClass.current) return;
    pendingClass.current = next;
    setMenu(null);
  };
  const finishNavigationExit = () => {
    const next = pendingClass.current;
    pendingClass.current = null;
    if (next) applyClass(next);
  };
  const sem = data.semester;
  const today = useToday();
  const { week: thisWeek, phase: todayPhase } = useMemo(() => termWeek(sem, today), [sem, today]);
  const { week, phase } = useMemo(() => termWeek(sem, selectedDate), [sem, selectedDate]);
  const setWeek = (next: number) => onSelectDate(dateInWeek(sem, selectedDate, next));
  const pickDate = (date: string) => {
    onSelectDate(date);
    setMonth(`${date.slice(0, 7)}-01`);
    setMenu(null);
    setDatePicker(false);
  };
  /* 搜索页（issue #7）：盖在周视图之上，点结果打开详情（详情盖在搜索之上，关详情回搜索） */
  const [search, setSearch] = useState(false);
  /* 点开的课程详情：picked 是点的那条课次，cluster 是同时段叠放组 */
  const [detail, setDetail] = useState<{ picked: Session; cluster: readonly Session[] } | null>(null);
  const now = useNowMinutes();

  /* 换周时整块网格按方向平移；横滑翻过来的那次已经滑到位，不再播 */
  const seen = useRef(week);
  const swiped = useRef(false);
  const [dir, setDir] = useState(0);
  useEffect(() => {
    if (seen.current !== week) {
      setDir(week > seen.current ? 1 : -1);
      seen.current = week;
    }
    swiped.current = false;
  }, [week]);

  const x = useMotionValue(0);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x0: number; y0: number; w: number; state: 'pending' | 'drag' | 'off'; last: number; t: number; v: number } | null>(null);

  const settle = (delta: -1 | 0 | 1, from: number, w: number) => {
    const to = -delta * w;
    const dist = Math.abs(to - from);
    animate(x, to, { type: 'tween', ease: SWIPE_EASE, duration: Math.min(0.4, Math.max(0.2, dist / w * 0.4)) }).then(() => {
      if (!delta) return;
      swiped.current = true;
      x.jump(0);
      flushSync(() => setWeek(week + delta));
    });
  }

  const onDown = (e: React.PointerEvent) => {
    if (drag.current?.state === 'drag') return;
    const pane = box.current;
    if (!pane) return;
    drag.current = { x0: e.clientX, y0: e.clientY, w: pane.clientWidth - 12, state: 'pending', last: 0, t: e.timeStamp, v: 0 };
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.state === 'off') return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (d.state === 'pending') {
      if (Math.abs(dy) > SWIPE_LOCK && Math.abs(dy) >= Math.abs(dx)) {
        d.state = 'off';
        return;
      }
      if (Math.abs(dx) <= SWIPE_LOCK) return;
      d.state = 'drag';
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = (dx - d.last) / dt;
    d.last = dx;
    d.t = e.timeStamp;
    /* 学期边界：往界外拖只跟 1/4，给出拖不动的阻尼感 */
    const blocked = (dx > 0 && week <= 1) || (dx < 0 && week >= sem.totalWeeks);
    x.set(blocked ? dx * 0.25 : dx);
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.state !== 'drag') return;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    const dx = d.last;
    let delta: -1 | 0 | 1 = 0;
    if (dx < -d.w * SWIPE_RATIO || (dx < 0 && d.v < -SWIPE_VELOCITY)) delta = 1;
    else if (dx > d.w * SWIPE_RATIO || (dx > 0 && d.v > SWIPE_VELOCITY)) delta = -1;
    if ((delta === 1 && week >= sem.totalWeeks) || (delta === -1 && week <= 1)) delta = 0;
    settle(delta, x.get(), d.w);
  }

  const panes = [week - 1, week, week + 1];
  const range = dateRangeLabel(sem, week);
  const monthCalendar = <MonthCalendar sem={sem} month={month} selectedDate={selectedDate} today={today} week={week} onMonth={setMonth} onPick={pickDate} />;
  const navigationContent = <div className="left-navigation-content">
    <SchoolBrand />
    {monthCalendar}
    <section className="navigation-courses" aria-label="本班整学期课程">
      <h2 className="tree-heading">本班课程 <span>{colors.size}</span></h2>
      <CourseLegend colors={colors} selected={selectedCourse} hidden={hiddenCourses} onToggle={toggleCourse} onSelect={name => { selectCourse(name); if (!isDesktop) setMenu(null); }} />
    </section>
  </div>;

  return (
    <div data-shell className="calendar-shell">
      {isDesktop && <aside className="calendar-sidebar" aria-label="月历与本班课程">{navigationContent}</aside>}
      <main className="calendar-main">
        <header className="calendar-heading">
          <div className="mobile-brand"><SchoolBrand /></div>
          <button className="mobile-courses" onClick={() => openMenu('courses')} aria-label="打开月历与课程导航" aria-haspopup="dialog" aria-expanded={menu === 'courses'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
          <button ref={monthTrigger} className="mobile-month num" aria-haspopup="dialog" aria-expanded={datePicker} onClick={() => {
            window.scrollTo({ top: 0, behavior: 'instant' });
            setMenu(null);
            setMonth(`${selectedDate.slice(0, 7)}-01`);
            setDatePicker(!datePicker);
          }}>{selectedDate.slice(0, 4)}年{Number(selectedDate.slice(5, 7))}月<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
          <div className="class-context">
            <h1>{cls.name}</h1>
          </div>
          <div className="calendar-actions">
            <button className="course-search" onClick={() => setSearch(true)} aria-label="搜索课程、教师或教室">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg><span>搜索课程</span>
            </button>
            <button className="class-switch-trigger" onClick={() => openMenu('classes')} aria-haspopup="dialog" aria-expanded={menu === 'classes'}><span className="desktop-class-label">切换</span>班级<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
            <ThemeToggle />
          </div>
        </header>
        <AnimatePresence initial={false}>
          {phase !== 'in' && (
            <motion.div
              key="term-note"
              className="overflow-hidden"
              initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
              transition={reduced ? { duration: 0.01 } : { duration: 0.22, ease: UI_EASE }}
            >
              <div className="term-note" role="status">
                所选日期在学期外，显示第 {week} 周（{selectedDate}）
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="board" aria-label="周课表">
          <div className="board-tools">
            <div className="date-context">
              <h2 className="num">{range.start} <span>— {range.end}</span></h2>
              <span className="semester-label">{sem.name}</span>
              <p className="selected-date-info" aria-live="polite">已选 {selectedDate} {WD[weekdayOf(selectedDate)]} · 显示第 {week} 周整周课表</p>
            </div>
            <div className="calendar-controls">
              <WeekPicker sem={sem} week={week} thisWeek={thisWeek} onPick={setWeek} />
              <div className="week-arrows">
                <button onClick={() => setWeek(week - 1)} disabled={week <= 1} aria-label="上一周">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h14" /></svg>
                </button>
                <AnimatePresence initial={false}>
                  {selectedDate !== today && (
                    <motion.span
                      key="today-btn"
                      className="inline-flex"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88, transition: { duration: 0.12 } }}
                      transition={reduced ? { duration: 0.01 } : { duration: 0.18, ease: UI_EASE }}
                    >
                      <button className="current-week" onClick={() => pickDate(today)}>今天</button>
                    </motion.span>
                  )}
                </AnimatePresence>
                <button onClick={() => setWeek(week + 1)} disabled={week >= sem.totalWeeks} aria-label="下一周">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>
          <div className="table-wrap">
            <div
              ref={box}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="overflow-hidden [touch-action:pan-y]"
            >
              {/* 相邻周在这层裁掉 */}
              <motion.div
                key={week}
                initial={swiped.current || reduced ? false : { opacity: 0, x: dir * 28 }}
                animate={{ opacity: 1, x: 0 }}
                transition={reduced ? { duration: 0.01 } : { type: 'tween', ease: SWIPE_EASE, duration: 0.22 }}
                className="overflow-hidden"
              >
                <motion.div className="flex w-[300%] -ml-[100%] items-start" style={{ x }}>
                  {panes.map((w) => {
                    const active = w === week;
                    return (
                      <div key={w} className="relative w-1/3 flex-none">
                        {w >= 1 && w <= sem.totalWeeks && (
                          /* 邻周不参与布局与操作：内容脱流（不撑高当前周）、
                             aria-hidden + inert（读屏与 Tab 都只留在当前周） */
                          <div
                            className={active ? undefined : 'absolute inset-x-0 top-0 overflow-hidden'}
                            aria-hidden={active ? undefined : true}
                            ref={active ? undefined : (el) => { if (el) el.setAttribute('inert', ''); }}
                          >
                            <WeekGrid
                              sem={sem}
                              cls={cls}
                              week={w}
                              theme={theme}
                              selectedDate={selectedDate}
                              today={today}
                              now={now}
                              selectedCourse={selectedCourse}
                              hiddenCourses={hiddenCourses}
                              active={active}
                              isCurrentWeek={w === thisWeek && todayPhase === 'in'}
                              onPick={active ? (s, cluster) => setDetail({ picked: s, cluster }) : undefined}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </motion.div>
              </motion.div>
            </div>
          </div>
        </section>

        <div className="semester-foot">
          <span>{sem.name}</span>
          <span className="progress">
            <i className="progress-track" aria-hidden="true"><i style={{ width: `${Math.round((week / sem.totalWeeks) * 100)}%` }} /></i>
            <span className="num">{week} / {sem.totalWeeks} 周</span>
          </span>
        </div>
      </main>

      <AnimatePresence mode="wait" onExitComplete={finishNavigationExit}>
        {!isDesktop && menu === 'courses' && <CalendarOverlay key="left-navigation" label="月历与本班课程" onClose={() => setMenu(null)}>{navigationContent}</CalendarOverlay>}
        {!isDesktop && datePicker && <CalendarOverlay key="date-picker" label="选择日期" anchor={monthTrigger.current} onClose={() => setDatePicker(false)}>{monthCalendar}</CalendarOverlay>}
        {menu === 'classes' && <CalendarOverlay key="right-navigation" side="right" label="切换班级" onClose={() => setMenu(null)}>
          <SchoolBrand />
          <p className="directory-current">当前班级<strong>{cls.name}</strong></p>
          <ClassDirectory data={data} initialClass={cls.name} onPick={pickClass} compact />
        </CalendarOverlay>}
      </AnimatePresence>

      {/* 搜索页沿用上游页面推入参数；位于详情之下，关详情回搜索。 */}
      <AnimatePresence>
        {search && (
          <motion.div
            key="search"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            transition={reduced ? { duration: 0.08 } : PAGE}
            className="fixed inset-0 z-[35] overflow-y-auto bg-(--page) will-change-transform [scrollbar-width:none]"
          >
            <SearchPalette
              cls={cls}
              onClose={() => setSearch(false)}
              onPick={(s) => setDetail({ picked: s, cluster: [s] })}
            />
          </motion.div>
        )}
      </AnimatePresence>
      {detail && (
        <CourseDetailSheet
          sem={sem}
          cls={cls}
          picked={detail.picked}
          cluster={detail.cluster}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}
