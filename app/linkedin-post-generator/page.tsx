import type { Metadata } from "next";
import SeoLanding from "@/components/SeoLanding";

export const metadata: Metadata = {
  title: "LinkedIn Post Generator for Founders & B2B Sellers",
  description:
    "Free LinkedIn post generator. Turn one product update into a structured post that survives the “see more” cut — hook, story, takeaway. No credit card required.",
  alternates: { canonical: "https://mtboss.cn/linkedin-post-generator" },
  openGraph: {
    title: "LinkedIn Post Generator for Founders & B2B Sellers — CopyBoss",
    description:
      "Turn one product update into a structured LinkedIn post — hook, story, takeaway — in 30 seconds.",
    url: "https://mtboss.cn/linkedin-post-generator",
    type: "website",
  },
};

export default function Page() {
  return (
    <SeoLanding
      slug="linkedin-post-generator"
      platform="LinkedIn"
      badgeClass="border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
      gradient="from-blue-600 via-violet-500 to-fuchsia-500"
      ctaLabel="Generate LinkedIn posts free"
      h1Lead="LinkedIn post generator for people who"
      h1Accent="hate writing about themselves"
      sub="LinkedIn is the one platform where structure beats cleverness. Get posts that open with a line strong enough to earn the “see more” tap, carry one argument, and end with something worth replying to."
      exampleTitle="From a product update to a post people finish"
      exampleNote="Sample output for a fictional company. Real output adapts to your product, tone and language."
      example={{
        product:
          "We shipped a feature that lets teams compare two versions of a product description side by side before publishing.",
        captions: [
          "We deleted a feature last month. It made the product worse.\n\nHere is what we learned.\n\nWe had built a “generate 20 variations” button. Usage was high. Publishing was not. People were not choosing faster — they were choosing less.\n\nSo we replaced it with a comparison view: two versions, side by side, one decision.\n\nPublishing rate went up. Nobody asked for the 20-variation button back.\n\nMore options is not the same as more clarity.",
          "Most product teams do not have a writing problem. They have a decision problem.\n\nYou can generate twenty drafts in a minute. What you cannot do is tell which one is right — so nothing ships.\n\nThat is the gap we decided to close this week: a side-by-side view that forces one choice instead of twenty.\n\nSmall change. Noticeably more posts going live.",
          "A short note on something we got wrong.\n\nFor six months we optimised for speed: generate faster, generate more. Then we looked at the numbers and found that the bottleneck was never generation.\n\nIt was the moment after. The choosing.\n\nSo we built for that instead.\n\nThe lesson is not new — talk to your users before you optimise — but it is easy to forget when the dashboard is green.",
        ],
      }}
      tipsTitle="What separates a LinkedIn post that works from one that dies"
      tipsIntro="LinkedIn shows roughly the first two lines before the “see more” cut. Almost every underperforming post loses its audience there — not in the body."
      tips={[
        {
          title: "Earn the cut, not the click",
          body: "The first two lines have to stand alone as something interesting. “Excited to share that we have launched…” gives the reader no reason to expand. A concrete claim, a small confession, or a number does.",
        },
        {
          title: "One argument, three beats",
          body: "The posts that perform are almost always hook, story, takeaway. If you cannot state your single point in one sentence before writing, the post will read as a list of unrelated observations.",
        },
        {
          title: "Short lines, generous whitespace",
          body: "LinkedIn is read on phones, in feeds, between other things. One idea per line, blank line between ideas. Dense paragraphs get skipped regardless of how good the thinking is.",
        },
        {
          title: "Three hashtags at most",
          body: "Unlike Instagram, hashtag stuffing signals spam on LinkedIn. Two or three relevant tags are enough; the rest of your reach comes from the first hour of genuine comments.",
        },
      ]}
      audienceTitle="For founders selling into markets they are not native to"
      audienceBody="B2B buyers judge competence by how you write. A grammatically correct but slightly off-sounding post costs you credibility before anyone reaches your pricing page. CopyBoss produces the register LinkedIn expects — measured, specific, no hype — from a brief you write in your own words."
      audiencePoints={[
        "Native professional English, not translated marketing copy",
        "Structure tuned to the “see more” cut and mobile reading",
        "One product brief reused for LinkedIn, X and email-length variants",
        "Brand Voice saved so every post sounds like the same person",
      ]}
      faqs={[
        {
          q: "Is the LinkedIn post generator free?",
          a: "Yes. The free tier includes one credit per day, producing three variations, with no credit card required. Pro is $9.99 per month for 10 credits a day, or $99 per year for 15.",
        },
        {
          q: "Will the posts sound like generic AI content?",
          a: "The output is structured around a single argument rather than a list of benefits, and it avoids the phrases that mark AI writing on LinkedIn. You can also set tone to Professional, Friendly, Witty or Story-driven.",
        },
        {
          q: "Can I use it for company page posts and personal posts?",
          a: "Yes. Describe the topic and the audience — a personal post reads differently from a company announcement, and the tone setting controls which register you get.",
        },
        {
          q: "Does it add hashtags?",
          a: "It adds a small, relevant set rather than a block. LinkedIn penalises hashtag stuffing, so two or three is the default.",
        },
        {
          q: "Can I publish the output directly?",
          a: "Treat it as a strong first draft. Check facts, numbers and names before posting — AI output can contain inaccuracies.",
        },
      ]}
      related={[
        { href: "/instagram-caption-generator", label: "Instagram captions" },
        { href: "/tiktok-caption-generator", label: "TikTok captions" },
        { href: "/x-post-generator", label: "X posts" },
        { href: "/youtube-description-generator", label: "YouTube descriptions" },
      ]}
    />
  );
}
