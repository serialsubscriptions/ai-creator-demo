// lib/usage/checkSubscriptionStatus.ts

import { SubscriptionUsageClient } from "./SubscriptionUsageClient";
import type { RequestConfig } from "@/lib/config/requestConfig";

/**
 * Check if subscription is active for the current session.
 * This function works in the backend by making an internal request to the usage API.
 * 
 * @param config Request config containing baseUrl/apiUrl
 * @param cookieHeader Cookie header from the request (for session authentication)
 * @returns true if subscription is active, false otherwise
 */
export async function checkSubscriptionStatus(
  config: RequestConfig,
  cookieHeader: string | null
): Promise<boolean> {
  // Use apiUrl if available, otherwise fall back to baseUrl
  const baseUrl = config.apiUrl || config.baseUrl;
  
  if (!baseUrl) {
    // If we can't determine the base URL, assume subscription is not active
    return false;
  }

  try {
    // Create a SubscriptionUsageClient instance
    // It will make a request to /api/v1/usage with the cookies
    const fetchOptions: RequestInit = {
      credentials: "include",
    };
    
    // Add cookie header if available (needed for server-side requests)
    if (cookieHeader) {
      fetchOptions.headers = {
        Cookie: cookieHeader,
      };
    }

    const client = new SubscriptionUsageClient(baseUrl, fetchOptions);

    // Wait for the initial fetch to complete
    await client.ready();

    // Check if subscription is active (returns true if lastStatus === 200)
    return client.isSubscriptionActive();
  } catch (error) {
    // If there's an error checking subscription status, assume it's not active
    console.error("Error checking subscription status:", error);
    return false;
  }
}

