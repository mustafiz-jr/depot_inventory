import React, { useState, useEffect, useCallback } from 'react';
import {
    ArrowLeft,
    Save,
    ShieldCheck,
    AlignLeft,
    ToggleLeft,
    CheckCircle2,
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

const RoleForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = !!id;
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';

    const [formData, setFormData] = useState({
        name: '',
        description: '',
        is_active: 1
    });

    const [loading, setLoading] = useState(false);

    const fetchRoleData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/role-show/${id}`);
                const roleData = response.data.data || response.data;
                setFormData({
                    name: roleData.name || '',
                    description: roleData.description || '',
                    is_active: roleData.is_active ?? 1
                });
            } catch (error) {
                SweetAlert.error('Error!', 'Could not load role data.');
                navigate('/role-permissions');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchRoleData();
    }, [fetchRoleData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? 'সুপার অ্যাডমিন পাসওয়ার্ড দিন' : 'Super Admin Password',
            isBn
                ? 'রোল তৈরি বা পরিবর্তনের জন্য আপনার বর্তমান পাসওয়ার্ড দিন।'
                : 'Enter your Super Admin password to confirm this role change.'
        );
        if (!adminPassword) return;

        setLoading(true);
        try {
            const payload = { ...formData, admin_password: adminPassword };
            if (id) {
                await axios.put(`/api/role-update/${id}`, payload);
                SweetAlert.toast('Security role modified successfully.', 'success');
            } else {
                await axios.post('/api/role-store', payload);
                SweetAlert.toast('New role definition completed.', 'success');
            }
            navigate('/role-permissions');
        } catch (error) {
            const errorMsg = error.response?.data?.message || 'Protocol failure during role storage.';
            SweetAlert.error('Error!', errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        "neu-well-inline w-full h-10 px-3 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-xs sm:text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    return (
        <div className="neu-role-form w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <ShieldCheck size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('modify_security_role', 'Modify Security Role') : t('define_new_role', 'Define New Access Role')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('role_form_sub', 'Create or update system role definitions and active status.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/role-permissions')}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'রোল তালিকা' : 'Back to Roles'}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1 */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-[var(--primary)]" />
                        {t('role_definition', '1. Role Definition')}
                    </span>
                    <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                        {isEditMode ? (isBn ? `রোল আইডি #${id}` : `Role ID #${id}`) : (isBn ? 'নতুন রোল' : 'New Role')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <ShieldCheck size={13} className="text-[var(--primary)]" />
                                {t('role_name', 'Role Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder={isBn ? 'যেমন: ম্যানেজার, অপারেটর' : 'e.g. Manager, Operator'}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <ToggleLeft size={13} className="text-[var(--primary)]" />
                                {t('system_status', 'System Status')}
                            </label>
                            <select
                                name="is_active"
                                value={formData.is_active}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value={1}>{isBn ? 'অনুমোদিত (চালু)' : 'Authorized (Active)'}</option>
                                <option value={0}>{isBn ? 'নিষ্ক্রিয় (বন্ধ)' : 'Deactivated (Inactive)'}</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            <AlignLeft size={13} className="text-[var(--primary)]" />
                            {t('role_description', 'Role Description')}
                        </label>
                        <textarea
                            name="description"
                            rows="3"
                            value={formData.description}
                            onChange={handleChange}
                            className="neu-well-inline w-full px-3 py-2.5 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] transition"
                            placeholder={isBn ? 'এই রোলের দায়িত্ব ও পরিধি বর্ণনা করুন...' : 'Describe the responsibilities and scope of this role...'}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isBn ? 'রোল তৈরির পর মডিউল পারমিশন নির্ধারণ করুন।' : 'Assign module permissions after creating the role.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/role-permissions')}
                            className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t('cancel', 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={14} />
                            {loading ? t('processing', 'Processing...') : (isEditMode ? t('update_role', 'Update Role') : t('save_role', 'Save Role'))}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-role-form h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-role-form p {
                        font-size: 0.875rem !important;
                    }
                    .neu-role-form label {
                        font-size: 0.86rem !important;
                    }
                    .neu-role-form input,
                    .neu-role-form select,
                    .neu-role-form textarea {
                        font-size: 0.92rem !important;
                    }
                    .neu-role-form button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default RoleForm;
