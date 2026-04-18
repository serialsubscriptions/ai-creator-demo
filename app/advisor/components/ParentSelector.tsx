"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { listObjectsByOutputType } from "@/lib/api/objects";
import styles from "./AdvisorChat.module.css";

type ParentSelectorProps = {
  promptId: string;
  outputParentType: string;
};

export function ParentSelector({
  promptId,
  outputParentType,
}: ParentSelectorProps) {
  const router = useRouter();
  const [objects, setObjects] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const list = await listObjectsByOutputType(outputParentType);
        if (!cancelled) setObjects(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load parent options");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [outputParentType]);

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedId(value);
    if (value) {
      router.push(`/advisor/${promptId}?parent=${value}`);
    }
  };

  if (loading) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>Select parent</h1>
          <div className={styles["chat__loading"]}>Loading parent options…</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>Select parent</h1>
          <div className={styles["chat__error"]}>
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (objects.length === 0) {
    return (
      <div className={styles.chat}>
        <div className={styles["chat__container"]}>
          <h1 className={styles["chat__title"]}>Select parent</h1>
          <div className={styles["chat__error"]}>
            <p>No parent objects of type &quot;{outputParentType}&quot; found.</p>
          </div>
        </div>
      </div>
    );
  }

  const selectStyle: React.CSSProperties = {
    padding: "12px 16px",
    fontSize: "0.875rem",
    fontFamily: "var(--md-ref-typeface-plain)",
    border: "1px solid var(--md-sys-color-outline)",
    borderRadius: 8,
    backgroundColor: "var(--md-sys-color-surface)",
    color: "var(--md-sys-color-on-surface)",
    width: "100%",
    maxWidth: 400,
  };

  return (
    <div className={styles.chat}>
      <div className={styles["chat__container"]}>
        <h1 className={styles["chat__title"]}>Select parent</h1>
        <p
          style={{
            fontSize: "0.875rem",
            color: "var(--md-sys-color-on-surface-variant)",
            margin: "0 0 12px 0",
          }}
        >
          This advisor requires a parent object of type &quot;{outputParentType}&quot;.
        </p>
        <select
          value={selectedId}
          onChange={handleSelect}
          style={selectStyle}
          aria-label="Select parent object"
        >
          <option value="">— Select parent —</option>
          {objects.map((obj) => (
            <option key={obj.id} value={obj.id}>
              {obj.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
