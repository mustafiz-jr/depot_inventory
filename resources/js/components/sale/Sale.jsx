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

const Sale = ({ onNext }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';

    const [customers, setCustomers] = useState([]);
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
            boxShadow: 'none',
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
        const fetchCustomers = async () => {
            setIsLoading(true);
            try {
                const response = await fetch('/api/customer-list');
                const data = await response.json();

                const formattedOptions = (Array.isArray(data) ? data : []).map((c) => ({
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

                setCustomers(formattedOptions);
            } catch (error) {
                console.error('Error fetching customers:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchCustomers();
    }, []);

    const handleProceed = () => {
        if (selectedOption) {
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

            navigate('/sale-create', { state: { customerId: selectedOption.value } });
        }
    };

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--border)',
                            color: 'var(--primary)',
                        }}
                    >
                        <ShoppingBag size={16} />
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

                <button
                    type="button"
                    onClick={() => navigate('/sale-list')}
                    className="h-8 px-3.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none cursor-pointer transition"
                    style={{
                        backgroundColor: 'var(--primary-soft)',
                        borderColor: 'var(--primary)',
                        color: 'var(--primary)',
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--primary)';
                        e.currentTarget.style.color = '#ffffff';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--primary-soft)';
                        e.currentTarget.style.color = 'var(--primary)';
                    }}
                >
                    <List size={14} />
                    {t('view_sale_list', 'View Sale List')}
                </button>
            </div>

            {/* CUSTOMER SELECTION CARD */}
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={13} className="text-[var(--primary)]" />
                        {t('select_customer_account', '1. Select Customer Account')}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {customers.length} {t('customers_count', 'Customers')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {t('search_select_customer', 'Search & Select Customer')} <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <Select
                            options={customers}
                            value={selectedOption}
                            onChange={setSelectedOption}
                            isLoading={isLoading}
                            placeholder={isBn ? 'প্রতিষ্ঠান বা মালিকের নাম লিখুন...' : 'Type organization or owner name...'}
                            isClearable
                            isSearchable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                        />
                    </div>

                    {selectedOption && (
                        <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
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
                </div>

                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? 'পরবর্তী পেজে কাস্টমারের সর্বশেষ ইনভয়েসের মূল্য স্বয়ংক্রিয়ভাবে লোড হবে।'
                            : 'Customer last-invoice pricing will auto-load on the next screen.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                    >
                        {t('go_to_sale', 'Go to Sale')} <ArrowRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Sale;
