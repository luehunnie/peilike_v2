import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toggleTheme, useTheme } from './theme';

const ICON_EASE = [0.22, 1, 0.36, 1] as const;

export function ThemeToggle() {
  const theme = useTheme();
  const dark = theme === 'dark';
  const reduced = useReducedMotion();
  const label = dark ? '切换到浅色模式' : '切换到深色模式';

  return (
    <button
      type="button"
      className="theme-toggle tap"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      <AnimatePresence mode="wait" initial={false}>
        {dark ? (
          <motion.svg
            key="sun"
            viewBox="0 0 24 24"
            aria-hidden="true"
            initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: -65, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 65, scale: 0.6 }}
            transition={reduced ? { duration: 0.01 } : { duration: 0.15, ease: ICON_EASE }}
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </motion.svg>
        ) : (
          <motion.svg
            key="moon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: 65, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: -65, scale: 0.6 }}
            transition={reduced ? { duration: 0.01 } : { duration: 0.15, ease: ICON_EASE }}
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </motion.svg>
        )}
      </AnimatePresence>
    </button>
  );
}
