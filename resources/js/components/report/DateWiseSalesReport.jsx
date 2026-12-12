import React, { useState } from "react";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";

const DateWiseSalesReport = ({ selectedDepot }) => {
    const [reportType, setReportType] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const reportOptions = [
        { value: "product_wise", label: "Product Wise" },
        { value: "invoice_wise", label: "Invoice Wise" },
    ];

    const generateReport = () => {
        if (!reportType) {
            SweetAlert.error("Incomplete", "Please select a report type.");
            return;
        }
        if (!startDate || !endDate) {
            SweetAlert.error("Incomplete", "Please select start date and end date.");
            return;
        }
        if (endDate < startDate) {
            SweetAlert.error("Invalid Date", "End date must be on or after start date.");
            return;
        }

        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const endpoint =
            reportType === "invoice_wise"
                ? "/api/date-invoice-wise-sales-report"
                : "/api/date-wise-product-sales-report";

        const url = `${endpoint}?start_date=${startDate}&end_date=${endDate}${depotParam}`;
        window.open(url, "_blank");
    };

    return (
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle">Date Wise Sales Report</h2>
                <button onClick={generateReport} className="btn btn-primary">View Report</button>
            </div>
            <div className="mb-4">
                <label className="form-label">Report Type</label>
                <select
                    className="w-full p-2 border border-[var(--border)] text-sm rounded-md focus:outline-none focus:ring-1 focus:ring-[#567C8D]"
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                >
                    <option value="">--- Choose Report ---</option>
                    {reportOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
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