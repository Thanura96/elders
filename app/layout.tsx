import type { Metadata } from "next";
import "./globals.css";
import { auth } from "@/lib/auth";
import AppNavbar from "@/components/AppNavbar";
import { ToastProvider } from "@/components/ui/toast";
import { SessionProvider } from "next-auth/react";

export const metadata: Metadata = {
  title: "Connected — Shared interests, real-world meetings",
  description:
    "Connecting people through shared interests and meaningful real-world connections. Discover people, arrange meetings, and meet in person.",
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
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
        <SessionProvider session={session}>
          <ToastProvider>
            <AppNavbar user={session?.user} />
            <div className="flex-1 flex flex-col">
              {children}
            </div>
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
