export default function AuthShell({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <main className="authpage">
      <div className="authcard">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="mono" src="/monogram.webp" alt="" />
        <div className="logo-swap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-d" src="/logo-dark-bg.webp" alt="WILD Productions" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-l" src="/logo-light-bg.webp" alt="WILD Productions" />
        </div>
        <h1>{title}<span className="dot">.</span></h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
    </main>
  );
}
