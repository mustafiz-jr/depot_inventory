import React, { useState, useEffect } from "react";
import { Bell } from "lucide-react";

const NotificationButton = () => {
    const [time, setTime] = useState("");

    useEffect(() => {
        const updateTime = () => {
            const bdTime = new Date().toLocaleTimeString("en-US", {
                timeZone: "Asia/Dhaka",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true
            });

            setTime(bdTime);
        };

        updateTime(); // initial call
        const interval = setInterval(updateTime, 1000);

        return () => clearInterval(interval);
    }, []);

    return (
        <button className="p-2 flex items-center gap-2">

            {/* Real Time Clock */}
            <span className="text-sm font-medium">
                {time}
            </span>

        </button>
    );
};

export default NotificationButton;