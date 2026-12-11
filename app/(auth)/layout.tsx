import { Logo } from "@/components/logo";

const TILES = [
  { bg: "#0f172a", fg: "#f8fafc", accent: "#38bdf8", title: "Orbit", kind: "dash" },
  { bg: "#fef3c7", fg: "#451a03", accent: "#d97706", title: "Crumb & Co.", kind: "hero" },
  { bg: "#ecfdf5", fg: "#064e3b", accent: "#10b981", title: "Fernhouse", kind: "cards" },
  { bg: "#fdf2f8", fg: "#500724", accent: "#ec4899", title: "Bloom", kind: "hero" },
  { bg: "#18181b", fg: "#fafafa", accent: "#a3e635", title: "Kilo", kind: "cards" },
  { bg: "#eff6ff", fg: "#172554", accent: "#3b82f6", title: "Ledger", kind: "dash" },
];

function Tile({ t }: { t: (typeof TILES)[number] }) {
  return (
    <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/10 p-3 shadow-2xl" style={{ background: t.bg, color: t.fg }}>
      <div className="flex items-center justify-between text-[9px] font-semibold">
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full" style={{ background: t.accent }} /> {t.title}
        </span>
        <span className="opacity-50">• • •</span>
      </div>
      {t.kind === "hero" && (
        <div className="mt-4 space-y-1.5">
          <div className="h-2.5 w-4/5 rounded-sm" style={{ background: t.fg, opacity: 0.85 }} />
          <div className="h-2.5 w-3/5 rounded-sm" style={{ background: t.fg, opacity: 0.85 }} />
          <div className="h-1 w-2/3 rounded-sm opacity-30" style={{ background: t.fg }} />
          <div className="mt-3 h-3 w-12 rounded-full" style={{ background: t.accent }} />
        </div>
      )}
      {t.kind === "cards" && (
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-square rounded-md" style={{ background: i === 1 ? t.accent : t.fg, opacity: i === 1 ? 1 : 0.1 }} />
          ))}
        </div>
      )}
      {t.kind === "dash" && (
        <div className="mt-4 flex h-12 items-end gap-1">
          {[40, 65, 30, 80, 55, 90, 70].map((h, i) => (
            <div key={i} className="flex-1 rounded-t-sm" style={{ height: `${h}%`, background: i === 5 ? t.accent : t.fg, opacity: i === 5 ? 1 : 0.2 }} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="relative flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
        <p className="label-mono">Your keys stay encrypted · Your code stays yours</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-[oklch(0.17_0.006_60)] text-[oklch(0.955_0.01_85)] lg:block">
        <div className="bg-dots absolute inset-0 opacity-30" />
        <div className="absolute -bottom-32 -left-20 size-[500px] rounded-full bg-[oklch(0.73_0.17_50/0.35)] blur-[120px]" />
        <div className="absolute inset-0 flex rotate-[-8deg] scale-125 gap-5 opacity-90">
          {[0, 1, 2].map((col) => (
            <div key={col} className="flex flex-1 flex-col gap-5" style={{ marginTop: col * -90 }}>
              <div className="flex animate-[marquee_60s_linear_infinite] flex-col gap-5 [animation-direction:alternate]" style={{ animationDuration: `${50 + col * 15}s` }}>
                {[...TILES, ...TILES].slice(col, col + 8).map((t, i) => (
                  <Tile key={i} t={t} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[oklch(0.17_0.006_60)] via-[oklch(0.17_0.006_60/0.85)] to-transparent px-12 pb-12 pt-40">
          <p className="font-display text-5xl leading-[1]">
            Every one of these <br />
            started as <em className="text-[oklch(0.73_0.17_50)]">a sentence.</em>
          </p>
        </div>
      </aside>
    </div>
  );
}
