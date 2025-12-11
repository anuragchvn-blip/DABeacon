import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DABeacon Live",
  description: "Real-time Ethereum L1 Monitor",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-black text-white min-h-screen">
        {children}
      </body>
    </html>
  );
}
