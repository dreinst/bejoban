import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BejoStock",
  description: "Kasir dan inventaris multi-cabang untuk Bejo Ban",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-page text-fg">{children}</body>
    </html>
  );
}
