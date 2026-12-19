import { naira } from "./money";

// Online side hustles people in Nigeria do alongside a full-time job, with a phone
// or laptop. Each comes with a prompt to paste into Claude for a step-by-step plan.

export interface SideGig {
  id: string;
  title: string;
  what: string;
  startWith: string;
}

export const SIDE_GIGS: SideGig[] = [
  {
    id: "youtube",
    title: "YouTube channel",
    what: "Make videos on a topic you know (money, tech, food, faceless explainers) and earn from ads, sponsors and affiliate links.",
    startWith: "Your phone, free editing apps like CapCut, and one video a week.",
  },
  {
    id: "short-video",
    title: "TikTok and Instagram content",
    what: "Post short videos in one niche, grow a following, then get paid for brand deals and promotions.",
    startWith: "Your phone, good light and a niche you can post about every day.",
  },
  {
    id: "ugc",
    title: "UGC creator for brands",
    what: "Make product videos and reviews that brands pay for and post on their own pages. You don't need followers.",
    startWith: "Your phone, a few sample videos and a portfolio page.",
  },
  {
    id: "editing",
    title: "Video editing for creators",
    what: "Edit YouTube videos, reels and podcasts for creators and businesses, here and abroad.",
    startWith: "CapCut or DaVinci Resolve (free) and two or three sample edits.",
  },
  {
    id: "digital-products",
    title: "Sell digital products",
    what: "Make e-books, templates, Notion or Canva packs or short courses once, and sell them many times on Selar or Gumroad.",
    startWith: "Something you know well and a free Canva account.",
  },
  {
    id: "social-manager",
    title: "Social media manager",
    what: "Plan, design and post content for businesses that don't have time to run their pages.",
    startWith: "Canva, a content calendar and a few sample posts.",
  },
  {
    id: "writing",
    title: "Writing and ghostwriting",
    what: "Write LinkedIn posts, X threads, newsletters, blog posts or ad copy for founders and brands, faster with AI tools.",
    startWith: "Clear writing and three sample pieces.",
  },
  {
    id: "design",
    title: "Thumbnails and graphic design",
    what: "Design YouTube thumbnails, flyers, logos and slides for creators and small businesses.",
    startWith: "Canva or Figma (free) and a small portfolio.",
  },
  {
    id: "affiliate",
    title: "Affiliate marketing",
    what: "Recommend products and courses with your own link and earn a share of every sale.",
    startWith: "A page or WhatsApp audience and an affiliate account (Selar, Jumia, Amazon).",
  },
  {
    id: "ai-automation",
    title: "AI tools and websites for businesses",
    what: "Build simple websites, chatbots and automations for small businesses with no-code and AI tools.",
    startWith: "A laptop, free tools like Framer or Zapier, and one project to show.",
  },
];

export function gigPrompt(gig: SideGig, shortKobo: number, month: string): string {
  const amount = naira(shortKobo);
  return [
    `I live in Nigeria and have a full-time job. My budget shows I'll be about ${amount} short by ${month}, so I want to earn extra money online on the side.`,
    `I'm thinking of: ${gig.title} (${gig.what.replace(/\.$/, "")}).`,
    "Please give me:",
    "1. How to start from Nigeria with as little money as possible: the apps and tools, and what it costs (in naira).",
    "2. How much people realistically earn from it each month, part-time, and how they get paid in Nigeria (local and foreign clients).",
    "3. How many hours a week it needs and how to fit it around a 9-to-5.",
    "4. How to get my first paying client or first earnings in the next 2 weeks, and what content or samples to make first.",
    "5. The main risks and how to avoid them.",
    "6. A simple 30-day plan to earn my first money.",
  ].join("\n");
}

export function claudeLink(prompt: string): string {
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}
