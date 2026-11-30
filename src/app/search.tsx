import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ClassTimetable, Session } from '../domain/types';
import { searchSessions, type SearchHit } from '../domain/search';
import { ThemeToggle } from './theme-toggle';
import { WD } from './ui';

const SEARCH_EASE = [0.22, 1, 0.36, 1] as const;

/*
 * 搜索页（issue #7 / PRD §3.4）：功能自上游嘎嘎课程表 src/app/RealApp.tsx 的 SearchPalette
 * 搬运裁剪（GPL-3.0）——输入即筛选当前班级课次，分课程、老师、教室三组，命中高亮；
 * 外观按认可版紫色界面（search.html）重写：面包屑返回、page-head、55px 搜索框、
 * 白卡结果列表（书形图标 + mark 高亮），无匹配走 archive-note。学生不需要的
 * 待办组与取消按钮不迁移（返回走面包屑与 Esc）。
 */

/* 命中部分按原型高亮（上游 Hit 原样搬运，高亮样式走设计系统的 mark） */
function Hit({ text, q }: { text: string; q: string }) {
  const s = q.trim();
  const i = s ? text.toLowerCase().indexOf(s.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + s.length)}</mark>
      {text.slice(i + s.length)}
    </>
  );
}

/** 一条结果行：书形图标 + 课名（高亮）+ 首时段与地点（上游结果行搬运，去待办） */
function HitRow({ h: hitRow, q, onPick }: { h: SearchHit; q: string; onPick: (s: Session) => void }) {
  const { first } = hitRow;
  const periods = first.startPeriod === first.endPeriod ? `${first.startPeriod} 节` : `${first.startPeriod}–${first.endPeriod} 节`;
  const sub = [`${WD[first.weekday]} ${periods}`, hitRow.locations[0]].filter(Boolean).join(' · ');
  return (
    <button onClick={() => onPick(first)} className="result">
      <span className="result-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
      </span>
      <span className="result-body">
        <strong><Hit text={hitRow.course} q={q} /></strong>
        <p>{sub}</p>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
    </button>
  );
}

/** 搜索页内容：输入即筛选当前班级课次，分课程、老师、教室三组 */
export function SearchPalette({ cls, onClose, onPick }: {
  cls: ClassTimetable;
  onClose: () => void;
  /** 点结果：打开该课程详情（不关搜索，关详情回搜索） */
  onPick: (s: Session) => void;
}) {
  const [q, setQ] = useState('');
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  /* Esc 返回课表；抽屉（详情）开着时让位——它的 Esc 只关抽屉。
     以 DOM 为准判断（面板在退场动画结束前都在 DOM），不依赖监听器注册顺序 */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.sheet-panel')) return;
      onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const groups = useMemo(() => searchSessions(cls.sessions, q), [cls, q]);
  const sections = ([['课程', groups.courses], ['老师', groups.teachers], ['教室', groups.rooms]] as const).filter(([, l]) => l.length > 0);
  const isEmpty = Boolean(q.trim() && sections.length === 0);

  return (
    <div className="workspace">
      <div className="search-content">
        <div className="search-topbar">
          <button className="breadcrumb" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            <span className="back-label">返回课表</span>
          </button>
          <ThemeToggle />
        </div>

        <div className="page-head">
          <div>
            <div className="eyebrow">{cls.name}</div>
            <h1>查找课程</h1>
          </div>
        </div>

        <div className="search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索课程、老师或教室"
            aria-label="搜索课程、老师或教室"
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {isEmpty ? (
            <motion.div
              key="empty"
              className="archive-note"
              role="status"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.12 } }}
              transition={reduced ? { duration: 0.01 } : { duration: 0.2, ease: SEARCH_EASE }}
            >
              没有找到匹配的课程，换个关键词试试
            </motion.div>
          ) : sections.length > 0 ? (
            <motion.div
              key="results"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.12 } }}
              transition={reduced ? { duration: 0.01 } : { duration: 0.18, ease: SEARCH_EASE }}
            >
              <AnimatePresence initial={false}>
                {sections.map(([label, list]) => (
                  <motion.div
                    key={label}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.12 } }}
                    transition={reduced ? { duration: 0.01 } : { duration: 0.2, ease: SEARCH_EASE }}
                  >
                    <div className="section-label">{label}</div>
                    <div className="results">
                      {list.map((h) => (
                        <motion.div
                          key={`${label}:${h.course}`}
                          className="result-item"
                          initial={reduced ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={reduced ? { duration: 0 } : { duration: 0.16, ease: SEARCH_EASE }}
                        >
                          <HitRow h={h} q={q} onPick={onPick} />
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
