import type { CourseColor } from '../domain/palette';

/** 当前班整学期课程；强调与显隐各有独立按钮，隐藏后仍保留恢复入口。 */
export function CourseLegend({ colors, selected, hidden, onSelect, onToggle }: {
  colors: ReadonlyMap<string, CourseColor>;
  selected: string | null;
  hidden: ReadonlySet<string>;
  onSelect: (course: string) => void;
  onToggle: (course: string) => void;
}) {
  return (
    <div className="course-legend">
      {[...colors].map(([name, color]) => (
        <div key={name} className="legend-row">
          <button className="legend-option" aria-label={`强调${name}`} aria-pressed={name === selected} disabled={hidden.has(name)} onClick={() => onSelect(name)}>
            <span className="legend-swatch" style={{ background: hidden.has(name) ? 'transparent' : color.background, borderColor: color.accent }} aria-hidden="true" />
            <span>{name}{hidden.has(name) && <small>已隐藏</small>}</span>
          </button>
          <button className="legend-eye" aria-label={`${hidden.has(name) ? '显示' : '隐藏'}${name}课卡`} aria-pressed={!hidden.has(name)} onClick={() => onToggle(name)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {hidden.has(name) && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
