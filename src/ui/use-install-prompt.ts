import { useCallback, useEffect, useState } from "react";

/** Only Chromium has this event, so the DOM types do not have it. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

const isInstallPrompt = (event: Event): event is InstallPromptEvent =>
  "prompt" in event;

/** Opens the install dialog of Chrome, or `null` when the browser does not offer one. */
export const useInstallPrompt = (): (() => void) | null => {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(function listenForPrompt() {
    const onPrompt = (event: Event) => {
      if (!isInstallPrompt(event)) return;
      event.preventDefault();
      setPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = useCallback(() => {
    // The browser accepts one call for each event.
    setPrompt(null);
    prompt?.prompt().catch(console.error);
  }, [prompt]);

  return prompt && install;
};
