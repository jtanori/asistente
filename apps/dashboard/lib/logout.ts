import { clearAllKnowledgeDrafts } from "@/lib/knowledge-draft";
import { hardNavigate } from "@/lib/navigation";

/**
 * Clear local drafts, end the server session, then perform a full navigation
 * so no stale guarded state survives into the login screen.
 */
export async function logoutAndRedirect(): Promise<void> {
  clearAllKnowledgeDrafts();
  try {
    await fetch("/api/logout", { method: "POST" });
  } finally {
    clearAllKnowledgeDrafts();
    hardNavigate("/login");
  }
}
