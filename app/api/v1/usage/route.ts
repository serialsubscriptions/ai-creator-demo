// app/api/v1/usage/route.ts

import { NextRequest, NextResponse } from "next/server";

import {
  authorize,
  isPlatformAdmin,
  READ_ROLES,
} from "@/lib/auth/requireAuth";
import { getSSI } from "@/lib/ssi";
import type { SSI } from "@serialsubscriptions/platform-integration";
import { subDebug } from "@/lib/usage/debug";

type AICreditInfo = {
  aiCreditUsage: number;
  aiCreditLimit: number;
  allowOverage: boolean;
  overageMax: number;
};

async function fetchAICreditInfo(
  ssi: SSI,
  ssiApiUrl: string,
  accessToken: string,
): Promise<AICreditInfo | null> {
  subDebug("fetchAICreditInfo: start", {
    ssiApiUrl,
    accessTokenLen: accessToken.length,
    accessTokenPrefix: accessToken.slice(0, 12),
  });

  const spManager = ssi.plans(ssiApiUrl);
  spManager.setBearerToken(accessToken);

  let plans: Awaited<ReturnType<typeof spManager.getAllPlans>>;
  try {
    plans = await spManager.getAllPlans();
  } catch (err) {
    subDebug("fetchAICreditInfo: getAllPlans threw", {
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    throw err;
  }

  subDebug("fetchAICreditInfo: getAllPlans returned", {
    isArray: Array.isArray(plans),
    count: plans?.length ?? null,
    plans,
  });

  if (!plans || plans.length === 0) {
    subDebug("fetchAICreditInfo: no plans found -> returning null (404 upstream)");
    return null;
  }

  const plan = plans[0];
  const limitId = spManager.getLimitId(plan, "AICredits");
  subDebug("fetchAICreditInfo: plan[0] details", {
    planId:
      (plan as { id?: unknown; attributes?: { drupal_internal__id?: unknown } })
        ?.id ??
      (plan as { attributes?: { drupal_internal__id?: unknown } })?.attributes
        ?.drupal_internal__id,
    aiCreditsLimitId: limitId,
    aiCreditsLimitMax: spManager.getLimitMax(plan, "AICredits"),
    aiCreditsAllowsOverage: spManager.limitAllowsOverage(plan, "AICredits"),
  });

  let aiCreditUsage = 0;
  if (limitId) {
    try {
      const usageApi = ssi.usage(ssiApiUrl, accessToken);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const usage = (await (usageApi as any).getUsage(limitId)) as
        | number
        | undefined;
      subDebug("fetchAICreditInfo: usageApi.getUsage result", {
        limitId,
        usage,
      });
      aiCreditUsage = usage || 0;
    } catch (error) {
      console.error("Failed to get usage:", error);
      subDebug("fetchAICreditInfo: usageApi.getUsage threw", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    subDebug("fetchAICreditInfo: no AICredits limitId on plan");
  }

  aiCreditUsage = Math.round(aiCreditUsage);

  const result = {
    aiCreditUsage,
    aiCreditLimit: spManager.getLimitMax(plan, "AICredits") || 0,
    allowOverage: spManager.limitAllowsOverage(plan, "AICredits") || false,
    overageMax: spManager.limitAllowsOverage(plan, "AICredits")
      ? spManager.limitOverageMax(plan, "AICredits")
      : 0,
  };
  subDebug("fetchAICreditInfo: result", result);
  return result;
}

/**
 * GET /api/v1/usage
 *
 * Get AI credit usage and limits for the caller's organization.
 * Caches the result for 10 seconds per organization.
 */
export async function GET(req: NextRequest) {
  subDebug("GET /api/v1/usage: request received", { url: req.url });

  const auth = await authorize(req, { roles: READ_ROLES });
  if (!auth.authorized) {
    subDebug("GET /api/v1/usage: authorize() failed", {
      status: auth.response.status,
    });
    return auth.response;
  }

  subDebug("GET /api/v1/usage: authorized", {
    sessionId: auth.sessionId,
    orgId: auth.claims.organization_id,
    roles: auth.claims.roles,
    accountId: auth.claims.account_id,
  });

  if (isPlatformAdmin(auth.claims)) {
    subDebug("GET /api/v1/usage: platform_admin short-circuit -> 200 zeros");
    return NextResponse.json(
      { aiCreditUsage: 0, aiCreditLimit: 0, allowOverage: false, overageMax: 0 },
      { status: 200 },
    );
  }

  const { ssiApiUrl } = auth.config;
  if (!ssiApiUrl) {
    subDebug("GET /api/v1/usage: ssiApiUrl missing on config", auth.config);
    return NextResponse.json(
      { error: "SSI API URL not found" },
      { status: 500 },
    );
  }

  const ssi = getSSI(auth.config);
  const session = ssi.session(req);
  const accessToken = await session.getSessionData(
    auth.sessionId,
    "access_token",
  );
  if (!accessToken || typeof accessToken !== "string") {
    subDebug("GET /api/v1/usage: no access_token in session store", {
      sessionId: auth.sessionId,
      accessTokenType: typeof accessToken,
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const organizationId = auth.claims.organization_id;
  const cache = ssi.cache.withPrefix("usage");
  const cacheKey = `ai-credits:org:${organizationId}`;
  subDebug("GET /api/v1/usage: cache lookup", { cacheKey, ttlSeconds: 10 });

  let jsonResponse: AICreditInfo | null;
  try {
    jsonResponse = await cache.remember<AICreditInfo | null>(
      cacheKey,
      10,
      async () => fetchAICreditInfo(ssi, ssiApiUrl, accessToken),
    );
  } catch (err) {
    console.error("Failed to compute AI credit info:", err);
    subDebug("GET /api/v1/usage: cache.remember threw -> 500", {
      message: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Unable to load AI credit info" },
      { status: 500 },
    );
  }

  if (jsonResponse === null) {
    subDebug("GET /api/v1/usage: jsonResponse null -> 404 (banner will show)");
    return NextResponse.json(
      { error: "No subscribed plans found for this session." },
      { status: 404 },
    );
  }

  subDebug("GET /api/v1/usage: responding 200", jsonResponse);
  return NextResponse.json(jsonResponse);
}
