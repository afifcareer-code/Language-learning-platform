import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Language Learning Platform",
  description:
    "An adaptive language learning platform focused on mastery, active recall, progressive practice, and spaced review.",
  openGraph: {
    title: "Language Learning Platform",
    description:
      "An adaptive language learning platform focused on mastery, active recall, progressive practice, and spaced review.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
