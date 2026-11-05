import type { Metadata } from "next";
import SeoLanding from "@/components/SeoLanding";

export const metadata: Metadata = {
  title: "X Post Generator — Short, Sharp Posts & Thread Openers",
  description:
    "Free X (Twitter) post generator. Compress one product idea into posts that fit the character limit and still read like a person wrote them. Thread openers included.",
  alternates: { canonical: "https://mtboss.cn/x-post-generator" },
  openGraph: {
    title: "X Post Generator — Short, Sharp Posts & Thread Openers — CopyBoss",
    description:
      "Compress one product idea into X posts that fit the limit and still sound human. Thread openers included.",
    url: "https://mtboss.cn/x-post-generator",
    type: "website",
  },
};

export default function Page() {
  return (
    <SeoLanding
      slug="x-post-generator"
      platform="X"
      badgeClass="border-zinc-300 bg-zinc-100 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      gradient="from-zinc-800 via-violet-600 to-fuchsia-500"
      ctaLabel="Generate X posts free"
      h1Lead="X post generator that respects"
      h1Accent="the character limit"
      sub="Every extra word on X costs you a reader. Turn one product point into a post that fits, lands, and does not read like it was written by a committee — plus thread openers when one post is not enough."
      exampleTitle="One product point, three compressions"
      exampleNote="Sample output for a fictional product. Real output adapts to your product, tone and language."
      example={{
        product:
          "Our app writes five platform versions of the same post from one product description, keeping your brand voice.",
        captions: [
          "Writing one post five times is not a content strategy. It is a tax.\n\nDescribe your product once. Get Instagram, TikTok, LinkedIn, X and YouTube versions — same voice, different formats.",
          "The problem is not that AI writes badly.\n\nIt is that it writes the same post for every platform, then you spend an hour reformatting it.\n\nFive native formats from one brief. That is the whole product.",
          "Thread: how we cut content production from 3 hours to 10 minutes\n\n1. One product brief, written once\n2. Platform-native output, not copy-paste\n3. Brand voice stored, never re-explained\n\nThat is it. No hacks.",
        ],
      }}
      tipsTitle="What works on X in 2026"
      tipsIntro="X rewards specificity and punishes filler. These four rules cover most of the difference between a post that travels and one that disappears."
      tips={[
        {
          title: "Cut the first sentence",
          body: "Most drafts start with a wind-up: “I have been thinking a lot about…” Delete it. The post usually begins at sentence two, and you get back the space you need.",
        },
        {
          title: "One claim per post",
          body: "If a post needs an “also” or a “plus”, it is two posts. Single-claim posts get quoted and screenshotted; multi-claim posts get scrolled.",
        },
        {
          title: "Numbers beat adjectives",
          body: "“Cut content time from 3 hours to 10 minutes” is shareable. “Dramatically faster content workflow” is not. Concrete beats impressive.",
        },
        {
          title: "Hashtags are close to pointless",
          body: "On X they mostly signal a brand account. Use none, or one at most. Reach comes from replies and reposts, not tags.",
        },
      ]}
      audienceTitle="For founders posting in a second language"
      audienceBody="X is unforgiving about tone: a sentence that is technically correct but slightly formal reads like a press release, and press releases do not get reposted. CopyBoss writes the clipped, direct register X rewards, so your posts sound like a person with something to say."
      audiencePoints={[
        "Posts sized to the limit without padding or truncation",
        "Direct, human phrasing instead of translated corporate tone",
        "Thread openers that give people a reason to keep reading",
        "The same brief also produces Instagram, TikTok and LinkedIn versions",
      ]}
      faqs={[
        {
          q: "Is the X post generator free?",
          a: "Yes. The free tier gives one credit per day — three variations — with no credit card required. Pro is $9.99 per month for 10 credits a day, or $99 per year for 15.",
        },
        {
          q: "Does it write threads or single posts?",
          a: "It writes single posts sized to the limit, plus thread openers when the idea needs more room. Each variation uses a different angle so you are not choosing between three versions of the same sentence.",
        },
        {
          q: "Can I schedule the output?",
          a: "CopyBoss exports text you can paste into any scheduler. It does not post to X directly.",
        },
        {
          q: "Will posts include hashtags?",
          a: "By default, none or one. Hashtags carry little reach on X and can make an account look automated.",
        },
        {
          q: "Can I keep a consistent voice across posts?",
          a: "Yes. Brand Voice is saved once and applied to every future generation, so your posts sound like the same account rather than a rotating cast.",
        },
      ]}
      related={[
        { href: "/instagram-caption-generator", label: "Instagram captions" },
        { href: "/tiktok-caption-generator", label: "TikTok captions" },
        { href: "/linkedin-post-generator", label: "LinkedIn posts" },
        { href: "/youtube-description-generator", label: "YouTube descriptions" },
      ]}
    />
  );
}
