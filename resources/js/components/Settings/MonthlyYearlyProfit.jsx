import React, { memo, useState, useEffect } from 'react';
import { ArrowRight, DollarSignIcon } from "lucide-react";
import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';
import axios from 'axios';
import { useLanguage } from '../../context/LanguageContext';

const MonthlyYearlyProfit = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [viewMode, setViewMode] = useState('invoice');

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
        if (userRole === 'super-admin' && !selectedDepot) {
            SweetAlert.warning(
                isBn ? 'ডিপো নির্বাচন করুন' : 'Select Depot',
                isBn ? 'রিপোর্ট দেখার আগে একটি ডিপো নির্বাচন করুন।' : 'Please select a depot before viewing the report.'
            );
            return;
        }
        if (!startDate || !endDate) {
            SweetAlert.warning(
                isBn ? 'তারিখ নির্বাচন করুন' : 'Select Dates',
                isBn ? 'শুরু ও শেষের তারিখ নির্বাচন করুন।' : 'Please select both start and end dates.'
            );
            return;
        }
        const params = new URLSearchParams({
            start_date: startDate,
            end_date: endDate,
            view_mode: viewMode,
            lang: isBn ? 'bn' : 'en',
            ...(selectedDepot && { depot_id: selectedDepot })
        });
        window.open(`/api/monthly-yearly-profit-report?${params.toString()}`, '_blank');
    };

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    return (
        <div className="p-1">
            <div className="flex justify-between items-center mb-3">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <DollarSignIcon size={16} className="text-[var(--primary)]" />
                    {t('monthly_yearly_profit', 'Monthly/Yearly Profit')}
                </h2>
            </div>
            <form onSubmit={handleGenerateReport} className="space-y-3">
                {userRole === 'super-admin' && depots.length > 0 && (
                    <div>
                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                            {t('select_depot', 'Select Depot')}
                        </label>
                        <select
                            className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                            value={selectedDepot}
                            onChange={(e) => setSelectedDepot(e.target.value)}
                        >
                            <option value="">{isBn ? '-- ডিপো নির্বাচন করুন --' : '-- Select Depot --'}</option>
                            {depotOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                )}
                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {isBn ? 'রিপোর্টের ধরন' : 'View By'}
                    </label>
                    <select
                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                        value={viewMode}
                        onChange={(e) => setViewMode(e.target.value)}
                    >
                        <option value="invoice">{isBn ? 'চালানভিত্তিক লাভ (দ্রুত ও সহজ)' : 'Invoice-wise Profit (Fast & Simple)'}</option>
                        <option value="product">{isBn ? 'পণ্যভিত্তিক লাভ (সারাংশ)' : 'Product-wise Profit (Summary)'}</option>
                    </select>
                </div>
                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t('start_date', 'Start Date')}
                    </label>
                    <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                    />
                </div>
                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t('end_date', 'End Date')}
                    </label>
                    <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                    />
                </div>
                <button
                    type="submit"
                    className="w-full h-9 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-none"
                >
                    {t('view_report', 'View Report')}
                    <ArrowRight size={15} />
                </button>
            </form>
            <p className="text-xs text-[var(--text-muted)] mt-2.5">
                {isBn
                    ? '* মাসিক বা বার্ষিক লাভ রিপোর্টের জন্য তারিখের সীমা নির্ধারণ করুন।'
                    : '* Select date range for monthly or yearly profit report.'}
            </p>
        </div>
    );
};

export default memo(MonthlyYearlyProfit);