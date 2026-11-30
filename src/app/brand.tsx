/** 培黎课程表的公共品牌，用于目录、课表及数据加载状态。 */
export function SchoolBrand() {
  return (
    <a className="identity" href="./" aria-label="peilike · 北京培黎职业学院首页">
      <img className="school-emblem" src="assets/peili-school-emblem.png" width="28" height="28" alt="北京培黎职业学院校徽" />
      <span className="brand-copy">
        <span className="wordmark" aria-hidden="true">peili<span className="wordmark-accent">ke.</span></span>
        <span className="school-name">北京培黎职业学院</span>
      </span>
    </a>
  );
}
