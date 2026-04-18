"use client";

import { useState, useEffect, useRef } from "react";
import { SubscriptionUsageClient } from "./SubscriptionUsageClient";
import { getClientConfig } from "@/lib/config/getClientConfig";
import { subDebug } from "./debug";

/**
 * Hook to check if subscription is active.
 * Returns true if subscription is active, false otherwise.
 * Returns null while checking.
 */
export function useSubscriptionStatus(): boolean | null {
  const [isActive, setIsActive] = useState<boolean | null>(null);
  const clientRef = useRef<SubscriptionUsageClient | null>(null);

  useEffect(() => {
    const config = getClientConfig();
    subDebug("useSubscriptionStatus: effect start", {
      apiUrl: config.apiUrl,
    });
    if (!config.apiUrl) {
      subDebug("useSubscriptionStatus: no apiUrl -> setIsActive(false)");
      queueMicrotask(() => {
        setIsActive(false);
      });
      return;
    }

    clientRef.current = new SubscriptionUsageClient(config.apiUrl, {
      credentials: "include",
    });

    clientRef.current.ready().then(() => {
      const active = clientRef.current?.isSubscriptionActive() ?? false;
      subDebug("useSubscriptionStatus: initial status", { active });
      setIsActive(active);
    });

    const intervalId = setInterval(() => {
      if (clientRef.current) {
        clientRef.current.refresh().then(() => {
          const active = clientRef.current?.isSubscriptionActive() ?? false;
          subDebug("useSubscriptionStatus: periodic status", { active });
          setIsActive(active);
        });
      }
    }, 60000);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  return isActive;
}

