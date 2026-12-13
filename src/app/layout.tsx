import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import PwaInstall from "@/components/PwaInstall";

export const metadata: Metadata = {
  title: "LIFEBridge AI — From Crisis to Action",
  description:
    "Multimodal crisis triage with structured action plans and verified India emergency resources. Decision-support prototype — call 112 in immediate danger.",
  applicationName: "LIFEBridge AI",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        <PwaRegister />
        <PwaInstall />
      </body>
    </html>
  );
}
