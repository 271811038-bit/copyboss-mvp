// 全局导航栏
// 客户端组件：根据登录态显示不同 UI
//   未登录 → 显示 "Log in / Sign up" 按钮
//   已登录 → 显示 "用户名 + Log out"

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";

const 链接 = [
  { href: "/", label: "Home", 仅桌面: true },
  { href: "/global", label: "Global", 仅桌面: false },
  { href: "/generate", label: "Generate", 仅桌面: true },
  { href: "/history", label: "History", 仅桌面: true },
  { href: "/pricing", label: "Pro 👑", 仅桌面: false },
];

export default function Nav() {
  const pathname = usePathname();
  const { data: session, status } = useSession();

  return (
    <nav className="w-full border-b border-black/10 dark:border-white/15 bg-white/80 dark:bg-black/80 backdrop-blur-sm">
      <div className="h-0.5 w-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400" />
      <div className="mx-auto max-w-4xl flex items-center justify-between px-6 py-4">
        <Link href="/" className="bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-lg font-bold text-transparent">
          CopyBoss
        </Link>

        <div className="flex items-center gap-3.5 text-sm sm:gap-5">
          {链接.map((项) => {
            const 当前 = pathname === 项.href;
            return (
              <Link
                key={项.href}
                href={项.href}
                className={`${
                  当前
                    ? "brand-text font-semibold"
                    : "text-zinc-500 transition-colors hover:text-fuchsia-600 dark:text-zinc-400 dark:hover:text-fuchsia-300"
                }${项.仅桌面 ? " hidden sm:inline" : ""}`}
              >
                {项.label}
              </Link>
            );
          })}

          {/* 登录态分支 */}
          <div className="ml-1 border-l border-black/10 pl-3 dark:border-white/15 sm:ml-2 sm:pl-5">
            {status === "loading" ? (
              <span className="text-zinc-400 text-sm">…</span>
            ) : session?.user ? (
              <div className="flex items-center gap-3">
                <span className="hidden max-w-[120px] truncate text-zinc-600 dark:text-zinc-300 sm:inline">
                  {session.user.name || session.user.email}
                </span>
                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="text-zinc-500 hover:text-black dark:hover:text-zinc-50"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-zinc-500 hover:text-black dark:hover:text-zinc-50"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-3.5 py-1 text-white text-sm font-medium shadow-sm shadow-fuchsia-500/25 transition-opacity hover:opacity-85"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
