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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] select-none"
            title={t("bst_tooltip", "Bangladesh Standard Time (GMT+6)")}
        >
            <Clock size={14} className="text-[var(--primary)] shrink-0" strokeWidth={2} />
            <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                {time}
            </span>
        </div>
    );
};

export default NotificationButton;
