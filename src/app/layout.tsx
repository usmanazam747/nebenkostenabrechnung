import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Nebenkostenabrechnung: demo calculator",
  description: "Splits the yearly running costs of a German rental building between its tenants. Demo with invented data.",
  robots: { index: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={plex.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
