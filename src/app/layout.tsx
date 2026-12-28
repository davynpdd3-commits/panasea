import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "lenis/dist/lenis.css";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Panasea Coffee",
  description: "Kasir dan pengelolaan Kedai Kopi Panasea.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: 'try{if(localStorage.getItem("panasea.theme")==="dark")document.documentElement.classList.add("dark")}catch{}' }} />
        {children}
      </body>
    </html>
  );
}
