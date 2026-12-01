import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

if (!serverUrl) {
  throw new Error(
    "Set CAPACITOR_SERVER_URL to the deployed MetaWave Gospel URL before syncing Android.",
  );
}

const config: CapacitorConfig = {
  appId: "com.metawave.gospel",
  appName: "MetaWave Gospel",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
  },
};

export default config;
