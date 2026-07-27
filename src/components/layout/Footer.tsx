export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 md:flex-row">
        <div>
          <p className="text-base font-bold text-primary">LifeRecord</p>
          <p className="text-sm text-slate-500">
            Your Health. Your Lifetime.
          </p>
        </div>
        <p className="text-sm text-slate-400">
          © 2026 LifeRecord. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
