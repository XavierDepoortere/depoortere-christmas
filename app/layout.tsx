import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import NoPinchZoom from "./components/NoPinchZoom";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Depoortere's Christmas 2026",
  icons: {
    icon: "/favicon-christmas.png",
    apple: "/favicon-christmas.png",
  },
};

// pas de zoom à deux doigts (voir NoPinchZoom : la loupe du jeu sert à voir les détails)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="bg-slate-950">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <NoPinchZoom />
        {children}
      </body>
    </html>
  );
}
