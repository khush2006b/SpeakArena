"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/api/client";

export interface GeoPricingState {
  country: string;
  isIndia: boolean;
  currency: "INR" | "USD";
  currencySymbol: "₹" | "$";
  isLoading: boolean;
  formatPrice: (inrPrice?: number | null, usdPrice?: number | null) => string;
  formatOriginalPrice: (inrOrigPrice?: number | null, usdOrigPrice?: number | null) => string | null;
}

function getTimezoneGeoFallback(): { country: string; isIndia: boolean; currency: "INR" | "USD" } {
  let isIndia = true;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    isIndia =
      tz.includes("Calcutta") ||
      tz.includes("Kolkata") ||
      tz.includes("Asia/Kolkata") ||
      tz.includes("IST");
  } catch {
    isIndia = true;
  }
  return {
    country: isIndia ? "IN" : "US",
    isIndia,
    currency: isIndia ? "INR" : "USD",
  };
}

export function useGeoPricing(): GeoPricingState {
  const fallback = React.useMemo(() => getTimezoneGeoFallback(), []);

  const { data, isLoading } = useQuery({
    queryKey: ["payments", "geo"],
    queryFn: async () => {
      const res = await apiClient.get("/api/v1/payments/geo");
      return res.data?.data ?? res.data;
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 0,
  });

  const isIndia = typeof data?.is_india === "boolean" ? data.is_india : fallback.isIndia;
  const country = data?.country || (isIndia ? "IN" : "US");
  const currency: "INR" | "USD" = isIndia ? "INR" : "USD";

  const formatPrice = React.useCallback(
    (inrPrice?: number | null, usdPrice?: number | null): string => {
      const numInr = inrPrice != null ? Number(inrPrice) : 0;
      if (numInr === 0) return "Free";

      if (currency === "USD") {
        const numUsd = usdPrice != null && Number(usdPrice) > 0
          ? Number(usdPrice)
          : Math.max(Math.ceil(numInr / 80), 1);
        return `$${numUsd}`;
      }

      return `₹${numInr.toLocaleString("en-IN")}`;
    },
    [currency]
  );

  const formatOriginalPrice = React.useCallback(
    (inrOrigPrice?: number | null, usdOrigPrice?: number | null): string | null => {
      if (currency === "USD") {
        if (usdOrigPrice != null && Number(usdOrigPrice) > 0) {
          return `$${Number(usdOrigPrice)}`;
        }
        return null;
      }

      if (inrOrigPrice != null && Number(inrOrigPrice) > 0) {
        return `₹${Number(inrOrigPrice).toLocaleString("en-IN")}`;
      }
      return null;
    },
    [currency]
  );

  return {
    country,
    isIndia,
    currency,
    currencySymbol: currency === "USD" ? "$" : "₹",
    isLoading,
    formatPrice,
    formatOriginalPrice,
  };
}
