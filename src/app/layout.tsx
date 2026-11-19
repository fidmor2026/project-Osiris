import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Osiris — AI Studio",
  description: "Bygg webbplatser, spel och illustrationer med Osiris AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sv" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
