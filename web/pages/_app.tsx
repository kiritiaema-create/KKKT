import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Toaster } from "sonner";
import MetaUpdater from "@/components/MetaUpdater";
import { useEffect } from "react";
import { ThemeProvider } from "next-themes";
import { AudioPlayerProvider } from "@/components/wave/AudioPlayerProvider";

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Could not register the offline app cache.", error);
      });
    }
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AudioPlayerProvider>
        <MetaUpdater />
        <Component {...pageProps} />
        <Toaster theme="system" position="bottom-right" />
      </AudioPlayerProvider>
    </ThemeProvider>
  );
}
