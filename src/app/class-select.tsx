import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClassTimetable, TimetableData } from '../domain/types';
import { departmentsOrdered } from '../domain/classes';
import { SchoolBrand } from './brand';
import { ThemeToggle } from './theme-toggle';

/*
 * 班级选择页（issue #5 / PRD §3.5）：单屏两级列表，先院系后班级；选完回给 App 写记忆。
 * 功能自上游搬运裁剪（GPL-3.0，院系/班级两级与「N 个班」计数），外观由隔离布局实验 #49 调整：
 * 院系手风琴（details/summary）与班级行共用于首次独立目录和课表内选班面板。
 */

const CHECK = (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);

/** 目录与选班面板共用搜索和选择入口，不保存额外状态。 */
export function ClassDirectory({ data, initialClass, onPick, compact = false }: {
  data: TimetableData;
  initialClass?: string | null;
  onPick: (cls: ClassTimetable) => void;
  compact?: boolean;
}) {
  const deps = useMemo(() => departmentsOrdered(data.departments), [data]);
  const [query, setQuery] = useState('');
  const currentButton = useRef<HTMLButtonElement>(null);
  const searchTerm = query.trim().toLowerCase();
  const matches = useMemo(() => deps.map((d) => ({
    ...d,
    classes: d.name.toLowerCase().includes(searchTerm)
      ? d.classes
      : d.classes.filter((c) => c.name.toLowerCase().includes(searchTerm)),
  })).filter((d) => d.classes.length > 0), [deps, searchTerm]);
  const matchCount = matches.reduce((sum, d) => sum + d.classes.length, 0);
  const hasCurrent = deps.some((d) => d.classes.some((c) => c.name === initialClass));

  useEffect(() => {
    const button = currentButton.current;
    const list = button?.closest<HTMLElement>('.departments');
    if (!compact || !button || !list) return;
    /* 只定位目录自身，不滚动浮层品牌/搜索，也不受水平入场 transform 影响页面横滚。 */
    /* 浮层先测 visual viewport 再提交尺寸，下一帧按最终高度定位。 */
    const frame = requestAnimationFrame(() => {
      const row = button.getBoundingClientRect(), bounds = list.getBoundingClientRect();
      list.scrollTop += row.top < bounds.top ? row.top - bounds.top : Math.max(0, row.bottom - bounds.bottom);
    });
    return () => cancelAnimationFrame(frame);
  }, [compact, initialClass, searchTerm]);

  return (
    <nav aria-label="院系与班级" className={`class-directory${compact ? ' compact' : ''}`}>
      <form className="directory-search" role="search" onSubmit={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input
          type="search"
          aria-label="搜索班级或院系"
          placeholder="搜索班级或院系"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
          autoComplete="off"
          spellCheck={false}
        />
      </form>
      {compact && <h2 className="tree-heading">院系与班级</h2>}
      {initialClass && !hasCurrent && <div className="term-note">未找到班级「{initialClass}」，请重新选择</div>}
      {searchTerm && (
        <div className="class-search-status">
          <span role="status">{matchCount ? `找到 ${matchCount} 个班级` : '未找到匹配班级，请尝试年级、专业或院系名称'}</span>
          <button type="button" onClick={() => setQuery('')}>清空搜索</button>
        </div>
      )}
      <div className="departments" key={searchTerm || initialClass} hidden={matches.length === 0}>
        {matches.map((d, di) => (
          <details key={d.name} className="department" open={!!searchTerm || (hasCurrent ? d.classes.some((c) => c.name === initialClass) : di === 0)}>
            <summary>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              <span>{d.name}</span>
              <small className="num">{d.classes.length}<span className="count-label"> 个班</span></small>
            </summary>
            <div className="class-list">
              {d.classes.map((c) => {
                const active = c.name === initialClass;
                return (
                  <button key={c.name} ref={active ? currentButton : undefined} onClick={() => onPick(c)} aria-current={active ? 'true' : undefined} className={`class-option${active ? ' active' : ''}`}>
                    <span>{c.name}{active && <small className={compact ? 'sr-only' : undefined}>当前班级</small>}</span>
                    {active ? CHECK : !compact && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>}
                  </button>
                );
              })}
            </div>
          </details>
        ))}
      </div>
    </nav>
  );
}

export function ClassSelect({ data, initialClass, onPick }: {
  data: TimetableData;
  initialClass?: string | null;
  onPick: (cls: ClassTimetable) => void;
}) {
  return (
    <div data-shell className="directory-shell">
      <header className="masthead">
        <div className="mast-inner">
          <SchoolBrand />
          <ThemeToggle />
        </div>
      </header>
      <main className="directory-main">
        <div className="directory-heading">
          <div className="eyebrow">{data.semester.name}</div>
          <h1>院系与班级</h1>
          <p>选择你的班级，查看本周课程。</p>
        </div>
        <ClassDirectory data={data} initialClass={initialClass} onPick={onPick} />
      </main>
    </div>
  );
}
