import {
  BarChart3Icon,
  CalendarCheckIcon,
  CameraIcon,
  ChefHatIcon,
  CoffeeIcon,
  DumbbellIcon,
  Gamepad2Icon,
  KanbanSquareIcon,
  type LucideIcon,
  MusicIcon,
  PaletteIcon,
  PlaneIcon,
  RocketIcon,
  ShoppingBagIcon,
  TimerIcon,
  WalletIcon,
} from "lucide-react";

export type IdeaCategory = "site" | "app" | "dashboard" | "playful";

export const IDEA_CATEGORIES: { id: IdeaCategory | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "site", label: "Websites" },
  { id: "app", label: "Apps" },
  { id: "dashboard", label: "Dashboards" },
  { id: "playful", label: "Playful" },
];

export type Idea = {
  id: string;
  label: string;
  /** One line shown on the card. */
  blurb: string;
  category: IdeaCategory;
  icon: LucideIcon;
  /** The full brief placed in the composer — concrete enough to build well in one pass. */
  prompt: string;
};

export const IDEAS: Idea[] = [
  {
    id: "saas",
    label: "SaaS launch page",
    blurb: "Hero, live product mockup, pricing toggle, FAQ",
    category: "site",
    icon: RocketIcon,
    prompt:
      "A launch page for Memo, an AI note-taking app for researchers. Sections: sticky nav, hero with headline “Notes that think with you”, a fake product window that types out an AI summary, logo cloud, 6-feature bento grid, 3 pricing tiers with a monthly/yearly toggle (2 months free), testimonials carousel, FAQ accordion and footer. Ink-black background, off-white text, electric lime accent (#c6f432), Inter Tight + Instrument Serif, subtle grain and scroll-reveal animations.",
  },
  {
    id: "portfolio",
    label: "Designer portfolio",
    blurb: "Case-study grid, about, contact form",
    category: "site",
    icon: PaletteIcon,
    prompt:
      "A portfolio for Ana Ruiz, a product designer. Big serif intro (“I design calm software”), filterable case-study grid (Product, Brand, Motion) with hover previews, a case-study page with problem / process / outcome and image gallery, an about section with timeline, and a contact form with validation. Warm neutral palette (#f4efe6 background, #1d1b18 text, terracotta #c4532d accent), Fraunces + Inter, generous whitespace.",
  },
  {
    id: "coffee",
    label: "Coffee roastery",
    blurb: "Menu tabs, story, locations, order CTA",
    category: "site",
    icon: CoffeeIcon,
    prompt:
      "A website for Ember & Oak, an independent coffee roastery. Full-bleed hero photo with “Roasted Tuesday, in your cup Friday”, menu with tabs (Espresso, Filter, Seasonal) showing prices and tasting notes, “Our story” split section, single-origin beans carousel, two café locations with opening hours and a map placeholder, newsletter signup. Espresso brown (#2b1d14), cream (#f5ecdf), copper accent (#b86b3a), Playfair Display + DM Sans.",
  },
  {
    id: "travel",
    label: "Travel journal",
    blurb: "Destination stories with an interactive route",
    category: "site",
    icon: PlaneIcon,
    prompt:
      "A travel journal site for a 3-week trip through Japan. Hero with a parallax mountain photo, an interactive route timeline (Tokyo → Hakone → Kyoto → Osaka → Hiroshima) where each stop expands into a story card with photos, a packing list with checkboxes saved to localStorage, and a budget breakdown. Soft paper texture, indigo (#28356b) and vermilion (#e34234), Shippori Mincho for headings, Inter for body.",
  },
  {
    id: "photo",
    label: "Photo portfolio",
    blurb: "Masonry gallery with lightbox and booking",
    category: "site",
    icon: CameraIcon,
    prompt:
      "A dark, cinematic portfolio for a wedding and portrait photographer. Masonry gallery with category filters and a keyboard-navigable lightbox, packages section with 3 tiers, testimonial quotes, and a booking form with date picker and validation. Near-black background (#0e0e0e), warm white text, champagne accent (#d4b483), Cormorant Garamond + Inter, slow fade-in images.",
  },
  {
    id: "store",
    label: "Sneaker store",
    blurb: "Product grid, filters, cart drawer, checkout",
    category: "app",
    icon: ShoppingBagIcon,
    prompt:
      "A sneaker storefront called Stride. Product grid of 12 shoes with filters (brand, size, price range) and sort, product page with image gallery, size selector and “add to cart”, a slide-out cart drawer with quantity controls, and a checkout summary with promo code. Cart persists in localStorage. Clean white UI, bold black type, signal orange (#ff5a1f) accent, Space Grotesk.",
  },
  {
    id: "kanban",
    label: "Kanban board",
    blurb: "Drag & drop, labels, card editor",
    category: "app",
    icon: KanbanSquareIcon,
    prompt:
      "A Trello-style kanban board. Columns (Backlog, In progress, Review, Done) with drag and drop between and within columns, add/rename columns, cards with title, description, labels, due date and assignee avatar, a card editor modal, search and label filter, and localStorage persistence. Calm slate UI with colour-coded labels, Inter, smooth drag animations and empty-column states.",
  },
  {
    id: "recipes",
    label: "Recipe finder",
    blurb: "Search, servings scaler, cook mode",
    category: "app",
    icon: ChefHatIcon,
    prompt:
      "A recipe app with 12 seeded recipes. Search and filters (cuisine, diet, time under 30 min), recipe page with a servings scaler that recalculates ingredients, an ingredients checklist, and a full-screen step-by-step cook mode with timers. Favourites saved to localStorage. Fresh look: cream background, herb green (#3f7d4e), tomato (#e2543c) accent, Recoleta-style serif headings + Inter.",
  },
  {
    id: "habits",
    label: "Habit tracker",
    blurb: "Streaks, heatmap calendar, daily check-ins",
    category: "app",
    icon: CalendarCheckIcon,
    prompt:
      "A habit tracker. Add habits with an emoji and colour, check them off for today, see current and best streaks, and a GitHub-style heatmap of the last 12 weeks per habit. Weekly summary card, confetti when all habits are done, dark mode toggle, everything in localStorage. Rounded, friendly UI, mint (#34d399) and violet (#8b5cf6) accents, Nunito.",
  },
  {
    id: "fitness",
    label: "Workout planner",
    blurb: "Plan sessions, log sets, track progress",
    category: "app",
    icon: DumbbellIcon,
    prompt:
      "A workout planner. Build a weekly plan from an exercise library (with muscle-group filters), log sets/reps/weight during a session with a rest timer, and see progress charts per exercise and a personal-records board. Data in localStorage. Energetic dark UI: charcoal (#121417), neon green (#a3ff3c), Barlow Condensed headings, big tap targets for mobile.",
  },
  {
    id: "finance",
    label: "Finance dashboard",
    blurb: "Balances, spending chart, budgets",
    category: "dashboard",
    icon: WalletIcon,
    prompt:
      "A personal finance dashboard with realistic fake data. Balance cards (checking, savings, credit) with month-over-month change, spending-by-category donut chart, 6-month income vs expenses bar chart, a transactions table with search, category filter and sorting, and monthly budget bars that turn amber/red near the limit. Sidebar navigation, light theme with deep navy (#14213d) and emerald (#10b981), Inter with tabular numbers.",
  },
  {
    id: "analytics",
    label: "SaaS analytics",
    blurb: "KPIs, trends, cohort table, date ranges",
    category: "dashboard",
    icon: BarChart3Icon,
    prompt:
      "An analytics dashboard for a SaaS product. KPI cards (MRR, active users, churn, NPS) with sparklines, a revenue line chart with a 7d/30d/90d range switch, signups by channel bar chart, a cohort retention heatmap table, and a live-looking activity feed. Collapsible sidebar, command-K search, light and dark themes, indigo (#4f46e5) accent, Geist-style typography.",
  },
  {
    id: "pomodoro",
    label: "Pomodoro timer",
    blurb: "Focus modes, tasks, session stats",
    category: "playful",
    icon: TimerIcon,
    prompt:
      "A beautiful Pomodoro timer. Focus / short break / long break modes with a large circular progress ring, a task list where you pick the current task, session stats for today and this week, optional tick sound and end chime, and keyboard shortcuts (space to start/pause, R to reset). The background colour shifts gently with the mode. Rounded, calm UI, Manrope.",
  },
  {
    id: "game",
    label: "Memory match game",
    blurb: "Flip cards, timer, levels, high scores",
    category: "playful",
    icon: Gamepad2Icon,
    prompt:
      "A memory card-matching game called Tidepool with an ocean theme (illustrated sea creatures drawn as inline SVG or emoji). Three difficulty levels (4×3, 4×4, 6×5), 3D card-flip animations, a move counter and timer, star rating at the end, best scores per level in localStorage, and a restart button. Deep sea blue (#0b3954), coral (#ff6f59) and sand (#f4e3c1), Baloo 2 headings.",
  },
  {
    id: "music",
    label: "Music player",
    blurb: "Playlist, waveform, now-playing view",
    category: "playful",
    icon: MusicIcon,
    prompt:
      "A music player UI for a lo-fi radio station. Playlist sidebar with album art, a now-playing view with a large cover, animated waveform visualiser, play/pause/skip/shuffle/repeat, a seek bar and volume control, and a mini player that sticks to the bottom on small screens. Use royalty-free sample audio URLs. Dreamy gradient background (#1b1035 → #4b2a73), pastel pink accent, Space Mono for metadata.",
  },
];

/** @deprecated kept for older imports; use IDEAS. */
export const SUGGESTIONS = IDEAS;
