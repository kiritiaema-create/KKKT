import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Toaster } from "sonner";
import MetaUpdater from "@/components/MetaUpdater";
import { useEffect } from "react";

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
    <>
      <MetaUpdater />
      <Component {...pageProps} />
      <Toaster theme="dark" position="bottom-right" />
    </>
  );
}
