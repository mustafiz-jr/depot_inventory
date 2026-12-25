import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    Save,
    Building2,
    User,
    Phone,
    MapPin,
    Mail,
    Lock,
    CheckCircle2,
    Info,
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';

const DepotForm = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { id } = useParams();
    const [loading, setLoading] = useState(false);
    const isEditMode = !!id;

    const [formData, setFormData] = useState({
        name: '',
        username: '',
        owner_name: '',
        phone: '',
        address: '',
        email: '',
        password: '',
    });

    const fetchDepotData = useCallback(async () => {
        if (!isEditMode) return;
        setLoading(true);
        try {
            const response = await axios.get(`/api/depot-show/${id}`);
            const data = response.data;
            setFormData({
                name: data.name || '',
                username: data.username || '',
                owner_name: data.owner_name || '',
                phone: data.phone || '',
                address: data.address || '',
                email: data.user?.email || '',
                password: '',
            });
        } catch (error) {
            SweetAlert.error('Error!', 'Failed to retrieve depot details.');
            navigate('/depot-management');
        } finally {
            setLoading(false);
        }
    }, [id, isEditMode, navigate]);

    useEffect(() => {
        fetchDepotData();
    }, [fetchDepotData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'name') {
            const generatedUsername = value
                .toLowerCase()
                .replace(/\s+/g, '_')
                .replace(/[^a-z0-9_]/g, '');
            setFormData({
                ...formData,
                name: value,
                username: generatedUsername
            });
        } else {
            setFormData({ ...formData, [name]: value });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isEditMode) {
            if (!formData.email) {
                return SweetAlert.error('Error', 'Email is required.');
            }
            if (!formData.password || formData.password.length < 6) {
                return SweetAlert.error('Error', 'Password must be at least 6 characters.');
            }
        }

        const confirmMsg = isEditMode
            ? 'This will update depot information only. User email/password will not be changed.'
            : 'This will create a new depot with an admin user account.';

        const result = await SweetAlert.confirm(
            isEditMode ? 'Update Depot?' : 'Register Depot?',
            confirmMsg
        );

        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            let payload = {};

            if (isEditMode) {
                payload = {
                    name: formData.name,
                    username: formData.username,
                    owner_name: formData.owner_name,
                    phone: formData.phone,
                    address: formData.address,
                };
                await axios.put(`/api/depot-update/${id}`, payload);
                SweetAlert.toast('Depot updated successfully.', 'success');
            } else {
                payload = {
                    name: formData.name,
                    username: formData.username,
                    owner_name: formData.owner_name,
                    phone: formData.phone,
                    address: formData.address,
                    email: formData.email,
                    password: formData.password,
                    password_confirmation: formData.password,
                };
                await axios.post('/api/depot-store', payload);
                SweetAlert.toast('New Depot Registered successfully.', 'success');
            }

            navigate('/depot-management');
        } catch (error) {
            const errorMsg = error.response?.data?.message || 'Transaction failed.';
            SweetAlert.error('Error!', errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        "w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition shadow-none";
    const labelClass =
        "text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1";

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <Building2 size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('modify_depot', 'Modify Depot') : t('register_new_depot', 'Register New Depot')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('depot_form_sub', 'Configure depot profile, owner contact, and admin login credentials.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/depot-management')}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none"
                >
                    <ArrowLeft size={14} /> {isBn ? 'ডিপো তালিকা' : 'Depot List'}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* SECTION 1: DEPOT INFORMATION */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Building2 size={13} className="text-[var(--primary)]" />
                        {t('depot_information', '1. Depot Information')}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `ডিপো আইডি #${id}` : `Depot ID #${id}`) : (isBn ? 'নতুন ক্লায়েন্ট' : 'New Client')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)] space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {t('depot_name', 'Depot Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? 'ডিপোর নাম লিখুন' : 'Enter depot name'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {t('system_username', 'System Username')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="username"
                                value={formData.username}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? 'স্বয়ংক্রিয় ইউজারনেম' : 'auto_generated_username'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t('owner_name', 'Owner Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? 'মালিকের পূর্ণ নাম' : 'Owner full name'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Phone size={13} className="text-[var(--primary)]" />
                                {t('contact_number', 'Contact Number')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                                placeholder="01XXXXXXXXX"
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            <MapPin size={13} className="text-[var(--primary)]" />
                            {t('company_location', 'Company Location')}
                        </label>
                        <textarea
                            name="address"
                            rows="2"
                            value={formData.address}
                            onChange={handleChange}
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] shadow-none"
                            placeholder={isBn ? 'সম্পূর্ণ ঠিকানা লিখুন' : 'Complete street address'}
                        />
                    </div>
                </div>

                {/* SECTION 2: CREDENTIALS */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Lock size={13} className="text-[var(--primary)]" />
                        {t('admin_credentials', '2. Admin Account Credentials')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5">
                    {!isEditMode ? (
                        <div className="space-y-2">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>
                                        <Mail size={13} className="text-[var(--primary)]" />
                                        {t('login_email', 'Login Email')} <span style={{ color: "var(--danger)" }}>*</span>
                                    </label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                        placeholder="admin@depot.com"
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        <Lock size={13} className="text-[var(--primary)]" />
                                        {t('password_label', 'Password')} <span style={{ color: "var(--danger)" }}>*</span>
                                    </label>
                                    <input
                                        type="password"
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
                                        placeholder={isBn ? 'কমপক্ষে ৬ অক্ষর' : 'Min 6 characters'}
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-[var(--text-muted)]">
                                {isBn ? (
                                    <>ব্যবহারকারীকে ডিফল্টভাবে <strong>Admin</strong> রোল দেওয়া হবে। পরে ব্যবহারকারী ম্যানেজমেন্ট থেকে পরিবর্তন করা যাবে।</>
                                ) : (
                                    <>The user will be created with <strong>Admin</strong> role by default. You can change roles later from User Management.</>
                                )}
                            </p>
                        </div>
                    ) : (
                        <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] flex items-start gap-2 text-xs text-[var(--text-secondary)]">
                            <Info size={14} className="text-[var(--primary)] shrink-0 mt-0.5" />
                            <div>
                                <p>
                                    {isBn ? (
                                        <>লগইন ইমেইল বা পাসওয়ার্ড পরিবর্তন করতে <strong>ব্যবহারকারী ম্যানেজমেন্ট</strong> সেকশন ব্যবহার করুন।</>
                                    ) : (
                                        <>To update login email or password, please use the <strong>User Management</strong> section.</>
                                    )}
                                </p>
                                {formData.email && (
                                    <p className="mt-0.5 text-[var(--text-muted)]">
                                        {isBn ? 'বর্তমান লগইন ইমেইল' : 'Current login email'}: <strong className="text-[var(--text-primary)]">{formData.email}</strong>
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? 'ডিপোর নাম থেকে ইউজারনেম স্বয়ংক্রিয়ভাবে তৈরি হবে।' : 'System username auto-generates from the depot name.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/depot-management')}
                            className="h-8 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold shadow-none"
                        >
                            {t('cancel', 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-8 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none"
                        >
                            <Save size={14} />
                            {loading ? t('processing', 'Processing...') : (isEditMode ? t('update_depot', 'Update Depot') : t('register_depot', 'Register Depot'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default DepotForm;
