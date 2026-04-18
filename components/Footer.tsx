export default function Footer() {
  return (
    <footer
      style={{
        backgroundColor: "var(--md-sys-color-surface-container)",
        color: "var(--md-sys-color-on-surface-variant)",
        boxShadow: "0 -1px 2px rgba(0, 0, 0, 0.3), 0 -1px 3px 1px rgba(0, 0, 0, 0.15)",
        padding: "16px 24px",
        textAlign: "center",
        fontFamily: "var(--md-ref-typeface-plain)",
        fontSize: "0.875rem",
      }}
    >
      <p style={{ margin: 0 }}>
        © {new Date().getFullYear()} AI Creator. All rights reserved.
      </p>
    </footer>
  );
}
