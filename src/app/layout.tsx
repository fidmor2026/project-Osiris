import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Forma — AI Studio",
  description: "Skapa och förhandsgranska webbplatser med AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sv" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
