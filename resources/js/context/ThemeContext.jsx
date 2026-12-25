import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "torvexpos_theme";

const ThemeContext = createContext({
    theme: "light",
    isDark: false,
    toggleTheme: () => {},
    setTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
    const [theme, setThemeState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
        } catch (_) {
            return "light";
        }
    });

    useEffect(() => {
        const root = document.documentElement;
        if (theme === "dark") {
            root.setAttribute("data-theme", "dark");
        } else {
            root.removeAttribute("data-theme");
        }
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch (_) {
            /* ignore */
        }
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
    }, []);

    return (
        <ThemeContext.Provider
            value={{ theme, isDark: theme === "dark", toggleTheme, setTheme: setThemeState }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);
