import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";

import { Analytics } from "@vercel/analytics/next";
import { Providers } from "@/components/providers";
import { APP_NAME, APP_TAGLINE, APP_TITLE, siteUrl } from "@/lib/config";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const DESCRIPTION = `${APP_TAGLINE} Build full React apps from a prompt, with any AI model.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: APP_TITLE, template: `%s · ${APP_NAME}` },
  description: DESCRIPTION,
  applicationName: APP_TITLE,
  openGraph: { type: "website", siteName: APP_TITLE, title: APP_TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: APP_TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
