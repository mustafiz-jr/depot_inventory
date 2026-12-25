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

    const verifyPassword = async () => {
        if (!id) return true;
        const password = await SweetAlert.passwordPrompt(
            'Verify Password',
            'Please enter your password to update this role.'
        );
        if (password === undefined) return false;

        try {
            const response = await axios.post('/api/checkPass', { password });
            if (response.data.success) return true;
            SweetAlert.toast(response.data.message || 'Password mismatched!', 'error');
            return false;
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || 'An error occurred.', 'error');
            return false;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (id) {
            const verified = await verifyPassword();
            if (!verified) return;
        }

        const result = await SweetAlert.confirm(
            id ? 'Update Security Role?' : 'Define New Role?',
            "Please ensure role permissions are correctly intended."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                if (id) {
                    await axios.put(`/api/role-update/${id}`, formData);
                    SweetAlert.toast('Security role modified successfully.', 'success');
                } else {
                    await axios.post('/api/role-store', formData);
                    SweetAlert.toast('New role definition completed.', 'success');
                }
                navigate('/role-permissions');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Protocol failure during role storage.';
                SweetAlert.error('Error!', errorMsg);
            } finally {
                setLoading(false);
            }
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
                        <ShieldCheck size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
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
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none"
                >
                    <ArrowLeft size={14} /> {isBn ? 'রোল তালিকা' : 'Back to Roles'}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* SECTION 1 */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <ShieldCheck size={13} className="text-[var(--primary)]" />
                        {t('role_definition', '1. Role Definition')}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `রোল আইডি #${id}` : `Role ID #${id}`) : (isBn ? 'নতুন রোল' : 'New Role')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                            rows="2"
                            value={formData.description}
                            onChange={handleChange}
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] shadow-none"
                            placeholder={isBn ? 'এই রোলের দায়িত্ব ও পরিধি বর্ণনা করুন...' : 'Describe the responsibilities and scope of this role...'}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? 'রোল তৈরির পর মডিউল পারমিশন নির্ধারণ করুন।' : 'Assign module permissions after creating the role.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/role-permissions')}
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
                            {loading ? t('processing', 'Processing...') : (isEditMode ? t('update_role', 'Update Role') : t('save_role', 'Save Role'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default RoleForm;
