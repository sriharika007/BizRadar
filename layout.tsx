import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/shared/motion-provider";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { site, siteUrl } from "@/lib/config";
import { anek } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${site.name}: look around before you sign`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name, locale: "en_IN" },
};

export const viewport: Viewport = { themeColor: "#EDF1ED", viewportFit: "cover" };

/** Opens the loading screen without waiting for the site's code, if that code is slow to arrive. The Loader cancels it when it takes over. */
const openEarly = `(function(){var l=document.getElementById("loader");if(!l)return;var c=navigator.connection||{},slow=/[23]g/.test(c.effectiveType)||c.saveData;window.bizOpen=setTimeout(function(){l.dataset.done=""},Math.max(0,(slow?3500:5500)-performance.now()))})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={anek.variable}>
      <body>
        <MotionProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </MotionProvider>
        <script dangerouslySetInnerHTML={{ __html: openEarly }} />
      </body>
    </html>
  );
}
