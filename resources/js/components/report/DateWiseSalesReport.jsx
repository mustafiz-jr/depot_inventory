import React, { useState } from "react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";

const DateWiseSalesReport = ({ selectedDepot }) => {
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(false);

    const generateReport = () => {
        if (!startDate || !endDate) {
            SweetAlert.error("Incomplete", "Please select start date and end date.");
            return;
        }
        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const url = `/api/date-wise-sales-report?start_date=${startDate}&end_date=${endDate}${depotParam}`;
        window.open(url, "_blank");
    };

    return (
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle">Date Wise Sales Report</h2>
                <button onClick={generateReport} className="btn btn-primary">View Report</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <Input label="Start Date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div>
                    <Input label="End Date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
            </div>
        </div>
    );
};

export default DateWiseSalesReport;