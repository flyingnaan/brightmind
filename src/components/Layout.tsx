import { Brain, Heart, HelpCircle, Home, LayoutGrid, TrendingUp } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/games", label: "Choose Game", icon: LayoutGrid },
  { to: "/how-it-works", label: "How It Works", icon: HelpCircle },
  { to: "/progress", label: "My Progress", icon: TrendingUp },
];

export default function Layout() {
  const { pathname } = useLocation();
  const choosingGame = pathname === "/games";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const active = (to: string) => (to === "/games" ? pathname.startsWith("/games") || pathname.startsWith("/play") : pathname === to);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-5 py-5 md:py-7">
          <Link to="/" aria-label="BrightMind home" className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-reasoning text-secondary">
              <Brain className="h-7 w-7" aria-hidden />
            </span>
            <span className="text-3xl font-bold tracking-tighter">
              Bright<span className="text-secondary">Mind</span>
            </span>
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-2 md:flex">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={cn("flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-lg font-bold text-secondary hover:bg-reasoning", active(to) && "bg-reasoning")}
                aria-current={active(to) ? "page" : undefined}
              >
                <Icon className="h-6 w-6" aria-hidden /> {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="main" className={cn("mx-auto w-full max-w-6xl flex-1 px-5", choosingGame ? "py-4 pb-24 md:pb-4" : "py-8 md:py-12")}>
        <Outlet />
      </main>

      <footer className={cn("mx-auto mb-24 w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-6 text-muted-foreground md:mb-0", choosingGame ? "hidden md:flex" : "flex")}>
        <span className="flex items-center gap-2">
          <Heart className="h-5 w-5" aria-hidden /> A little play. A brighter day.
        </span>
        <span>At your pace. Always.</span>
      </footer>

      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            aria-current={active(to) ? "page" : undefined}
            className={cn("flex flex-col items-center gap-1 px-1 py-3 text-center text-sm font-bold leading-tight text-muted-foreground", active(to) && "bg-reasoning text-secondary")}
          >
            <Icon className="h-6 w-6" aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
