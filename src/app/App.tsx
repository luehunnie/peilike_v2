import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import type { TimetableData } from '../domain/types';
import { findClass } from '../domain/classes';
import { fetchTimetable, readTimetableCache, writeTimetableCache } from './data-store';
import { ClassSelect } from './class-select';
import { WeekView } from './week-view';
import { DataNotice } from './data-notice';
import { SchoolBrand } from './brand';
import { ThemeToggle } from './theme-toggle';
import { todayStr } from '../domain/dates';

/*
 * 应用壳（issue #5 / #8，PRD §3.5–3.6）：数据加载 → URL ?class= / 本地记忆 / 选择页 → 课表。
 * 缓存优先（issue #8）：启动先读本地缓存立即渲染，再后台拉 timetable.json——version 不同才
 * 替换缓存与界面，相同不动；无缓存显示「正在加载课表」，无缓存且失败显示错误页可重试，
 * 有缓存时失败静默。换班级用内存里的同一份数据，不重新请求。
 */

const STORE_KEY = 'peili-class';

const readStored = (): string | null => {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
};

const writeStored = (name: string): void => {
  try {
    localStorage.setItem(STORE_KEY, name);
  } catch {
    /* 隐私模式等存储不可用时静默：本次会话内仍能看课表 */
  }
};

/** 无缓存时的加载态：居中一行（PRD §3.6） */
function Loading() {
  return (
    <div data-shell className="status-shell">
      <header className="masthead"><div className="mast-inner"><SchoolBrand /><ThemeToggle /></div></header>
      <main className="status-content">
        <div className="text-[13px] font-medium" role="status">正在加载课表</div>
      </main>
    </div>
  );
}

/** 无缓存且拉取失败的错误页（PRD §3.6）：重试重新走一次后台拉取 */
function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div data-shell className="status-shell">
      <header className="masthead"><div className="mast-inner"><SchoolBrand /><ThemeToggle /></div></header>
      <main className="status-content">
        <div className="w-full max-w-[360px] rounded-[18px] border border-(--line) bg-(--panel) px-6 py-8 text-center">
          <div className="text-[17px] font-semibold text-(--ink)">课表加载失败</div>
          <div className="mt-1.5 text-[12px] text-(--muted)">网络不可用或服务器暂时无法访问</div>
          <button
            onClick={onRetry}
            className="mt-6 h-[48px] w-full rounded-[12px] bg-(--accent-solid) text-[13px] font-semibold text-(--on-accent) transition-transform duration-150 active:scale-[.97]"
          >
            重试
          </button>
        </div>
      </main>
    </div>
  );
}

const VIEW_EASE = [0.22, 1, 0.36, 1] as const;

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <DataNotice />
        <TimetableApp />
      </div>
    </MotionConfig>
  );
}

function TimetableApp() {
  const reduced = useReducedMotion();
  /* 日期属于浏览状态，换班时保留；不写入本地存储。 */
  const [selectedDate, setSelectedDate] = useState(todayStr);
  /* 启动即读缓存：有缓存当帧渲染，无缓存先出加载态 */
  const [data, setData] = useState<TimetableData | null>(() => readTimetableCache());
  /* 仅无缓存启动且拉取失败才置错；有缓存时失败静默（ref 让迟到的失败响应不误报错误页） */
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dataRef = useRef<TimetableData | null>(data);
  /* 选择页点选后的班级名：一旦手选就以它为准（换班级、数据更新都不重置） */
  const [pickedName, setPickedName] = useState<string | null>(null);
  /* URL 参数只在启动时读一次：辅导员分享链接据此进入该班 */
  const urlClass = useRef<string | null>(null);
  if (urlClass.current === null) {
    urlClass.current = new URLSearchParams(window.location.search).get('class') ?? '';
  }

  /* 后台拉取：成功即写缓存；version 不同（或当前无数据）才替换界面 */
  useEffect(() => {
    let alive = true;
    fetchTimetable()
      .then((d) => {
        if (!alive) return;
        dataRef.current = d;
        writeTimetableCache(d);
        setFailed(false);
        setData((prev) => (prev && prev.version === d.version ? prev : d));
      })
      .catch(() => {
        if (!alive || dataRef.current !== null) return;
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  /* 班级解析：手选 > URL 参数 > 本地记忆；数据换版后按名字重找（班级名即标识） */
  const wanted = pickedName ?? (urlClass.current || readStored());
  const cls = useMemo(
    () => (data && wanted ? findClass(data.departments, wanted) : null),
    [data, wanted],
  );

  /* 进站或切换班级先展示数据说明，不自动跳过页面顶部。 */
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [cls?.name]);

  /* 链接带 ?class= 且命中：写入记忆，下次打开直接进该班（issue #5） */
  useEffect(() => {
    if (urlClass.current && cls) writeStored(cls.name);
  }, [cls]);

  const viewKey = !data ? (failed ? 'error' : 'loading') : !cls ? 'select' : 'week';
  const view = !data ? (
    failed ? (
      <LoadError
        onRetry={() => {
          setFailed(false);
          setAttempt((k) => k + 1);
        }}
      />
    ) : (
      <Loading />
    )
  ) : !cls ? (
    <ClassSelect
      data={data}
      initialClass={wanted || null}
      onPick={(c) => {
        writeStored(c.name);
        setPickedName(c.name);
      }}
    />
  ) : (
    <WeekView
      key={cls.name}
      data={data}
      cls={cls}
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      onPickClass={(c) => {
        writeStored(c.name);
        setPickedName(c.name);
      }}
    />
  );

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={viewKey}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={
          reduced
            ? { opacity: 0 }
            : { opacity: 0, y: -6, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }
        }
        transition={reduced ? { duration: 0.01 } : { duration: 0.22, ease: VIEW_EASE }}
      >
        {view}
      </motion.div>
    </AnimatePresence>
  );
}
