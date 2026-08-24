export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Left panel: the thesis of the product, stated plainly. */}
      <section className="relative hidden flex-col justify-between bg-ink p-12 text-paper lg:flex">
        <p className="eyebrow text-hivis">Society Maintenance Desk</p>
        <div>
          <h1 className="font-display text-[44px] font-bold leading-[1.05] tracking-tight">
            Every complaint
            <br />
            leaves a trail.
          </h1>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-paper/70">
            Raise it once with a photo. Watch it move from open to resolved, with the
            time, the person and the note recorded at every step.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
          {[
            ["Logged", "with a photo"],
            ["Tracked", "with history"],
            ["Flagged", "when overdue"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-display text-lg font-semibold">{k}</dt>
              <dd className="mt-0.5 text-xs text-paper/55">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">{children}</div>
      </section>
    </main>
  );
}
