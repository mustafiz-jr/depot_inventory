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

    const [formData, setFormData] = useState({
        name: '',
        designation: '',
        phone: '',
        email: '',
        address: '',
        joining_date: '',
        salary: '',
        mandatory_fridays_per_month: '0',
        status: 'active',
        depot_id: ''
    });

    const userDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem('user_role');

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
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
                setFormData({
                    ...res.data,
                    email: res.data.email || '',
                    mandatory_fridays_per_month: res.data.mandatory_fridays_per_month != null ? res.data.mandatory_fridays_per_month.toString() : '0',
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
                        <Users size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('update_employee_profile', 'Update Employee Profile') : t('register_new_employee', 'Register New Employee')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('employee_form_sub', 'Configure employee profile, designation, salary, and joining date.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/employee-portal')}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none"
                >
                    <ArrowLeft size={14} /> {isBn ? 'কর্মচারী তালিকা' : 'Employee List'}
                </button>
            </div>

            <form onSubmit={handleDirectSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* SECTION 1: PERSONAL & ROLE INFO */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <User size={13} className="text-[var(--primary)]" />
                        {t('employee_information', '1. Employee Information')}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `কর্মচারী আইডি #${id}` : `Employee ID #${id}`) : (isBn ? 'নতুন কর্মচারী' : 'New Staff')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)] space-y-2.5">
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
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Calendar size={13} className="text-[var(--primary)]" />
                        {t('payroll_address', '2. Payroll & Address')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                            <label className={labelClass}>
                                {t('basic_salary_bdt', 'Basic Salary (BDT)')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <div className="relative flex items-center">
                                <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                <input
                                    type="text"
                                    name="salary"
                                    value={formData.salary}
                                    onChange={handleChange}
                                    required
                                    placeholder="0.00"
                                    className={`${inputClass} pl-6 tabular-nums font-medium`}
                                />
                            </div>
                        </div>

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
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] shadow-none"
                            placeholder={isBn ? 'সম্পূর্ণ ঠিকানা লিখুন...' : 'Enter full address...'}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? 'সংরক্ষণের আগে কর্মচারীর সব তথ্য যাচাই করে নিন।' : 'Ensure all personnel details are accurate before saving.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/employee-portal')}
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
                            {loading ? t('processing', 'Processing...') : (isEditMode ? t('update_employee', 'Update Employee') : t('save_employee', 'Save Employee'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default EmployeeForm;
