import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast-provider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vellum — Portal de Clientes para Portugal",
  description:
    "Portal de clientes open-source e auto-alojado para freelancers, consultores e agências em Portugal. Orçamentos com IVA PT, entregáveis, cofre de faturas AT e RGPD.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-PT"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas font-sans text-fg-primary">
        <a href="#main-content" className="skip-link">
          Saltar para o conteúdo principal
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
