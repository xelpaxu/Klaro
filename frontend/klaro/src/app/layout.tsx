import type { Metadata } from "next";
import { Geist, Geist_Mono, Hanken_Grotesk, Plus_Jakarta_Sans } from "next/font/google";
import ModeratorShortcut from "@/features/moderation/moderator-shortcut";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  title: "Klaro",
  description: "Make sense of suspicious messages, offers, and payment requests.",
};

const initializeTheme = `(() => {
  let saved;
  try { saved = localStorage.getItem("klaro-theme"); } catch {}
  document.documentElement.dataset.theme = saved === "light" || saved === "dark"
    ? saved
    : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${jakarta.variable} ${hanken.variable} h-full antialiased`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: initializeTheme }} /></head>
      <body className="min-h-full flex flex-col">
        <ModeratorShortcut />
        {children}
      </body>
    </html>
  );
}
