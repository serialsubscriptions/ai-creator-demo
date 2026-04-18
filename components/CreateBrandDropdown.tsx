"use client";

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSubscriptionStatus } from '@/lib/usage/useSubscriptionStatus';
import styles from './CreateBrandDropdown.module.css';

export default function CreateBrandDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const isSubscriptionActive = useSubscriptionStatus();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className={styles["create-brand-dropdown"]} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isSubscriptionActive === false}
        className={`${styles["create-brand-dropdown__toggle"]} ${isSubscriptionActive === false ? styles["is-disabled"] : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        Create Brand
        <span aria-hidden="true">▾</span>
      </button>
      {isOpen && (
        <div className={styles["create-brand-dropdown__menu"]}>
          <div className={styles["create-brand-dropdown__menu-inner"]}>
            <Link
              href="/marketer"
              onClick={() => setIsOpen(false)}
              className={styles["create-brand-dropdown__item"]}
            >
              Guided
            </Link>
            <Link
              href="/brand/create"
              onClick={() => setIsOpen(false)}
              className={styles["create-brand-dropdown__item"]}
            >
              Manual
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

