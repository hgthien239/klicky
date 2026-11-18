import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#2A2121", muted: "#6E5D5D", cream: "#FFFBF1", sand: "#FFF2D0", coral: "#E36A6A", blush: "#FFB2B2" }, fontFamily: { sans: ["Nunito Sans", "ui-sans-serif", "system-ui"] } } },
  plugins: []
};
export default config;
