import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Save, Building2, User, Phone, MapPin, AtSign, ShieldCheck, CalendarClock } from 'lucide-react';
import SweetAlert from '../form/SweetAlert';
import Input from '../form/Input';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';
import { formatRemainingText } from '../../utils/subscriptionDate';

const DepotSettings = () => {
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canEditDepotProfile = hasPermission('settings.depot_profile');
    const isBn = lang === 'bn';
    const [loading, setLoading] = useState(false);
    const [subscription, setSubscription] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        username: '',
        owner_name: '',
        phone: '',
        address: '',
    });

    useEffect(() => {
        fetchDepotProfile();
    }, []);

    const fetchDepotProfile = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/depot/profile');
            const depotData = response.data?.data ?? response.data ?? {};
            setSubscription(response.data?.subscription || null);

            setFormData({
                name: depotData.name || '',
                username: depotData.username || '',
                owner_name: depotData.owner_name || '',
                phone: depotData.phone || '',
                address: depotData.address || '',
            });
        } catch (error) {
            const message = error.response?.data?.message || 'Failed to load depot information.';
            SweetAlert.error('Error', message);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'name') {
            const generatedUsername = value
                .toLowerCase()
                .replace(/\s+/g, '_')
                .replace(/[^a-z0-9_]/g, '');
            setFormData((prev) => ({
                ...prev,
                name: value,
                username: generatedUsername,
            }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await SweetAlert.confirm(
            'Update Depot Info',
            'Are you sure you want to update your depot information?'
        );

        if (!result.isConfirmed) return;

        const password = await SweetAlert.passwordPrompt(
            'Verify Password',
            'Please enter your account password to confirm the update.'
        );

        if (password === undefined) return;

        try {
            const verifyResponse = await axios.post('/api/checkPass', { password });
            if (!verifyResponse.data.success) {
                SweetAlert.toast(verifyResponse.data.message || 'Password mismatched!', 'error');
                return;
            }
        } catch (error) {
            const msg = error.response?.data?.message || 'An error occurred. Please try again.';
            SweetAlert.toast(msg, 'error');
            return;
        }

        setLoading(true);
        try {
            const response = await axios.put('/api/depot/profile/update', formData);
            SweetAlert.toast(response.data.message, 'success');
            await fetchDepotProfile();
        } catch (error) {
            const message = error.response?.data?.message || 'Update failed. Please try again.';
            SweetAlert.error('Error', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full space-y-4">
            {subscription && (
                <div
                    className="neu-well rounded-2xl p-4 sm:p-5 border"
                    style={{
                        borderColor: subscription.is_expired
                            ? 'var(--danger-border)'
                            : subscription.status === 'expiring_soon'
                                ? 'var(--warning)'
                                : 'var(--neu-bevel)',
                    }}
                >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3.5 border-b border-[var(--neu-bevel)]">
                        <div className="flex items-center gap-3">
                            <span className="neu-icon-well neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                                <CalendarClock size={18} />
                            </span>
                            <div>
                                <div className="text-sm font-bold text-[var(--text-primary)]">
                                    {isBn ? 'সাবস্ক্রিপশন ও কনট্রাক্টের মেয়াদ' : 'Subscription & Contract Status'}
                                </div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                    {subscription.package_name} — ৳{Number(subscription.monthly_price || 0).toLocaleString()}/{isBn ? 'মাস' : 'mo'}
                                </div>
                            </div>
                        </div>
                        <span
                            className="neu-chip px-3 py-1 rounded-full text-[11px] font-bold w-fit"
                            style={{
                                backgroundColor: subscription.is_expired
                                    ? 'var(--danger)'
                                    : subscription.status === 'expiring_soon'
                                        ? 'var(--warning)'
                                        : 'var(--success)',
                                color: '#ffffff',
                            }}
                        >
                            {subscription.is_expired
                                ? (isBn ? 'মেয়াদোত্তীর্ণ' : 'Expired')
                                : subscription.status === 'expiring_soon'
                                    ? (isBn ? 'শীঘ্রই শেষ হচ্ছে' : 'Expiring Soon')
                                    : subscription.expiry_date
                                        ? (isBn ? 'চালু' : 'Active')
                                        : (isBn ? 'নির্ধারিত নয়' : 'Not Set')}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className="neu-card neu-card--subtle p-3 rounded-xl">
                            <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                {isBn ? 'শুরুর তারিখ' : 'Start Date'}
                            </div>
                            <div className="text-sm font-bold text-[var(--text-primary)] tabular-nums mt-1">
                                {subscription.start_date || '—'}
                            </div>
                        </div>
                        <div className="neu-card neu-card--subtle p-3 rounded-xl">
                            <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                {isBn ? 'মেয়াদ শেষের তারিখ' : 'Expiry Date'}
                            </div>
                            <div className="text-sm font-bold text-[var(--text-primary)] tabular-nums mt-1">
                                {subscription.expiry_date ? `${subscription.expiry_date} (12:00 AM)` : '—'}
                            </div>
                        </div>
                        <div className="neu-card neu-card--subtle p-3 rounded-xl">
                            <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                {subscription.is_expired
                                    ? (isBn ? 'অতিক্রান্ত সময়' : 'Overdue By')
                                    : (isBn ? 'অবশিষ্ট মেয়াদ (বছর / মাস / দিন)' : 'Remaining (Year / Month / Day)')}
                            </div>
                            <div
                                className="text-sm font-bold tabular-nums mt-1"
                                style={{
                                    color: subscription.is_expired
                                        ? 'var(--danger)'
                                        : subscription.status === 'expiring_soon'
                                            ? 'var(--warning)'
                                            : 'var(--primary)',
                                }}
                            >
                                {subscription.expiry_date
                                    ? formatRemainingText(subscription, isBn)
                                    : (isBn ? 'নির্ধারিত নয়' : 'Not Configured')}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center gap-3 pb-3.5 mb-2 border-b border-[var(--neu-bevel)]">
                <span className="neu-icon-well neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <Building2 size={18} />
                </span>
                <div>
                    <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                        {t('depot_profile', 'Depot Profile')}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                        {t('depot_profile_sub', 'Basic organization details shown on invoices and reports.')}
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                        label={t('depot_name', 'Depot Name')}
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        icon={Building2}
                        placeholder={isBn ? 'ডিপোর নাম লিখুন' : 'Enter depot name'}
                    />
                    <div>
                        <Input
                            label={t('username_slug', 'Username (URL Slug)')}
                            name="username"
                            value={formData.username}
                            onChange={handleChange}
                            icon={AtSign}
                            placeholder={isBn ? 'স্বয়ংক্রিয় ইউজারনেম' : 'auto_generated_slug'}
                        />
                    </div>
                    <Input
                        label={t('owner_name', 'Owner Name')}
                        name="owner_name"
                        value={formData.owner_name}
                        onChange={handleChange}
                        icon={User}
                        placeholder={isBn ? 'মালিকের নাম লিখুন' : 'Enter owner name'}
                    />
                    <Input
                        label={t('phone_number', 'Phone Number')}
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        icon={Phone}
                        placeholder="01XXXXXXXXX"
                    />
                    <div className="md:col-span-2">
                        <label
                            htmlFor="depot-address"
                            className="form-label text-label flex items-center gap-1.5 mb-1.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                            <MapPin size={14} className="text-[var(--primary)]" /> {t('address_label', 'Address')}
                        </label>
                        <textarea
                            id="depot-address"
                            name="address"
                            rows="3"
                            value={formData.address}
                            onChange={handleChange}
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2.5 text-sm resize-none focus:outline-none"
                            placeholder={isBn ? 'ডিপোর সম্পূর্ণ ঠিকানা লিখুন' : 'Enter complete depot address'}
                        />
                    </div>
                </div>

                {canEditDepotProfile && (
                    <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <span className="text-[11px] text-[var(--text-muted)]">
                            {isBn
                                ? 'পরিবর্তন সংরক্ষণের আগে পাসওয়ার্ড যাচাই করা আবশ্যক।'
                                : 'Password verification is required before saving changes.'}
                        </span>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-10 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 w-full sm:w-auto cursor-pointer"
                        >
                            <Save size={15} />
                            {loading ? t('processing', 'Updating...') : t('update_depot_info', 'Update Depot Info')}
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
};

export default DepotSettings;
