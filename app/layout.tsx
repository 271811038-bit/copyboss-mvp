import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ErrorProbe from "@/components/ErrorProbe";
import PostHogProvider from "@/components/PostHogProvider";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mtboss.cn"),
  title: {
    default: "CopyBoss Global — Turn Local Product Information Into Global Marketing Content",
    template: "%s · CopyBoss Global",
  },
  description:
    "Turn your product information into professional English marketing content for Amazon, Shopify, Instagram and TikTok. Write in Chinese, Thai, Malay, Indonesian or English — get copy localized for the US, UK, Canada and Australia.",
  keywords: [
    "Amazon listing generator",
    "Shopify product description generator",
    "cross-border e-commerce copywriter",
    "Chinese to English product listing",
    "product listing localization",
    "TikTok script generator",
    "Instagram caption generator",
    "AI marketing quality check",
    "AI copywriter",
  ],
  openGraph: {
    title: "CopyBoss Global — Turn Local Product Information Into Global Marketing Content",
    description:
      "Turn your product information into professional English marketing content for Amazon, Shopify, Instagram and TikTok.",
    url: "https://mtboss.cn",
    siteName: "CopyBoss Global",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CopyBoss Global — From Local Markets To Global Customers",
    description:
      "Turn your product information into professional English marketing content for Amazon, Shopify, Instagram and TikTok.",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "RZqxXoxet8mdeIHfKH4KUnMF0xu8ZWL2I1bp7KugLUo",
    other: {
      "saashub-verification": "7uc3583ol9bj",
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Providers 包住整个应用，让 useSession() 在任何组件里都能用 */}
        <Providers>
          <ErrorProbe />
          <PostHogProvider />
          <Nav />
          {children}
          <Footer />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
