<div align="center">

<img src="app/icon.svg" width="72" height="72" alt="Forgely logo" />

# Forgely — AI Website Builder

**Describe it. Watch it build. Ship it.**

Turn a sentence (or a screenshot) into a real, running React app — built live in your browser,<br/>
by the AI model of your choice, with your own API keys.

<p>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/stargazers"><img src="https://img.shields.io/github/stars/Ratna-Babu/Ai-Website-Builder?style=flat&color=f08a4b&labelColor=191613" alt="GitHub stars" /></a>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/network/members"><img src="https://img.shields.io/github/forks/Ratna-Babu/Ai-Website-Builder?style=flat&color=f08a4b&labelColor=191613" alt="GitHub forks" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-000?style=flat&logo=nextdotjs&labelColor=191613" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat&logo=react&labelColor=191613" alt="React 19" />
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ecf8e?style=flat&logo=supabase&labelColor=191613" alt="Supabase" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat&logo=typescript&labelColor=191613" alt="TypeScript" />
</p>

<p>
  <a href="https://ai-website-builder-mu.vercel.app"><b>Live demo</b></a> ·
  <a href="#-quick-start"><b>Quick start</b></a> ·
  <a href="#-deploy-to-vercel"><b>Deploy</b></a> ·
  <a href="#-features"><b>Features</b></a> ·
  <a href="#-how-it-works"><b>How it works</b></a>
</p>

<img src="docs/media/hero.gif" width="100%" alt="Typing a prompt on the Forgely landing page and watching a full site build live" />

</div>

<br/>

## ✨ Why Forgely

Most "AI site builders" hand you a code snippet and wish you luck. Forgely gives you **a real project in a real dev environment**:

- 🧠 **Any model, your keys.** Claude, GPT, Gemini, Grok, Groq, DeepSeek, Mistral, OpenRouter — or any OpenAI-compatible endpoint, including a local Ollama.
- ⚡ **It actually runs.** Node, `npm install` and Vite run *inside your browser tab* via WebContainers. No servers to spin up, no "copy this into CodeSandbox".
- 🎯 **Edits, not rewrites.** Follow-ups change only the files that need changing — and every change is versioned, diffable and reversible.
- 🖱️ **Click to edit.** Select anything in the preview and restyle it visually. Every tweak is a precise edit to the source code.
- 🛟 **Resilient by default.** If a model is overloaded, Forgely switches to a backup model on the same key. If a reply is cut off part-way, it picks up where it stopped. No half-built projects.
- 🚀 **Ship it.** Export a runnable zip, or publish to your own Netlify account in one click.

