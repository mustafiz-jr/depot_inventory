import React, { useState } from 'react';
import axios from 'axios';
import { Settings as SettingsIcon, Lock, Unlock, ChevronDown, ChevronUp } from 'lucide-react';
import MonthlyYearlyProfit from './MonthlyYearlyProfit';
import DepotSettings from './DepotSettings';
import PricingReport from './PricingReport';
import CustomerProfitReport from './CustomerProfitReport';
import ExecutiveAnalytics from './ExecutiveAnalytics';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';

const Settings = () => {
    const { t, lang } = useLanguage();
    const { hasAnyPermission } = usePermissions();
    const canViewAnyPricingReport = hasAnyPermission(['reports.pricing', 'reports.profit_margin']);
    const isBn = lang === 'bn';
    const selectedDepot = localStorage.getItem('depot_id') || '';
    const [showReports, setShowReports] = useState(false);

    const handleToggleReports = async () => {
        if (showReports) {
            setShowReports(false);
            return;
        }

        const password = await SweetAlert.passwordPrompt(
            'Access Reports',
            'Please enter your account password to view pricing & profit reports.'
        );

        if (password === undefined) {
            return;
        }

        try {
            const response = await axios.post('/api/checkPass', { password });
            if (response.data.success) {
                SweetAlert.toast('Access granted!', 'success');
                setShowReports(true);
            } else {
                SweetAlert.toast(response.data.message || 'Password mismatched!', 'error');
            }
        } catch (error) {
            SweetAlert.toast('An error occurred. Please try again.', 'error');
        }
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4 w-full">
            {/* Page Header */}
            <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--border)]">
                <span className="w-9 h-9 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                    <SettingsIcon size={18} />
                </span>
                <div>
                    <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                        {t('settings_title', 'Settings')}
                    </h1>
                    <p className="text-xs text-[var(--text-secondary)]">
                        {isBn
                            ? 'আপনার ডিপো প্রোফাইল এবং পাসওয়ার্ড-সুরক্ষিত লাভ ও মূল্য রিপোর্ট পরিচালনা করুন।'
                            : 'Manage your depot profile and password-protected profit & pricing reports.'}
                    </p>
                </div>
            </div>

            {/* Depot Profile Card */}
            <div className="tvx-card p-3.5 sm:p-5">
                <DepotSettings />
            </div>

            {/* Protected Reports Section */}
            <div className="tvx-card overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <div className="flex items-center gap-2.5">
                        <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                                backgroundColor: showReports ? 'var(--success-bg)' : 'var(--warning-bg)',
                                color: showReports ? 'var(--success)' : 'var(--warning)',
                            }}
                        >
                            {showReports ? <Unlock size={16} /> : <Lock size={16} />}
                        </span>
                        <div>
                            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                                {t('pricing_profit_reports', 'Pricing & Profit Reports')}
                            </h2>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                                {showReports
                                    ? (isBn ? 'আনলক করা হয়েছে — সংবেদনশীল আর্থিক রিপোর্ট এখন দেখা যাচ্ছে।' : 'Unlocked — sensitive financial reports are visible.')
                                    : (isBn ? 'আপনার অ্যাকাউন্ট পাসওয়ার্ড দিয়ে সুরক্ষিত।' : 'Protected by your account password.')}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleToggleReports}
                        className="h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 w-full sm:w-auto border transition"
                        style={{
                            backgroundColor: showReports ? 'var(--bg-card)' : 'var(--primary)',
                            color: showReports ? 'var(--text-primary)' : '#ffffff',
                            borderColor: showReports ? 'var(--border)' : 'var(--primary)',
                        }}
                    >
                        {showReports ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        {showReports ? t('hide_reports', 'Hide Reports') : t('unlock_show_reports', 'Unlock & Show Reports')}
                    </button>
                </div>

                {showReports && (
                    <div className="p-4 space-y-4">
                        {/* Executive Analytics Command Center (Confidential — Password Protected) */}
                        <div className="tvx-card p-3.5 sm:p-4">
                            <ExecutiveAnalytics selectedDepot={selectedDepot} />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            <div className="tvx-card p-3.5 h-full">
                                <MonthlyYearlyProfit />
                            </div>
                            {canViewAnyPricingReport && (
                                <div className="tvx-card p-3.5 h-full">
                                    <PricingReport />
                                </div>
                            )}
                            <div className="tvx-card p-3.5 h-full md:col-span-2 xl:col-span-1">
                                <CustomerProfitReport selectedDepot={selectedDepot} />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Settings;
