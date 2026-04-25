import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.agaii.labyrinth",
  appName: "Labyrinth",
  webDir: "dist",
  server: {
    url: "https://yanlai.agaii.org/Labyrinth/",
    cleartext: false,
    androidScheme: "https",
    allowNavigation: ["yanlai.agaii.org", "*.agaii.org"],
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#e8f0e8",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: "#e8f0e8",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
      iosSpinnerStyle: "large",
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#6b8e6b",
    },
  },
};

export default config;
