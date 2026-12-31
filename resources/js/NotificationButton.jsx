import React, { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { useLanguage } from "./context/LanguageContext";

const NotificationButton = () => {
    const { t } = useLanguage();
    const [time, setTime] = useState("");

    useEffect(() => {
        const updateTime = () => {
            const bdTime = new Date().toLocaleTimeString("en-US", {
                timeZone: "Asia/Dhaka",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
            });
            setTime(bdTime);
        };

        updateTime();
        const interval = setInterval(updateTime, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div
            className="neu-clock-pill dr-badge-pop inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[var(--text-primary)] select-none max-w-full"
            title={t("bst_tooltip", "Bangladesh Standard Time (GMT+6)")}
        >
            <span className="neu-clock-icon inline-flex items-center justify-center w-5 h-5 rounded-md shrink-0">
                <Clock size={12} className="text-[var(--primary)]" strokeWidth={2.2} />
            </span>
            <span className="text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap tracking-wide">
                {time}
            </span>
        </div>
    );
};

export default NotificationButton;
