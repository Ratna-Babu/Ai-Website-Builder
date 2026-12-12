<a id="readme-top"></a>

<div align="center">

<a href="https://ai-website-builder-mu.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/banner-light.svg" />
    <img src="docs/readme/banner-dark.svg" width="100%" alt="Forgely: describe it, watch it build, ship it. A prompt is typed, files stream in and a coffee-shop website assembles itself in the preview." />
  </picture>
</a>

<h1>Forgely - AI Website Builder</h1>
<img src="app/icon.svg" width="72" height="72" alt="Forgely logo" />

<p><b>Write a sentence or drop a screenshot.</b><br/>
Forgely writes a real React app, runs it in your browser next to the chat,<br/>
and lets you shape it by talking or by clicking. Any model, your own keys.</p>

<p>
  <a href="https://ai-website-builder-mu.vercel.app"><img src="https://img.shields.io/badge/live_demo-open-f08a4b?style=flat-square&logo=vercel&logoColor=white&labelColor=1d1a17" alt="Live demo" /></a>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/stargazers"><img src="https://img.shields.io/github/stars/Ratna-Babu/Ai-Website-Builder?style=flat-square&logo=github&color=f08a4b&labelColor=1d1a17" alt="GitHub stars" /></a>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/network/members"><img src="https://img.shields.io/github/forks/Ratna-Babu/Ai-Website-Builder?style=flat-square&color=f08a4b&labelColor=1d1a17" alt="GitHub forks" /></a>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Ratna-Babu/Ai-Website-Builder/ci.yml?branch=main&style=flat-square&label=CI&labelColor=1d1a17" alt="CI status" /></a>
  <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/commits/main"><img src="https://img.shields.io/github/last-commit/Ratna-Babu/Ai-Website-Builder?style=flat-square&color=8a7766&labelColor=1d1a17" alt="Last commit" /></a>
  <a href="#-contributing"><img src="https://img.shields.io/badge/PRs-welcome-a3c94a?style=flat-square&labelColor=1d1a17" alt="PRs welcome" /></a>
</p>

<p>
  <a href="https://ai-website-builder-mu.vercel.app"><b>Try it live</b></a>
  &nbsp;·&nbsp;
  <a href="#-see-it-in-action"><b>Watch the demos</b></a>
  &nbsp;·&nbsp;
  <a href="#-everything-else"><b>All features</b></a>
  &nbsp;·&nbsp;
  <a href="#-quick-start"><b>Run it locally</b></a>
  &nbsp;·&nbsp;
  <a href="#-deploy-to-vercel"><b>Deploy your own</b></a>
</p>

</div>

<br/>

### ▶️ Watch a whole website get built

One prompt in, a finished and running site out. Every file is streamed into a real dev environment inside the browser while you watch.





