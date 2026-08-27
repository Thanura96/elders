import type { Metadata } from "next";
import "./globals.css";
import { auth } from "@/lib/auth";
import AppNavbar from "@/components/AppNavbar";
import AppFooter from "@/components/AppFooter";
import { ToastProvider } from "@/components/ui/toast";
import { SessionProvider } from "next-auth/react";

export const metadata: Metadata = {
  title: "Connected — Shared interests, real-world meetings",
  description:
    "Connected helps people build meaningful real-world connections through shared interests.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  
  return (
    <html
      lang="en"
      className="h-full antialiased font-sans"
    >
      <body className="min-h-full flex flex-col bg-[#f8f7f4] text-zinc-900">
        <SessionProvider session={session}>
          <ToastProvider>
            <AppNavbar user={session?.user} />
            <div className="flex-1 flex flex-col">
              {children}
            </div>
            <AppFooter />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
