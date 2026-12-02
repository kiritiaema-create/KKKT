"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    setInstalled(
      standaloneQuery.matches ||
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    );

    const onBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as InstallPromptEvent;
      if (typeof promptEvent.prompt !== "function") return;
      event.preventDefault();
      setInstallPrompt(promptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!installPrompt || installed) return null;

  const install = async () => {
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setInstalled(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `Could not start app installation: ${error.message}`
          : "Could not start app installation.",
      );
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={install}
      className="min-h-11 px-3"
    >
      <Download className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline">Install</span>
      <span className="sr-only sm:hidden">Install app</span>
    </Button>
  );
}
