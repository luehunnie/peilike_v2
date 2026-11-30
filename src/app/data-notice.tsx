/** 常驻进站说明：不依赖课表加载，也不因班级记忆或分享链接跳过。 */
export function DataNotice() {
  return (
    <aside className="data-notice" aria-labelledby="data-notice-title">
      <div className="data-notice-inner">
        <div className="data-notice-copy">
          <h2 id="data-notice-title">课表数据说明 · 请以学校最新通知为准</h2>
          <p>原始课表数据存在缺漏或错误，本站课表仅供参考，请与学校或班级最新课表核对。</p>
          <p>如有最新课表或发现错误，请将班级、学期及课表图片或文件发送至反馈邮箱，我们会在核对后同步更新网站。</p>
        </div>
        <a className="data-notice-email" href="mailto:3628736299@qq.com?subject=peilike%20%E8%AF%BE%E8%A1%A8%E5%8F%8D%E9%A6%88">
          <span>反馈邮箱</span>
          <strong>3628736299@qq.com</strong>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
        </a>
      </div>
    </aside>
  );
}
