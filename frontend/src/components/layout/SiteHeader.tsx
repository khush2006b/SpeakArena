"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils";
import { Mic2 } from "lucide-react";

import { DesktopNav } from "./DesktopNav";
import { MobileNav } from "./MobileNav";
import { ThemeToggle } from "./ThemeToggle";
import { ProfileMenu } from "./ProfileMenu";
import { NotificationBell } from "./NotificationBell";

const CommandPalette = dynamic(
  () => import("./CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);

export function SiteHeader() {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const isFullyAuth = mounted && isAuthenticated && Boolean(user);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-all duration-300",
          isScrolled
            ? "bg-background/90 backdrop-blur-xl border-b border-border shadow-sm"
            : "bg-background/70 backdrop-blur-md border-b border-border/50"
        )}
      >
        <div className="w-full flex h-14 items-center justify-between gap-4 section-pad">

          {/* LEFT: Logo + Desktop Nav */}
          <div className="flex items-center gap-6 flex-shrink-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <div 
                className="flex h-8 w-8 items-center justify-center rounded-lg shadow-sm" 
                style={{ 
                  background: "linear-gradient(135deg, #4f46e5, #9333ea)",
                  boxShadow: "0 0 14px rgba(99, 102, 241, 0.4)" 
                }}
              >
                <Mic2 style={{ width: 16, height: 16, color: "#fff" }} />
              </div>
              <span className="text-sm font-semibold tracking-tight text-foreground hidden sm:block">
                Speak Arena
              </span>
            </Link>

            {/* Desktop nav links */}
            <DesktopNav />
          </div>

          {/* RIGHT: Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <ThemeToggle />

            {isFullyAuth ? (
              <>
                <NotificationBell />
                <div className="hidden sm:block h-5 w-px bg-border" />
                <ProfileMenu />
              </>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href={ROUTES.LOGIN}
                  className="inline-flex text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-accent"
                >
                  Log in
                </Link>
                <Link
                  href={ROUTES.REGISTER}
                  className="btn-primary press-scale inline-flex items-center justify-center font-semibold text-xs sm:text-sm px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-lg"
                  style={{ fontSize: "inherit" }}
                >
                  Sign up
                </Link>
              </div>
            )}

            <MobileNav />
          </div>
        </div>
      </header>

      <CommandPalette />
    </>
  );
}
