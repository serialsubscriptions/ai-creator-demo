"use client";

import * as React from "react";
import { useChat, Chat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";
import { useRouter } from "next/navigation";
import { SessionClient } from "@serialsubscriptions/platform-integration";
import { getClientConfig } from "@/lib/config/getClientConfig";
import type { BrandView, TargetAudienceView } from "@/types/brand";
import { getBrand } from "@/lib/api/brands";
import { getTargetAudience } from "@/lib/api/targetAudiences";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import styles from "./Chat.module.css";

export function MarketerChat({ brandId, targetId }: { brandId?: string; targetId?: string }) {
  const [input, setInput] = useState("");
  const isSubscriptionActive = useSubscriptionStatus();

  // Create Chat instance with transport pointing to our API
  const chat = React.useMemo(
    () =>
      new Chat({
        transport: new DefaultChatTransport({
          api: "/api/v1/chat",
        }),
      }),
    []
  );

  const { messages, sendMessage, status, error } = useChat({ chat });

  const isLoading = status === "submitted" || status === "streaming";

  const [brand, setBrand] = useState<BrandView | null>(null);
  const [brandLoading, setBrandLoading] = useState(false);
  const [brandError, setBrandError] = useState<string | null>(null);
  const [brandLoadComplete, setBrandLoadComplete] = useState(false);
  const [targetAudiences, setTargetAudiences] = useState<TargetAudienceView[]>([]);
  const [targetAudienceLoading, setTargetAudienceLoading] = useState(false);
  const [targetAudienceError, setTargetAudienceError] = useState<string | null>(null);
  const [targetAudienceLoadComplete, setTargetAudienceLoadComplete] = useState(false);
  const [loadedTargetAudience, setLoadedTargetAudience] = useState<TargetAudienceView | null>(null);
  const [userFirstName, setUserFirstName] = useState<string | null>(null);
  // Set initial phase to 1 if targetId is provided, otherwise 0
  const [currentPhase, setCurrentPhase] = useState<number>(targetId ? 1 : 0);
  const previousPhaseRef = useRef<number>(targetId ? 1 : 0);
  const router = useRouter();
  const hasNavigatedRef = useRef<boolean>(false);
  const hasNavigatedToBrandRef = useRef<boolean>(false);
  const previousPhaseForNavigationRef = useRef<number>(targetId ? 1 : 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || isSubscriptionActive === false) return;

    const userMessage = input.trim();
    setInput("");

    sendMessage({
      text: userMessage,
      // Attach brandId, targetId, and currentPhase on every user message
      metadata: brandId
        ? targetId
          ? { brandId, targetId, currentPhase }
          : { brandId, currentPhase }
        : { currentPhase },
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  // Types for convenience
  type ChatMessage = (typeof messages)[number];
  type MessagePart = ChatMessage["parts"][number];

  // Convert markdown -> sanitized HTML
  const renderMarkdown = (text: string) => {
    const rawHtml = marked(text, {
      breaks: true,
    }) as string;
    const cleanHtml = DOMPurify.sanitize(rawHtml);
    return cleanHtml;
  };

  // Render a single message part (supports text, images, JSON-ish data)
  const renderPart = (part: MessagePart, index: number) => {
    if (part.type === "text") {
      const html = renderMarkdown((part as { text: string }).text || "");

      return (
        <div
          key={index}
          className={`${styles["chat__message-content"]} prose prose-sm max-w-none dark:prose-invert`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // File part support (may contain images)
    if (part.type === "file") {
      const p = part as { url?: string; name?: string; mimeType?: string };
      if (!p.url) return null;

      const isImage = p.mimeType?.startsWith("image/");
      if (isImage) {
        return (
          <div key={index}>
            <Image
              src={p.url}
              alt={p.name ?? "Generated image"}
              width={512}
              height={256}
            />
          </div>
        );
      }
      // For non-image files, show a link
      return (
        <div key={index}>
          <a
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {p.name ?? "File"}
          </a>
        </div>
      );
    }

    // Hide data-brand from the message body; it's shown in the Brand panel instead
    const partWithId = part as MessagePart & { id?: string };
    if (part.type === "data-brand" || partWithId.id?.startsWith("brand-")) {
      return null;
    }

    // Hide data-target-audience from the message body; it's shown in the panel instead
    if (
      part.type === "data-target-audience" ||
      partWithId.id?.startsWith("target-audience-")
    ) {
      return null;
    }

    // Hide data-phase from the message body; it's tracked internally
    if (part.type === "data-phase" || partWithId.id?.startsWith("phase-")) {
      return null;
    }

    // Generic handler for other data-* parts (if you add them later)
    // Exclude data-brand, data-target-audience, and data-phase which are handled above
    if (
      part.type.startsWith("data-") &&
      part.type !== "data-brand" &&
      part.type !== "data-target-audience" &&
      part.type !== "data-phase"
    ) {
      const partWithData = part as MessagePart & { data?: unknown };
      const payload = partWithData.data ?? part;

      return (
        <pre key={index}>
          <code>{JSON.stringify(payload, null, 2)}</code>
        </pre>
      );
    }

    // Tool parts
    if (part.type.startsWith("tool-")) {
      const partWithTool = part as MessagePart & { toolResult?: unknown };
      const payload = partWithTool.toolResult ?? part;

      return (
        <pre key={index}>
          <code>{JSON.stringify(payload, null, 2)}</code>
        </pre>
      );
    }

    // Fallback: show raw JSON of unknown part types
      return (
        <pre key={index}>
          <code>{JSON.stringify(part, null, 2)}</code>
        </pre>
      );
  };

  // Render full message (multi-part)
  const renderMessage = (message: ChatMessage) => {
    // Hide phase transition messages from the UI
    const messageWithMeta = message as ChatMessage & { metadata?: unknown };
    const messageMeta = messageWithMeta.metadata;
    if (
      messageMeta &&
      typeof messageMeta === "object" &&
      "isPhaseTransition" in messageMeta &&
      messageMeta.isPhaseTransition
    ) {
      return null;
    }

    // Hide initial auto-message from the UI
    if (
      messageMeta &&
      typeof messageMeta === "object" &&
      "isInitialMessage" in messageMeta &&
      messageMeta.isInitialMessage
    ) {
      return null;
    }

    const isUser = message.role === "user";

    return (
      <div
        key={message.id}
        className={`${styles["chat__message"]} ${isUser ? styles["chat__message--user"] : styles["chat__message--assistant"]}`}
      >
        <div className={styles["chat__message-header"]}>
          {isUser ? (userFirstName || "You") : "Marketer"}
        </div>
        <div className={styles["chat__message-bubble"]}>
          <div className={styles["chat__message-content"]}>
            {message.parts.map((part, index) => renderPart(part, index))}
          </div>
        </div>
      </div>
    );
  };

  // Fetch user's first name from session
  useEffect(() => {
    const fetchUserFirstName = async () => {
      try {
        const config = getClientConfig();
        const client = SessionClient.getSessionClient(config.apiUrl ?? undefined);
        const firstName = await client.getClaim("first_name");
        if (firstName && typeof firstName === "string" && firstName.trim()) {
          setUserFirstName(firstName.trim());
        }
      } catch (err) {
        // Silently fail - will default to "You"
        console.error("Failed to fetch user first name:", err);
      }
    };

    fetchUserFirstName();
  }, []);

  // Fetch the brand by ID when the component mounts or brandId changes
  // Note: The API requires orgId from the session and automatically scopes the brand
  // to the user's organization. The credentials: "include" ensures session cookies are sent.
  useEffect(() => {
    if (!brandId) {
      // If no brandId is provided, mark as complete (optional brand scenario)
      setBrandLoadComplete(true);
      return;
    }

    let cancelled = false;

    const loadBrand = async () => {
      try {
        setBrandLoading(true);
        setBrandError(null);
        setBrandLoadComplete(false);

        const data = await getBrand(brandId);

        if (!cancelled && data && data.name) {
          setBrand({
            id: data.id ?? brandId,
            name: data.name,
            description: data.description ?? "",
          });
          setBrandLoadComplete(true);
        } else if (!cancelled) {
          setBrandError("Invalid brand data received");
          setBrandLoadComplete(true);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setBrandError(err instanceof Error ? err.message : "Failed to load brand");
          setBrandLoadComplete(true);
        }
      } finally {
        if (!cancelled) {
          setBrandLoading(false);
        }
      }
    };

    loadBrand();

    return () => {
      cancelled = true;
    };
  }, [brandId]);

  // Fetch the target audience by ID when the component mounts or targetId changes
  useEffect(() => {
    if (!targetId) {
      // If no targetId is provided, mark as complete (optional target audience scenario)
      setTargetAudienceLoadComplete(true);
      return;
    }

    let cancelled = false;

    const loadTargetAudience = async () => {
      try {
        setTargetAudienceLoading(true);
        setTargetAudienceError(null);
        setTargetAudienceLoadComplete(false);

        const data = await getTargetAudience(targetId);

        if (!cancelled && data && data.name) {
          const targetAudienceView: TargetAudienceView = {
            id: data.id ?? targetId,
            name: data.name,
            description: data.description ?? "",
          };
          setLoadedTargetAudience(targetAudienceView);
          setTargetAudiences([targetAudienceView]);
          setTargetAudienceLoadComplete(true);
        } else if (!cancelled) {
          setTargetAudienceError("Invalid target audience data received");
          setTargetAudienceLoadComplete(true);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setTargetAudienceError(err instanceof Error ? err.message : "Failed to load target audience");
          setTargetAudienceLoadComplete(true);
        }
      } finally {
        if (!cancelled) {
          setTargetAudienceLoading(false);
        }
      }
    };

    loadTargetAudience();

    return () => {
      cancelled = true;
    };
  }, [targetId]);

  // Track the latest data-brand, data-target-audience, and data-phase payloads in state
  useEffect(() => {
    let latestBrand: BrandView | null = null;
    let latestTargetAudiences: TargetAudienceView[] = [];
    let latestPhase: number | null = null;

    for (const message of messages) {
      if (!message.parts) continue;

      for (const part of message.parts as unknown[]) {
        if (!part || typeof part !== "object" || !("type" in part)) {
          continue;
        }
        const partObj = part as { type: string; id?: string; data?: unknown };
        
        // Check for data-brand by type or id prefix
        if (partObj.type === "data-brand" || partObj.id?.startsWith("brand-")) {
          const payload = partObj.data ?? partObj;
          if (
            payload &&
            typeof payload === "object" &&
            "name" in payload &&
            typeof payload.name === "string"
          ) {
            const payloadObj = payload as {
              id?: unknown;
              name: string;
              description?: unknown;
            };
            latestBrand = {
              id:
                typeof payloadObj.id === "string" || typeof payloadObj.id === "number"
                  ? String(payloadObj.id)
                  : "brand",
              name: payloadObj.name,
              description:
                typeof payloadObj.description === "string"
                  ? payloadObj.description
                  : "",
            };
          }
        }

        // Check for data-target-audience by type or id prefix
        if (
          partObj.type === "data-target-audience" ||
          partObj.id?.startsWith("target-audience-")
        ) {
          const payload = partObj.data ?? partObj;

          // Expected shape: array of target audiences
          const arrayPayload = Array.isArray(payload) ? payload : [payload];

          const mapped = arrayPayload
            .filter(
              (item): item is { id?: unknown; name: string; description?: unknown } =>
                item &&
                typeof item === "object" &&
                "name" in item &&
                typeof item.name === "string"
            )
            .map((item) => ({
              id:
                typeof item.id === "string" || typeof item.id === "number"
                  ? String(item.id)
                  : `target-audience-${item.name}`,
              name: item.name,
              description:
                typeof item.description === "string" ? item.description : "",
            }));

          if (mapped.length > 0) {
            latestTargetAudiences = mapped;
          }
        }

        // Check for data-phase by type or id prefix
        if (partObj.type === "data-phase" || partObj.id?.startsWith("phase-")) {
          const payload = partObj.data ?? partObj;
          if (
            payload &&
            typeof payload === "object" &&
            "currentPhase" in payload &&
            typeof payload.currentPhase === "number"
          ) {
            latestPhase = payload.currentPhase;
          }
        }
      }
    }

    // Only update brand if it has actually changed
    if (latestBrand) {
      if (
        !brand ||
        brand.id !== latestBrand.id ||
        brand.name !== latestBrand.name ||
        brand.description !== latestBrand.description
      ) {
        setBrand(latestBrand);
      }
    }

    // Only update target audiences if they have actually changed
    if (latestTargetAudiences.length > 0) {
      const currentIds = new Set(targetAudiences.map((ta) => ta.id));
      const latestIds = new Set(latestTargetAudiences.map((ta) => ta.id));
      const idsChanged =
        currentIds.size !== latestIds.size ||
        [...latestIds].some((id) => !currentIds.has(id));
      
      if (idsChanged) {
        setTargetAudiences(latestTargetAudiences);
      } else {
        // Check if any descriptions changed
        const descriptionsChanged = latestTargetAudiences.some((latest) => {
          const current = targetAudiences.find((ta) => ta.id === latest.id);
          return !current || current.description !== latest.description;
        });
        if (descriptionsChanged) {
          setTargetAudiences(latestTargetAudiences);
        }
      }
    }

    // Update currentPhase if it changed
    if (latestPhase !== null && latestPhase !== currentPhase) {
      setCurrentPhase(latestPhase);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Navigate to target route when phase transitions from 0 to 1
  useEffect(() => {
    // Only navigate if:
    // 1. We transitioned from phase 0 to phase 1
    // 2. We have a brandId
    // 3. We have at least one target audience
    // 4. We haven't already navigated
    // 5. We're not already on the target route
    const previousPhase = previousPhaseForNavigationRef.current;
    if (
      previousPhase === 0 &&
      currentPhase === 1 &&
      brandId &&
      targetAudiences.length > 0 &&
      !hasNavigatedRef.current &&
      !targetId
    ) {
      const firstTargetAudience = targetAudiences[0];
      // Extract numeric ID from the target audience
      // The ID might be a number or a string like "target-audience-123"
      let targetAudienceId: string | undefined;
      
      if (typeof firstTargetAudience.id === "number") {
        targetAudienceId = firstTargetAudience.id.toString();
      } else if (typeof firstTargetAudience.id === "string") {
        // If it's a string like "target-audience-123", extract the number
        const match = firstTargetAudience.id.match(/\d+$/);
        if (match) {
          targetAudienceId = match[0];
        } else {
          // If it doesn't match the pattern, try to use it as-is (might be a valid ID string)
          targetAudienceId = firstTargetAudience.id;
        }
      }

      if (targetAudienceId) {
        hasNavigatedRef.current = true;
        router.push(`/marketer/${brandId}/target/${targetAudienceId}`);
      }
    }
    
    // Update the ref for next comparison
    previousPhaseForNavigationRef.current = currentPhase;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase, brandId, targetAudiences, targetId]);

  // Navigate to /brand/[id] when Phase 2 (phase index 1) completes and advances to PhaseComplete (index -1)
  useEffect(() => {
    // Only navigate if:
    // 1. We've transitioned to PhaseComplete (index -1) - meaning Phase 2 completed
    // 2. We have a brandId
    // 3. We haven't already navigated to brand page
    if (
      currentPhase === -1 &&
      brandId &&
      !hasNavigatedToBrandRef.current
    ) {
      hasNavigatedToBrandRef.current = true;
      router.push(`/brand/${brandId}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase, brandId]);

  // Send a hidden message when phase changes to trigger the next phase
  useEffect(() => {
    // Skip on initial render (when previousPhaseRef is still 0 and currentPhase is 0)
    if (previousPhaseRef.current === currentPhase) {
      return;
    }

    // Skip if we're still on the initial phase (0) and haven't sent any messages yet
    if (currentPhase === 0 && messages.length === 0) {
      previousPhaseRef.current = currentPhase;
      return;
    }

    // Phase has changed - send a hidden transition message
    const previousPhase = previousPhaseRef.current;
    previousPhaseRef.current = currentPhase;

    // Only send transition message if phase actually advanced (not initial render)
    if (previousPhase !== currentPhase && messages.length > 0) {
      sendMessage({
        text: "", // Empty message - backend will use the phase from metadata
        metadata: brandId
          ? targetId
            ? { brandId, targetId, currentPhase, isPhaseTransition: true }
            : { brandId, currentPhase, isPhaseTransition: true }
          : { currentPhase, isPhaseTransition: true },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase, brandId]);

  // One-time auto-message: "Create a brand named {name}" or JSON structure if targetId is present
  const hasSentInitialMessageRef = useRef(false);
  const sendMessageRef = useRef(sendMessage);

  // Keep sendMessage ref updated
  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  useEffect(() => {
    if (hasSentInitialMessageRef.current) return;
    if (!brand || !brand.name) return;

    // If there's already conversation history, don't seed a new message
    if (messages.length > 0) return;

    // Avoid firing while a message is in-flight
    if (isLoading) return;

    // If targetId is provided, wait for target audience to load and send JSON structure
    if (targetId) {
      if (!targetAudienceLoadComplete || !loadedTargetAudience) return;
      
      // Construct JSON structure with brand and target audience info
      const jsonData = {
        brandName: brand.name,
        description: brand.description || "",
        targetAudience: loadedTargetAudience.description || "",
        targetAudienceName: loadedTargetAudience.name,
      };
      
      // Append message after the JSON data, separated by newlines
      const message = "Using the information provided, let's start the questioning mode";
      const text = JSON.stringify(jsonData) + "\n\n\n" + message;
      hasSentInitialMessageRef.current = true;

      sendMessageRef.current({
        text,
        // Attach brandId, targetId, and currentPhase (1) here, and mark as initial message to hide from UI
        metadata: brandId
          ? targetId
            ? { brandId, targetId, currentPhase: 1, isInitialMessage: true }
            : { brandId, currentPhase: 1, isInitialMessage: true }
          : { currentPhase: 1, isInitialMessage: true },
      });
    } else {
      // No targetId - send the original "Create a brand named..." message
      const text = `Create a brand named ${brand.name}`;
      hasSentInitialMessageRef.current = true;

      sendMessageRef.current({
        text,
        // Attach brandId, targetId, and currentPhase here as well, and mark as initial message to hide from UI
        metadata: brandId
          ? targetId
            ? { brandId, targetId, currentPhase, isInitialMessage: true }
            : { brandId, currentPhase, isInitialMessage: true }
          : { currentPhase, isInitialMessage: true },
      });
    }
  }, [brand, messages.length, isLoading, brandId, targetId, targetAudienceLoadComplete, loadedTargetAudience, currentPhase]);

  // === Simple scroll-to-bottom inside a fixed-height chat box ===
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrollTimeRef = useRef(0);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const minDelay = 100; // ms – throttle
    const BOTTOM_GAP_THRESHOLD_PX = 200; // how close to bottom to auto-scroll

    const { scrollTop, clientHeight, scrollHeight } = container;

    // How many pixels are left to scroll to reach the very bottom
    const bottomGap = scrollHeight - (scrollTop + clientHeight);

    // If the user has scrolled up more than the threshold, don't auto-scroll
    const isNearBottom = bottomGap <= BOTTOM_GAP_THRESHOLD_PX;
    if (!isNearBottom) {
      return;
    }

    const doScroll = () => {
      const el = messagesContainerRef.current;
      if (!el) return;

      el.scrollTop = el.scrollHeight;
      lastScrollTimeRef.current = performance.now();
      scrollTimeoutRef.current = null;
    };

    const now = performance.now();
    const timeSinceLast = now - lastScrollTimeRef.current;

    // Clear any pending scroll so we don't stack timers
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }

    if (timeSinceLast >= minDelay) {
      // Scroll on the next frame for smoothness
      requestAnimationFrame(doScroll);
    } else {
      const delay = minDelay - timeSinceLast;
      scrollTimeoutRef.current = setTimeout(() => {
        requestAnimationFrame(doScroll);
      }, delay);
    }
  }, [messages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);
  // =====================

  // If brandId is required, wait for brand to load before showing chat interface
  if (brandId) {
    // If there's an error after loading completes, show error and stop rendering chat
    if (brandError && brandLoadComplete) {
      return (
        <div className={styles.chat}>
          <div className={styles["chat__container"]}>
            <h1 className={styles["chat__title"]}>Marketer Chat</h1>
            <div className={styles["chat__error"]}>
              <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Unable to load brand</p>
              <p>{brandError}</p>
            </div>
          </div>
        </div>
      );
    }

    // If targetId is provided, also check for target audience errors
    if (targetId && targetAudienceError && targetAudienceLoadComplete) {
      return (
        <div className={styles.chat}>
          <div className={styles["chat__container"]}>
            <h1 className={styles["chat__title"]}>Marketer Chat</h1>
            <div className={styles["chat__error"]}>
              <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Unable to load target audience</p>
              <p>{targetAudienceError}</p>
            </div>
          </div>
        </div>
      );
    }

    // If still loading, not yet loaded, or brand not loaded yet, show loading state
    if (brandLoading || !brandLoadComplete || !brand) {
      return (
        <div className={styles.chat}>
          <div className={styles["chat__container"]}>
            <h1 className={styles["chat__title"]}>Marketer Chat</h1>
            <div className={styles["chat__loading"]}>Loading brand…</div>
          </div>
        </div>
      );
    }

    // If targetId is provided, also wait for target audience to load
    if (targetId && (targetAudienceLoading || !targetAudienceLoadComplete || !loadedTargetAudience)) {
      return (
        <div className={styles.chat}>
          <div className={styles["chat__container"]}>
            <h1 className={styles["chat__title"]}>Marketer Chat</h1>
            <div className={styles["chat__loading"]}>Loading target audience…</div>
          </div>
        </div>
      );
    }
  }

  return (
    <div className={styles.chat}>
      <div className={styles["chat__container"]}>
        <h1 className={styles["chat__title"]}>Marketer Chat</h1>

        {error && (
          <div className={styles["chat__error"]}>
            Error: {error.message}
          </div>
        )}

        <div className={styles["chat__main"]}>
          {/* Left: chat column */}
          <div className={styles["chat__chat-column"]}>
            {/* Scrollable chat box with fixed height */}
            <div
              ref={messagesContainerRef}
              className={styles["chat__messages"]}
            >
              {messages.length > 0 ? (
                <>
                  {messages.map((m) => renderMessage(m))}
                </>
              ) : (
                <div className={styles["chat__placeholder"]}>
                  {brandLoading
                    ? "Loading brand..."
                    : "No messages yet. Say hi below."}
                </div>
              )}
            </div>

            {/* Input form */}
            <form
              onSubmit={handleSubmit}
              className={styles["chat__form"]}
            >
              <input
                value={input}
                onChange={handleInputChange}
                placeholder={isSubscriptionActive === false ? "Subscription inactive" : "Ask the marketer assistant…"}
                disabled={isSubscriptionActive === false}
                className={styles["chat__input"]}
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim() || isSubscriptionActive === false}
                className={styles["chat__submit"]}
              >
                {isLoading ? "…" : "Send"}
              </button>
            </form>
          </div>

          {/* Right: brand + target audience panel */}
          <aside className={styles["chat__aside"]}>
            {/* Brand block */}
            <section className={`${styles["chat__section"]} ${styles["chat__section--brand"]}`}>
              <h2 className={styles["chat__section-title"]}>
                Brand
              </h2>

              {brand ? (
                <div className={styles["chat__brand"]}>
                  <div className={styles["chat__brand-name"]}>
                    {brand.name}
                  </div>
                  {brand.description && (
                    <p className={styles["chat__brand-description"]}>
                      {brand.description}
                    </p>
                  )}
                </div>
              ) : brandLoading ? (
                <p className={styles["chat__loading"]}>Loading brand…</p>
              ) : (
                <p className={styles["chat__empty"]}>
                  No brand created yet. Once the assistant creates one, it will
                  appear here.
                </p>
              )}
            </section>

            {/* Target Audience block */}
            <section className={`${styles["chat__section"]} ${styles["chat__section--target-audience"]}`}>
              <h2 className={styles["chat__section-title"]}>
                Target Audience
              </h2>

              {targetAudiences.length > 0 ? (
                <div className={styles["chat__target-audiences"]}>
                  {targetAudiences.map((ta) => (
                    <div key={ta.id} className={styles["chat__target-audience"]}>
                      <div className={styles["chat__target-audience-name"]}>
                        {ta.name}
                      </div>
                      {ta.description && (
                        <p className={styles["chat__target-audience-description"]}>
                          {ta.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles["chat__empty"]}>
                  No target audience created yet. Once the assistant defines one,
                  it will appear here.
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
