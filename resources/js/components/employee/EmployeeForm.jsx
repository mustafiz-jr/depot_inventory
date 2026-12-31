import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    Save,
    Building2,
    User,
    Briefcase,
    Phone,
    Mail,
    Calendar,
    MapPin,
    CheckCircle2,
    Users,
} from 'lucide-react';
import axios from 'axios';
import Select from 'react-select';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';

const EmployeeForm = ({ initialData }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { id } = useParams();
    const isEditMode = !!id;
    const [depotOptions, setDepotOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [salaryTypeWindow, setSalaryTypeWindow] = useState(null);
    const [originalSalaryType, setOriginalSalaryType] = useState('fixed');

    const [formData, setFormData] = useState({
        name: '',
        designation: '',
        phone: '',
        email: '',
        address: '',
        joining_date: '',
        salary: '',
        salary_type: 'fixed',
        commission_rate: '0',
        mandatory_fridays_per_month: '0',
        salary_change_reason: '',
        status: 'active',
        depot_id: ''
    });

    const userDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem('user_role');

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 60,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depot-list')
                .then(res => {
                    const options = (res.data || []).map(d => ({
                        value: d.id.toString(),
                        label: d.name.toUpperCase()
                    }));
                    setDepotOptions(options);
                })
                .catch(err => console.error("Depot fetch error:", err));
        }

        if (id) {
            fetchEmployeeData(id);
        } else if (initialData) {
            setFormData({
                ...initialData,
                email: initialData.email || '',
                mandatory_fridays_per_month: initialData.mandatory_fridays_per_month != null ? initialData.mandatory_fridays_per_month.toString() : '0',
                depot_id: initialData.depot_id ? initialData.depot_id.toString() : ''
            });
        }
    }, [id, initialData, userRole]);

    const fetchEmployeeData = async (empId) => {
        try {
            const res = await axios.get(`/api/employee-show/${empId}`);
            if (res.data) {
                const st = res.data.salary_type || 'fixed';
                setOriginalSalaryType(st);
                setSalaryTypeWindow(res.data.salary_type_change_window || null);
                setFormData({
                    ...res.data,
                    email: res.data.email || '',
                    salary_type: st,
                    commission_rate: res.data.commission_rate != null ? String(res.data.commission_rate) : '0',
                    mandatory_fridays_per_month: res.data.mandatory_fridays_per_month != null ? res.data.mandatory_fridays_per_month.toString() : '0',
                    salary_change_reason: '',
                    depot_id: res.data.depot_id ? res.data.depot_id.toString() : ''
                });
            }
        } catch (err) {
            SweetAlert.error('Error', 'Failed to load data');
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (selectedOption) => {
        setFormData({
            ...formData,
            depot_id: selectedOption ? selectedOption.value : ''
        });
    };

    const handleDirectSubmit = async (e) => {
        e.preventDefault();

        if (userRole === 'super-admin' && !formData.depot_id) {
            SweetAlert.error('Warning!', 'Please select an assigned depot.');
            return;
        }

        const result = await SweetAlert.confirm(
            id ? 'Update Record?' : 'Save Employee?',
            "Ensure all personnel details are accurate."
        );

        if (result.isConfirmed) {
            submitData();
        }
    };

    const submitData = async () => {
        setLoading(true);
        let finalData = {
            ...formData,
            email: typeof formData.email === 'string' && formData.email.trim() !== '' ? formData.email.trim() : null,
            salary: formData.salary === '' || formData.salary == null ? (formData.salary_type === 'commission' ? 0 : '') : Number(formData.salary),
            commission_rate: formData.salary_type === 'commission' ? Number(formData.commission_rate || 0) : 0,
            mandatory_fridays_per_month: formData.salary_type === 'fixed' ? Number(formData.mandatory_fridays_per_month || 0) : 0,
        };
        if (userRole !== 'super-admin') finalData.depot_id = userDepotId;

        try {
            const response = id
                ? await axios.put(`/api/employee-update/${id}`, finalData)
                : await axios.post('/api/employee-store', finalData);

            if (response.status === 200 || response.status === 201) {
                SweetAlert.toast(id ? 'Record updated.' : 'Employee added.', 'success');
                setTimeout(() => navigate(-1), 1500);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Something went wrong!";
            SweetAlert.error('Error!', errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    return (
        <div className="neu-employee-form w-full p-2.5 sm:p-3 space-y-3">
            <style>{`
                @media (min-width: 1024px) {
                    .neu-employee-form h1 { font-size: 1.5rem; }
                    .neu-employee-form p { font-size: 0.9rem; }
                    .neu-employee-form label { font-size: 0.875rem; }
                    .neu-employee-form input,
                    .neu-employee-form select,
                    .neu-employee-form textarea,
                    .neu-employee-form .react-select__control { font-size: 0.925rem; }
                    .neu-employee-form button { font-size: 0.875rem; }
                }
            `}</style>
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Users size={18} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('update_employee_profile', isBn ? 'কর্মচারীর প্রোফাইল আপডেট' : 'Update Employee Profile') : t('register_new_employee', isBn ? 'নতুন কর্মচারী নিবন্ধন' : 'Register New Employee')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            {t('employee_form_sub', isBn ? 'কর্মচারীর তথ্য, পদবি, বেতন ও যোগদানের তারিখ নির্ধারণ করুন।' : 'Configure employee profile, designation, salary, and joining date.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/employee-portal')}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'কর্মচারী তালিকা' : 'Employee List'}
                </button>
            </div>

            <form onSubmit={handleDirectSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: PERSONAL & ROLE INFO */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <User size={13} className="text-[var(--primary)]" />
                        {t('employee_information', isBn ? '১. কর্মচারীর তথ্য' : '1. Employee Information')}
                    </span>
                    <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `কর্মচারী আইডি #${id}` : `Employee ID #${id}`) : (isBn ? 'নতুন কর্মচারী' : 'New Staff')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3">
                    {userRole === 'super-admin' && (
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {isBn ? 'নির্ধারিত ডিপো' : 'Assign Depot'} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(opt => opt.value === formData.depot_id) || null}
                                onChange={handleSelectChange}
                                styles={customSelectStyles}
                                placeholder={isBn ? 'ডিপো সার্চ ও নির্ধারণ করুন...' : 'Search & Select Depot...'}
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t('full_name', 'Full Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? 'কর্মচারীর পূর্ণ নাম' : 'Employee full name'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Briefcase size={13} className="text-[var(--primary)]" />
                                {t('designation', 'Designation')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="designation"
                                value={formData.designation}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? 'যেমন: সেলসম্যান, ড্রাইভার, ম্যানেজার' : 'e.g. Salesman, Driver, Manager'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Phone size={13} className="text-[var(--primary)]" />
                                {t('contact_number', 'Contact Number')}
                            </label>
                            <input
                                type="text"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="01XXXXXXXXX"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Mail size={13} className="text-[var(--primary)]" />
                                {t('email_address', 'Email Address')}
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="employee@mail.com"
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 2: SALARY & STATUS */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Calendar size={13} className="text-[var(--primary)]" />
                        {t('payroll_address', isBn ? '২. বেতন ও ঠিকানা' : '2. Payroll & Address')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3">
                    {/* Salary Type Selector + Window Lock Notice */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                        <div>
                            <label className={labelClass}>
                                {isBn ? 'বেতনের ধরন (Salary Type)' : 'Salary Type'} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <select
                                name="salary_type"
                                value={formData.salary_type}
                                disabled={isEditMode && salaryTypeWindow && !salaryTypeWindow.is_allowed}
                                onChange={(e) => {
                                    const nextType = e.target.value;
                                    setFormData(prev => ({
                                        ...prev,
                                        salary_type: nextType,
                                        commission_rate: nextType === 'fixed' ? '0' : prev.commission_rate,
                                        mandatory_fridays_per_month: nextType === 'commission' ? '0' : prev.mandatory_fridays_per_month,
                                    }));
                                }}
                                className={`${inputClass} disabled:opacity-60 disabled:cursor-not-allowed`}
                            >
                                <option value="fixed">{isBn ? 'ফিক্সড বেতন (Fixed)' : 'Fixed Salary'}</option>
                                <option value="commission">{isBn ? 'কমিশন ভিত্তিক (Commission)' : 'Commission Based'}</option>
                            </select>
                            {isEditMode && salaryTypeWindow && !salaryTypeWindow.is_allowed && (
                                <p className="text-[11px] font-medium mt-1.5 px-2.5 py-1.5 rounded-lg border"
                                    style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning-border, var(--border))', color: 'var(--warning)' }}>
                                    {isBn
                                        ? `স্যালারি টাইপ শুধু মাসের শেষ ২ দিন এবং প্রথম ২ দিন পরিবর্তন করা যাবে। পরবর্তী তারিখ: ${salaryTypeWindow.next_allowed_dates_label}`
                                        : `Locked: Salary type can only be changed during the last 2 and first 2 days of the month. Next window: ${salaryTypeWindow.next_allowed_dates_label}`}
                                </p>
                            )}
                            {formData.salary_type === 'commission' && (
                                <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                                    {isBn
                                        ? 'হাজিরা এন্ট্রি সচল থাকবে, তবে বেতন শুধু Net Sales-এর ওপর নির্ধারিত হবে।'
                                        : 'Attendance logging remains active, but pay is calculated strictly from Net Sales.'}
                                </p>
                            )}
                        </div>

                        {isEditMode && formData.salary_type !== originalSalaryType && (
                            <div>
                                <label className={labelClass}>
                                    {isBn ? 'পরিবর্তনের কারণ (ঐচ্ছিক)' : 'Reason for Salary Type Change'}
                                </label>
                                <input
                                    type="text"
                                    name="salary_change_reason"
                                    value={formData.salary_change_reason}
                                    onChange={handleChange}
                                    placeholder={isBn ? 'যেমন: প্রমোশন / নতুন চুক্তি' : 'e.g. Role promotion / new agreement'}
                                    className={inputClass}
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                            <label className={labelClass}>
                                {t('basic_salary_bdt', 'Basic Salary (BDT)')}
                                {formData.salary_type === 'fixed' ? (
                                    <span style={{ color: "var(--danger)" }}>*</span>
                                ) : (
                                    <span className="text-[11px] font-normal text-[var(--text-muted)]">({isBn ? 'ঐচ্ছিক' : 'Optional'})</span>
                                )}
                            </label>
                            <div className="relative flex items-center">
                                <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                <input
                                    type="text"
                                    name="salary"
                                    value={formData.salary}
                                    onChange={handleChange}
                                    required={formData.salary_type === 'fixed'}
                                    placeholder="0.00"
                                    className={`${inputClass} pl-6 tabular-nums font-medium`}
                                />
                            </div>
                        </div>

                        {formData.salary_type === 'fixed' ? (
                            <div>
                                <label className={labelClass}>
                                    {isBn ? 'মাসিক বাধ্যতামূলক শুক্রবার' : 'Mandatory Fridays / Month'}
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    name="mandatory_fridays_per_month"
                                    value={formData.mandatory_fridays_per_month}
                                    onChange={(e) => {
                                        const raw = e.target.value.replace(/[^0-9]/g, '');
                                        const clamped = raw === '' ? '' : Math.min(5, parseInt(raw, 10)).toString();
                                        setFormData(prev => ({ ...prev, mandatory_fridays_per_month: clamped }));
                                    }}
                                    placeholder="0 - 5"
                                    className={`${inputClass} tabular-nums font-medium`}
                                />
                            </div>
                        ) : (
                            <div>
                                <label className={labelClass}>
                                    {isBn ? 'কমিশন হার (%)' : 'Commission Rate (%)'} <span style={{ color: "var(--danger)" }}>*</span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    name="commission_rate"
                                    value={formData.commission_rate}
                                    onChange={(e) => {
                                        let v = e.target.value.replace(/[^0-9.]/g, '');
                                        const dotIdx = v.indexOf('.');
                                        if (dotIdx !== -1) {
                                            v = v.slice(0, dotIdx + 1) + v.slice(dotIdx + 1).replace(/\./g, '');
                                        }
                                        const parts = v.split('.');
                                        if (parts[1] && parts[1].length > 2) {
                                            v = parts[0] + '.' + parts[1].slice(0, 2);
                                        }
                                        if (v !== '' && parseFloat(v) > 100) {
                                            v = '100';
                                        }
                                        setFormData(prev => ({ ...prev, commission_rate: v }));
                                    }}
                                    required
                                    placeholder="e.g. 2.5"
                                    className={`${inputClass} tabular-nums font-medium`}
                                />
                            </div>
                        )}

                        <div>
                            <label className={labelClass}>
                                <Calendar size={13} className="text-[var(--primary)]" />
                                {t('joining_date', 'Joining Date')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="date"
                                name="joining_date"
                                value={formData.joining_date}
                                onChange={handleChange}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t('status_label', 'Status')}</label>
                            <select
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value="active">{isBn ? 'চালু' : 'Active'}</option>
                                <option value="inactive">{isBn ? 'বন্ধ' : 'Inactive'}</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            <MapPin size={13} className="text-[var(--primary)]" />
                            {t('present_address', 'Present Address')}
                        </label>
                        <textarea
                            name="address"
                            rows="2"
                            value={formData.address}
                            onChange={handleChange}
                            className="w-full px-3 py-2.5 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:border-[var(--primary)] transition"
                            placeholder={isBn ? 'সম্পূর্ণ ঠিকানা লিখুন...' : 'Enter full address...'}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-4 py-3 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? 'সংরক্ষণের আগে কর্মচারীর সব তথ্য যাচাই করে নিন।' : 'Ensure all personnel details are accurate before saving.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/employee-portal')}
                            className="h-9 px-4 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t('cancel', isBn ? 'বাতিল' : 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-9 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={14} />
                            {loading ? t('processing', isBn ? 'প্রসেসিং...' : 'Processing...') : (isEditMode ? t('update_employee', isBn ? 'কর্মচারী আপডেট' : 'Update Employee') : t('save_employee', isBn ? 'কর্মচারী সংরক্ষণ' : 'Save Employee'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default EmployeeForm;
