"use client";

import Link from "next/link";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import styles from "./EditBrandLinkButton.module.css";

interface EditBrandLinkButtonProps {
  brandId: number;
}

export function EditBrandLinkButton({ brandId }: EditBrandLinkButtonProps) {
  const isSubscriptionActive = useSubscriptionStatus();
  const isDisabled = isSubscriptionActive === false;

    return (
    <div className={styles["edit-brand-links-button"]}>
      {isDisabled ? (
      <button
        disabled
          className={`${styles["edit-brand-links-button__button"]} ${styles["edit-brand-links-button__button--disabled"]}`}
        title="Subscription is not active"
      >
        Edit
      </button>
      ) : (
    <Link
      href={`/brand/${brandId}/edit`}
          className={styles["edit-brand-links-button__link"]}
    >
      Edit
    </Link>
      )}
    </div>
  );
}

