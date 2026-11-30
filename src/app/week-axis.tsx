import type { CSSProperties } from 'react';
import { cardFit, fitLoc, type TimeAxis } from '../domain/time-axis';
import { fmtMinutes } from '../domain/dates';
import type { CourseColor } from '../domain/palette';

/*
 * 周视图卡片与纵轴：排版算法自上游嘎嘎课程表 src/app/week-axis.tsx 搬运裁剪（GPL-3.0），
 * 隔离布局实验 #49 第二轮按用户反馈使用稳定多色浅卡、匹配深色正文与左缘，
 * 纵轴为居中的节次序号 + 上课时刻，卡片字号与原排版算法一致。
 */

function clampStyle(lines: number): CSSProperties | undefined {
  return lines > 1 ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines } : undefined;
}

/**
 * 周视图课程卡：课名 / 教室（桌面加老师）/ 节次的层级照参考样式表。
 * short 是参考样式表对 1—2 节短卡的档位（手机不显示节次行）；冲突叠放时 textTop 是被盖住的高度。
 */
export function WeekCard({ emphasized = false, name, loc, teacher, color, short, period, ring, h, w, textTop = 0 }: {
  emphasized?: boolean;
  name: string;
  loc?: string;
  teacher?: string;
  color: CourseColor;
  /** 1—2 节的短卡：参考样式表档位，手机上不显示节次行 */
  short?: boolean;
  /** 节次行文本，如「1–4 节」；short 卡与矮卡不显示 */
  period?: string;
  /** 冲突叠放的琥珀描边（inset 阴影），画在卡片的圆角上 */
  ring?: string;
  h: number;
  w: number;
  textTop?: number;
}) {
  const fit = cardFit(h - textTop, w, name, loc);
  const cls = `course${short ? ' short' : ''}${emphasized ? ' emphasized' : ''}`;
  return (
    <div className={cls} style={{
      '--course-bg': color.background,
      '--course-ink': color.foreground,
      '--course-marker': color.accent,
      ...(textTop > 0 ? { paddingTop: textTop + 9 } : null),
      '--course-stack-ring': ring ?? 'inset 0 0 0 0 transparent',
    } as CSSProperties}>
      {fit && (
        <span className={`course-name ${fit.nameLines > 1 ? 'overflow-hidden wrap-anywhere' : 'truncate'}`} style={clampStyle(fit.nameLines)}>
          {name}
        </span>
      )}
      {fit && !fit.dense && fit.locLines > 0 && loc && (
        <span className={`course-room ${fit.locLines > 1 ? 'overflow-hidden wrap-anywhere' : 'truncate'}`} style={clampStyle(fit.locLines)}>
          {fitLoc(loc, fit.locLines, w)}
          {teacher && <span className="course-teacher">{teacher}</span>}
        </span>
      )}
      {fit && !fit.dense && !short && period && <span className="course-period">{period}</span>}
    </div>
  );
}

/** 左侧节次刻度：序号 + 上课时刻（节次表里没有时刻的节次只画序号），当前节次序号转主题紫 */
export function WeekAxis({ axis, timed, current }: { axis: TimeAxis; timed: ReadonlySet<number>; current?: number | null }) {
  const periods = axis.segs.filter((s) => s.kind === 'period');
  return (
    <div className="relative w-[38px] flex-none min-[760px]:w-[50px]" style={{ height: axis.height }}>
      {periods.map((s) => (
        <div key={s.index} className={`slot absolute inset-x-0 ${current === s.index ? 'font-semibold text-(--purple)' : ''}`} style={{ top: s.y0 }}>
          {s.index}
          {timed.has(s.index ?? -1) && <span>{fmtMinutes(s.t0)}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * 网格线：节与节之间一条横线，落在课间正中；午休 / 晚饭那条线从中间断开写上名字（参考样式表的 .lunch），
 * 没名字的长课间只有线。
 */
export function WeekLines({ axis }: { axis: TimeAxis }) {
  return (
    <>
      {axis.segs.map((s, i) => {
        const prev = axis.segs[i - 1];
        if (s.kind === 'period') {
          if (prev?.kind === 'gap' && prev.label) return null;
          const y = prev?.kind === 'gap' ? (prev.y0 + prev.y1) / 2 : s.y0;
          return <div key={i} aria-hidden className="grid-line absolute right-0 left-[38px] min-[760px]:left-[50px]" style={{ top: y + 6 }} />;
        }
        if (s.kind === 'gap' && s.label) {
          return (
            <div
              key={i}
              aria-hidden
              className="lunch absolute right-0 left-[38px] min-[760px]:left-[50px]"
              style={{ top: s.y0, height: s.y1 - s.y0 }}
            >
              <span>{s.label}</span>
            </div>
          );
        }
        return null;
      })}
    </>
  );
}
