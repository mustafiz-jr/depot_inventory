import React, { useState, useEffect } from 'react';
import {
    ShoppingBag,
    UserCircle,
    List,
    ArrowRight,
    Phone,
    MapPin,
    CheckCircle2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';

const Sale = ({ onNext }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { hasPermission } = usePermissions();
    const canCreateSale = hasPermission('sales.create');
    const canViewSaleList = hasPermission('sales.view');

    const [saleTarget, setSaleTarget] = useState('customer');
    const [customers, setCustomers] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'var(--bg-card)',
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--border)',
            borderRadius: '4px',
            fontSize: '0.8125rem',
            minHeight: '36px',
            height: '36px',
            boxShadow: "var(--neu-inset-sm)",
            '&:hover': { borderColor: 'var(--primary)' },
        }),
        valueContainer: (base) => ({ ...base, height: '34px', padding: '0 8px' }),
        indicatorsContainer: (base) => ({ ...base, height: '34px' }),
        singleValue: (base) => ({ ...base, color: 'var(--text-primary)' }),
        input: (base) => ({ ...base, color: 'var(--text-primary)', margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: 'var(--text-muted)' }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
        }),
        option: (base, state) => ({
            ...base,
            fontSize: '0.8125rem',
            backgroundColor: state.isSelected
                ? 'var(--primary)'
                : state.isFocused
                    ? 'var(--bg-hover)'
                    : 'var(--bg-card)',
            color: state.isSelected ? '#ffffff' : 'var(--text-primary)',
            cursor: 'pointer',
        }),
    };

    useEffect(() => {
        if (!canCreateSale) return;
        const fetchTargets = async () => {
            setIsLoading(true);
            try {
                const [custRes, empRes] = await Promise.all([
                    fetch('/api/customer-list').then((r) => r.json()).catch(() => []),
                    fetch('/api/employee-list').then((r) => r.json()).catch(() => []),
                ]);

                const formattedCustomers = (Array.isArray(custRes) ? custRes : []).map((c) => ({
                    value: c.id,
                    label: `${c.organization_name} (${c.owner_name})${c.address ? ` | ${c.address}` : ''}`,
                    email: c.email,
                    phone: c.phone,
                    address: c.address,
                    balance: c.balance || 0,
                    depot_id: c.depot_id,
                    organization_name: c.organization_name,
                    owner_name: c.owner_name,
                }));

                const empList = Array.isArray(empRes) ? empRes : (empRes?.data || []);
                const formattedEmployees = empList
                    .filter((emp) => String(emp.status || '').toLowerCase() === 'active')
                    .map((emp) => ({
                        value: emp.id,
                        label: `${emp.name}${emp.designation ? ` (${emp.designation})` : ''}${emp.phone ? ` | ${emp.phone}` : ''}`,
                        name: emp.name,
                        designation: emp.designation,
                        email: emp.email,
                        phone: emp.phone,
                        address: emp.address,
                        depot_id: emp.depot_id,
                    }));

                setCustomers(formattedCustomers);
                setEmployees(formattedEmployees);
            } catch (error) {
                console.error('Error fetching customers/employees:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTargets();
    }, [canCreateSale]);

    const handleTargetChange = (nextTarget) => {
        setSaleTarget(nextTarget);
        setSelectedOption(null);
    };

    const handleProceed = () => {
        if (!selectedOption) return;

        if (saleTarget === 'employee') {
            navigate('/sale-create', {
                state: {
                    employeeId: selectedOption.value,
                    saleTarget: 'employee',
                },
            });
            return;
        }

        const stateData = {
            customerId: selectedOption.value,
            customerName: selectedOption.organization_name,
            customerEmail: selectedOption.email,
            customerPhone: selectedOption.phone,
            customerAddress: selectedOption.address,
            customerBalance: selectedOption.balance,
            depotId: selectedOption.depot_id,
        };

        if (onNext) onNext(stateData);

        navigate('/sale-create', { state: { customerId: selectedOption.value, saleTarget: 'customer' } });
    };

    return (
        <div className="neu-sale-page w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                        <ShoppingBag size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('product_sale', 'Product Sale')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('product_sale_sub', 'Select a customer account to start creating a new sales invoice.')}
                        </p>
                    </div>
                </div>

                {canViewSaleList && (
                    <button
                        type="button"
                        onClick={() => navigate('/sale-list')}
                        className="neu-btn h-9 px-3.5 rounded-xl text-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                    >
                        <List size={14} />
                        {t('view_sale_list', 'View Sale List')}
                    </button>
                )}
            </div>

            {/* CUSTOMER / EMPLOYEE SELECTION CARD */}
            {canCreateSale && (
            <div className="tvx-card overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={13} className="text-[var(--primary)]" />
                        {saleTarget === 'employee'
                            ? (isBn ? '১. কর্মচারী নির্বাচন করুন (অগ্রিম বিক্রয়)' : '1. Select Active Employee (Advance Sale)')
                            : t('select_customer_account', '1. Select Customer Account')}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                            <button
                                type="button"
                                onClick={() => handleTargetChange('customer')}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[36px] sm:min-h-[30px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    saleTarget === 'customer' ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {isBn ? 'কাস্টমার' : 'Customer'}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleTargetChange('employee')}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[36px] sm:min-h-[30px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    saleTarget === 'employee' ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {isBn ? 'কর্মচারী' : 'Employee'}
                            </button>
                        </div>
                        <span className="neu-chip px-2.5 py-1 rounded-full text-xs text-[var(--text-muted)] tabular-nums">
                            {saleTarget === 'employee'
                                ? `${employees.length} ${isBn ? 'জন কর্মচারী' : 'Employees'}`
                                : `${customers.length} ${t('customers_count', 'Customers')}`}
                        </span>
                    </div>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {saleTarget === 'employee'
                                ? (isBn ? 'অ্যাক্টিভ কর্মচারী খুঁজুন ও নির্বাচন করুন' : 'Search & Select Active Employee')
                                : t('search_select_customer', 'Search & Select Customer')}{' '}
                            <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <Select
                            options={saleTarget === 'employee' ? employees : customers}
                            value={selectedOption}
                            onChange={setSelectedOption}
                            isLoading={isLoading}
                            placeholder={
                                saleTarget === 'employee'
                                    ? (isBn ? 'কর্মচারীর নাম বা পদবি লিখুন...' : 'Type employee name or designation...')
                                    : (isBn ? 'প্রতিষ্ঠান বা মালিকের নাম লিখুন...' : 'Type organization or owner name...')
                            }
                            isClearable
                            isSearchable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                        />
                    </div>

                    {selectedOption && saleTarget === 'customer' && (
                        <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs lg:text-[13px]">
                            <div>
                                <span className="text-[var(--text-muted)] block">{isBn ? 'প্রতিষ্ঠান / মালিক' : 'Organization / Owner'}</span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    {selectedOption.organization_name} ({selectedOption.owner_name})
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <Phone size={11} /> {isBn ? 'যোগাযোগ' : 'Contact'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)]">
                                    {selectedOption.phone || 'N/A'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <MapPin size={11} /> {isBn ? 'ঠিকানা' : 'Address'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] truncate block">
                                    {selectedOption.address || 'N/A'}
                                </span>
                            </div>
                        </div>
                    )}

                    {selectedOption && saleTarget === 'employee' && (
                        <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs lg:text-[13px]">
                            <div>
                                <span className="text-[var(--text-muted)] block">{isBn ? 'কর্মচারীর নাম' : 'Employee Name'}</span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    {selectedOption.name}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] block">{isBn ? 'পদবি' : 'Designation'}</span>
                                <span className="font-medium text-[var(--text-primary)]">
                                    {selectedOption.designation || 'N/A'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <Phone size={11} /> {isBn ? 'যোগাযোগ' : 'Contact'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)]">
                                    {selectedOption.phone || 'N/A'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {saleTarget === 'employee'
                            ? (isBn
                                ? 'ইনভয়েসের মোট মূল্য কর্মচারীর লেজারে অগ্রিম (Advance) হিসেবে যুক্ত হবে।'
                                : 'The full invoice total will be recorded as an advance payment in the employee ledger.')
                            : (isBn
                                ? 'পরবর্তী পেজে কাস্টমারের সর্বশেষ ইনভয়েসের মূল্য স্বয়ংক্রিয়ভাবে লোড হবে।'
                                : 'Customer last-invoice pricing will auto-load on the next screen.')}
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                        {t('go_to_sale', 'Go to Sale')} <ArrowRight size={14} />
                    </button>
                </div>
            </div>
            )}
            <style>{`
                @media (min-width: 1024px) {
                    .neu-sale-page h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-sale-page p {
                        font-size: 0.875rem !important;
                    }
                    .neu-sale-page label {
                        font-size: 0.88rem !important;
                    }
                    .neu-sale-page .text-\\[11px\\] {
                        font-size: 0.8rem !important;
                    }
                    .neu-sale-page .text-xs {
                        font-size: 0.85rem !important;
                    }
                    .neu-sale-page .text-\\[13px\\] {
                        font-size: 0.9rem !important;
                    }
                    .neu-sale-page .text-sm {
                        font-size: 0.96rem !important;
                    }
                    .neu-sale-page button {
                        font-size: 0.86rem !important;
                    }
                    .neu-sale-page .react-select__control {
                        font-size: 0.94rem !important;
                    }
                    .neu-sale-page .tabular-nums {
                        font-size: 0.85rem;
                    }
                }
            `}</style>
        </div>
    );
};

export default Sale;
