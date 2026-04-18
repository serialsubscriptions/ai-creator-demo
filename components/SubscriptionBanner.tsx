"use client";

import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import { getClientConfig } from "@/lib/config/getClientConfig";

export default function SubscriptionBanner({
  isPlatformAdmin = false,
}: {
  isPlatformAdmin?: boolean;
}) {
  const isSubscriptionPlanActive = useSubscriptionStatus();

  if (isPlatformAdmin) {
    return null;
  }

  if (isSubscriptionPlanActive !== false) {
    return null;
  }

  const config = getClientConfig();
  const pricingUrl = config.ssiIssuerBaseUrl
    ? `${config.ssiIssuerBaseUrl}/pricing`
    : "#";

  return (
    <div
      style={{
        backgroundColor: "var(--md-sys-color-error-container)",
        color: "var(--md-sys-color-on-error-container)",
        boxShadow: "var(--md-sys-elevation-1)",
        padding: 16,
        marginBottom: 24,
        borderRadius: 12,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 16,
      }}
    >
      <p style={{ margin: 0, fontSize: "0.875rem", flex: 1 }}>
        An active subscription is required to use the service.
      </p>
      <a
        href={pricingUrl}
        style={{
          display: "inline-flex",
          alignItems: "center",
          padding: "10px 24px",
          backgroundColor: "var(--md-sys-color-error)",
          color: "var(--md-sys-color-on-error)",
          borderRadius: "20px",
          fontFamily: "var(--md-ref-typeface-plain)",
          fontSize: "0.875rem",
          fontWeight: 500,
          textDecoration: "none",
        }}
      >
        Subscribe
      </a>
    </div>
  );
}
