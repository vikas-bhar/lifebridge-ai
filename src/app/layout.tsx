import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LIFEBridge AI — From Crisis to Action",
  description:
    "Multimodal crisis triage with structured action plans and verified India emergency resources. Decision-support prototype — call 112 in immediate danger.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
