"use client";

import { useEffect } from "react";
import { listenForInstallPrompt, registerServiceWorker } from "@/lib/client/pwa";

export function PwaRegister() {
  useEffect(() => {
    listenForInstallPrompt();
    registerServiceWorker();
  }, []);
  return null;
}
