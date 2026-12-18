import type {Metadata, Viewport} from "next";
import "./globals.css";
import "./theme.css";
import "./app-polish.css";
import "./calling.css";
import "./text-contrast-overrides.css";
import "./wcag-contrast.css";
import "./reference-social-gui.css";
import "./global-button-system.css";
import "./middle-content-button-sculpting.css";
import "./dark-liquid-glass.css";
import "./liquid-glass-theme.css";
import "./reference-layout.css";
import "./performance-mode.css";
import "./admin-accounts-page.css";
import "./global-control-sizing.css";
import "./light-mode-consistency.css";
import "./dropdown-menu-refinement.css";
import "./responsive-navigation-actions.css";
import "./auth-readability.css";
import "./legacy-webview-layout.css";
import "./content-button-system.css";
import "./smart-dormancy.css";

// Keep the static watermark above theme/performance backgrounds, then load the final
// narrowly scoped Appearance selector layer without touching the shared app shell.
import "./africa-watermark.css";
import "./appearance-control-polish.css";
// Final cascade owner for component-level layout contracts; keep this last.
import "./component-style-ownership.css";
import { NotificationSoundListener } from "@/components/notification-sound-listener";
import { DropdownMenuPlacement } from "@/components/dropdown-menu-placement";

const siteUrl = "https://tizibane-africa-next.onrender.com";
const previewImage = "/images/zfYl72ihl030o9SInNkzfy4-KiVQKN_NSxKvmFQPSJ_TsRvOTWXol0PwR-_i9ylJeocFChP4YecYSB8rj33c-3K7f8Z0MUJOfhDOS1AImcZOaZquQcuhHsjk56tioosY2XbBpKWUkKvAIGTI3NZcPHcvrDD588zSAZrotyamDJB9NUTqtNuOdiGMgZSIFdFi.jpg?v=2";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/images/tizibane-app-icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/images/tizibane-app-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/images/tizibane-app-icon-180.png", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "TIZIBANE", statusBarStyle: "black-translucent" },
  title: "TIZIBANE Africa — Connect. Belong. Grow.",
  description: "You're invited to TIZIBANE Africa, a community made for Zambia. Discover Zambian people, join local communities and build meaningful connections. Connect. Belong. Grow.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "TIZIBANE Africa",
    title: "You're invited to TIZIBANE Africa",
    description: "Join Zambia's community. Find your people, build your circle and stay connected. Connect. Belong. Grow.",
    images: [{url: previewImage, alt: "TIZIBANE Africa — You're invited to join the community"}],
  },
  twitter: {
    card: "summary_large_image",
    title: "You're invited to TIZIBANE Africa",
    description: "Join Zambia's community. Find your people, build your circle and stay connected.",
    images: [previewImage],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try { document.documentElement.dataset.theme = localStorage.getItem(\u0027tizibane-theme\u0027) === \u0027dark\u0027 ? \u0027dark\u0027 : \u0027light\u0027; if (localStorage.getItem(\u0027tizibane-performance-version\u0027) !== \u00272\u0027) { localStorage.setItem(\u0027tizibane-performance\u0027, \u0027full\u0027); localStorage.setItem(\u0027tizibane-performance-version\u0027, \u00272\u0027); } document.documentElement.dataset.performance = localStorage.getItem(\u0027tizibane-performance\u0027) === \u0027lite\u0027 ? \u0027lite\u0027 : \u0027full\u0027; } catch { document.documentElement.dataset.theme = \u0027light\u0027; document.documentElement.dataset.performance = \u0027full\u0027; }" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&family=Great+Vibes&family=Inter:wght@400;500;600;700;800&family=Lora:wght@700&family=Manrope:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>{children}<NotificationSoundListener /><DropdownMenuPlacement /></body>
    </html>
  );
}
