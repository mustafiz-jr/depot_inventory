import React, { memo, useState, useEffect } from 'react';
import { ArrowRight, DollarSignIcon, Lock } from "lucide-react";
import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';
import { openPdfInNewTab } from '../../utils/openPdf';
import axios from 'axios';
import { useLanguage } from '../../context/LanguageContext';

const MonthlyYearlyProfit = ({ externalDepot = undefined, requirePassword = false }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const [depots, setDepots] = useState([]);
    const [internalDepot, setInternalDepot] = useState('');
    const userRole = localStorage.getItem('user_role') || 'admin';
    const authDepotId = localStorage.getItem('depot_id') || '';
    const selectedDepot = userRole !== 'super-admin'
        ? authDepotId
        : (externalDepot !== undefined ? (externalDepot || '') : internalDepot);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [viewMode, setViewMode] = useState('invoice');
    const [verifying, setVerifying] = useState(false);

    useEffect(() => {
        if (userRole === 'super-admin' && externalDepot === undefined) {
            axios.get('/api/depot-list')
                .then((res) => setDepots(res.data || []))
                .catch((err) => {
                    console.error("Error fetching depots:", err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [userRole, externalDepot]);

    const verifyPassword = async () => {
        const password = await SweetAlert.passwordPrompt(
            isBn ? "পাসওয়ার্ড যাচাই" : "Protected Report",
            isBn
                ? "মাসিক/বার্ষিক লাভের রিপোর্ট দেখতে পাসওয়ার্ড দিন।"
                : "Enter your account password to view the profit report."
        );
        if (password === undefined) return false;
        setVerifying(true);
        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data?.success) return true;
            SweetAlert.toast(res.data?.message || (isBn ? "পাসওয়ার্ড মেলেনি!" : "Password mismatched!"), "error");
            return false;
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || (isBn ? "পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।" : "Password verification failed."), "error");
            return false;
        } finally {
            setVerifying(false);
        }
    };

    const handleGenerateReport = async (e) => {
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
        if (requirePassword) {
            const ok = await verifyPassword();
            if (!ok) return;
        }
        const params = new URLSearchParams({
            start_date: startDate,
            end_date: endDate,
            view_mode: viewMode,
            lang: isBn ? 'bn' : 'en',
            ...(selectedDepot && { depot_id: selectedDepot })
        });
        openPdfInNewTab(`/api/monthly-yearly-profit-report?${params.toString()}`, { isBn, title: 'monthly-yearly-profit-report' });
    };

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    return (
        <form onSubmit={handleGenerateReport} className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--neu-bevel)] flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-2">
                    <DollarSignIcon size={15} className="text-[var(--primary)]" />
                    {t('monthly_yearly_profit', 'Monthly/Yearly Profit')}
                </h2>
                {requirePassword && (
                    <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                        style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning)", boxShadow: "var(--neu-shadow-xs)" }}
                    >
                        <Lock size={11} /> {isBn ? "সুরক্ষিত" : "Protected"}
                    </span>
                )}
            </div>

            <div className="p-3.5 space-y-3">
                {userRole === 'super-admin' && externalDepot === undefined && depots.length > 0 && (
                    <div>
                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                            {t('select_depot', 'Select Depot')}
                        </label>
                        <select
                            className="w-full h-10 px-3 rounded-xl text-[var(--text-primary)] text-sm focus:outline-none"
                            value={selectedDepot}
                            onChange={(e) => setInternalDepot(e.target.value)}
                        >
                            <option value="">{isBn ? '-- ডিপো নির্বাচন করুন --' : '-- Select Depot --'}</option>
                            {depotOptions.map((opt) => (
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
                        className="w-full h-10 px-3 rounded-xl text-[var(--text-primary)] text-sm focus:outline-none"
                        value={viewMode}
                        onChange={(e) => setViewMode(e.target.value)}
                    >
                        <option value="invoice">{isBn ? 'চালানভিত্তিক লাভ (দ্রুত ও সহজ)' : 'Invoice-wise Profit (Fast & Simple)'}</option>
                        <option value="product">{isBn ? 'পণ্যভিত্তিক লাভ (সারাংশ)' : 'Product-wise Profit (Summary)'}</option>
                    </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label={t('start_date', 'Start Date')} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                    <Input label={t('end_date', 'End Date')} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                </div>

                <p className="text-[11px] text-[var(--text-muted)]">
                    {isBn
                        ? '* মাসিক বা বার্ষিক লাভ রিপোর্টের জন্য তারিখের সীমা নির্ধারণ করুন।'
                        : '* Select date range for monthly or yearly profit report.'}
                </p>
            </div>

            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-t border-[var(--neu-bevel)] flex justify-end">
                <button
                    type="submit"
                    disabled={verifying}
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                    {verifying ? (isBn ? "যাচাই হচ্ছে..." : "Verifying...") : t('view_report', 'View Report')}
                    <ArrowRight size={14} />
                </button>
            </div>
        </form>
    );
};

export default memo(MonthlyYearlyProfit);
