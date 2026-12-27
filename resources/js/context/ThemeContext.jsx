import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "torvexpos_theme";
const OVERRIDE_KEY = "torvexpos_theme_override";

const getCurrentPeriod = () => {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? "day" : "night";
};

const getTimeBasedTheme = () => (getCurrentPeriod() === "day" ? "light" : "dark");

const resolveInitialTheme = () => {
    const currentPeriod = getCurrentPeriod();
    try {
        const raw = localStorage.getItem(OVERRIDE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (
                parsed &&
                parsed.period === currentPeriod &&
                (parsed.theme === "dark" || parsed.theme === "light")
            ) {
                return parsed.theme;
            }
        }
    } catch (_) {
        /* ignore */
    }
    return getTimeBasedTheme();
};

const ThemeContext = createContext({
    theme: "light",
    isDark: false,
    toggleTheme: () => {},
    setTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
    const [theme, setThemeState] = useState(resolveInitialTheme);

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

    // Auto-switch theme when local time crosses 6:00 AM or 6:00 PM
    useEffect(() => {
        let lastPeriod = getCurrentPeriod();
        const timer = setInterval(() => {
            const currentPeriod = getCurrentPeriod();
            if (currentPeriod !== lastPeriod) {
                lastPeriod = currentPeriod;
                try {
                    localStorage.removeItem(OVERRIDE_KEY);
                } catch (_) {
                    /* ignore */
                }
                setThemeState(currentPeriod === "day" ? "light" : "dark");
            }
        }, 60 * 1000);
        return () => clearInterval(timer);
    }, []);

    const setTheme = useCallback((nextTheme) => {
        const resolved = nextTheme === "dark" ? "dark" : "light";
        try {
            localStorage.setItem(
                OVERRIDE_KEY,
                JSON.stringify({ theme: resolved, period: getCurrentPeriod() })
            );
        } catch (_) {
            /* ignore */
        }
        setThemeState(resolved);
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => {
            const next = prev === "dark" ? "light" : "dark";
            try {
                localStorage.setItem(
                    OVERRIDE_KEY,
                    JSON.stringify({ theme: next, period: getCurrentPeriod() })
                );
            } catch (_) {
                /* ignore */
            }
            return next;
        });
    }, []);

    return (
        <ThemeContext.Provider
            value={{ theme, isDark: theme === "dark", toggleTheme, setTheme }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);
