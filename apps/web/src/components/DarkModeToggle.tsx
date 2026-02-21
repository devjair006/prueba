import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "project_control_theme";

export function DarkModeToggle() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem(THEME_STORAGE_KEY) === "dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  }, [isDark]);

  return (
    <button className="button ghost" onClick={() => setIsDark((prev) => !prev)} type="button">
      {isDark ? "Light" : "Dark"}
    </button>
  );
}
