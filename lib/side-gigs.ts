import { naira } from "./money";

// Side gigs people in Nigeria commonly do alongside a full-time job.
// Each comes with a prompt to paste into Claude for the details.

export interface SideGig {
  id: string;
  title: string;
  what: string;
  startWith: string;
}

export const SIDE_GIGS: SideGig[] = [
  {
    id: "tutoring",
    title: "Home or online lessons",
    what: "Teach WAEC, JAMB, NECO or primary pupils after work or at weekends.",
    startWith: "A subject you're good at. Little or no money.",
  },
  {
    id: "freelance",
    title: "Freelance digital work",
    what: "Graphic design, video editing, writing or data entry for clients online.",
    startWith: "A laptop or good phone and a skill you can learn in weeks.",
  },
  {
    id: "social",
    title: "Social media manager",
    what: "Run Instagram, TikTok and WhatsApp pages for small businesses near you.",
    startWith: "Your phone and a few sample posts.",
  },
  {
    id: "food",
    title: "Food and drinks",
    what: "Small chops, zobo, packed lunch for offices, or weekend orders.",
    startWith: "A small amount for ingredients and packs.",
  },
  {
    id: "pos",
    title: "POS agent",
    what: "Cash withdrawals, transfers and bill payments for people around you.",
    startWith: "A POS terminal and some float money.",
  },
  {
    id: "reselling",
    title: "Reselling online",
    what: "Thrift clothes, shoes, gadgets or mini-importation sold on WhatsApp and Instagram.",
    startWith: "Small stock to test what sells.",
  },
  {
    id: "va",
    title: "Virtual assistant",
    what: "Emails, scheduling and admin for busy people or foreign clients, remotely.",
    startWith: "Good internet, clear writing and a few free hours.",
  },
  {
    id: "weekend",
    title: "Weekend services",
    what: "Photography, makeup, event decoration, ushering or MC work.",
    startWith: "A skill and a few photos of past work.",
  },
];

export function gigPrompt(gig: SideGig, shortKobo: number, month: string): string {
  const amount = naira(shortKobo);
  return [
    `I live in Nigeria and have a full-time job. My budget shows I'll be about ${amount} short by ${month}, so I want to earn extra money on the side.`,
    `I'm thinking of: ${gig.title} (${gig.what.replace(/\.$/, "")}).`,
    "Please give me:",
    "1. How to start in Nigeria with as little money as possible, and what it costs to start (in naira).",
    "2. How much people realistically earn from it each month, part-time.",
    "3. How many hours a week it needs and how to fit it around a 9-to-5.",
    "4. How to find my first customers in the next 2 weeks.",
    "5. The main risks and how to avoid them.",
    "6. A simple 30-day plan to earn my first money.",
  ].join("\n");
}

export function claudeLink(prompt: string): string {
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}
