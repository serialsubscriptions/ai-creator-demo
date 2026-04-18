"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { SessionClient } from "@serialsubscriptions/platform-integration";
import { getClientConfig } from "@/lib/config/getClientConfig";
import { SubscriptionUsageClient, SubscriptionUsageData } from "@/lib/usage/SubscriptionUsageClient";

const navStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
};

const linkStyle: React.CSSProperties = {
  color: "var(--md-sys-color-primary)",
  textDecoration: "none",
  padding: "8px 12px",
  borderRadius: "20px",
  fontFamily: "var(--md-ref-typeface-plain)",
  fontSize: "0.875rem",
  fontWeight: 500,
};

const dropdownMenuStyle: React.CSSProperties = {
  position: "absolute",
  top: "100%",
  right: 0,
  marginTop: "4px",
  backgroundColor: "var(--md-sys-color-surface-container-high)",
  borderRadius: "8px",
  boxShadow: "var(--md-sys-elevation-2)",
  minWidth: "160px",
  padding: "8px 0",
};

const dropdownItemStyle: React.CSSProperties = {
  display: "block",
  padding: "12px 16px",
  color: "var(--md-sys-color-on-surface)",
  textDecoration: "none",
  fontFamily: "var(--md-ref-typeface-plain)",
  fontSize: "0.875rem",
};

const creditsStyle: React.CSSProperties = {
  backgroundColor: "var(--md-sys-color-primary-container)",
  color: "var(--md-sys-color-on-primary-container)",
  padding: "6px 12px",
  borderRadius: "8px",
  fontSize: "0.875rem",
  fontWeight: 500,
};

function hasPlatformAdminRole(roles: unknown): boolean {
  if (Array.isArray(roles)) return roles.includes("platform_admin");
  if (typeof roles === "string") return roles === "platform_admin";
  return false;
}

export default function HeaderNav({ open }: { open: boolean }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [usageData, setUsageData] = useState<SubscriptionUsageData | null>(null);
  const [accountSettingsUrl, setAccountSettingsUrl] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const usageClientRef = useRef<SubscriptionUsageClient | null>(null);

  const updateUsageData = () => {
    if (usageClientRef.current) {
      setUsageData(usageClientRef.current.getUsage());
    }
  };

  const refreshUsageData = useCallback(async () => {
    if (usageClientRef.current) {
      await usageClientRef.current.refresh();
      updateUsageData();
    }
  }, []);

  useEffect(() => {
    const config = getClientConfig();
    setAccountSettingsUrl(config.ssiApiUrl ? `${config.ssiApiUrl}/dashboard` : null);
    const client = SessionClient.getSessionClient(config.apiUrl ?? undefined);
    client.isLoggedIn().then(async (loggedIn) => {
      setIsLoggedIn(loggedIn);
      if (loggedIn) {
        const roles = await client.getClaim("roles");
        setIsPlatformAdmin(hasPlatformAdminRole(roles));
        if (!hasPlatformAdminRole(roles) && config.apiUrl) {
          usageClientRef.current = new SubscriptionUsageClient(config.apiUrl, {
            credentials: "include",
          });
          await usageClientRef.current.ready();
          updateUsageData();
        } else {
          usageClientRef.current = null;
          setUsageData(null);
        }
      } else {
        setIsPlatformAdmin(false);
        usageClientRef.current = null;
        setUsageData(null);
      }
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };

    if (dropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (!isLoggedIn || isPlatformAdmin) {
      return;
    }
    refreshUsageData();
    const intervalId = setInterval(() => {
      refreshUsageData();
    }, 60000);
    return () => clearInterval(intervalId);
  }, [isLoggedIn, isPlatformAdmin, refreshUsageData]);

  return (
    <nav
      data-open={open ? "true" : undefined}
      style={navStyle}
    >
      <Link href="/" style={linkStyle}>
        Portfolio
      </Link>
      {isPlatformAdmin && (
        <Link href="/admin" style={linkStyle}>
          Admin
        </Link>
      )}

      {!isLoggedIn ? (
        <Link href="/api/v1/auth/login" style={linkStyle}>
          Login
        </Link>
      ) : (
        <>
          <div ref={dropdownRef} style={{ position: "relative" }}>
            <md-text-button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              aria-label="My Account"
              aria-expanded={dropdownOpen}
            >
              My Account ▾
            </md-text-button>
            {dropdownOpen && (
              <div style={dropdownMenuStyle}>
                {accountSettingsUrl && (
                  <a
                    href={accountSettingsUrl}
                    style={dropdownItemStyle}
                    onClick={() => setDropdownOpen(false)}
                  >
                    Account Settings
                  </a>
                )}
                <Link
                  href="/api/v1/auth/logout"
                  style={dropdownItemStyle}
                  onClick={() => setDropdownOpen(false)}
                >
                  Logout
                </Link>
              </div>
            )}
          </div>
          {!isPlatformAdmin && usageData && (
            <span style={creditsStyle}>
              {usageData.aiCreditUsage} / {usageData.aiCreditLimit} credits
            </span>
          )}
        </>
      )}
    </nav>
  );
}
