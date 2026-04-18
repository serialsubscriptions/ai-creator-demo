// e.g. lib/subscription/SubscriptionUsageClient.ts

import { subDebug } from "./debug";

export type SubscriptionUsageData = {
  aiCreditUsage: number;
  aiCreditLimit: number;
  allowOverage: boolean;
  overageMax: number;
};

export class SubscriptionUsageClient {
  private readonly baseUrl: string;
  private readonly fetchOptions: RequestInit;
  private data: SubscriptionUsageData | null = null;
  private lastStatus: number | null = null;
  private lastError: unknown = null;
  private initializing: Promise<void> | null = null;

  /**
   * @param baseUrl Base URL of the app/api host, e.g. "https://brand.example.com"
   * @param fetchOptions Optional default fetch options (e.g. headers, credentials)
   */
  constructor(baseUrl: string, fetchOptions?: RequestInit) {
    this.baseUrl = baseUrl.replace(/\/+$/, ""); // strip trailing slash
    this.fetchOptions = fetchOptions ?? {};

    // Kick off initial fetch; actual network call is in refresh().
    this.initializing = this.refresh();
  }

  private get endpointUrl(): string {
    return `${this.baseUrl}/api/v1/usage`;
  }

  /**
   * Force a refresh from the server.
   * This is the ONLY method (besides constructor) that performs a fetch.
   */
  async refresh(): Promise<void> {
    subDebug("SubscriptionUsageClient.refresh: GET", this.endpointUrl);
    try {
      const response = await fetch(this.endpointUrl, {
        method: "GET",
        ...this.fetchOptions,
      });

      this.lastStatus = response.status;
      subDebug("SubscriptionUsageClient.refresh: response", {
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get("content-type"),
      });

      if (!response.ok) {
        // Non-200: treat as inactive / no data
        this.data = null;
        const body = await response.text().catch(() => "");
        subDebug("SubscriptionUsageClient.refresh: non-200 body", body);
        return;
      }

      // Check if response has content before parsing JSON
      const contentType = response.headers.get("content-type");
      const text = await response.text();

      if (!text || text.trim().length === 0) {
        // Empty response body - treat as no data
        this.data = null;
        this.lastError = new Error("Empty response body");
        subDebug("SubscriptionUsageClient.refresh: empty response body");
        return;
      }

      // Only parse if content-type indicates JSON
      if (contentType && contentType.includes("application/json")) {
        try {
          const json = JSON.parse(text) as SubscriptionUsageData;
          this.data = json;
          this.lastError = null;
          subDebug("SubscriptionUsageClient.refresh: parsed JSON", json);
        } catch (parseError) {
          // JSON parsing failed
          this.lastError = parseError;
          this.data = null;
          subDebug("SubscriptionUsageClient.refresh: JSON parse failed", {
            text,
            error: parseError,
          });
        }
      } else {
        // Non-JSON response
        this.lastError = new Error(`Unexpected content-type: ${contentType}`);
        this.data = null;
        subDebug("SubscriptionUsageClient.refresh: unexpected content-type", {
          contentType,
          text,
        });
      }
    } catch (err) {
      this.lastError = err;
      this.lastStatus = null;
      this.data = null;
      subDebug("SubscriptionUsageClient.refresh: fetch threw", {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  /**
   * Optional helper if you want to await the initial fetch
   * started by the constructor.
   */
  async ready(): Promise<void> {
    if (this.initializing) {
      await this.initializing;
      this.initializing = null;
    }
  }

  /**
   * Returns true as long as the last response from the endpoint was HTTP 200.
   */
  isSubscriptionActive(): boolean {
    const active = this.lastStatus === 200;
    subDebug("SubscriptionUsageClient.isSubscriptionActive", {
      active,
      lastStatus: this.lastStatus,
    });
    return active;
  }

  /**
   * Returns the last successfully fetched usage data, or null if none / last call failed.
   */
  getUsage(): SubscriptionUsageData | null {
    return this.data;
  }

  /**
   * Convenience getters if you prefer not to unpack data yourself.
   * These just read from the cached data (no network calls).
   */
  getAICreditUsage(): number | null {
    return this.data?.aiCreditUsage ?? null;
  }

  getAICreditLimit(): number | null {
    return this.data?.aiCreditLimit ?? null;
  }

  getAllowOverage(): boolean | null {
    return this.data?.allowOverage ?? null;
  }

  getOverageMax(): number | null {
    return this.data?.overageMax ?? null;
  }

  /**
   * For logging / debugging.
   */
  getLastStatus(): number | null {
    return this.lastStatus;
  }

  getLastError(): unknown {
    return this.lastError;
  }
}

