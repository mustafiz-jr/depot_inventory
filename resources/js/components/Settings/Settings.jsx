import React from 'react';
import { Settings as SettingsIcon, ShieldCheck } from 'lucide-react';
import DepotSettings from './DepotSettings';
import { useLanguage } from '../../context/LanguageContext';

const Settings = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';

    return (
        <div className="neu-settings p-3 sm:p-4 lg:p-5 space-y-4 w-full">
            {/* Elevated Settings Hero Header */}
            <div className="neu-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                    <span className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-12 h-12 rounded-2xl flex items-center justify-center shrink-0">
                        <SettingsIcon size={22} />
                    </span>
                    <div className="min-w-0">
                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                            {t('settings_title', 'Settings')}
                        </h1>
                        <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                            {isBn
                                ? 'আপনার ডিপোর প্রোফাইল, যোগাযোগের তথ্য ও সাবস্ক্রিপশন স্ট্যাটাস পরিচালনা করুন।'
                                : 'Manage your depot identity, contact details, and subscription status.'}
                        </p>
                    </div>
                </div>

                <span
                    className="neu-chip inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold w-fit shrink-0"
                    style={{ color: 'var(--primary)' }}
                >
                    <ShieldCheck size={14} />
                    {isBn ? 'পাসওয়ার্ড সুরক্ষিত আপডেট' : 'Password-Protected Changes'}
                </span>
            </div>

            {/* Depot Profile & Subscription Card */}
            <div className="neu-card p-4 sm:p-6">
                <DepotSettings />
            </div>

            <style>{`
                @media (min-width: 1024px) {
                    .neu-settings label {
                        font-size: 0.85rem !important;
                    }
                    .neu-settings input,
                    .neu-settings textarea {
                        font-size: 0.94rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default Settings;
