import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

import { Metadata, Viewport } from "next";
import Wrapper from "@/components/wrapper/wrapper";
import { AppFrame } from "@/components/nav/AppFrame";
import { Toasts } from "@/components/shared/Toasts";
import { beforeFirstPaint } from "@/utils/startingLocale";

const font = Bricolage_Grotesque({ subsets: ["latin"] });

// Titles are in AppFrame, or in pages it has no tab for, because they follow the chosen language.
export const metadata: Metadata = {
  description: "Record your blood pressure, weight and temperature, and follow them over time.",
};

// Up to the edges of the screen, which makes phones tell how much room their corners and home bar need.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: beforeFirstPaint }} />
      </head>
      <body className={`${font.className} antialiased`}>
        <Wrapper>
          <AppFrame>{children}</AppFrame>
          <Toasts />
        </Wrapper>
      </body>
    </html>
  );
}
