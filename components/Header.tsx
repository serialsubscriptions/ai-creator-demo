"use client";

import { useState } from "react";
import Link from "next/link";
import HeaderNav from "./HeaderNav";

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header
      style={{
        position: "relative",
        backgroundColor: "var(--md-sys-color-surface-container-high)",
        color: "var(--md-sys-color-on-surface)",
        boxShadow: "var(--md-sys-elevation-1)",
        padding: "0 16px",
        minHeight: "64px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Link
        href="/"
        style={{
          fontFamily: "var(--md-ref-typeface-brand)",
          fontSize: "1.25rem",
          fontWeight: 500,
          color: "var(--md-sys-color-on-surface)",
          textDecoration: "none",
        }}
      >
        AI Creator
      </Link>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Toggle navigation"
        style={{
          display: "none",
          background: "none",
          border: "none",
          color: "var(--md-sys-color-on-surface)",
          cursor: "pointer",
          padding: 8,
        }}
      >
        ☰
      </button>
      <HeaderNav open={open} />
    </header>
  );
}
