import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { loadAvatarConfig } from "./avatar";
import { abcRepro, abcReproMono } from "./fonts/fonts";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export function generateMetadata(): Metadata {
  try {
    const config = loadAvatarConfig();
    return {
      title: config.pageTitle,
      description: config.pageSubtitle || config.pageTitle,
    };
  } catch {
    return {
      title: "Configuration Error",
      description: "Could not load avatar configuration.",
    };
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${abcReproMono.variable} ${abcRepro.variable}`}>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
