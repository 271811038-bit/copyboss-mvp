import type { Metadata } from "next";
import SeoLanding from "@/components/SeoLanding";

export const metadata: Metadata = {
  title: "TikTok Caption Generator & Hook Writer",
  description:
    "Free TikTok caption generator with hooks that survive the first three seconds. Paste your product details once and get captions, hooks and niche hashtags in seconds. No credit card required.",
  alternates: { canonical: "https://mtboss.cn/tiktok-caption-generator" },
  openGraph: {
    title: "TikTok Caption Generator & Hook Writer — CopyBoss",
    description:
      "Paste your product details once. Get TikTok hooks, captions and niche hashtags in 30 seconds.",
    url: "https://mtboss.cn/tiktok-caption-generator",
    type: "website",
  },
};

export default function Page() {
  return (
    <SeoLanding
      slug="tiktok-caption-generator"
      platform="TikTok"
      badgeClass="border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-300"
      gradient="from-cyan-500 via-fuchsia-500 to-pink-500"
      ctaLabel="Generate TikTok captions free"
      h1Lead="TikTok caption generator built around"
      h1Accent="the three-second hook"
      sub="On TikTok the caption is not decoration — it is the second hook after your first frame. Get short, speakable captions and hooks that give people a reason to keep watching."
      exampleTitle="One product, three ways to open"
      exampleNote="Sample output for a fictional store. Real output adapts to your product, tone and language."
      example={{
        product:
          "Adjustable phone stand made of recycled aluminium. Folds flat, holds any phone, $24.",
        captions: [
          "POV: your phone finally stops sliding off the desk 😤\n\nFolds flat, holds any phone, made from recycled aluminium. Link in bio.\n\n#desksetup #phoneholder #recycled #techtok #wfhlife",
          "I bought three phone stands before this one. Here is why they all failed 👇\n\nToo light, too stiff, or too ugly to leave on the desk. This one is aluminium, so it stays put — and folds flat when you travel.\n\n#techtok #deskaccessories #phonestand",
          "Stop balancing your phone on a coffee cup ☕️\n\nRecycled aluminium, folds flat, holds any phone at any angle. $24, link in bio.\n\n#smallbusiness #desksetup #gadgets",
        ],
      }}
      tipsTitle="How TikTok captions actually work"
      tipsIntro="TikTok rewards watch time, not caption length. Everything here is about keeping someone in the video long enough for the algorithm to keep showing it."
      tips={[
        {
          title: "Hook the viewer, then the reader",
          body: "Your first frame stops the scroll; the caption gives them a reason to stay. “POV:”, “I tried X so you do not have to”, “Three things nobody tells you” are patterns people already recognise as worth watching.",
        },
        {
          title: "Write it like you would say it",
          body: "TikTok captions are spoken-word text. If a sentence would sound stiff read aloud, it reads stiff on screen too. Short, conversational, slightly imperfect beats polished marketing copy.",
        },
        {
          title: "Keep it under two lines",
          body: "Captions get covered by the UI and by your own on-screen text. Two short lines plus three to five hashtags is the practical ceiling before it becomes visual noise.",
        },
        {
          title: "Niche hashtags, not viral ones",
          body: "#fyp and #viral put you in a pool of millions with no context. #desksetup, #techtok or #smallbusiness reach fewer people who are far more likely to watch to the end.",
        },
      ]}
      audienceTitle="For sellers shipping to an audience they cannot meet"
      audienceBody="TikTok copy lives or dies on sounding like a person, not a brand account. If English is not your first language, the safest instinct — write formally — is exactly what kills reach. CopyBoss writes the casual, spoken rhythm TikTok audiences expect, while you keep control of the product facts."
      audiencePoints={[
        "Casual, spoken tone instead of translated marketing language",
        "Hooks written for the first three seconds, not for a product page",
        "Hashtag sets matched to your niche and product category",
        "Same product brief also produces Instagram and YouTube copy",
      ]}
      faqs={[
        {
          q: "Is the TikTok caption generator free?",
          a: "Yes. The free tier gives one credit per day — three variations — with no credit card needed. Pro is $9.99 per month for 10 credits a day, or $99 per year for 15.",
        },
        {
          q: "Does it write hooks or just captions?",
          a: "Both. Each variation opens with a hook written to hold attention in the first seconds, followed by a short caption body and a niche hashtag set.",
        },
        {
          q: "Can I write my product details in Chinese?",
          a: "Yes. Describe the product in the language you think in, and choose English as the output language. Grammar and tone are handled for you.",
        },
        {
          q: "Will the captions sound like an ad?",
          a: "They are written in the register TikTok audiences tolerate: first person, specific, and slightly under-polished. You can still switch tone between Friendly, Professional, Witty and Story-driven.",
        },
        {
          q: "Can I use the same brief for other platforms?",
          a: "Yes. One credit produces output for the platforms you select — TikTok, Instagram, LinkedIn, X and YouTube — each formatted for that platform rather than copy-pasted.",
        },
      ]}
      related={[
        { href: "/instagram-caption-generator", label: "Instagram captions" },
        { href: "/linkedin-post-generator", label: "LinkedIn posts" },
        { href: "/x-post-generator", label: "X posts" },
        { href: "/youtube-description-generator", label: "YouTube descriptions" },
      ]}
    />
  );
}
