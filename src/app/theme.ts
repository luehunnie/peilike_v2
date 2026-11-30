/*
 * 主题：自上游嘎嘎课程表 src/app/theme.ts 搬运裁剪（GPL-3.0）。
 * 按人工认可稿固定明亮配色，不跟随系统暗色模式。
 */
export function initTheme() {
  document.documentElement.dataset.theme = 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#6510ad');
}
