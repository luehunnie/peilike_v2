import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ClassTimetable, Semester, Session } from '../domain/types';
import { fmtWeeks } from '../domain/weeks';
import { WD, Sheet, SheetClose } from './ui';

const DETAIL_EASE = [0.22, 1, 0.36, 1] as const;

/*
 * 课程详情弹层（issue #6 / PRD §3.3）：点课程卡片打开的底部 Sheet，交互自上游嘎嘎课程表
 * 搬运裁剪（GPL-3.0）——主体是一门课程在本班的全部时段（点开的时段排最前），叠放格子
 * 点开时在「同时段」区块列出该时段其余课程，点击切换主体。#7 搜索点结果打开详情时传
 * picked 即可（cluster 可省）。外观按认可版紫色界面（course-database.html）重写：
 * 紫顶眉题卡片头 + 星期图章 + 紫色周次列表。
 */

/** 时段行文本：节次范围（单节不写区间）+ 上课下课时刻；节次表没有该节次时刻时只有节次 */
function periodText(sem: Semester, s: Session): { periods: string; time: string | null } {
  const periods = s.startPeriod === s.endPeriod ? `第 ${s.startPeriod} 节` : `第 ${s.startPeriod}–${s.endPeriod} 节`;
  const p0 = sem.periods.find((p) => p.index === s.startPeriod);
  const p1 = sem.periods.find((p) => p.index === s.endPeriod);
  const time = p0 && p1 ? `${p0.start}–${p1.end}` : null;
  return { periods, time };
}

/** 星期图章：参考样式表的 .weekday-stamp（星期 + 大字）；文字真实可读，读屏不隐藏 */
function stampOf(s: Session) {
  return (
    <div className="weekday-stamp">
      <span>星期</span>
      <b>{WD[s.weekday].slice(1)}</b>
    </div>
  );
}

export function CourseDetailSheet({ sem, cls, picked, cluster, onClose }: {
  sem: Semester;
  cls: ClassTimetable;
  /** 点开的课次；详情主体为它的课程名 */
  picked: Session;
  /** 点开格子的同时段课次（叠放组）；缺省视为只有 picked 一门 */
  cluster?: readonly Session[];
  onClose: () => void;
}) {
  const dismiss = useRef<(() => void) | null>(null);
  const reduced = useReducedMotion();
  /* 主体课程：点「同时段」里的其他课切换 */
  const [target, setTarget] = useState(picked);

  /* 该课程在本班的全部时段：点开的时段排最前，其余按星期、起始节次 */
  const sessions = cls.sessions
    .filter((s) => s.course === target.course)
    .slice()
    .sort((a, b) => (a === target ? -1 : b === target ? 1 : 0) || a.weekday - b.weekday || a.startPeriod - b.startPeriod);

  /* 叠放组里除主体外的其他课程（同名只列一次） */
  const others = [...new Map((cluster ?? [picked]).filter((s) => s.course !== target.course).map((s) => [s.course, s])).values()];

  const swapMotion = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.11, ease: [0.4, 0, 1, 1] as const } },
    transition: reduced ? { duration: 0.01 } : { duration: 0.19, ease: DETAIL_EASE },
  };

  return (
    <Sheet onClose={onClose} dismissRef={dismiss}>
      <div className="detail-title relative">
        <div className="absolute top-[16px] right-[16px]">
          <SheetClose onClick={() => dismiss.current?.()} />
        </div>
        <div className="eyebrow">课程详情</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={target.course} {...swapMotion}>
            <h1>{target.course}</h1>
            <div className="detail-meta">
              {target.teacher && (
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                  {target.teacher}
                </span>
              )}
              {target.location && (
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                  {target.location}
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={target.course} {...swapMotion}>
          {others.length > 0 && (
            <div className="detail-section">
              <h2>同时段</h2>
              {others.map((o) => (
                <button key={o.course} onClick={() => setTarget(o)} className="session-row text-left">
                  {stampOf(o)}
                  <span className="session-info">
                    <strong className="block">{o.course}</strong>
                    <p>{[o.teacher, o.location].filter(Boolean).join(' · ') || '—'}</p>
                  </span>
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-4 w-4 h-4"><path d="m9 5 7 7-7 7" /></svg>
                </button>
              ))}
            </div>
          )}

          <div className="detail-section">
            <h2>全部上课时段</h2>
            {sessions.map((s, i) => {
              const { periods, time } = periodText(sem, s);
              const meta = [time, s.location].filter(Boolean).join(' · ');
              return (
                <div key={`${s.weekday}-${s.startPeriod}-${s.endPeriod}-${s.weeks.join(',')}#${i}`} className="session-row">
                  {stampOf(s)}
                  <div className="session-info">
                    <strong>{periods}</strong>
                    {meta && <p>{meta}</p>}
                    <span className="weeks num">{fmtWeeks(s.weeks, sem.totalWeeks)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}
