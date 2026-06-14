import React, { memo, useState, useEffect } from 'react';
import { ArrowRight, DollarSignIcon } from "lucide-react";
import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';
import axios from 'axios';

const MonthlyYearlyProfit = () => {
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const userRole = localStorage.getItem('user_role') || 'admin';

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depot-list')
                .then(res => setDepots(res.data))
                .catch(err => {
                    console.error("Error fetching depots:", err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [userRole]);

    const handleGenerateReport = (e) => {
        e.preventDefault();
        if (!startDate || !endDate) {
            SweetAlert.error('Error', 'Please select both start and end dates.');
            return;
        }
        const params = new URLSearchParams({
            start_date: startDate,
            end_date: endDate,
            ...(selectedDepot && { depot_id: selectedDepot })
        });
        window.open(`/api/monthly-yearly-profit-report?${params.toString()}`, '_blank');
    };

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    return (
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle flex items-center gap-2">
                    <DollarSignIcon size={18} className="text-[var(--primary)]" />
                    Monthly/Yearly Profit
                </h2>
            </div>
            <form onSubmit={handleGenerateReport}>
                {userRole === 'super-admin' && depots.length > 0 && (
                    <div className="mb-3">
                        <label className="block text-sm font-medium mb-1">Select Depot</label>
                        <select
                            className="w-full border border-[var(--border)] rounded px-3 py-2"
                            value={selectedDepot}
                            onChange={(e) => setSelectedDepot(e.target.value)}
                        >
                            <option value="">All Depots</option>
                            {depotOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                )}
                <div className="mb-3">
                    <label className="form-label">Start Date</label>
                    <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                    />
                </div>
                <div className="mb-3">
                    <label className="form-label">End Date</label>
                    <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                    />
                </div>
                <button type="submit"
                    className="btn btn-primary flex items-center w-full justify-center"
                >
                    View Report
                    <ArrowRight className="ml-2" size={16} />
                </button>
            </form>
            <p className="text-xs text-gray-500 mt-2">
                * Select date range for monthly or yearly profit report.
            </p>
        </div >
    );
};

export default memo(MonthlyYearlyProfit);