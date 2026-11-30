import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useIsPresent, useReducedMotion } from 'motion/react';
import { addDays, dateOf, weekdayOf } from '../domain/dates';
import type { Semester } from '../domain/types';
import { monthDays, shiftMonth } from './calendar-dates';
import { PAGE, WD } from './ui';

const CALENDAR_EASE = [0.22, 1, 0.36, 1] as const;

export function MonthCalendar({ sem, month, selectedDate, today, week, onMonth, onPick }: {
  sem: Semester;
  month: string;
  selectedDate: string;
  today: string;
  week: number;
  onMonth: (month: string) => void;
  onPick: (date: string) => void;
}) {
  const calendar = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const monthKey = month.slice(0, 7);
  const [nav, setNav] = useState({ month: monthKey, dir: 0 });
  if (nav.month !== monthKey) {
    setNav({ month: monthKey, dir: monthKey > nav.month ? 1 : -1 });
  }
  const days = monthDays(month);
  const weekStart = dateOf(sem, week, 1), weekEnd = dateOf(sem, week, 7);
  const focusDate = (date: string) => {
    if (date.slice(0, 7) !== month.slice(0, 7)) onMonth(`${date.slice(0, 7)}-01`);
    requestAnimationFrame(() => calendar.current?.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)?.focus({ preventScroll: true }));
  };
  return (
    <div className="month-calendar" ref={calendar}>
      <div className="month-heading">
        <h2 className="num" aria-live="polite">
          <motion.span
            key={monthKey}
            className="inline-block"
            initial={reduced || nav.dir === 0 ? false : { opacity: 0, x: nav.dir * 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reduced ? { duration: 0.01 } : { duration: 0.18, ease: CALENDAR_EASE }}
          >
            {month.slice(0, 4)}年{Number(month.slice(5, 7))}月
          </motion.span>
        </h2>
        <div>
          <button className="month-today" onClick={() => onPick(today)}>今天</button>
          <button aria-label="上个月" onClick={() => onMonth(shiftMonth(month, -1))}>‹</button>
          <button aria-label="下个月" onClick={() => onMonth(shiftMonth(month, 1))}>›</button>
        </div>
      </div>
      <div className="month-weekdays" aria-hidden="true">{['一', '二', '三', '四', '五', '六', '日'].map(day => <span key={day}>{day}</span>)}</div>
      <div className="month-days-viewport">
        <motion.div
          key={monthKey}
          className="month-days"
          role="group"
          aria-label="选择日期"
          initial={reduced || nav.dir === 0 ? false : { opacity: 0, x: nav.dir * 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={reduced ? { duration: 0.01 } : { duration: 0.2, ease: CALENDAR_EASE }}
        >
          {days.map(date => {
            const selected = date === selectedDate;
            const isToday = date === today;
            const inMonth = date.slice(0, 7) === month.slice(0, 7);
            return <button
              key={date}
              data-date={date}
              tabIndex={date === (selectedDate.slice(0, 7) === month.slice(0, 7) ? selectedDate : `${month.slice(0, 7)}-01`) ? 0 : -1}
              aria-label={`${date} ${WD[weekdayOf(date)]}${isToday ? '，今天' : ''}${date >= weekStart && date <= weekEnd ? '，当前显示周' : ''}`}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              className={`num${!inMonth ? ' other-month' : ''}${date >= weekStart && date <= weekEnd ? ' displayed-week' : ''}${isToday ? ' is-today' : ''}`}
              onClick={() => onPick(date)}
              onKeyDown={event => {
                let next: string | undefined;
                if (event.key === 'ArrowLeft') next = addDays(date, -1);
                if (event.key === 'ArrowRight') next = addDays(date, 1);
                if (event.key === 'ArrowUp') next = addDays(date, -7);
                if (event.key === 'ArrowDown') next = addDays(date, 7);
                if (event.key === 'Home') next = addDays(date, 1 - weekdayOf(date));
                if (event.key === 'End') next = addDays(date, 7 - weekdayOf(date));
                if (event.key === 'PageUp' || event.key === 'PageDown') next = shiftMonth(date, event.key === 'PageUp' ? -1 : 1);
                if (next) { event.preventDefault(); focusDate(next); }
              }}
            >{Number(date.slice(8))}</button>;
          })}
        </motion.div>
      </div>
      <div className="month-key"><span>● 所选日</span><span>○ 今天</span><span>浅底为显示周</span></div>
    </div>
  );
}

/** 左右导航覆盖完整 visual viewport；日期选择器尽量锚定月份，共用整页遮罩。 */
export function CalendarOverlay({ children, label, onClose, anchor, side = 'left' }: {
  children: React.ReactNode;
  label: string;
  onClose: () => void;
  anchor?: HTMLElement | null;
  side?: 'left' | 'right';
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const reduced = useReducedMotion();
  const present = useIsPresent();
  const [bounds, setBounds] = useState({ top: 0, left: 8, width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const anchorBox = anchor?.getBoundingClientRect();
      const panelWidth = Math.min(356, width - (anchor ? 16 : 24));
      const panelTop = anchorBox ? Math.max(top + 8, Math.min(anchorBox.bottom + 6, bottom - Math.min(420, bottom - top - 16) - 8)) : top;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const left = anchorBox ? Math.max(viewportLeft + 8, Math.min(anchorBox.left, viewportLeft + width - panelWidth - 8)) : viewportLeft + (side === 'right' ? width - panelWidth : 0);
      setBounds({ top: panelTop, left, width: panelWidth, height: Math.max(0, bottom - panelTop - (anchor ? 8 : 0)) });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
    };
  }, [anchor, side]);
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    const background = [...document.querySelectorAll<HTMLElement>('[data-shell], .data-notice')].map(node => ({ node, inert: node.inert }));
    background.forEach(({ node }) => { node.inert = true; });
    document.body.style.overflow = 'hidden';
    const focusable = () => [...el.querySelectorAll<HTMLElement>('button, input, a[href], summary, [tabindex="0"]')]
      .filter(node => node.tabIndex >= 0 && node.getClientRects().length && !node.hasAttribute('disabled') && !node.closest('details:not([open]) > :not(summary)'));
    (focusable()[0] ?? el).focus({ preventScroll: true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const nodes = focusable(), first = nodes[0], last = nodes.at(-1);
      if (!first || (event.shiftKey && (document.activeElement === first || document.activeElement === el))) {
        event.preventDefault(); (last ?? el).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); (first ?? el).focus();
      }
    };
    const focusin = (event: FocusEvent) => { if (!el.contains(event.target as Node)) (focusable()[0] ?? el).focus({ preventScroll: true }); };
    window.addEventListener('keydown', keydown);
    window.addEventListener('focusin', focusin);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('focusin', focusin);
      document.body.style.overflow = overflow;
      background.forEach(({ node, inert }) => { node.inert = inert; });
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(<>
    <motion.div className="calendar-scrim" style={present ? undefined : { pointerEvents: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0.08 } : anchor ? { duration: 0.18, ease: CALENDAR_EASE } : PAGE} onClick={onClose} />
    <motion.div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      onClickCapture={event => { if (!present) { event.preventDefault(); event.stopPropagation(); } }}
      className={`calendar-overlay ${anchor ? 'date-popover' : `${side}-navigation`}`} style={bounds}
      initial={anchor ? (reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }) : { x: reduced ? 0 : side === 'right' ? '100%' : '-100%', opacity: reduced ? 0 : 1 }}
      animate={anchor ? { opacity: 1, scale: 1, y: 0 } : { x: 0, opacity: 1 }}
      exit={anchor ? (reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -4 }) : { x: reduced ? 0 : side === 'right' ? '100%' : '-100%', opacity: reduced ? 0 : 1 }}
      transition={reduced ? { duration: 0.08 } : anchor ? { duration: 0.18, ease: CALENDAR_EASE } : PAGE}>
      <div className="navigation-heading"><h2>{label}</h2><button className="navigation-close" aria-label={anchor ? '关闭日期选择器' : side === 'right' ? '关闭班级目录' : '关闭月历与课程导航'} onClick={onClose}>×</button></div>
      <div className="calendar-overlay-scroll">{children}</div>
    </motion.div>
  </>, document.body);
}
