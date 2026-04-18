"use client";

import Link from "next/link";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import styles from "./CreateTargetAudienceButton.module.css";

interface CreateTargetAudienceButtonProps {
  brandId: number;
}

export function CreateTargetAudienceButton({ brandId }: CreateTargetAudienceButtonProps) {
  const isSubscriptionActive = useSubscriptionStatus();
  const isDisabled = isSubscriptionActive === false;

  return (
    <div className={styles["create-target-audience-button"]}>
      {isDisabled ? (
        <button
          disabled
          className={`${styles["create-target-audience-button__button"]} ${styles["create-target-audience-button__button--disabled"]}`}
          title="Subscription is not active"
        >
          + Create Target Audience
        </button>
      ) : (
        <Link
          href={`/brand/${brandId}/target/create`}
          className={styles["create-target-audience-button__link"]}
        >
          + Create Target Audience
        </Link>
      )}
    </div>
  );
}

