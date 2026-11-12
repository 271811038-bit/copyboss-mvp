# 创业额度申请：PostHog + Sentry（照填即可）

> 用途：两个申请表要填的英文答案，全部按 CopyBoss 真实情况写。复制代码块里的内容，粘贴到对应表单。
> 两个都是自助申请，不需要投资人推荐，审核一般几天内出结果。

## 通用信息（两个表都会问）

| 项目 | 填什么 |
|---|---|
| Company name | `CopyBoss` |
| Website | `https://mtboss.cn` |
| Company email | `hi@mtboss.cn`（不要用 Gmail） |
| Founder name | `Rui Zhu` |
| Country | `China` |
| Funding stage | `Bootstrapped`（未融资） |
| Founded | `2026` |
| Team size | `1` |

---

# 一、PostHog for Startups

申请地址：https://posthog.com/startups

## 1. What are you building?（一句话产品描述）

```
CopyBoss is an AI copywriting tool for e-commerce sellers. Sellers describe a product once and get ready-to-publish copy for Instagram, TikTok, LinkedIn, X, YouTube and Amazon listings — written in natural, native-sounding English.
```

## 2. Who is it for?（目标用户）

```
Small and mid-size e-commerce sellers, especially those selling in English-speaking markets where English is their second language. They can describe their product, but struggle to write copy that converts.
```

## 3. What stage are you at?（阶段）

```
Launched and live, pre-revenue. We have paying-tier infrastructure in place, a working free trial, and we are now focused on the first cohort of paying users.
```

## 4. Why do you want PostHog?（为什么需要）

```
We can see traffic and search impressions, but we cannot see where the funnel leaks: landing page → free trial → signup → paid. PostHog session replays and funnels are exactly the missing layer — we need to know which step loses people before we spend any money on acquisition.
```

## 5. Anything else worth knowing?（可选）

```
Solo founder, bootstrapped, building in public. Currently using Vercel Analytics for pageviews only — no product analytics or session replay yet.
```

---

# 二、Sentry for Startups

申请地址：https://sentry.io/startups/ （或 sentry.io → For Startups）

## 1. Tell us about your company / product

```
CopyBoss (https://mtboss.cn) is an AI copywriting SaaS for e-commerce sellers. Next.js 16 + React 19 on Vercel, Prisma + Postgres, DeepSeek for generation, Creem for payments. Live in production with real users on the free trial.
```

## 2. What stack are you using?（技术栈）

```
Next.js 16 (App Router), React 19, TypeScript, Prisma ORM, PostgreSQL, deployed on Vercel. Server routes for AI generation and payment webhooks.
```

## 3. Why Sentry?

```
We promise customers same-day turnaround, so silent client-side failures are expensive: a broken form or a crashed page means a lost order and we would not know. We currently rely on a hand-written error beacon that only logs to server output — no stack traces, no release tracking, no alerting. Sentry closes that gap.
```

## 4. Monthly events estimate

```
Under 50,000 events / month (early stage, low traffic).
```

---

# 三、拿到 key 之后要做什么

| 平台 | 你拿到的东西 | 发给我，我填到哪 |
|---|---|---|
| PostHog | Project API Key（`phc_` 开头）+ 区域（US / EU） | `NEXT_PUBLIC_POSTHOG_KEY`、`NEXT_PUBLIC_POSTHOG_HOST` |
| Sentry | DSN（`https://xxx@oXXX.ingest.sentry.io/XXX`） | `NEXT_PUBLIC_SENTRY_DSN`（同时用于服务端） |

填完告诉我，我配置环境变量、重新部署，然后现场验证两条数据是否进来：
1. PostHog：打开 mtboss.cn 任意页面，看 Live events 里有没有 `$pageview`
2. Sentry：访问 `/api/diag` 触发一条测试事件，看 Issues 里有没有收到
