import Link from "next/link";
import "./globals.css";

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 24,
          fontFamily: "var(--md-ref-typeface-plain)",
          backgroundColor: "var(--md-sys-color-surface)",
          color: "var(--md-sys-color-on-surface)",
        }}
      >
        <h1>404 - Page Not Found</h1>
        <p>The requested page could not be found.</p>
        <Link href="/">Return home</Link>
      </body>
    </html>
  );
}