> **Coming from v1?** Forgely 2.0 is a ground-up rewrite of the original Gemini + Convex prototype: real accounts, saved projects, any model, a live dev environment, incremental edits, version history and a visual editor. The original code lives on the [`v1` branch](https://github.com/Ratna-Babu/Ai-Website-Builder/tree/v1).

<br/>

## 🎬 Features

### 📝 Plan first, then build

Not sure exactly what you want? Switch the composer to **Plan first**. Forgely drafts a detailed design plan — pages and layout, colour palette (as swatches), typography, components, interactions, sample content and a build outline. Ask for changes, apply a quick tweak, edit it by hand or undo a revision. When it looks right, click **Looks good — build it**.

<img src="docs/media/plan-mode.gif" width="100%" alt="Generating a design plan, tweaking it and accepting it to start the build" />

### 🛠️ A real dev environment in your browser

Files stream into the editor as the model writes them. The terminal shows `npm install` running for any packages the AI adds, and the Vite preview hot-reloads as each file lands. Resize the preview to desktop, tablet or mobile, open the console, or jump to any file with <kbd>Ctrl</kbd> <kbd>K</kbd>.

<img src="docs/media/live-build.gif" width="100%" alt="Files streaming into the editor, npm install in the terminal and the preview reloading" />

### 🖱️ Click-to-edit visual editor

Turn on **Visual edit**, click any element in the preview, and change it in the Inspector: text, images and links; colours; typography; spacing; borders, radius and shadows; layout (flex, alignment, sizing). Styles can target **Base, Hover, sm, md or lg**. Move, duplicate or delete elements, walk up to the parent via the breadcrumb, or hand the element to the AI with a request.

Every change is an AST transform on the exact JSX node — your code stays clean, and every edit can be undone.

<img src="docs/media/visual-edit.gif" width="100%" alt="Selecting a button in the preview and changing its colour, text and position" />

### 🔁 Follow-ups, diffs & version history

Ask for a change and only the affected files are rewritten. Every AI turn becomes a snapshot with a **Changes** view (a file-by-file diff), and you can save checkpoints of your own. Restoring is non-destructive — you can always go back to where you were.

<img src="docs/media/follow-ups.gif" width="100%" alt="Asking for a change, viewing the diff of changed files and restoring an earlier version" />

### And there's more

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/image-to-site.gif" width="100%" alt="Pasting a screenshot into the chat and getting a working page" />
      <h4>🖼️ Screenshot → site</h4>
      Paste, drop or upload a screenshot or mockup. Vision models rebuild it as a working React page.
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/any-model.gif" width="100%" alt="Adding an API key in Settings and switching models in the picker" />
      <h4>🔑 Any model, your keys</h4>
      Add a key per provider, test it with one click, and switch models per project. Keys are AES-256-GCM encrypted and never sent back to the browser.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/auto-fix.gif" width="100%" alt="A runtime error being fixed automatically by the AI" />
      <h4>🩹 Errors fix themselves</h4>
      Vite and runtime errors surface with a <b>Fix with AI</b> button. Turn on <b>Auto-fix</b> and leftover errors are sent back to the model automatically.
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/explore.gif" width="100%" alt="Browsing the Explore gallery, opening a project and forking it" />
      <h4>🌍 Explore, like & fork</h4>
      A public gallery of community builds — Trending, Most liked or Newest. Open any project for a live preview, like it, and fork it into your own studio.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/publish.gif" width="100%" alt="Publishing a project to Netlify and opening the live URL" />
      <h4>🚀 One-click publish</h4>
      Runs <code>vite build</code> in the browser and deploys to your own Netlify account. Publishing again updates the same URL.
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/studio.gif" width="100%" alt="The studio home page and the projects library" />
      <h4>🏠 Your studio</h4>
      Idea starters, recent projects and community highlights on Home; a full project library with filters, search, sorting and grid or list views.
    </td>
  </tr>
</table>

<details>
<summary><b>Full feature list</b></summary>
<br/>

| | |
|---|---|
| **Accounts** | Email/password, magic link, Google and GitHub sign-in (Supabase Auth), password reset. |
| **Plan mode** | Design plans before code on the starting page; a **Plan** chat mode inside projects to discuss or debug without touching code, then **Build this plan**. |
| **Sharpen** | Turns a rough idea into a structured build brief, or a vague follow-up into a precise change request that names your real files. Streams live, with Undo. |
| **Idea starters** | 15 detailed briefs (websites, apps, dashboards, playful) with category filters and shuffle. |
| **Streaming generation** | Files stream into the editor; follow-ups rewrite only changed files; half-written files from a stopped stream are never applied. |
| **Automatic fallback** | If the chosen model is overloaded, out of quota, retired or silent for 90 seconds before it writes anything, the request moves to a backup model from the same provider (same key), and a notice says which model answered. |
| **Auto-resume** | If the provider drops a reply part-way, or it hits the output limit, the server keeps the finished files, discards the half-written one and has the model write the rest — up to twice per reply. You see one continuous answer. |
| **Retry / Continue** | Retry a failed or stopped turn, or **Continue** one that still ran out of room. |
| **Follow-up suggestions** | Each reply ends with 2–3 one-click next steps. |
| **Project knowledge** | Standing per-project instructions (brand, tone, rules) sent with every message. |
| **Version history** | Snapshot per AI turn, manual checkpoints, file-by-file diffs, non-destructive restore. |
| **Visual editor** | Text, images, links, colours, typography, spacing, borders, layout, responsive and hover variants, move/duplicate/delete, raw class editing, undo. |
| **Console & terminal** | The app's `console.*` output and uncaught errors with filter and search; a full terminal for the dev server. |
| **Share & fork** | Read-only public link with live preview and code; anyone can fork it. |
| **Explore & Featured** | Opt-in public gallery with likes, maker, model and description; a Featured shelf on the landing page. |
| **Publish & export** | One-click Netlify deploys, or download a runnable Vite project as a zip. |
| **Usage** | Tokens per day and per model over the last 30 days. |
| **Command palette** | <kbd>Ctrl/⌘ K</kbd> for any action or file, <kbd>Ctrl/⌘ J</kbd> terminal, <kbd>Ctrl/⌘ ⇧ E</kbd> visual edit, <kbd>Ctrl/⌘ ⇧ S</kbd> checkpoint. |
| **Light & dark** | A warm, editorial design system across the whole app. |

</details>

<br/>

## 🤖 Supported models

| Provider | Examples | Vision |
|---|---|:---:|
| **Anthropic** | Claude Opus, Sonnet, Haiku | ✅ |
| **OpenAI** | GPT-6.2, GPT-5.5, GPT-4.1 | ✅ |
| **Google** | Gemini Pro, Gemini Flash | ✅ |
| **xAI** | Grok, Grok Code Fast | ✅ |
| **Groq** | GPT-OSS 120B, Kimi K2, Qwen, Llama 4 | some |
| **DeepSeek** | DeepSeek V4 Pro, V4 Flash | — |
| **Mistral** | Mistral Large, Medium, Codestral | ✅ |
| **OpenRouter** | Hundreds of models through one key | varies |
| **OpenAI-compatible** | Ollama, LM Studio, Together, vLLM… | varies |

You can also type any model id a provider supports. Users bring their own keys under **Settings → API keys**; optional platform keys can act as a fallback.

<br/>

## 🚀 Quick start

**Requirements:** Node 22+, a free [Supabase](https://supabase.com) project, and an API key for at least one model provider.

```bash
git clone https://github.com/Ratna-Babu/Ai-Website-Builder.git
cd Ai-Website-Builder
npm install
cp .env.example .env.local
```

**1. Set up the database.** In your Supabase project, run the SQL files in [`supabase/migrations`](supabase/migrations) **in order** (`0001` → `0006`), either by pasting each into the SQL editor or with:

```bash
npx supabase link && npx supabase db push
```

They create the tables, row-level security policies, the profile trigger, storage buckets, likes, the Explore feed and per-user rate limits.

**2. Configure auth.** In Supabase → **Authentication → URL configuration**, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` as a redirect URL. Optionally enable Google and GitHub providers.

**3. Fill in `.env.local`.** Generate an encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

**4. Run it.**

```bash
npm run dev
```

Open <http://localhost:3000>, sign up, add a key under **Settings → API keys**, and build something.

> **Browser support:** the live preview uses WebContainers — use Chrome, Edge, Brave or Firefox. Safari support is limited.

### Environment variables

| Variable | Required | Description |
|---|:---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Server-only; used to read encrypted API keys |
| `ENCRYPTION_KEY` | ✅ | 32 random bytes, base64. **Keep it stable** — changing it makes saved keys unreadable |
| `NEXT_PUBLIC_SITE_URL` | | Public URL of the app (link previews, sitemap). On Vercel it defaults to your production domain |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, … | | Optional platform fallback keys for users without their own |
| `PLATFORM_DAILY_LIMIT` | | Free requests per user per day on platform keys (default `25`). Users' own keys aren't affected |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | | Turns on Cloudflare Turnstile bot protection for sign-up, log-in and password reset |
| `GITHUB_TOKEN` | | Any token, no scopes — avoids rate limits on the header star count |
| `ALLOW_PRIVATE_MODEL_ENDPOINTS` | | `true` to allow private/localhost model URLs in production (self-hosting only) |

<br/>

## ▲ Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRatna-Babu%2FAi-Website-Builder&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,ENCRYPTION_KEY&envDescription=Supabase%20credentials%20and%20an%20encryption%20key&envLink=https%3A%2F%2Fgithub.com%2FRatna-Babu%2FAi-Website-Builder%23environment-variables&project-name=forgely&repository-name=forgely)

1. Set up Supabase as in [Quick start](#-quick-start): run **all** migrations, including `0006_rate_limits.sql`.
2. Click **Deploy with Vercel** (or import the repo in the Vercel dashboard) and fill in the four required environment variables. Enable them for **Production and Preview**. The build stops with a clear message if any is missing or malformed, naming the variable (never its value).
   - Mark `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as **Config**, not Secret. Vercel warns about the `NEXT_PUBLIC_` prefix, but these two are meant to reach the browser (your data is protected by row-level security). Keep the names exactly as they are.
   - Mark `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` and `GITHUB_TOKEN` as **Secret**. Use the same `ENCRYPTION_KEY` as your local setup, or saved API keys can't be decrypted.
3. Make sure **Fluid compute** is on (**Settings → Functions**). It's the default for new projects; older projects need to switch it on, or the build fails with *"maxDuration between 1 and 60 for plan hobby"*.
4. In Supabase → **Authentication → URL configuration**, set the Site URL to your production URL and add `https://your-domain/auth/callback` to the redirect URLs. Update the callback URLs of any Google/GitHub OAuth apps too.
5. For real sign-ups, configure **custom SMTP** in Supabase — the built-in email service only sends a few emails per hour.
6. Recommended: put your Vercel functions in the region closest to your Supabase database (**Settings → Functions → Region**), and turn on Turnstile bot protection (see the environment variables).
7. Using a custom domain? Set `NEXT_PUBLIC_SITE_URL` to it and redeploy, so link previews and the sitemap use it.

<details>
<summary><b>Upgrading an existing Vercel project from v1</b></summary>
<br/>

The v1 project used Convex, and its Vercel settings still expect it. Before the first v2 deploy:

- **Settings → Build & Deployment:** framework **Next.js**, and turn **Override off** for the Build, Install and Output settings. v1 overrode the build command with `npx convex deploy --cmd 'npm run build'`, which fails with *"CONVEX_DEPLOY_KEY for a production Convex deployment"*.
- **Settings → Environment Variables:** delete `CONVEX_DEPLOY_KEY`, `NEXT_PUBLIC_CONVEX_URL` and the old Gemini key, then add the v2 variables above.
- **Settings → Functions:** turn on **Fluid compute** (step 3).
- Redeploy without the build cache.

`npm warn ERESOLVE … eslint` lines in the install log are harmless: Next's ESLint plugins declare support up to ESLint 9, and the project uses 10.

</details>

**Production safeguards built in:** per-user rate limits on every AI route (with a small daily allowance when running on platform keys), optional captcha on auth forms, security headers (clickjacking protection, `nosniff`, strict referrer), environment validation at build and start-up, `robots.txt`, a sitemap and a generated link-preview image.

**Function duration.** Generations stream for up to 5 minutes (`maxDuration = 300` on `/api/chat`), which fits Vercel's Hobby plan with Fluid compute. On Pro you can raise it to 800 seconds for very large builds or slow reasoning models. Don't lower it to 60 — most full builds take longer than that.

<br/>

## 🧩 How it works

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant S as Next.js API
    participant M as AI model
    participant W as WebContainer

    B->>S: POST /api/chat (project, prompt, model)
    S->>S: Verify session · load files (RLS) · decrypt key
    S->>M: streamText (system prompt + file context)
    M-->>S: explanation + <forge-artifact> files
    S-->>B: streamed text
    B->>B: incremental parser → live editor typing
    B->>W: write finished files
    W-->>B: Vite HMR → preview updates
    S->>S: on finish: save files, message + snapshot
```

- **Model-agnostic protocol.** The model replies with explanation text plus a `<forge-artifact>` of complete files. It doesn't rely on tool calling, so it works with every model. The parser handles tags split across network chunks and never applies a half-written file.
- **Fallback & resume.** Each request runs through `streamWithFallback` (`lib/ai/fallback.ts`): a failure before any text is written moves to the provider's backup models. A failure *after* text has been written is resumed instead: the server sends a `<forge-resume/>` marker (the parser drops the half-written file at that point) and asks the model for the remaining files, with the finished ones already in its project context.
- **Server-side persistence.** The server applies each response to the stored project itself, so closing the tab mid-build never loses work. Manual edits autosave.
- **Visual edits.** The generated app's dev build tags each JSX element with its source location (`data-vb-loc="file:line:col"`). Clicking an element in the preview maps it back to the exact node, which is edited with Babel + recast. Production builds and exports are untouched.
- **Isolation.** Only workspace and share pages are cross-origin isolated (needed for WebContainers); the rest of the app behaves like a normal site.

<details>
<summary><b>Project structure</b></summary>

```
app/
  (marketing)/        landing page
  (auth)/             login, signup, password reset
  (app)/              studio: home, projects, explore, settings
  project/[id]/       the workspace (chat · code · preview)
  share/[slug]/       public read-only view + fork
  api/                chat, plan, enhance, keys, models, deploy, github
components/           UI: workspace, plan, explore, dashboard, settings, marketing, ui (shadcn)
lib/
  ai/                 provider registry, prompts, context budget, fallback, URL guard
  artifact/           streaming artifact parser
  visual-edit/        AST transforms for the visual editor
  webcontainer/       boot, install, dev server
  template/           the starter Vite + React + Tailwind project
  supabase/           browser / server / admin clients
stores/               zustand workbench store
supabase/migrations/  SQL schema, RLS policies, functions
```

</details>

<details>
<summary><b>Security</b></summary>
<br/>

- Row-level security on every table. API keys have **no** client policies — only server routes read them, with the service role, after verifying the session.
- Provider and Netlify tokens are encrypted with AES-256-GCM and never returned to the browser (only a hint of the last 4 characters).
- Custom model endpoints pointing at private or loopback addresses are rejected in production (SSRF guard) unless explicitly allowed.
- Explore only lists projects whose owners opt in. Like counts come from `security definer` functions, so nobody can list who liked what, and email addresses are never exposed.
- Per-user rate limits are counted in Postgres (`consume_rate_limit`, callable only by the server). Requests on platform keys also have a daily allowance, and are refused outright if the limiter is unavailable, so a misconfigured deploy can't run up your bill.
- Every API route returns structured `{ error, code }` errors; provider and database errors are translated into clear, actionable messages.

</details>

<br/>

## 🧪 Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` · `npm start` | Production build and serve |
| `npm run check` | Typecheck + lint + unit tests |
| `npm test` | Unit tests: stream parser, crypto, context budget, visual-edit AST transforms, SSRF guard, diffs |

## 🧱 Built with

[Next.js 16](https://nextjs.org) · [React 19](https://react.dev) · [TypeScript](https://www.typescriptlang.org) · [Tailwind CSS v4](https://tailwindcss.com) · [shadcn/ui](https://ui.shadcn.com) · [Supabase](https://supabase.com) · [Vercel AI SDK](https://ai-sdk.dev) · [WebContainers](https://webcontainers.io) · [CodeMirror 6](https://codemirror.net) · [xterm.js](https://xtermjs.org) · [Babel](https://babeljs.io) + [recast](https://github.com/benjamn/recast) · [Zustand](https://zustand.docs.pmnd.rs) · [Vitest](https://vitest.dev)

## 🤝 Contributing

Issues and pull requests are welcome! For larger changes, please open an issue first to discuss what you'd like to change.

1. Fork the repo and create a branch: `git checkout -b feature/my-idea`
2. Make your changes and run `npm run check`
3. Open a pull request

## 📄 License

<!-- TODO: add a LICENSE file and name it here (e.g. MIT). -->
See [LICENSE](LICENSE).

> **WebContainers licensing:** WebContainers are free for prototypes, personal and open-source use. A commercial, for-profit production deployment requires a licence from StackBlitz — see [webcontainers.io/enterprise](https://webcontainers.io/enterprise).

<br/>

<div align="center">

### ⭐ Star history

<a href="https://star-history.com/#Ratna-Babu/Ai-Website-Builder&Date">
  <img src="https://api.star-history.com/svg?repos=Ratna-Babu/Ai-Website-Builder&type=Date" width="600" alt="Star history chart" />
</a>

<br/><br/>

If Forgely helped you build something, consider giving it a ⭐ — it really helps!

</div>
