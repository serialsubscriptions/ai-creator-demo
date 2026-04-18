"use client";

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import { subDebug } from '@/lib/usage/debug';

type CategorySummary = {
  id: number;
  name: string;
};

type PromptSummary = {
  id: number;
  name: string;
  categoryId: number | null;
  /** Comma-separated output_type values this prompt requires. Omit or null = no requirements. */
  requiredObjects?: string | null;
  /** Output type this prompt creates. Used to show checkbox when type exists in availableOutputTypes. */
  outputType?: string | null;
};

type Props = {
  categories: CategorySummary[];
  prompts: PromptSummary[];
  parentObjectId?: number;
  /** Output types available among child objects on the browse page. Used to grey out prompts whose required_objects are not satisfied. */
  availableOutputTypes?: string[];
};

function parseRequiredObjects(raw: string | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function isPromptAvailable(
  requiredObjects: string | null | undefined,
  availableOutputTypes: string[]
): boolean {
  const required = parseRequiredObjects(requiredObjects ?? null);
  if (required.length === 0) return true;
  const availableSet = new Set(availableOutputTypes);
  const result = required.every((t) => availableSet.has(t));
  return result;
}

export default function AddAdvisorDrawer({
  categories,
  prompts,
  parentObjectId,
  availableOutputTypes = [],
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        drawerRef.current &&
        !drawerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (isSubscriptionActive === false) {
      subDebug('AddAdvisorDrawer.handleToggle: blocked (isSubscriptionActive=false)');
      return;
    }
    setIsOpen((prev) => !prev);
  };

  const buttonDisabled = isSubscriptionActive === false || categories.length === 0;

  useEffect(() => {
    subDebug('AddAdvisorDrawer: state', {
      isSubscriptionActive,
      isSubscriptionActiveType: typeof isSubscriptionActive,
      categoriesCount: categories.length,
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      promptsCount: prompts.length,
      parentObjectId: parentObjectId ?? null,
      availableOutputTypesCount: availableOutputTypes.length,
      availableOutputTypes,
      buttonDisabled,
      reason:
        isSubscriptionActive === false
          ? 'subscription_inactive'
          : categories.length === 0
            ? 'no_active_categories'
            : isSubscriptionActive === null
              ? 'subscription_status_loading'
              : 'enabled',
    });
  }, [
    isSubscriptionActive,
    categories,
    prompts.length,
    parentObjectId,
    availableOutputTypes,
    buttonDisabled,
  ]);

  return (
    <>
      <button
        type="button"
        onClick={handleToggle}
        disabled={buttonDisabled}
        style={{
          padding: '8px 16px',
          borderRadius: 999,
          border: '1px solid var(--md-sys-color-outline)',
          backgroundColor: buttonDisabled
            ? 'var(--md-sys-color-surface-container-low)'
            : 'var(--md-sys-color-primary)',
          color: buttonDisabled
            ? 'var(--md-sys-color-on-surface-variant)'
            : 'var(--md-sys-color-on-primary)',
          fontSize: '0.875rem',
          fontWeight: 500,
          cursor: buttonDisabled ? 'not-allowed' : 'pointer',
          whiteSpace: 'nowrap',
        }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Add new item"
      >
        Add +
      </button>
      {isOpen && (
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.32)',
              zIndex: 40,
            }}
            aria-hidden="true"
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Choose an advisor"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              height: '100vh',
              width: 320,
              maxWidth: '80vw',
              backgroundColor: 'var(--md-sys-color-surface)',
              boxShadow: 'var(--md-sys-elevation-3)',
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--md-sys-color-outline-variant)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <span
                  style={{
                    fontSize: '0.75rem',
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  Add
                </span>
                <span
                  style={{
                    fontSize: '1rem',
                    fontWeight: 500,
                    color: 'var(--md-sys-color-on-surface)',
                  }}
                >
                  Add to your portfolio
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontSize: '1.25rem',
                  lineHeight: 1,
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                ×
              </button>
            </div>
            {isSubscriptionActive === false && (
              <div
                style={{
                  padding: '12px 20px',
                  fontSize: '0.8125rem',
                  color: 'var(--md-sys-color-on-error-container)',
                  backgroundColor: 'var(--md-sys-color-error-container)',
                  borderBottom: '1px solid var(--md-sys-color-error)',
                }}
              >
                An active subscription is required to start a new advisor chat.
              </div>
            )}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px 20px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {categories.map((category) => {
                const categoryPrompts = prompts.filter(
                  (p) => p.categoryId === category.id
                );
                if (categoryPrompts.length === 0) {
                  return null;
                }
                return (
                  <div key={category.id}>
                    <div
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: 'var(--md-sys-color-on-surface-variant)',
                        marginBottom: 8,
                      }}
                    >
                      {category.name}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      {categoryPrompts.map((prompt) => {
                        const available = isPromptAvailable(
                          prompt.requiredObjects,
                          availableOutputTypes
                        );
                        const baseStyle: React.CSSProperties = {
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: 8,
                          fontSize: '0.875rem',
                          backgroundColor:
                            'var(--md-sys-color-surface-container-low)',
                        };
                        const hasCreatedType =
                          prompt.outputType?.trim() &&
                          availableOutputTypes.includes(prompt.outputType.trim());
                        const checkboxEl = (
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              marginRight: 8,
                              flexShrink: 0,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: hasCreatedType
                                ? 'var(--md-sys-color-primary)'
                                : 'transparent',
                              fontSize: '0.75rem',
                            }}
                            aria-hidden
                          >
                            {hasCreatedType ? '✓' : '☐'}
                          </span>
                        );
                        if (!available) {
                          const required = parseRequiredObjects(prompt.requiredObjects ?? null);
                          const availableSet = new Set(availableOutputTypes);
                          const missing = required.filter((t) => !availableSet.has(t));
                          return (
                            <div
                              key={prompt.id}
                              role="link"
                              aria-disabled="true"
                              tabIndex={-1}
                              onClick={(e) => e.preventDefault()}
                              onKeyDown={(e) => e.preventDefault()}
                              style={{
                                ...baseStyle,
                                color: 'var(--md-sys-color-on-surface-variant)',
                                opacity: 0.6,
                                cursor: 'not-allowed',
                              }}
                              title={`Requires ${missing.join(', ')}`}
                            >
                              {checkboxEl}
                              <span>{prompt.name}</span>
                            </div>
                          );
                        }
                        return (
                          <Link
                            key={prompt.id}
                            href={
                              parentObjectId != null
                                ? `/advisor/${prompt.id}?parent=${parentObjectId}`
                                : `/advisor/${prompt.id}`
                            }
                            onClick={() => setIsOpen(false)}
                            style={{
                              ...baseStyle,
                              textDecoration: 'none',
                              color: 'var(--md-sys-color-primary)',
                            }}
                          >
                            {checkboxEl}
                            <span>{prompt.name}</span>
                            <span
                              aria-hidden="true"
                              style={{
                                fontSize: '1rem',
                                color: 'var(--md-sys-color-on-surface-variant)',
                              }}
                            >
                              ↗
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {categories.length === 0 && (
                <p
                  style={{
                    fontSize: '0.875rem',
                    color: 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  No categories or advisor prompts available yet.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

