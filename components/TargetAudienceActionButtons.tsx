"use client";

import Link from "next/link";
import { useSubscriptionStatus } from "@/lib/usage/useSubscriptionStatus";
import DeleteTargetAudienceButton from "./DeleteTargetAudienceButton";

interface TargetAudienceActionButtonsProps {
  brandId: number;
  targetAudienceId: number;
  targetAudienceName: string;
}

export function TargetAudienceActionButtons({
  brandId,
  targetAudienceId,
  targetAudienceName,
}: TargetAudienceActionButtonsProps) {
  const isSubscriptionActive = useSubscriptionStatus();
  const isDisabled = isSubscriptionActive === false;

  return (
    <div className="flex items-center gap-2">
      {isDisabled ? (
        <>
          <button
            disabled
            className="rounded px-2 py-1 text-xs font-medium bg-purple-600 text-white opacity-60 cursor-not-allowed"
            title="Subscription is not active"
          >
            Refine
          </button>
          <button
            disabled
            className="rounded px-2 py-1 text-xs font-medium bg-blue-600 text-white opacity-60 cursor-not-allowed"
            title="Subscription is not active"
          >
            Edit
          </button>
        </>
      ) : (
        <>
          <Link
            href={`/marketer/${brandId}/target/${targetAudienceId}`}
            className="rounded px-2 py-1 text-xs font-medium bg-purple-600 text-white hover:bg-purple-700"
          >
            Refine
          </Link>
          <Link
            href={`/brand/${brandId}/target/${targetAudienceId}/edit`}
            className="rounded px-2 py-1 text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Edit
          </Link>
        </>
      )}
      <DeleteTargetAudienceButton
        targetAudienceId={targetAudienceId}
        targetAudienceName={targetAudienceName}
      />
    </div>
  );
}

