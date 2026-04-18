"use client";

import * as React from "react";
import { useChat, Chat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";
import { SessionClient } from "@serialsubscriptions/platform-integration";
import { getClientConfig } from "@/lib/config/getClientConfig";
import Link from "next/link";
import { getAdvisorPrompt } from "@/lib/api/advisor";
import { getObject } from "@/lib/api/objects";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import styles from "./AdvisorChat.module.css";

type AdvisorChatProps = {
  promptId: string;
  parentId?: number;
  selectedObjectIds?: number[];
};

export function AdvisorChat({ promptId, parentId, selectedObjectIds }: AdvisorChatProps) {
  const [input, setInput] = useState("");
  const isSubscriptionActive = useSubscriptionStatus();
  const [promptMeta, setPromptMeta] = useState<{ id: number; name: string } | null>(null);
  const [promptLoading, setPromptLoading] = useState(true);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [userFirstName, setUserFirstName] = useState<string | null>(null);
  const [parentInfo, setParentInfo] = useState<{ name: string; type: string } | null>(null);
  const [referenceNames, setReferenceNames] = useState<Map<number, string>>(new Map());

  const chat = React.useMemo(() => {
    const body: { parentId?: number; selectedObjectIds?: number[] } = {};
    if (parentId != null) body.parentId = parentId;
    if (selectedObjectIds != null && selectedObjectIds.length > 0)
      body.selectedObjectIds = selectedObjectIds;
    return new Chat({
      transport: new DefaultChatTransport({
        api: `/api/v1/advisor/${promptId}/chat`,
        body: Object.keys(body).length > 0 ? body : undefined,
      }),
    });
  }, [promptId, parentId, selectedObjectIds]);

  const { messages, sendMessage, status, error } = useChat({ chat });
  const isLoading = status === "submitted" || status === "streaming";
  const hasSentInitialMessageRef = useRef(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || isSubscriptionActive === false) return;

    const userMessage = input.trim();
    setInput("");

    sendMessage({
      text: userMessage,
      metadata: {
        promptId,
        ...(parentId != null && { parentId }),
        ...(selectedObjectIds != null && selectedObjectIds.length > 0 && { selectedObjectIds }),
      },
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  type ChatMessage = (typeof messages)[number];
  type MessagePart = ChatMessage["parts"][number];

  const renderMarkdown = (text: string) => {
    const rawHtml = marked(text, { breaks: true }) as string;
    return DOMPurify.sanitize(rawHtml);
  };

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
      return (
        <div key={index}>
          <a href={p.url} target="_blank" rel="noopener noreferrer">
            {p.name ?? "File"}
          </a>
        </div>
      );
    }

    if (part.type.startsWith("data-")) {
      const partWithData = part as MessagePart & { data?: unknown };
      const payload = partWithData.data ?? part;
      return (
        <pre key={index}>
          <code>{JSON.stringify(payload, null, 2)}</code>
        </pre>
      );
    }

    if (part.type.startsWith("tool-")) {
      const partWithTool = part as MessagePart & { toolResult?: unknown };
      const payload = partWithTool.toolResult ?? part;
      return (
        <pre key={index}>
          <code>{JSON.stringify(payload, null, 2)}</code>
        </pre>
      );
    }

    return (
      <pre key={index}>
        <code>{JSON.stringify(part, null, 2)}</code>
      </pre>
    );
  };

  const renderMessage = (message: ChatMessage) => {
    const messageMeta = (message as ChatMessage & { metadata?: unknown }).metadata;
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
          {isUser ? (userFirstName || "You") : (promptMeta?.name || "Advisor")}
        </div>
        <div className={styles["chat__message-bubble"]}>
          <div className={styles["chat__message-content"]}>
            {message.parts.map((part, index) => renderPart(part, index))}
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    const fetchUserFirstName = async () => {
      try {
        const config = getClientConfig();
        const client = SessionClient.getSessionClient(config.apiUrl ?? undefined);
        const firstName = await client.getClaim("first_name");
        if (firstName && typeof firstName === "string" && firstName.trim()) {
          setUserFirstName(firstName.trim());
        }
      } catch {
        // Silently fail - will default to "You"
      }
    };
    fetchUserFirstName();
  }, []);

  useEffect(() => {
    if (hasSentInitialMessageRef.current) return;
    if (!promptMeta) return;
    if (messages.length > 0) return;
    if (isLoading) return;
    if (isSubscriptionActive === false) return;

    hasSentInitialMessageRef.current = true;
    sendMessage({
      text: "",
      metadata: {
        promptId,
        isInitialMessage: true,
        ...(parentId != null && { parentId }),
        ...(selectedObjectIds != null && selectedObjectIds.length > 0 && { selectedObjectIds }),
      },
    });
  }, [promptMeta, messages.length, isLoading, isSubscriptionActive, promptId, parentId, selectedObjectIds, sendMessage]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setPromptLoading(true);
        setPromptError(null);
        const data = await getAdvisorPrompt(promptId);
        if (!cancelled) {
          setPromptMeta({ id: data.id, name: data.name });
        }
      } catch (err) {
        if (!cancelled) {
          setPromptError(err instanceof Error ? err.message : "Failed to load advisor prompt");
        }
      } finally {
        if (!cancelled) setPromptLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [promptId]);

  useEffect(() => {
    if (parentId == null) {
      setParentInfo(null);
      return;
    }
    let cancelled = false;
    getObject(parentId)
      .then((obj) => {
        if (!cancelled) {
          const type = obj.template?.output_type?.trim() || "Object";
          setParentInfo({ name: obj.name, type });
        }
      })
      .catch(() => {
        if (!cancelled) setParentInfo({ name: `#${parentId}`, type: "Object" });
      });
    return () => {
      cancelled = true;
    };
  }, [parentId]);

  useEffect(() => {
    if (!selectedObjectIds?.length) {
      setReferenceNames(new Map());
      return;
    }
    let cancelled = false;
    Promise.all(
      selectedObjectIds.map(async (id) => {
        try {
          const obj = await getObject(id);
          return { id, name: obj.name } as const;
        } catch {
          return { id, name: `#${id}` } as const;
        }
      })
    ).then((results) => {
      if (!cancelled) {
        setReferenceNames(new Map(results.map((r) => [r.id, r.name])));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedObjectIds]);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrollTimeRef = useRef(0);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const bottomGap = container.scrollHeight - (container.scrollTop + container.clientHeight);
    if (bottomGap > 200) return;

    const doScroll = () => {
      const el = messagesContainerRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
      lastScrollTimeRef.current = performance.now();
      scrollTimeoutRef.current = null;
    };

    const now = performance.now();
    const timeSinceLast = now - lastScrollTimeRef.current;

    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }

    if (timeSinceLast >= 100) {
      requestAnimationFrame(doScroll);
    } else {
      scrollTimeoutRef.current = setTimeout(() => requestAnimationFrame(doScroll), 100 - timeSinceLast);
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  if (promptError && !promptLoading) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>Advisor Chat</h1>
          <div className={styles["chat__error"]}>
            <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Unable to load advisor</p>
            <p>{promptError}</p>
          </div>
        </div>
      </div>
    );
  }

  if (promptLoading || !promptMeta) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>Advisor Chat</h1>
          <div className={styles["chat__loading"]}>Loading advisor…</div>
        </div>
      </div>
    );
  }

  const tagStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    padding: "6px 12px",
    borderRadius: 8,
    fontSize: "0.8125rem",
    fontFamily: "var(--md-ref-typeface-plain)",
    backgroundColor: "var(--md-sys-color-surface-container-high)",
    color: "var(--md-sys-color-on-surface-variant)",
    textDecoration: "none",
  };

  return (
    <div className={styles.chat}>
      <div className={styles["chat__container"]}>
        <h1 className={styles["chat__title"]}>{promptMeta.name}</h1>

        {(parentInfo || referenceNames.size > 0) && (
          <div
            style={{
              marginBottom: 16,
              padding: "12px 16px",
              border: "1px solid var(--md-sys-color-outline-variant)",
              borderRadius: 8,
              backgroundColor: "var(--md-sys-color-surface-container-low)",
            }}
          >
            {parentInfo && (
              <div style={{ marginBottom: referenceNames.size > 0 ? 12 : 0 }}>
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    color: "var(--md-sys-color-on-surface-variant)",
                    letterSpacing: "0.05em",
                    marginRight: 8,
                  }}
                >
                  {parentInfo.type}:
                </span>
                <Link
                  href={`/object/${parentId}`}
                  style={{
                    ...tagStyle,
                    color: "var(--md-sys-color-primary)",
                  }}
                >
                  {parentInfo.name}
                </Link>
              </div>
            )}
            {referenceNames.size > 0 && (
              <div>
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    color: "var(--md-sys-color-on-surface-variant)",
                    letterSpacing: "0.05em",
                    marginBottom: 8,
                  }}
                >
                  References
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  {selectedObjectIds?.map((id) => (
                    <Link
                      key={id}
                      href={`/object/${id}`}
                      style={tagStyle}
                    >
                      {referenceNames.get(id) ?? `#${id}`}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className={styles["chat__error"]}>
            Error: {error.message}
          </div>
        )}

        <div className={styles["chat__main"]}>
          <div className={styles["chat__chat-column"]}>
            <div
              ref={messagesContainerRef}
              className={styles["chat__messages"]}
            >
              {messages.length > 0 ? (
                messages.map((m) => renderMessage(m))
              ) : (
                <div className={styles["chat__placeholder"]}>
                  No messages yet. Ask a question below.
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className={styles["chat__form"]}>
              <input
                value={input}
                onChange={handleInputChange}
                placeholder={
                  isSubscriptionActive === false
                    ? "Subscription inactive"
                    : `Ask ${promptMeta.name}…`
                }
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
        </div>
      </div>
    </div>
  );
}
