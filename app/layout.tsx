import type { Metadata } from "next";
import Header from "../components/Header";
import Footer from "../components/Footer";
import MaterialWebInit from "../components/MaterialWebInit";
import "./m3-theme.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Creator",
  description: "AI Creator application",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <MaterialWebInit />
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
