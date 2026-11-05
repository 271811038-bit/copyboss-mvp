// 全站页脚：合规链接 + 客服支持邮箱
// Creem 审核要求：隐私政策、服务条款、客服邮箱必须在公开页面可见

import Link from "next/link";

export default function Footer() {
  return (
    <footer className="w-full border-t border-black/10 dark:border-white/15 bg-white dark:bg-black">
      <div className="h-0.5 w-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 opacity-60" />
      {/* Product Hunt Launch badge */}
      <div className="flex justify-center pt-6">
        <a
          href="https://www.producthunt.com/products/copyboss?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-copyboss"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            alt="CopyBoss - AI copywriting for social media — 10 posts in 10 seconds | Product Hunt"
            width={250}
            height={54}
            src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1293308&theme=light&t=1793089447325"
          />
        </a>
      </div>
      {/* 平台生成器内链：帮助搜索引擎发现长尾页，也给用户提供入口 */}
      <nav
        aria-label="Free generators"
        className="mx-auto max-w-4xl px-6 pb-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400"
      >
        <span className="text-zinc-400 dark:text-zinc-500">Free generators:</span>
        <Link href="/instagram-caption-generator" className="hover:text-fuchsia-600">
          Instagram captions
        </Link>
        <Link href="/tiktok-caption-generator" className="hover:text-fuchsia-600">
          TikTok captions
        </Link>
        <Link href="/linkedin-post-generator" className="hover:text-fuchsia-600">
          LinkedIn posts
        </Link>
        <Link href="/x-post-generator" className="hover:text-fuchsia-600">
          X posts
        </Link>
        <Link href="/youtube-description-generator" className="hover:text-fuchsia-600">
          YouTube descriptions
        </Link>
      </nav>
      <div className="mx-auto max-w-4xl px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-zinc-500 dark:text-zinc-400">
        <div>© {new Date().getFullYear()} CopyBoss · Your AI copywriter</div>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/privacy" className="hover:text-black dark:hover:text-zinc-50">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-black dark:hover:text-zinc-50">
            Terms of Service
          </Link>
          <Link href="/acceptable-use" className="hover:text-black dark:hover:text-zinc-50">
            Acceptable Use
          </Link>
          <Link href="/service" className="hover:text-black dark:hover:text-zinc-50">
            英文文案代做
          </Link>
          <a
            href="mailto:hi@mtboss.cn"
            className="hover:text-black dark:hover:text-zinc-50"
          >
            Support: hi@mtboss.cn
          </a>
        </div>
      </div>
    </footer>
  );
}
