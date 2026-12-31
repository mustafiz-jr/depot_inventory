import React, { useState, useEffect, useCallback } from 'react';
import {
    ArrowLeft,
    Save,
    Truck,
    User,
    Mail,
    Phone,
    MapPin,
    Building2,
    CheckCircle2,
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate, useParams } from 'react-router-dom';
import Select from 'react-select';
import { useLanguage } from '../../context/LanguageContext';

const SupplierForm = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { id } = useParams();
    const isEditMode = !!id;

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const [formData, setFormData] = useState({
        depot_id: '',
        company_name: '',
        agent_name: '',
        email: '',
        phone: '',
        address: ''
    });

    const [depotOptions, setDepotOptions] = useState([]);
    const [loading, setLoading] = useState(false);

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

    const fetchDepots = useCallback(async () => {
        if (isSuperAdmin) {
            try {
                const response = await axios.get('/api/depot-list');
                const options = (response.data || []).map(d => ({
                    value: String(d.id),
                    label: d.name.toUpperCase()
                }));
                setDepotOptions(options);
            } catch (error) {
                console.error("Depot fetch error:", error);
            }
        }
    }, [isSuperAdmin]);

    const fetchSupplierData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/supplier-show/${id}`);
                const supplierData = response.data;

                setFormData({
                    depot_id: String(supplierData.depot_id || ''),
                    company_name: supplierData.company_name || '',
                    agent_name: supplierData.agent_name || '',
                    email: supplierData.email || '',
                    phone: supplierData.phone || '',
                    address: supplierData.address || ''
                });
            } catch (error) {
                SweetAlert.error('Error!', 'Could not load supplier data.');
                navigate('/supplier-list');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepots();
        fetchSupplierData();

        if (!id && !isSuperAdmin && userDepotId) {
            setFormData(prev => ({
                ...prev,
                depot_id: String(userDepotId)
            }));
        }
    }, [fetchDepots, fetchSupplierData, id, isSuperAdmin, userDepotId]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSelectChange = (selectedOption) => {
        setFormData({
            ...formData,
            depot_id: selectedOption ? selectedOption.value : ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            SweetAlert.error('Attention!', 'Please select an assigned depot.');
            return;
        }

        const result = await SweetAlert.confirm(
            id ? 'Update Supplier?' : 'Save New Supplier?',
            "Please confirm the details are correct."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = {
                    ...formData,
                    email: typeof formData.email === 'string' && formData.email.trim() !== '' ? formData.email.trim() : null,
                };
                if (!isSuperAdmin) {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/supplier-update/${id}`, dataToSubmit);
                    SweetAlert.toast('Supplier record updated successfully.', 'success');
                } else {
                    await axios.post('/api/supplier-store', dataToSubmit);
                    SweetAlert.toast('Supplier registered successfully.', 'success');
                }
                navigate('/supplier-list');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Something went wrong.';
                SweetAlert.error('Error!', errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    return (
        <div className="neu-supplier-form w-full p-2.5 sm:p-3 space-y-3">
            <style>{`
                @media (min-width: 1024px) {
                    .neu-supplier-form h1 { font-size: 1.5rem; }
                    .neu-supplier-form p { font-size: 0.9rem; }
                    .neu-supplier-form label { font-size: 0.875rem; }
                    .neu-supplier-form input,
                    .neu-supplier-form textarea,
                    .neu-supplier-form .react-select__control { font-size: 0.925rem; }
                    .neu-supplier-form button { font-size: 0.875rem; }
                }
            `}</style>
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Truck size={18} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('update_supplier_profile', isBn ? 'সাপ্লায়ার প্রোফাইল আপডেট' : 'Update Supplier Profile') : t('register_new_supplier', isBn ? 'নতুন সাপ্লায়ার নিবন্ধন' : 'Register New Supplier')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            {t('supplier_form_sub', isBn ? 'সাপ্লায়ার কোম্পানির তথ্য, এজেন্টের যোগাযোগ ও অফিস ঠিকানা নির্ধারণ করুন।' : 'Configure vendor company details, agent contact, and office address.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/supplier-list')}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'সাপ্লায়ার তালিকা' : 'Supplier List'}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: COMPANY DETAILS */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Truck size={13} className="text-[var(--primary)]" />
                        {t('company_details', isBn ? '১. কোম্পানির বিবরণ' : '1. Company Details')}
                    </span>
                    <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `সাপ্লায়ার আইডি #${id}` : `Supplier ID #${id}`) : (isBn ? 'নতুন সাপ্লায়ার' : 'New Vendor')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3">
                    {isSuperAdmin && (
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {isBn ? 'নির্ধারিত ডিপো' : 'Assigned Depot'} <span style={{ color: "var(--danger)" }}>*</span>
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
                                <Truck size={13} className="text-[var(--primary)]" />
                                {t('company_name', isBn ? 'কোম্পানির নাম' : 'Company Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="company_name"
                                value={formData.company_name}
                                onChange={handleChange}
                                placeholder={isBn ? 'কোম্পানির নাম লিখুন' : 'Enter legal entity name'}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t('contact_person_name', isBn ? 'প্রতিনিধির নাম' : 'Contact Person Name')} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="agent_name"
                                value={formData.agent_name}
                                onChange={handleChange}
                                placeholder={isBn ? 'প্রতিনিধির পূর্ণ নাম' : 'Full name of representative'}
                                required
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 2: CONTACT & ADDRESS */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone size={13} className="text-[var(--primary)]" />
                        {t('contact_address', isBn ? '২. যোগাযোগ ও ঠিকানা' : '2. Contact & Address')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <Mail size={13} className="text-[var(--primary)]" />
                                {t('email_address', isBn ? 'ইমেইল ঠিকানা' : 'Email Address')}
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="primary@company.com"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Phone size={13} className="text-[var(--primary)]" />
                                {t('phone_number', isBn ? 'ফোন নম্বর' : 'Phone Number')}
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
                    </div>

                    <div>
                        <label className={labelClass}>
                            <MapPin size={13} className="text-[var(--primary)]" />
                            {t('office_address_simple', isBn ? 'অফিসের ঠিকানা' : 'Office Address')}
                        </label>
                        <textarea
                            name="address"
                            rows="2"
                            value={formData.address}
                            onChange={handleChange}
                            placeholder={isBn ? 'বাড়ি/প্লট নম্বর, রাস্তা, শহর ও পোস্টাল কোড' : 'Plot number, street, city, and postal code'}
                            className="w-full px-3 py-2.5 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:border-[var(--primary)] transition"
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-4 py-3 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? 'তালিকায় সংরক্ষণের আগে সাপ্লায়ারের তথ্য যাচাই করে নিন।' : 'Verify vendor details before saving to the registry.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/supplier-list')}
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
                            {loading ? (isBn ? 'প্রসেসিং...' : 'Processing...') : (isEditMode ? t('update_supplier', isBn ? 'সাপ্লায়ার আপডেট' : 'Update Supplier') : t('save_supplier', isBn ? 'সাপ্লায়ার সংরক্ষণ' : 'Save Supplier'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default SupplierForm;
