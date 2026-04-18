"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { listObjectsByOutputType } from "@/lib/api/objects";
import { getObject } from "@/lib/api/objects";
import styles from "./AdvisorChat.module.css";

type ObjectRequirementsSelectorProps = {
  promptId: string;
  promptName: string;
  parentId: number | null;
  requiredTypes: string[];
  currentObjs: number[];
  nextIndex: number;
};

function buildAdvisorUrl(
  promptId: string,
  parentId: number | null,
  objs: number[]
): string {
  const base = `/advisor/${promptId}`;
  const params = new URLSearchParams();
  if (parentId != null) params.set("parent", String(parentId));
  if (objs.length > 0) params.set("objs", objs.join(","));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

const tagBaseStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "6px 12px",
  borderRadius: 8,
  fontSize: "0.8125rem",
  fontFamily: "var(--md-ref-typeface-plain)",
  cursor: "default",
};

const tagSelectedStyle: React.CSSProperties = {
  ...tagBaseStyle,
  backgroundColor: "var(--md-sys-color-primary-container)",
  color: "var(--md-sys-color-on-primary-container)",
};

const tagClickableStyle: React.CSSProperties = {
  ...tagBaseStyle,
  backgroundColor: "var(--md-sys-color-surface-container-high)",
  color: "var(--md-sys-color-on-surface-variant)",
  cursor: "pointer",
  border: "1px solid var(--md-sys-color-outline-variant)",
};

const tagClickableHoverStyle: React.CSSProperties = {
  ...tagClickableStyle,
  backgroundColor: "var(--md-sys-color-secondary-container)",
  color: "var(--md-sys-color-on-secondary-container)",
};

export function ObjectRequirementsSelector({
  promptId,
  promptName,
  parentId,
  requiredTypes,
  currentObjs,
  nextIndex,
}: ObjectRequirementsSelectorProps) {
  const router = useRouter();
  const currentType = requiredTypes[nextIndex]!;
  const [selectedTagNames, setSelectedTagNames] = useState<Map<number, string>>(new Map());
  const [availableObjects, setAvailableObjects] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [namesRes, list] = await Promise.all([
          Promise.all(
            currentObjs.map(async (id) => {
              try {
                const obj = await getObject(id);
                return { id, name: obj.name } as const;
              } catch {
                return { id, name: `#${id}` } as const;
              }
            })
          ),
          listObjectsByOutputType(currentType, {
            parentId: parentId ?? undefined,
          }),
        ]);
        if (!cancelled) {
          setSelectedTagNames(new Map(namesRes.map((n) => [n.id, n.name])));
          setAvailableObjects(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [currentObjs, currentType, parentId]);

  const handleSelect = (obj: { id: number; name: string }) => {
    const newObjs = [...currentObjs, obj.id];
    const url = buildAdvisorUrl(promptId, parentId, newObjs);
    router.push(url);
  };

  if (loading) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>{promptName}</h1>
          <div className={styles["chat__loading"]}>Loading…</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>{promptName}</h1>
          <div className={styles["chat__error"]}>
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.chat}>
      <div className={styles["chat__container"]}>
        <h1 className={styles["chat__title"]}>{promptName}</h1>

        {selectedTagNames.size > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div
              style={{
                fontSize: "0.75rem",
                fontWeight: 500,
                color: "var(--md-sys-color-on-surface-variant)",
                marginBottom: 8,
                letterSpacing: "0.05em",
              }}
            >
              Selected
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                padding: "12px 16px",
                border: "1px solid var(--md-sys-color-outline)",
                borderRadius: 8,
                backgroundColor: "var(--md-sys-color-surface)",
              }}
            >
              {currentObjs.map((id) => (
                <span key={id} style={tagSelectedStyle}>
                  {selectedTagNames.get(id) ?? `#${id}`}
                </span>
              ))}
            </div>
          </div>
        )}

        <h2
          style={{
            fontSize: "1rem",
            fontWeight: 500,
            color: "var(--md-sys-color-on-surface)",
            margin: "0 0 12px 0",
          }}
        >
          {currentType}
        </h2>
        <p
          style={{
            fontSize: "0.875rem",
            color: "var(--md-sys-color-on-surface-variant)",
            margin: "0 0 12px 0",
          }}
        >
          Select one object of type &quot;{currentType}&quot;:
        </p>
        {availableObjects.length === 0 ? (
          <div
            style={{
              padding: 16,
              backgroundColor: "var(--md-sys-color-surface-container-low)",
              borderRadius: 8,
              color: "var(--md-sys-color-on-surface-variant)",
              fontSize: "0.875rem",
            }}
          >
            No objects of type &quot;{currentType}&quot; found.
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            {availableObjects.map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => handleSelect(obj)}
                onMouseEnter={() => setHoveredId(obj.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={
                  hoveredId === obj.id ? tagClickableHoverStyle : tagClickableStyle
                }
              >
                {obj.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
