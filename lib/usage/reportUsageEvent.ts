// lib/usage/reportUsageEvent.ts
//
// Shared helper for reporting usage events to the SSI platform.
//
// Looks up the caller's first active plan, resolves the limit_id for the
// requested limit name (e.g. "AICredits", "AdGenerations"), and posts a usage
// event via UsageApi.reportEvent. All reporting is best-effort: failures are
// logged but never bubble up to the caller so the primary request path keeps
// working even if SSI is temporarily unavailable or the plan does not have
// the requested limit.

import { getRequestConfig } from "@/lib/config/requestConfig";
import { getSSI } from "@/lib/ssi";
import { subDebug } from "@/lib/usage/debug";

export type ReportUsageEventParams = {
  req: Request;
  /** Limit name as configured on the plan (e.g. "AICredits", "AdGenerations"). */
  limitName: string;
  /** Amount to record for this event. Defaults to 1. */
  amount?: number;
  /** Optional aggregate id (e.g. brand id, prompt id, object id). */
  aggregateId?: number | string | null;
  /** Optional human-readable aggregate label (e.g. "Object Foo (42)"). */
  aggregateName?: string;
  /** Optional free-form metadata blob. */
  metadata?: Record<string, unknown>;
};

function coerceAggregateId(
  aggregateId: ReportUsageEventParams["aggregateId"],
): number | undefined {
  if (aggregateId == null) return undefined;
  if (typeof aggregateId === "number") {
    return Number.isFinite(aggregateId) ? aggregateId : undefined;
  }
  const n = Number(aggregateId);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Report a usage event to SSI for the authenticated caller.
 * Best-effort: never throws. Returns true if the event was reported, false if
 * the path was skipped (no session, no access token, no plan, or the plan has
 * no matching limit).
 */
export async function reportUsageEvent({
  req,
  limitName,
  amount = 1,
  aggregateId,
  aggregateName,
  metadata,
}: ReportUsageEventParams): Promise<boolean> {
  const aggregateIdNumber = coerceAggregateId(aggregateId);

  subDebug("reportUsageEvent: called", {
    limitName,
    amount,
    aggregate_id: aggregateIdNumber,
    aggregate_name: aggregateName,
    hasMetadata: metadata != null,
  });

  try {
    const config = await getRequestConfig(req);
    const ssi = getSSI(config);
    const session = ssi.session(req);
    const { ssiApiUrl } = config;

    if (!ssiApiUrl || !session.sessionId) {
      subDebug("reportUsageEvent: missing ssiApiUrl or sessionId -> SKIP", {
        limitName,
        hasSsiApiUrl: !!ssiApiUrl,
        hasSessionId: !!session.sessionId,
      });
      return false;
    }

    const accessToken = await session.getSessionData(
      session.sessionId,
      "access_token",
    );
    if (!accessToken || typeof accessToken !== "string") {
      subDebug("reportUsageEvent: no access_token in session -> SKIP", {
        limitName,
      });
      return false;
    }

    const spManager = ssi.plans(ssiApiUrl);
    spManager.setBearerToken(accessToken);
    const plans = await spManager.getAllPlans();
    subDebug("reportUsageEvent: getAllPlans returned", {
      limitName,
      count: Array.isArray(plans) ? plans.length : 0,
      planNames: Array.isArray(plans)
        ? plans.map((p) => (p as { name?: string }).name ?? "(unnamed)")
        : [],
    });

    const plan = plans?.[0];
    if (!plan) {
      subDebug("reportUsageEvent: caller has no active plan -> SKIP", {
        limitName,
      });
      return false;
    }

    const planLimits = (plan as { limits?: Array<Record<string, unknown>> })
      .limits ?? [];
    const availableLimitNames = planLimits.map(
      (l) => (l as { limit_name?: string }).limit_name ?? "(no name)",
    );
    subDebug("reportUsageEvent: plan limits", {
      limitName,
      planName: (plan as { name?: string }).name,
      availableLimitNames,
    });

    const limitId = spManager.getLimitId(plan, limitName);
    if (!limitId) {
      subDebug(
        "reportUsageEvent: plan has no matching limit -> SKIP (no event sent)",
        {
          limitName,
          planName: (plan as { name?: string }).name,
          availableLimitNames,
          hint:
            "getLimitId matches on limit_name exactly; confirm the plan in SSI has a limit named exactly '" +
            limitName +
            "'.",
        },
      );
      return false;
    }

    subDebug("reportUsageEvent: resolved limit_id", { limitName, limitId });

    const usageApi = ssi.usage(ssiApiUrl, accessToken);
    const eventPayload = {
      limit_id: limitId,
      amount,
      aggregate_id: aggregateIdNumber,
      aggregate_name: aggregateName,
      metadata,
    };

    subDebug("reportUsageEvent: POST /api/v1/usage/event payload", {
      limitName,
      ssiApiUrl,
      event: eventPayload,
    });

    let response: unknown;
    try {
      response = await usageApi.reportEvent(eventPayload);
    } catch (apiErr) {
      console.error(
        `reportUsageEvent: reportEvent rejected for '${limitName}':`,
        apiErr,
      );
      subDebug("reportUsageEvent: reportEvent threw -> FAIL", {
        limitName,
        error:
          apiErr instanceof Error
            ? { name: apiErr.name, message: apiErr.message }
            : String(apiErr),
      });
      return false;
    }

    subDebug("reportUsageEvent: reported OK", {
      limitName,
      limitId,
      amount,
      aggregate_id: aggregateIdNumber,
      aggregate_name: aggregateName,
      response,
    });
    return true;
  } catch (error) {
    console.error(
      `reportUsageEvent: failed to report '${limitName}' usage:`,
      error,
    );
    return false;
  }
}

/**
 * Convenience wrapper: record a single "AdGenerations" event for a newly
 * created ObjectRecord. Caller passes the created object's id and name; we
 * format a consistent aggregate label.
 */
export async function reportAdGenerationEvent(params: {
  req: Request;
  object: { id: number; name: string };
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  const { req, object, metadata } = params;
  return reportUsageEvent({
    req,
    limitName: "AdGenerations",
    amount: 1,
    aggregateId: object.id,
    aggregateName: `Object ${object.name} (${object.id})`,
    metadata,
  });
}
