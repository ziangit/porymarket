import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Porymarket",
  description: "Personal Polymarket analytics — hot events, cache-first.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
