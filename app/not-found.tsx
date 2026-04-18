import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        padding: 24,
        textAlign: "center",
        fontFamily: "var(--md-ref-typeface-plain)",
      }}
    >
      <h1>404 - Page Not Found</h1>
      <p>The requested page could not be found.</p>
      <Link href="/">Return home</Link>
    </div>
  );
}