<!-- VIDEO: full build walkthrough. Replace the next line with its GitHub link (https://github.com/user-attachments/assets/…). Keep the blank lines around it. -->
[https://github.com/user-attachments/assets/REPLACE-full-build](https://github.com/user-attachments/assets/67e810f5-5051-48c9-ac81-11d22bfe3832)

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/stats-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/stats-light.svg" />
  <img src="docs/readme/stats-dark.svg" width="100%" alt="8 AI providers plus any OpenAI-compatible endpoint. 0 servers to run. 1 click to publish. Unlimited undo." />
</picture>

<br/><br/>

## ✨ Why Forgely

Most AI site builders hand you a snippet and wish you luck. Forgely hands you **a real project, running in a real dev environment**, and stays useful after the first prompt.

<img width="100%" alt="The Forgely landing page: a prompt box with a Build now / Plan first switch and a model picker" src="https://github.com/user-attachments/assets/0288e364-8009-4bb8-b6c9-8b8931b1588b" />

<br/>

| | The usual AI code generator | **Forgely** |
|---|---|---|
| 📦 **What you get** | A code snippet to paste somewhere | A complete Vite + React + Tailwind project, already running |
| 🧠 **Which AI** | One vendor's model | Claude, GPT, Gemini, Grok, DeepSeek, Mistral and more, or a local model, on **your own keys** |
| 🎯 **Changing things** | Regenerate everything and hope | Follow-ups rewrite **only the files that change**, and every turn is a version you can restore |
| 🖱️ **Fine-tuning** | Describe the pixel you mean | **Click it** in the preview and edit it. The change lands in the source code |
| 🛟 **When the model struggles** | An error and a half-built project | Switches to a **backup model** and **resumes** cut-off replies on its own |
| 🚀 **Shipping** | Copy, paste, configure, deploy | **One click** to your own Netlify, or download a runnable zip |

> [!NOTE]
> **Coming from v1?** Forgely 2.0 is a ground-up rewrite of the original Gemini + Convex prototype. It adds real accounts, saved projects, any model, a live dev environment, incremental edits, version history and a visual editor. The original code lives on the [`v1` branch](https://github.com/Ratna-Babu/Ai-Website-Builder/tree/v1).

<br/>

## 🎬 See it in action

<table>
  <tr>
    <td width="50%" valign="top">
      <!-- VIDEO 01: adding an API key -->
      <video src="https://github.com/user-attachments/assets/REPLACE-add-key" width="100%" controls muted playsinline></video>
      <h3>01 &nbsp;🔑 Bring your own key</h3> 
      Add a key for any provider under <b>Settings → API keys</b> and test it with one click. Keys are encrypted with AES-256-GCM on the server and never sent back to the browser. You only ever see the last four characters.
    </td>
    <td width="50%" valign="top">
      <!-- VIDEO 02: selecting a model -->
      <video src="https://github.com/user-attachments/assets/REPLACE-select-model" width="100%" controls muted playsinline></video>
      <h3>02 &nbsp;🤖 Pick any model</h3>
      Switch models right from the composer. They're grouped by provider, the ones without a key are greyed out, and you can type any model id the provider supports. Your choice is remembered per project.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <!-- VIDEO 03: plan mode -->
      <video src="[https://github.com/user-attachments/assets/REPLACE-plan-mode](https://github.com/user-attachments/assets/c75c068e-815a-4dd8-8378-9777754bcb17)
" width="100%" controls muted playsinline></video>
      <h3>03 &nbsp;📝 Plan first, then build</h3>
      Switch to <b>Plan first</b> and get a design plan before any code: pages and layout, a colour palette shown as swatches, typography, components and a build outline. Ask for changes or edit it by hand, then click <b>Looks good — build it</b>.
    </td>
    <td width="50%" valign="top">
      <!-- VIDEO 04: select & edit -->
      <video src="https://github.com/user-attachments/assets/REPLACE-select-edit" width="100%" controls muted playsinline></video>
      <h3>04 &nbsp;🖱️ Select &amp; edit</h3>
      Turn on <b>Visual edit</b>, click anything in the preview and restyle it in the Inspector: text, colours, typography, spacing, borders and layout, with Hover and breakpoint variants. Each change edits the exact JSX node, and every edit can be undone.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <!-- VIDEO 05: publishing -->
      <video src="https://github.com/user-attachments/assets/REPLACE-publish" width="100%" controls muted playsinline></video>
      <h3>05 &nbsp;🚀 One-click publish</h3>
      Publishing runs <code>vite build</code> inside the browser and deploys the result to your own Netlify account, with client-side routing set up. Publish again and the same URL updates.
    </td>
    <td width="50%" valign="top">
      <!-- VIDEO 06: explore, like and fork -->
      <video src="https://github.com/user-attachments/assets/REPLACE-explore" width="100%" controls muted playsinline></video>
      <h3>06 &nbsp;🌍 Explore, like &amp; fork</h3>
      A public gallery of community builds, sorted by <b>Trending</b>, <b>Most liked</b> or <b>Newest</b>. Try any project's live preview, see which model built it, like it, and fork it into your own studio to keep building.
    </td>
  </tr>
</table>

<br/>

## 🤖 Any model you like

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/models-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/models-light.svg" />
  <img src="docs/readme/models-dark.svg" width="100%" alt="Works with Anthropic Claude, OpenAI GPT, Google Gemini, xAI Grok, Groq, DeepSeek, Mistral, OpenRouter, Ollama, LM Studio and any OpenAI-compatible API" />
</picture>

Each user adds their own keys under **Settings → API keys**. If you host Forgely, you can also set platform keys as a fallback for users who haven't added one. When the chosen model is overloaded or out of quota, Forgely moves to a backup model from the same provider, on the same key.

<details>
<summary><b>See the full provider list</b></summary>
<br/>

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

You can also type any model id a provider supports.

</details>

<br/>

## 🧰 Everything else

The six demos are the highlights. Here's the rest of what's in the box.

### 🏗️ Building

<table>
  <tr>
    <td width="33%" valign="top"><b>⚡ Live dev environment</b><br/>Node, npm and Vite run in your tab via WebContainers, with hot reload, a terminal and any npm package the AI adds. Preview at desktop, tablet or mobile width.</td>
    <td width="33%" valign="top"><b>🌊 Streaming generation</b><br/>Files stream into the editor as the model writes them, and the preview reloads as each one lands.</td>
    <td width="33%" valign="top"><b>🎯 Edits, not rewrites</b><br/>Follow-ups rewrite only the files that need to change, then suggest two or three one-click next steps.</td>
  </tr>
  <tr>
    <td width="33%" valign="top"><b>🖼️ Image → site</b><br/>Paste, drop or upload a screenshot or mockup, and a vision model rebuilds it as a working page.</td>
    <td width="33%" valign="top"><b>✍️ Sharpen</b><br/>Turns a rough idea into a structured build brief, or a vague follow-up into a precise change request that names your real files.</td>
    <td width="33%" valign="top"><b>💡 Idea starters</b><br/>15 detailed briefs across websites, apps, dashboards and playful builds, with category filters and shuffle.</td>
  </tr>
  <tr>
    <td width="33%" valign="top"><b>📚 Project knowledge</b><br/>Standing instructions for each project (brand, tone, rules) that are sent with every message.</td>
    <td width="33%" valign="top"><b>💬 Plan chat</b><br/>Inside a project, switch the chat to <b>Plan</b> to discuss or debug without touching code, then click <b>Build this plan</b>.</td>
    <td width="33%" valign="top"><b>📦 Export</b><br/>Download a runnable Vite project as a zip. <code>npm i &amp;&amp; npm run dev</code> and it's yours.</td>
  </tr>
</table>

### 🛟 Reliability

<table>
  <tr>
    <td width="33%" valign="top"><b>🔁 Automatic fallback</b><br/>Model overloaded, out of quota, retired or silent for 90 seconds? The request moves to a backup model on the same key, and you're told which one answered.</td>
    <td width="33%" valign="top"><b>🧩 Auto-resume</b><br/>If a reply is dropped part-way or hits the output limit, the finished files are kept and the model writes the rest, up to twice per reply. You see one continuous answer.</td>
    <td width="33%" valign="top"><b>🩹 Error auto-fix</b><br/>Vite and runtime errors get a <b>Fix with AI</b> button. With <b>Auto-fix</b> on, leftover errors go back to the model automatically.</td>
  </tr>
  <tr>
    <td width="33%" valign="top"><b>🕰️ Version history &amp; diffs</b><br/>Every AI turn is a snapshot with a file-by-file <b>Changes</b> view. Save your own checkpoints too. Restoring never destroys anything.</td>
    <td width="33%" valign="top"><b>↩️ Retry &amp; continue</b><br/>Retry a failed or stopped turn, or <b>Continue</b> one that still ran out of room.</td>
    <td width="33%" valign="top"><b>🖥️ Console &amp; terminal</b><br/>The app's console output and uncaught errors, with filter and search. Send any error to the AI in one click.</td>
  </tr>
</table>

### 🗂️ Workspace & sharing

<table>
  <tr>
    <td width="33%" valign="top"><b>🏠 Your studio</b><br/>Idea cards, recent projects and community highlights, plus a project library with search, filters, sorting and grid or list views.</td>
    <td width="33%" valign="top"><b>🔗 Share links</b><br/>A read-only public link with the live preview and code, which anyone can fork.</td>
    <td width="33%" valign="top"><b>🏆 Featured builds</b><br/>A shelf on the landing page with the most liked builds, this month or of all time.</td>
  </tr>
  <tr>
    <td width="33%" valign="top"><b>⌨️ Command palette</b><br/><kbd>Ctrl/⌘ K</kbd> for any action or file. <kbd>Ctrl/⌘ J</kbd> terminal, <kbd>Ctrl/⌘ ⇧ E</kbd> visual edit, <kbd>Ctrl/⌘ ⇧ S</kbd> checkpoint.</td>
    <td width="33%" valign="top"><b>📊 Usage</b><br/>Tokens per day and per model over the last 30 days.</td>
    <td width="33%" valign="top"><b>👤 Accounts</b><br/>Email and password, magic link, Google and GitHub sign-in, password reset. A warm editorial design in light and dark.</td>
  </tr>
</table>

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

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

- **A protocol every model can speak.** The model replies with explanation text plus a `<forge-artifact>` of complete files. Tool calling isn't needed, so it works with every model. The parser copes with tags split across network chunks and never applies a half-written file.
- **The server does the saving.** The server applies each response to the stored project itself, so closing the tab mid-build never loses work. Manual edits autosave.
- **Clicks map to source code.** The generated app's dev build tags each JSX element with its source location (`data-vb-loc="file:line:col"`). Clicking an element in the preview finds the exact node, which is edited with Babel + recast. Production builds and exports are untouched.
- **Isolation only where it's needed.** Only the workspace and share pages are cross-origin isolated (WebContainers need it). The rest of the app behaves like a normal site.

<details>
<summary><b>What happens when a model fails mid-build</b></summary>
<br/>

Every request runs through `streamWithFallback` ([`lib/ai/fallback.ts`](lib/ai/fallback.ts)). A failure **before** any text is written moves to a backup model. A failure **after** text is written is resumed instead: the server sends a `<forge-resume/>` marker, the parser drops the half-written file at that point, and the model is asked for the remaining files with the finished ones already in its project context.

```mermaid
flowchart LR
    A([Your prompt]) --> B{Model starts<br/>writing?}
    B -- "overloaded · quota ·<br/>retired · silent 90 s" --> C[Backup model<br/>same provider, same key]
    C --> B
    B -- yes --> D{Reply<br/>complete?}
    D -- yes --> E([Files, message and<br/>snapshot saved])
    D -- "dropped · output limit" --> F[Keep finished files,<br/>drop the partial one]
    F --> G[Resume prompt<br/>up to 2 times]
    G --> D
```

</details>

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

<br/>

## 🚀 Quick start

**You'll need:** Node 22+, a free [Supabase](https://supabase.com) project, and an API key for at least one model provider.

```bash
git clone https://github.com/Ratna-Babu/Ai-Website-Builder.git
cd Ai-Website-Builder
npm install
cp .env.example .env.local
```

**1. Set up the database.** In your Supabase project, run the SQL files in [`supabase/migrations`](supabase/migrations) **in order** (`0001` → `0006`). They create the tables, row-level security policies, the profile trigger, storage buckets, likes, the Explore feed and per-user rate limits.

```bash
npx supabase link && npx supabase db push
```

> [!TIP]
> No Supabase CLI? Paste each migration file into the Supabase SQL editor instead, one at a time, in order.

**2. Configure auth.** In Supabase → **Authentication → URL configuration**, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` as a redirect URL. Optionally enable the Google and GitHub providers.

**3. Fill in `.env.local`.** Copy the Supabase URL and keys from your project settings, and generate an encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

> [!IMPORTANT]
> Keep `ENCRYPTION_KEY` the same everywhere you run Forgely, and never change it once users have saved keys. A different key makes every saved API key unreadable.

**4. Run it.**

```bash
npm run dev
```

Open <http://localhost:3000>, sign up, add a key under **Settings → API keys**, and build something.

> [!NOTE]
> The live preview runs on WebContainers. Use Chrome, Edge, Brave or Firefox; Safari support is limited.

### Environment variables

| Variable | Required | Description |
|---|:---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Server-only; used to read encrypted API keys |
| `ENCRYPTION_KEY` | ✅ | 32 random bytes, base64. **Keep it stable**: changing it makes saved keys unreadable |
| `NEXT_PUBLIC_SITE_URL` | | Public URL of the app (link previews, sitemap). On Vercel it defaults to your production domain |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, … | | Optional platform fallback keys for users without their own |
| `PLATFORM_DAILY_LIMIT` | | Free requests per user per day on platform keys (default `25`). Users' own keys aren't affected |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | | Turns on Cloudflare Turnstile bot protection for sign-up, log-in and password reset |
| `GITHUB_TOKEN` | | Any token, no scopes. Avoids rate limits on the header star count |
| `ALLOW_PRIVATE_MODEL_ENDPOINTS` | | `true` to allow private/localhost model URLs in production (self-hosting only) |

<br/>

## ▲ Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRatna-Babu%2FAi-Website-Builder&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,ENCRYPTION_KEY&envDescription=Supabase%20credentials%20and%20an%20encryption%20key&envLink=https%3A%2F%2Fgithub.com%2FRatna-Babu%2FAi-Website-Builder%23environment-variables&project-name=forgely&repository-name=forgely)

1. Set up Supabase as in [Quick start](#-quick-start): run **all** migrations, including `0006_rate_limits.sql`.
2. Click **Deploy with Vercel** (or import the repo in the Vercel dashboard) and fill in the four required environment variables. Enable them for **Production and Preview**. If any is missing or malformed, the build stops and names the variable (never its value).
   - Mark `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as **Config**, not Secret. Vercel warns about the `NEXT_PUBLIC_` prefix, but these two are meant to reach the browser (row-level security protects your data). Keep the names exactly as they are.
   - Mark `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` and `GITHUB_TOKEN` as **Secret**. Use the same `ENCRYPTION_KEY` as your local setup, or saved API keys can't be decrypted.
3. Make sure **Fluid compute** is on (**Settings → Functions**).
4. In Supabase → **Authentication → URL configuration**, set the Site URL to your production URL and add `https://your-domain/auth/callback` to the redirect URLs.
5. For real sign-ups, set up **custom SMTP** in Supabase. The built-in email service only sends a few emails per hour.
6. Recommended: put your Vercel functions in the region closest to your Supabase database (**Settings → Functions → Region**), and turn on Turnstile bot protection (see the environment variables).
7. Using a custom domain? Set `NEXT_PUBLIC_SITE_URL` to it and redeploy, so link previews and the sitemap use it.

> [!IMPORTANT]
> **Fluid compute** is the default for new Vercel projects. Older projects need to switch it on, or the build fails with *"maxDuration between 1 and 60 for plan hobby"*. Generations stream for up to 5 minutes (`maxDuration = 300`), which fits the Hobby plan with Fluid compute. Don't lower it to 60, because most full builds take longer than that.

> [!WARNING]
> **Google or GitHub sign-in?** The callback URL in your Google Cloud / GitHub OAuth app must be your **Supabase** callback, `https://<your-project>.supabase.co/auth/v1/callback`, not your Vercel URL. Anything else fails with `redirect_uri_mismatch`.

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

**Production safeguards built in:** per-user rate limits on every AI route (with a small daily allowance on platform keys), optional captcha on auth forms, security headers (clickjacking protection, `nosniff`, strict referrer), environment checks at build and start-up, `robots.txt`, a sitemap and a generated link-preview image. On Vercel Pro you can raise `maxDuration` to 800 seconds for very large builds or slow reasoning models.

<details>
<summary><b>🔐 Security</b></summary>
<br/>

- Row-level security on every table. API keys have **no** client policies: only server routes read them, with the service role, after verifying the session.
- Provider and Netlify tokens are encrypted with AES-256-GCM and never returned to the browser (only a hint of the last 4 characters).
- Custom model endpoints pointing at private or loopback addresses are rejected in production (SSRF guard) unless explicitly allowed.
- Explore only lists projects whose owners opt in. Like counts come from `security definer` functions, so nobody can list who liked what, and email addresses are never exposed.
- Per-user rate limits are counted in Postgres (`consume_rate_limit`, callable only by the server). Requests on platform keys also have a daily allowance, and are refused outright if the limiter is unavailable, so a misconfigured deploy can't run up your bill.
- Every API route returns structured `{ error, code }` errors. Provider and database errors are translated into clear, actionable messages.

</details>

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

## 🧪 Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` · `npm start` | Production build and serve |
| `npm run check` | Typecheck + lint + unit tests (what CI runs) |
| `npm test` | Unit tests: stream parser, fallback & resume, crypto, context budget, visual-edit AST transforms, SSRF guard, diffs |

## 🧱 Built with

<p>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" /></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React_19-20232a?style=for-the-badge&logo=react&logoColor=61dafb" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS_v4-0b1120?style=for-the-badge&logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS v4" /></a>
  <a href="https://ui.shadcn.com"><img src="https://img.shields.io/badge/shadcn%2Fui-000000?style=for-the-badge&logo=shadcnui&logoColor=white" alt="shadcn/ui" /></a>
  <a href="https://supabase.com"><img src="https://img.shields.io/badge/Supabase-1c1c1c?style=for-the-badge&logo=supabase&logoColor=3ecf8e" alt="Supabase" /></a>
  <a href="https://ai-sdk.dev"><img src="https://img.shields.io/badge/Vercel_AI_SDK-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel AI SDK" /></a>
  <a href="https://webcontainers.io"><img src="https://img.shields.io/badge/WebContainers-1389fd?style=for-the-badge&logo=stackblitz&logoColor=white" alt="WebContainers" /></a>
  <a href="https://codemirror.net"><img src="https://img.shields.io/badge/CodeMirror_6-d30707?style=for-the-badge&logo=codemirror&logoColor=white" alt="CodeMirror 6" /></a>
  <a href="https://xtermjs.org"><img src="https://img.shields.io/badge/xterm.js-2b2b2b?style=for-the-badge&logo=gnometerminal&logoColor=white" alt="xterm.js" /></a>
  <a href="https://babeljs.io"><img src="https://img.shields.io/badge/Babel_%2B_recast-f9dc3e?style=for-the-badge&logo=babel&logoColor=black" alt="Babel and recast" /></a>
  <a href="https://zustand.docs.pmnd.rs"><img src="https://img.shields.io/badge/Zustand-443e38?style=for-the-badge&logo=react&logoColor=white" alt="Zustand" /></a>
  <a href="https://vitest.dev"><img src="https://img.shields.io/badge/Vitest-6e9f18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" /></a>
</p>

## 🤝 Contributing

Issues and pull requests are welcome! For larger changes, please open an issue first so we can talk it through.

1. Fork the repo and create a branch: `git checkout -b feature/my-idea`
2. Make your changes and run `npm run check`
3. Open a pull request

<a href="https://github.com/Ratna-Babu/Ai-Website-Builder/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Ratna-Babu/Ai-Website-Builder" alt="Contributors" />
</a>

## 📄 License

<!-- TODO: add a LICENSE file and name it here (e.g. MIT). -->
See [LICENSE](LICENSE).

> [!NOTE]
> WebContainers are free for prototypes, personal and open-source use. A commercial, for-profit production deployment needs a licence from StackBlitz; see [webcontainers.io/enterprise](https://webcontainers.io/enterprise).

<br/>

<div align="center">

<a href="https://star-history.com/#Ratna-Babu/Ai-Website-Builder&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=Ratna-Babu/Ai-Website-Builder&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=Ratna-Babu/Ai-Website-Builder&type=Date" />
    <img src="https://api.star-history.com/svg?repos=Ratna-Babu/Ai-Website-Builder&type=Date" width="640" alt="Star history chart" />
  </picture>
</a>

<br/><br/>

<img src="app/icon.svg" width="44" height="44" alt="Forgely logo" />

**Describe it. Watch it build. Ship it.**

If Forgely helped you build something, a ⭐ helps other people find it.

<a href="https://ai-website-builder-mu.vercel.app"><b>Try Forgely</b></a> &nbsp;·&nbsp; <a href="https://github.com/Ratna-Babu/Ai-Website-Builder/issues"><b>Report a bug</b></a> &nbsp;·&nbsp; <a href="#readme-top"><b>Back to top ↑</b></a>

</div>
