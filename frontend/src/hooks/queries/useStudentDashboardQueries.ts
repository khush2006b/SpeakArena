"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth.store";

function extractItems(raw: any): any[] {
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.courses)) return raw.courses;
  if (Array.isArray(raw)) return raw;
  return [];
}

export function useStudentProfileRaw() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ["student", "profile-raw"],
    queryFn: async () => {
      const res = await apiClient.get("/api/v1/profile");
      return res.data;
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
}

export function useStudentEnrolledCourses() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ["student", "enrolled-courses-raw"],
    queryFn: async () => {
      const res = await apiClient.get("/api/v1/courses", {
        params: { page: 1, page_size: 50 },
      });
      return extractItems(res.data);
    },
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
  });
}

export function useStudentExploreCourses(limit = 6) {
  return useQuery({
    queryKey: ["student", "explore-courses-raw", limit],
    queryFn: async () => {
      const res = await apiClient.get(`/api/v1/courses/explore?page=1&page_size=${limit}`);
      return extractItems(res.data);
    },
    staleTime: 3 * 60 * 1000,
  });
}

export function useStudentMeetingsRaw(pageSize = 20) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery<any[]>({
    queryKey: ["student", "meetings-raw", pageSize],
    queryFn: async (): Promise<any[]> => {
      const res = await apiClient.get(`/api/v1/meetings?page=1&page_size=${pageSize}`);
      const data = res.data?.data ?? res.data ?? [];
      return Array.isArray(data) ? data : (data.items || []);
    },
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useStudentNotificationsRaw(pageSize = 20) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ["student", "notifications-raw", pageSize],
    queryFn: async () => {
      const res = await apiClient.get("/api/v1/notifications", {
        params: { page: 1, page_size: pageSize },
      });
      return extractItems(res.data);
    },
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });
}
