import { connection } from "next/server";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { deploymentOrigin } from "@/server/security/environment";
import "@/styles/globals.css";

export const metadata = {
  title: { default: "DIMIN — AI model explorer", template: "%s · DIMIN" },
  description:
    "A field guide to AI model provenance. Understand publishers, model releases and file integrity.",
  icons: { icon: { url: "/brand/favicon.png", type: "image/png", sizes: "180x180" } },
  metadataBase: deploymentOrigin(),
  robots: { index: false, follow: true },
};

/** @param {{children: React.ReactNode}} props */
export default async function RootLayout({ children }) {
  // Generate a fresh script nonce even for otherwise static documents.
  await connection();
  return (
    <html
      data-scroll-behavior="smooth"
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main" className="rail flex-1" tabIndex={-1}>
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
