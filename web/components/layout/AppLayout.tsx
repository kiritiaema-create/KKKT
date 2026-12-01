"use client";

import { ReactNode, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { supabase } from "@/supabase/client";
import {
  Download,
  LogOut,
  Music2,
  Sun,
  Moon,
  Monitor,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Github, Linkedin } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useSessionProfile } from "@/hooks/useSessionProfile";
import type { Profile } from "@/supabase/queries/profiles";

type Theme = "light" | "dark" | "system";

function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");

  const applyTheme = useCallback((newTheme: Theme) => {
    const root = document.documentElement;
    if (newTheme === "light") {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    } else if (newTheme === "dark") {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      localStorage.removeItem("theme");
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    }
    setTheme(newTheme);
  }, []);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("theme") as Theme | null;
    const initial: Theme =
      stored === "light" || stored === "dark" ? stored : "system";
    applyTheme(initial);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      if (!localStorage.getItem("theme")) {
        applyTheme("system");
      }
    };
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [applyTheme]);

  if (!mounted) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Toggle theme">
          {theme === "light" ? (
            <Sun className="h-5 w-5" />
          ) : theme === "dark" ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Monitor className="h-5 w-5" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem
          onSelect={() => applyTheme("light")}
          className={`flex items-center gap-2 ${
            theme === "light" ? "bg-primary/10 text-primary font-semibold" : ""
          }`}
        >
          <Sun className="h-4 w-4" /> Light
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => applyTheme("dark")}
          className={`flex items-center gap-2 ${
            theme === "dark" ? "bg-primary/10 text-primary font-semibold" : ""
          }`}
        >
          <Moon className="h-4 w-4" /> Dark
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => applyTheme("system")}
          className={`flex items-center gap-2 ${
            theme === "system" ? "bg-primary/10 text-primary font-semibold" : ""
          }`}
        >
          <Monitor className="h-4 w-4" /> System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { profile, isAdmin } = useSessionProfile();

  return (
    <div className="min-h-screen flex flex-col">
      <Header router={router} profile={profile} isAdmin={isAdmin} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

function Header({
  router,
  profile,
  isAdmin,
}: {
  router: ReturnType<typeof useRouter>;
  profile: Profile | null;
  isAdmin: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3 font-bold text-lg">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
            <Music2 className="h-5 w-5" />
          </span>
          <span className="tracking-tight">MetaWave Gospel</span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-border/70 bg-muted/40 p-1 text-sm font-medium md:flex">
          <Link href="/catalog" className={navActive(router, "/catalog")}>
            Catalog
          </Link>
          {isAdmin && (
            <>
              <Link href="/dashboard" className={navActive(router, "/dashboard")}>
                Library
              </Link>
              <Link
                href="/dashboard/albums"
                className={navActive(router, "/dashboard/albums")}
              >
                Albums
              </Link>
              <Link
                href="/dashboard/review"
                className={navActive(router, "/dashboard/review")}
              >
                Review
              </Link>
            </>
          )}
          {profile && (
            <Link
              href="/dashboard/profile"
              className={navActive(router, "/dashboard/profile")}
            >
              Profile
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {isAdmin && (
            <Link href="/dashboard/upload">
              <Button size="sm">
                <Upload className="mr-1 h-4 w-4" />
                Submit music
              </Button>
            </Link>
          )}
          <ThemeToggle />
          <Link href="/downloads" aria-label="Offline downloads">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Offline downloads"
            >
              <Download className="h-5 w-5" />
            </Button>
          </Link>
          {profile && (
            <Link href={`/dashboard/profile`}>
              <Avatar className="h-9 w-9 hover:ring-2 ring-primary transition">
                <AvatarImage src={profile.avatar_url || ""} />
                <AvatarFallback>{profile.name?.[0] || "U"}</AvatarFallback>
              </Avatar>
            </Link>
          )}
          {profile && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={() =>
                supabase.auth.signOut().then(() => router.push("/login"))
              }
            >
              <LogOut className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border/70 bg-background/80 py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 sm:flex-row">
        {/* Credit */}
        <p className="text-center text-sm text-muted-foreground">
          © {year} MetaWave Gospel. Made with love{" "}
          <span className="text-red-500" aria-label="love">
            ❤️
          </span>{" "}
          by <span className="font-medium text-foreground">Emmanuel Makundi</span>.
        </p>

        {/* Social Icons */}
        <div className="flex items-center gap-6">
          <Link
            href="https://github.com/hoangsonww"
            target="_blank"
            rel="noopener noreferrer"
            className="group text-muted-foreground transition"
            aria-label="GitHub"
          >
            <Github className="h-5 w-5 group-hover:text-primary transition-colors" />
          </Link>
          <Link
            href="https://linkedin.com/in/hoangsonw"
            target="_blank"
            rel="noopener noreferrer"
            className="group text-muted-foreground transition"
            aria-label="LinkedIn"
          >
            <Linkedin className="h-5 w-5 group-hover:text-primary transition-colors" />
          </Link>
        </div>
      </div>
    </footer>
  );
}

function navActive(router: ReturnType<typeof useRouter>, path: string) {
  const { pathname } = router;
  const isExact = path === "/dashboard";
  const active = isExact ? pathname === path : pathname.startsWith(path);
  return `rounded-full px-3 py-2 transition-colors hover:text-primary ${
    active
      ? "bg-background text-primary shadow-sm"
      : "text-muted-foreground"
  }`;
}
