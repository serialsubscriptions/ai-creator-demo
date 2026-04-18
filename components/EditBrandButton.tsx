"use client";

import Link from "next/link";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import styles from "./EditBrandButton.module.css";

interface EditBrandButtonProps {
  brandId: number;
}

export function EditBrandButton({ brandId }: EditBrandButtonProps) {
  const isSubscriptionActive = useSubscriptionStatus();
  const isDisabled = isSubscriptionActive === false;

    return (
    <div className={styles["edit-brand-button"]}>
      {isDisabled ? (
      <button
        disabled
          className={`${styles["edit-brand-button__button"]} ${styles["edit-brand-button__button--disabled"]}`}
        title="Subscription is not active"
      >
        Edit Brand
      </button>
      ) : (
    <Link
      href={`/brand/${brandId}/edit`}
          className={styles["edit-brand-button__link"]}
    >
      Edit Brand
    </Link>
      )}
    </div>
  );
}

