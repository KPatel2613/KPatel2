import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ChemFlow Lite",
  description: "Production, inventory, COA, dispatch and automation platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
