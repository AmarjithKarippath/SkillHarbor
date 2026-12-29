// Renders scripts/og-image.html to public/og-image.png (1200x630) with headless Chrome.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
execFileSync(chrome, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
  "--window-size=1200,630", "--virtual-time-budget=5000",
  `--screenshot=${resolve("public/og-image.png")}`,
  `file://${resolve("scripts/og-image.html")}`,
], { stdio: "inherit" });
console.log("Wrote public/og-image.png");
