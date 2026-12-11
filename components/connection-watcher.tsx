"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const ID = "offline";

/**
 * Tells people when the connection drops (one sticky toast) and when it comes
 * back.
 */
export function ConnectionWatcher() {
  useEffect(() => {
    let wasOffline = !navigator.onLine;
    const offline = () => {
      wasOffline = true;
      toast.error("You're offline", {
        id: ID,
        description: "Changes will be saved when the connection comes back.",
        duration: Infinity,
      });
    };
    const online = () => {
      if (!wasOffline) return;
      wasOffline = false;
      toast.success("Back online", { id: ID, duration: 3000 });
    };
    if (wasOffline) offline();
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);
  return null;
}
