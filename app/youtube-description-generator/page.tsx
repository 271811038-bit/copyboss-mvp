import type { Metadata } from "next";
import SeoLanding from "@/components/SeoLanding";

export const metadata: Metadata = {
  title: "YouTube Description Generator for Product & Review Videos",
  description:
    "Free YouTube description generator. Get the first two lines, a searchable body and a clean CTA written from one product brief. Timestamps and hashtags included.",
  alternates: { canonical: "https://mtboss.cn/youtube-description-generator" },
  openGraph: {
    title: "YouTube Description Generator for Product & Review Videos — CopyBoss",
    description:
      "Get the first two visible lines, a searchable body and a clean CTA from one product brief.",
    url: "https://mtboss.cn/youtube-description-generator",
    type: "website",
  },
};

export default function Page() {
  return (
    <SeoLanding
      slug="youtube-description-generator"
      platform="YouTube"
      badgeClass="border-red-300 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
      gradient="from-red-500 via-orange-500 to-amber-400"
      ctaLabel="Generate YouTube descriptions free"
      h1Lead="YouTube description generator for"
      h1Accent="videos that need to be found"
      sub="Only the first two lines show before “more”, and those two lines carry most of your click-through. Get a description that opens with the payoff, covers the search terms, and ends with one clear next step."
      exampleTitle="A product video description, written to be found"
      exampleNote="Sample output for a fictional product. Real output adapts to your product, tone and language."
      example={{
        product:
          "A 6-minute review of a folding laptop stand: build quality, stability, travel use, who it is not for.",
        captions: [
          "I used this folding laptop stand for 30 days — here is what actually broke.\n\nFull review of the aluminium stand: stability at typing angle, how it holds up in a bag, and the one situation where it is the wrong choice.\n\nIn this video:\n00:00 What it is\n00:45 Build quality\n02:10 Stability test\n03:40 Travelling with it\n05:05 Who should skip it\n\nGear I use: https://mtboss.cn\n\n#laptopstand #desksetup #review",
          "The cheapest laptop stand I would still buy after 30 days.\n\nA short, honest review: what holds up, what does not, and whether it is worth the desk space. No sponsor, no affiliate links.\n\n00:00 Intro\n00:50 Build and materials\n02:20 The stability problem\n04:00 Travel test\n05:20 Final verdict\n\n#desksetup #remotework #techreview",
          "30 days with a folding laptop stand. Verdict: good, with one catch.\n\nWe tested stability at typing height, packed it in a carry-on, and checked whether the hinge loosens over time. The catch is at 04:12 — if you use an external monitor, this is probably not the stand for you.\n\nTimestamps below. Gear list in the pinned comment.\n\n#laptopstand #workfromhome #productreview",
        ],
      }}
      tipsTitle="What the first two lines have to do"
      tipsIntro="YouTube shows roughly 100 to 150 characters before the “more” toggle, and search reads the whole description. The same text has to serve a human deciding whether to click and a crawler deciding what the video is about."
      tips={[
        {
          title: "Lead with the payoff, not the greeting",
          body: "“In this video I am going to talk about…” wastes the only lines most viewers see. Say what they get: the verdict, the number, the mistake you made.",
        },
        {
          title: "Put your keyword in the first sentence",
          body: "YouTube weighs the opening of the description more heavily than the end. Say what the video is actually about in plain words — “folding laptop stand review” — rather than a clever phrase.",
        },
        {
          title: "Timestamps do double duty",
          body: "Chapters improve retention and give the crawler structured text about the content. Even three timestamps help; six is better for anything over five minutes.",
        },
        {
          title: "One call to action, at the end",
          body: "Subscribe, follow, buy and join is four asks, which reads as zero. Pick the one action that matters for this video and leave the rest out.",
        },
      ]}
      audienceTitle="For sellers running their own product videos"
      audienceBody="If you film the product yourself, writing the description in a second language is the last place to lose an hour. Describe what the video shows in your own words; CopyBoss writes the searchable English description, the timestamps block and the CTA in the register YouTube audiences expect."
      audiencePoints={[
        "First two lines written for the pre-“more” cut",
        "Search terms placed where YouTube weighs them most",
        "Timestamp and hashtag blocks formatted correctly",
        "The same brief also produces the social captions that promote the video",
      ]}
      faqs={[
        {
          q: "Is the YouTube description generator free?",
          a: "Yes. One free credit per day produces three variations, with no credit card required. Pro is $9.99 per month for 10 credits a day, or $99 per year for 15.",
        },
        {
          q: "Does it write timestamps?",
          a: "It produces a timestamp block based on the structure you describe. Check the times against your final cut before publishing — the tool does not watch the video.",
        },
        {
          q: "Can it write titles and tags too?",
          a: "The description is the focus of this page. CopyBoss writes platform copy for Instagram, TikTok, LinkedIn and X as well, which covers most of the promotion around a video.",
        },
        {
          q: "Will it sound like a keyword-stuffed description?",
          a: "No. Keywords are placed in natural sentences in the opening lines rather than repeated in a block, which is both better for readers and safer under YouTube spam rules.",
        },
        {
          q: "Can I publish the output as-is?",
          a: "Treat it as a strong first draft. Verify product claims, links and timestamps before publishing — AI output can contain inaccuracies.",
        },
      ]}
      related={[
        { href: "/instagram-caption-generator", label: "Instagram captions" },
        { href: "/tiktok-caption-generator", label: "TikTok captions" },
        { href: "/linkedin-post-generator", label: "LinkedIn posts" },
        { href: "/x-post-generator", label: "X posts" },
      ]}
    />
  );
}
