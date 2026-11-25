import type { Metadata, Viewport } from "next";
import { Geist, Montserrat } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "800"] });
const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Cosmos Cannabis Cure",
  description: "Lab-tested sativa leaf gummies for rest, balance and focus. Made in Bangalore, under licence. For adults 18+.",
};

export const viewport: Viewport = { themeColor: "#050816" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${montserrat.variable} ${geist.variable}`}>
      <body>{children}</body>
    </html>
  );
}
