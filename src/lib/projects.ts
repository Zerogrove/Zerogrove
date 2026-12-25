export interface Part {
  name: string;
  note: string;
  url: string;
}

export interface Project {
  slug: string;
  name: string;
  kicker: string;
  tagline: string;
  description: string;
  tech: string[];
  accent: string;
  url: string;
  github?: string;
  parts?: Part[];
}

export const projects: Project[] = [
  {
    slug: "zbr",
    accent: "#ffa94d",
    name: "ZBR",
    kicker: "Scripting language",
    tagline: "Discord bots, written as plain files.",
    description:
      "ZBR is a scripting language for Discord bots, powered by a Rust runtime engine. You write commands as plain .zbr files using ZBR functions, with no boilerplate, no event handlers and no framework knowledge required.",
    tech: ["Rust", "Serenity", "SQLite"],
    url: "https://zbrlang.org",
    github: "https://github.com/zbrlang",
    parts: [
      { name: "Docs", note: "The full function and trigger reference", url: "https://zbrlang.org/docs" },
      { name: "Dashboard", note: "Manage and test your bots in the browser", url: "https://app.zbrlang.org" },
      { name: "Extensions", note: "Editor and tool extensions", url: "https://github.com/zbrlang/zbr-extensions" },
    ],
  },
  {
    slug: "zos",
    accent: "#6ff3ff",
    name: "zOS",
    kicker: "Operating system",
    tagline: "An OS that draws every pixel itself.",
    description:
      "An operating system written in Rust that draws every pixel itself: its own kernel, drivers, TCP/IP, TLS, window manager, package manager and a tiny browser.",
    tech: ["Rust", "Assembly", "TCP/IP and TLS"],
    url: "https://zosrs.com",
    github: "https://github.com/itszubariel/zOS",
  },
  {
    slug: "track-birthdays",
    accent: "#ff9ec7",
    name: "Track Birthdays",
    kicker: "PWA and Android app",
    tagline: "Never miss a birthday again.",
    description:
      "Track birthdays and anniversaries with push notifications, groups, AI gift ideas and a clean dark interface. It runs as a Progressive Web App and as an Android app.",
    tech: ["TypeScript", "Vite", "Supabase"],
    url: "https://trackbirthdays.com",
    github: "https://github.com/itszubariel/Track-Birthdays",
    parts: [
      { name: "Web app", note: "The app itself, installable as a PWA", url: "https://app.trackbirthdays.com" },
    ],
  },
  {
    slug: "scrobbler",
    accent: "#ff6b6b",
    name: "scrobbler",
    kicker: "Discord bot",
    tagline: "Your Last.fm, inside Discord.",
    description:
      "A Last.fm-powered Discord bot for tracking music activity, stats and listening history: charts, taste comparisons and server leaderboards.",
    tech: ["TypeScript", "Discord.js", "Prisma", "PostgreSQL"],
    url: "https://scrobbler.top",
    github: "https://github.com/itszubariel/scrobbler",
    parts: [
      { name: "Dashboard", note: "Your stats, charts and insights on the web", url: "https://app.scrobbler.top" },
    ],
  },
  {
    slug: "bdtools",
    accent: "#8fa4ff",
    name: "BDTools",
    kicker: "Web tools and API",
    tagline: "Free tools for the BDFD community.",
    description:
      "A collection of free, open source web tools and a public API for Bot Designer for Discord (BDFD): an embed builder, code indenter, permission calculator, canvas builder and more. An unofficial community project.",
    tech: ["JavaScript", "TypeScript", "HTML"],
    url: "https://bdtools.xyz",
    github: "https://github.com/itszubariel/BDTools",
    parts: [
      { name: "Guides", note: "Beginner-friendly BDFD function guides", url: "https://guides.bdtools.xyz" },
      { name: "API", note: "Public endpoints for BDFD infrastructure", url: "https://bdtools.xyz/docs" },
    ],
  },
];

export const brief = (p: Project) => p.description.match(/^.*?\.(?=\s|$)/)?.[0] ?? p.description;

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
