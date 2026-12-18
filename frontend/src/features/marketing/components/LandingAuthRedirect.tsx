"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth.store";

export function LandingAuthRedirect() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (isAuthenticated && user) {
      const role = String(user.role || "").toUpperCase();
      router.replace(role === "TEACHER" ? "/teacher" : "/student");
    }
  }, [isAuthenticated, user, router]);

  return null;
}
