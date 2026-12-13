import type { MetadataRoute } from "next";

// Installed on a phone, the app shows a neutral name and icon, so a glance at the home screen does not give it away.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Diary",
    short_name: "Diary",
    start_url: "/",
    display: "standalone",
    background_color: "#fff7ed",
    theme_color: "#57534e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
