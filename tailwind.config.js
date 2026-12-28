const tone = name => `rgb(var(--${name}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cream: tone("cream"), surface: tone("surface"), "surface-sunken": tone("sunken"),
        coffee: Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map(n => [n, tone("coffee-"+n)])),
        ink: tone("ink"), "ink-muted": tone("muted"), "ink-subtle": tone("subtle"),
        border: { DEFAULT: tone("line"), strong: tone("strong") },
        caramel: { 400: "#cc984e", 500: "#c77341", 600: "#95612d" },
        success: tone("success"), "success-bg": tone("success-bg"),
        danger: tone("danger"), "danger-bg": tone("danger-bg"),
        warning: tone("warning"), "warning-bg": tone("warning-bg"),
        info: tone("info"), "info-bg": tone("info-bg"),
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      borderRadius: { sm: "4px", DEFAULT: "11px", md: "14px", lg: "16px" },
      boxShadow: { subtle: "0 1px 2px rgba(44, 29, 18, 0.06), 0 1px 1px rgba(44, 29, 18, 0.04)", elevated: "0 4px 12px rgba(44, 29, 18, 0.12)" },
      spacing: { 18: "4.5rem" },
    },
  },
  plugins: [],
};
