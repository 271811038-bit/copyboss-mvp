import type { Metadata } from "next";
import SeoLanding from "@/components/SeoLanding";

export const metadata: Metadata = {
  title: "Instagram Caption Generator for Product Posts",
  description:
    "Free Instagram caption generator for product posts. Paste your product details once and get hooks, captions, emojis and niche hashtags written the way Instagram actually reads. No credit card required.",
  alternates: { canonical: "https://mtboss.cn/instagram-caption-generator" },
  openGraph: {
    title: "Instagram Caption Generator for Product Posts — CopyBoss",
    description:
      "Paste your product details once. Get Instagram captions with hooks, emojis and niche hashtags in 30 seconds.",
    url: "https://mtboss.cn/instagram-caption-generator",
    type: "website",
  },
};

export default function Page() {
  return (
    <SeoLanding
      slug="instagram-caption-generator"
      platform="Instagram"
      badgeClass="border-pink-300 bg-pink-50 text-pink-600 dark:border-pink-900/60 dark:bg-pink-950/40 dark:text-pink-300"
      gradient="from-pink-500 via-fuchsia-500 to-orange-400"
      ctaLabel="Generate captions free"
      h1Lead="Instagram caption generator for"
      h1Accent="product posts that actually sell"
      sub="Paste your product details once. Get captions with a scroll-stopping first line, a single clear idea, and hashtags sized for your niche — not thirty generic tags."
      exampleTitle="What you get from one product description"
      exampleNote="Sample output for a fictional store. Real output adapts to your product, tone and language."
      example={{
        product:
          "Handmade ceramic mug, matte glaze, 350 ml. For people who work from home and want a calmer desk.",
        captions: [
          "Your desk called. It wants a mug that does not look like everyone else's.\n\nHand-thrown, matte-glazed, 350 ml — small enough to hold with one hand while you type with the other. 🖤\n\n#slowliving #desksetup #handmadeceramics #wfhlife #coffeeritual",
          "A quieter desk starts with one object you actually chose.\n\nEach mug is thrown by hand, so no two are identical. Matte glaze keeps it warm to hold and easy to photograph.\n\n#homeoffice #ceramicsdaily #minimaldesk #madebyhand",
          "Three things we refuse to compromise on:\n\n1. It has to feel good in your hand.\n2. It has to survive the dishwasher.\n3. It has to still be your favourite in a year.\n\nSo we made it 350 ml, matte, and slightly imperfect on purpose.\n\n#smallbusiness #handmade #coffeelover #deskdecor",
        ],
      }}
      tipsTitle="What makes an Instagram caption work"
      tipsIntro="These are the four rules CopyBoss is tuned around. They are also the fastest things to fix if your posts are getting impressions but no saves."
      tips={[
        {
          title: "The first line is the whole caption",
          body: "Instagram truncates around 125 characters behind a “more” tap. If the hook does not land in that window, the body never gets read. Write the first line as a standalone statement, not as a warm-up.",
        },
        {
          title: "One idea per post",
          body: "Captions that list five features read like spec sheets and get scrolled. Pick a single benefit — calmer desk, faster morning, better gift — and let the rest of the caption support it.",
        },
        {
          title: "Five to eight specific hashtags beat thirty generic ones",
          body: "Small and mid-size tags (#handmadeceramics, #desksetup) are where small accounts actually get discovered. #love and #instagood put you in a feed nobody scrolls.",
        },
        {
          title: "Write for silent readers",
          body: "Most people see your post with sound off and half their attention. Short sentences, line breaks between ideas, and one emoji used as punctuation will outperform long paragraphs every time.",
        },
      ]}
      audienceTitle="Built for sellers writing in English as a second language"
      audienceBody="If your shop is in one country and your customers are in another, the hard part is not the product — it is sounding natural in a language you did not grow up posting in. Translated copy reads translated. CopyBoss writes the way native Instagram accounts write, so your captions do not signal “this store is far away.”"
      audiencePoints={[
        "Describe the product in your own words — grammar is fixed for you",
        "Natural hooks and idioms instead of literal translations",
        "Hashtags that match how English-speaking buyers search",
        "Output in 7 languages when you need to reuse the same post elsewhere",
      ]}
      faqs={[
        {
          q: "Is the Instagram caption generator free?",
          a: "Yes. The free tier gives you one credit per day, which produces three caption variations, and no credit card is required. Pro is $9.99 per month for 10 credits a day, or $99 per year for 15 credits a day.",
        },
        {
          q: "Do I need to be good at English to use it?",
          a: "No. Write your product details in the language you think in — CopyBoss outputs native-level English (or Spanish, Portuguese, German, French, Japanese) and handles grammar and tone for you.",
        },
        {
          q: "Does it write hashtags and emojis?",
          a: "Yes. Instagram output includes a hook, a caption body and a hashtag set sized for the post, with emoji used sparingly rather than sprinkled everywhere.",
        },
        {
          q: "Can it keep my brand voice consistent?",
          a: "Yes. Your Brand Voice is saved once, so every future caption keeps the same tone instead of re-explaining your product in every prompt.",
        },
        {
          q: "Can I publish the output as-is?",
          a: "Treat it as a strong first draft. A one-minute pass to check facts, prices and tone gets the best result — AI output can contain inaccuracies.",
        },
      ]}
      related={[
        { href: "/tiktok-caption-generator", label: "TikTok captions" },
        { href: "/linkedin-post-generator", label: "LinkedIn posts" },
        { href: "/x-post-generator", label: "X posts" },
        { href: "/youtube-description-generator", label: "YouTube descriptions" },
      ]}
    />
  );
}
