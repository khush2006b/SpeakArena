"use client";

import { useEffect } from "react";
import { useChatStore } from "@/stores/chat.store";
import { useAuthStore } from "@/stores/auth.store";
import { apiClient } from "@/services/api/client";

function getCourseTeacherId(course: any): string {
  if (!course) return "";
  const id =
    course.teacher_id ||
    course.teacherId ||
    course.teacher?.id ||
    course.teacher_info?.id ||
    course.instructor_id ||
    course.instructorId ||
    course.created_by ||
    course.createdBy ||
    course.user_id;
  return id ? String(id) : "";
}

export function ChatUnreadTracker() {
  const { user } = useAuthStore();
  const { setChannelUnread } = useChatStore();

  useEffect(() => {
    if (!user?.id) return;
    const currentUserId = String(user.id);
    const roleStr = String(user.role || "").toLowerCase();
    const isTeacher = roleStr.includes("teacher");

    const checkAllChannels = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      if (!useAuthStore.getState().user?.id) return;

      try {
        // Step 1: Server-authoritative backend endpoint
        const unreadRes = await apiClient.get("/api/v1/chat/unread");
        const unreadData = unreadRes.data?.data ?? unreadRes.data ?? {};
        const serverChannels = unreadData.unread_channels;

        // Treat any valid object response (even empty {} meaning 0 unread) as authoritative
        if (serverChannels && typeof serverChannels === "object") {
          for (const [chKey, isUnread] of Object.entries(serverChannels)) {
            const localReadTs = typeof window !== "undefined" ? Number(localStorage.getItem(`sa_read_ts_${chKey}`) || 0) : 0;
            if (localReadTs && Date.now() - localReadTs < 15000) {
              setChannelUnread(chKey, false);
            } else {
              setChannelUnread(chKey, Boolean(isUnread));
            }
          }
          return;
        }
      } catch {
        // Fall back only when /api/v1/chat/unread errors
      }

      // Step 2: Parallelized fallback when server unread endpoint is unavailable
      try {
        if (isTeacher) {
          const coursesRes = await apiClient.get("/api/v1/teacher/courses");
          const raw = coursesRes.data;
          let courses: any[] = [];
          if (Array.isArray(raw?.data)) courses = raw.data;
          else if (Array.isArray(raw?.data?.items)) courses = raw.data.items;
          else if (Array.isArray(raw)) courses = raw;

          await Promise.all(
            courses.map(async (course) => {
              const courseId = course.id;
              if (!courseId) return;
              await Promise.all([
                apiClient
                  .get(`/api/v1/chat/${courseId}/messages?limit=5&room_type=general&public_only=true`)
                  .then((genRes) => {
                    const genMsgs: any[] = genRes.data?.data?.messages ?? genRes.data?.messages ?? [];
                    const otherGen = genMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                    if (otherGen.length > 0) {
                      const latest = otherGen[0];
                      const lastRead = typeof window !== "undefined"
                        ? (localStorage.getItem(`sa_read_course:${courseId}`) || localStorage.getItem(`sa_last_read_msg_${courseId}`))
                        : null;
                      setChannelUnread(`course:${courseId}`, !lastRead || latest.id !== lastRead);
                    } else {
                      setChannelUnread(`course:${courseId}`, false);
                    }
                  })
                  .catch(() => {}),
                apiClient
                  .get(`/api/v1/chat/${courseId}/messages?limit=5&room_type=announcement&announcements_only=true`)
                  .then((annRes) => {
                    const annMsgs: any[] = annRes.data?.data?.messages ?? annRes.data?.messages ?? [];
                    const otherAnn = annMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                    if (otherAnn.length > 0) {
                      const latest = otherAnn[0];
                      const lastRead = typeof window !== "undefined" ? localStorage.getItem(`sa_read_course_announcements:${courseId}`) : null;
                      setChannelUnread(`course_announcements:${courseId}`, !lastRead || latest.id !== lastRead);
                    } else {
                      setChannelUnread(`course_announcements:${courseId}`, false);
                    }
                  })
                  .catch(() => {}),
              ]);
            })
          );
        } else {
          const coursesRes = await apiClient.get("/api/v1/courses");
          const raw = coursesRes.data;
          let courses: any[] = [];
          if (Array.isArray(raw?.data)) courses = raw.data;
          else if (Array.isArray(raw?.data?.items)) courses = raw.data.items;
          else if (Array.isArray(raw?.items)) courses = raw.items;
          else if (Array.isArray(raw)) courses = raw;

          if (courses.length === 0) return;

          await Promise.all(
            courses.slice(0, 6).map(async (course) => {
              const courseId = course.course_id || course.id;
              if (!courseId) return;
              const teacherId = getCourseTeacherId(course);
              await Promise.all([
                apiClient
                  .get(`/api/v1/chat/${courseId}/messages?limit=5&room_type=general&public_only=true`)
                  .then((genRes) => {
                    const genMsgs: any[] = genRes.data?.data?.messages ?? genRes.data?.messages ?? [];
                    const otherGen = genMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                    if (otherGen.length > 0) {
                      const latest = otherGen[0];
                      const lastRead = typeof window !== "undefined"
                        ? (localStorage.getItem(`sa_read_course:${courseId}`) || localStorage.getItem(`sa_last_read_msg_${courseId}`))
                        : null;
                      setChannelUnread(`course:${courseId}`, !lastRead || latest.id !== lastRead);
                    } else {
                      setChannelUnread(`course:${courseId}`, false);
                    }
                  })
                  .catch(() => {}),
                apiClient
                  .get(`/api/v1/chat/${courseId}/messages?limit=5&room_type=announcement&announcements_only=true`)
                  .then((annRes) => {
                    const annMsgs: any[] = annRes.data?.data?.messages ?? annRes.data?.messages ?? [];
                    const otherAnn = annMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                    if (otherAnn.length > 0) {
                      const latest = otherAnn[0];
                      const lastRead = typeof window !== "undefined" ? localStorage.getItem(`sa_read_course_announcements:${courseId}`) : null;
                      setChannelUnread(`course_announcements:${courseId}`, !lastRead || latest.id !== lastRead);
                    } else {
                      setChannelUnread(`course_announcements:${courseId}`, false);
                    }
                  })
                  .catch(() => {}),
                apiClient
                  .get(`/api/v1/chat/${courseId}/messages?limit=5&room_type=global_announcement&announcements_only=true`)
                  .then((gannRes) => {
                    const gannMsgs: any[] = gannRes.data?.data?.messages ?? gannRes.data?.messages ?? [];
                    const otherGann = gannMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                    if (otherGann.length > 0) {
                      const latest = otherGann[0];
                      const lastRead = typeof window !== "undefined" ? localStorage.getItem("sa_read_announcements") : null;
                      setChannelUnread("announcements", !lastRead || latest.id !== lastRead);
                    } else {
                      setChannelUnread("announcements", false);
                    }
                  })
                  .catch(() => {}),
                teacherId
                  ? apiClient
                      .get(`/api/v1/chat/${courseId}/messages?limit=5&dm_student_id=${teacherId}`)
                      .then((dmRes) => {
                        const dmMsgs: any[] = dmRes.data?.data?.messages ?? dmRes.data?.messages ?? [];
                        const otherDm = dmMsgs.filter((m: any) => String(m.sender_id || m.sender?.id) !== currentUserId);
                        if (otherDm.length > 0) {
                          const latest = otherDm[0];
                          const lastRead = typeof window !== "undefined" ? localStorage.getItem(`sa_read_teacher_dm:${teacherId}`) : null;
                          setChannelUnread(`teacher_dm:${teacherId}`, !lastRead || latest.id !== lastRead);
                        } else {
                          setChannelUnread(`teacher_dm:${teacherId}`, false);
                        }
                      })
                      .catch(() => {})
                  : Promise.resolve(),
              ]);
            })
          );
        }
      } catch {}
    };

    checkAllChannels();
    const interval = setInterval(checkAllChannels, 30000);

    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        checkAllChannels();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user?.id, user?.role, setChannelUnread]);

  return null;
}
