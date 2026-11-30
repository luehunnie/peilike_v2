import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { animate } from 'motion/react';

/*
 * 视觉基元：自上游嘎嘎课程表 src/app/ui.tsx 搬运裁剪（GPL-3.0）。
 * 保留浮层过渡（SHEET）与底部抽屉 Sheet；滚动毛玻璃顶栏、回位胶囊等随旧版界面移除
 * （认可版页头为常规文档流，见 src/index.css 的 .masthead）。
 */

/* 上游页面推入与浮层参数；Sheet 的 Y 轴过渡见下方。 */
export const PAGE = { type: 'tween', ease: [0.25, 1, 0.5, 1], duration: 0.4 } as const;
export const SHEET = { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.3 } as const;

export const WD = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
export const md = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;

/* 底部抽屉（照 vaul 的做法）：只有一个合成层，进出与拖拽都只改这一层的 transform；
   遮罩的透明度跟着抽屉位置走；拖拽期间直接写 style，不经过 React；松手后按 vaul 的阈值决定关闭或回弹 */
const SHEET_EASE: [number, number, number, number] = [0.32, 0.72, 0, 1];
const SHEET_MS = 0.5

/** 当前打开的抽屉的关闭函数，最上层在末尾 */
const openSheets: (() => void)[] = [];

const CLOSE_RATIO = 0.25
const CLOSE_VELOCITY = 0.4 /* px/ms */

export function Sheet({
  children,
  onClose,
  className = '',
  header,
  footer,
  dismissRef,
  label = '课程详情',
}: {
  children: React.ReactNode
  onClose: () => void
  className?: string
  header?: React.ReactNode
  footer?: React.ReactNode
  dismissRef?: React.MutableRefObject<(() => void) | null>
  label?: string
}) {
  const panel = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const run = (to: number, opacity: number, duration = SHEET_MS) => {
    const el = panel.current
    const sc = scrim.current
    if (!el || !sc) return Promise.resolve()
    const a = animate(el, { transform: `translate3d(0,${to}px,0)` }, { duration, ease: SHEET_EASE })
    animate(sc, { opacity }, { duration, ease: SHEET_EASE })
    return a.then(() => {})
  }

  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    const h = panel.current?.offsetHeight ?? window.innerHeight
    void run(h, 0).then(() => onCloseRef.current())
  }, [])
  if (dismissRef) dismissRef.current = close

  useLayoutEffect(() => {
    const el = panel.current
    const sc = scrim.current
    if (!el || !sc) return
    el.style.transform = `translate3d(0,${el.offsetHeight}px,0)`
    sc.style.opacity = '0'
    void run(0, 1)
  }, [])

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () => [...el.querySelectorAll<HTMLElement>('button, input, a[href], summary, [tabindex="0"]')]
      .filter(node => node.getClientRects().length > 0 && !node.hasAttribute('disabled'));
    (focusable()[0] ?? el).focus({ preventScroll: true });
    openSheets.push(close);
    const h = (e: KeyboardEvent) => {
      if (openSheets.at(-1) !== close) return;
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const nodes = focusable();
      const first = nodes[0], last = nodes.at(-1);
      if (!first || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        (last ?? el).focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => {
      const i = openSheets.lastIndexOf(close);
      if (i >= 0) openSheets.splice(i, 1);
      window.removeEventListener('keydown', h);
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [close]);

  /* 握把拖拽 */
  const drag = useRef<{ y: number; t: number; h: number; last: number; lastT: number } | null>(null)
  const onDown = (e: React.PointerEvent) => {
    if (closing.current) return
    const el = panel.current
    if (!el) return
    el.getAnimations().forEach((a) => a.cancel())
    scrim.current?.getAnimations().forEach((a) => a.cancel())
    el.style.transform = 'translate3d(0,0,0)'
    if (scrim.current) scrim.current.style.opacity = '1'
    drag.current = { y: e.clientY, t: performance.now(), h: el.offsetHeight, last: 0, lastT: performance.now() }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    const el = panel.current
    if (!d || !el) return
    let dy = e.clientY - d.y
    /* 往上拉：像 vaul 一样阻尼，只走一点 */
    if (dy < 0) dy = -Math.pow(-dy, 0.5) * 0.8
    el.style.transform = `translate3d(0,${dy}px,0)`
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / d.h))
    d.last = dy
    d.lastT = performance.now()
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const dy = e.clientY - d.y
    const dt = Math.max(1, performance.now() - d.t)
    const v = dy / dt
    if (dy > d.h * CLOSE_RATIO || v > CLOSE_VELOCITY) {
      closing.current = true
      void run(d.h, 0, Math.min(SHEET_MS, Math.max(0.2, ((d.h - dy) / d.h) * SHEET_MS))).then(() => onCloseRef.current())
    } else {
      void run(0, 1)
    }
  }

  return (
    <>
      <div ref={scrim} className="sheet-scrim" onClick={close} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`sheet-panel ${className}`}>
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="flex-none cursor-grab touch-none"
        >
          <div className="sheet-grip" />
        </div>
        {header && <div className="flex-none">{header}</div>}
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] ${className}`} style={{ touchAction: 'pan-y' }}>
          {children}
        </div>
        <div className="flex-none pb-[max(22px,env(safe-area-inset-bottom))]">{footer}</div>
      </div>
    </>
  )
}

export function SheetClose({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="关闭"
      className="tap flex h-9 w-9 flex-none items-center justify-center rounded-full bg-(--lavender) text-(--purple) transition-transform duration-150 active:scale-[.92]"
    >
      <svg viewBox="0 0 24 24" style={{ width: 15, height: 15, strokeWidth: 2.4 }}><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  )
}
