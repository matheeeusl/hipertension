import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

import { Metadata, Viewport } from "next";
import Wrapper from "@/components/wrapper/wrapper";
import { AppFrame } from "@/components/nav/AppFrame";
import { Toaster } from "sonner";
import { beforeFirstPaint } from "@/utils/startingLocale";

const TOAST_OFFSET = { bottom: "calc(6rem + env(safe-area-inset-bottom))" };

const font = Bricolage_Grotesque({ subsets: ["latin"] });

// The title is in AppFrame, because it follows the chosen language.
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
          {/* Above the Add bar. */}
          <Toaster richColors offset={TOAST_OFFSET} mobileOffset={TOAST_OFFSET} />
        </Wrapper>
      </body>
    </html>
  );
}
