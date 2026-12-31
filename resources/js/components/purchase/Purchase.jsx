import React, { useState, useEffect } from 'react';
import {
    ShoppingCart,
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

const Purchase = ({ onNext }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { hasPermission } = usePermissions();
    const canCreatePurchase = hasPermission('purchase.create');
    const canViewPurchaseList = hasPermission('purchase.view');

    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'var(--neu-surface, var(--bg-card))',
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--neu-bevel, var(--border))',
            borderRadius: '12px',
            fontSize: '0.875rem',
            minHeight: '40px',
            height: '40px',
            boxShadow: state.isFocused
                ? '0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)'
                : 'var(--neu-inset-sm)',
            transition: 'all 150ms ease',
            '&:hover': { borderColor: 'var(--primary)' },
        }),
        valueContainer: (base) => ({ ...base, height: '38px', padding: '0 10px' }),
        indicatorsContainer: (base) => ({ ...base, height: '38px' }),
        singleValue: (base) => ({ ...base, color: 'var(--text-primary)' }),
        input: (base) => ({ ...base, color: 'var(--text-primary)', margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: 'var(--text-muted)' }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: 'var(--neu-surface, var(--bg-card))',
            border: '1px solid var(--neu-bevel, var(--border))',
            borderRadius: '14px',
            boxShadow: 'var(--neu-shadow-lg)',
            overflow: 'hidden',
            padding: '4px',
        }),
        option: (base, state) => ({
            ...base,
            fontSize: '0.875rem',
            borderRadius: '9px',
            backgroundColor: state.isSelected
                ? 'var(--primary)'
                : state.isFocused
                    ? 'var(--bg-hover)'
                    : 'transparent',
            color: state.isSelected ? '#ffffff' : 'var(--text-primary)',
            cursor: 'pointer',
        }),
    };

    useEffect(() => {
        if (!canCreatePurchase) return;
        const fetchSuppliers = async () => {
            setIsLoading(true);
            try {
                const response = await fetch('/api/supplier-list');
                const data = await response.json();

                const formattedOptions = (Array.isArray(data) ? data : []).map((s) => ({
                    value: s.id,
                    label: `${s.company_name} | (${s.agent_name})`,
                    email: s.email,
                    phone: s.phone,
                    address: s.address,
                    balance: s.balance || 0,
                    depot_id: s.depot_id,
                    company_name: s.company_name,
                    agent_name: s.agent_name,
                }));

                setSuppliers(formattedOptions);
            } catch (error) {
                console.error('Error fetching suppliers:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, [canCreatePurchase]);

    const handleProceed = () => {
        if (selectedOption) {
            const stateData = {
                supplierId: selectedOption.value,
                supplierName: selectedOption.company_name,
                supplierEmail: selectedOption.email,
                supplierPhone: selectedOption.phone,
                supplierAddress: selectedOption.address,
                supplierBalance: selectedOption.balance,
                depotId: selectedOption.depot_id,
            };

            if (onNext) onNext(stateData);

            navigate('/purchase-create', { state: { supplierId: selectedOption.value } });
        }
    };

    return (
        <div className="w-full p-3 sm:p-4 space-y-3.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: 'var(--primary)' }}
                    >
                        <ShoppingCart size={19} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('product_purchase', 'Product Purchase')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t('product_purchase_sub', 'Select a supplier account to start creating a new purchase invoice.')}
                        </p>
                    </div>
                </div>

                {canViewPurchaseList && (
                    <button
                        type="button"
                        onClick={() => navigate('/purchase-list')}
                        className="h-9 lg:h-10 px-4 rounded-xl neu-btn text-[var(--primary)] text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                    >
                        <List size={15} />
                        {t('view_purchase_list', 'View Purchase List')}
                    </button>
                )}
            </div>

            {/* SUPPLIER SELECTION CARD */}
            {canCreatePurchase && (
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs lg:text-sm font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={15} className="text-[var(--primary)]" />
                        {t('select_supplier_account', '1. Select Supplier Account')}
                    </span>
                    <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                        {suppliers.length} {t('suppliers_count', 'Suppliers')}
                    </span>
                </div>

                <div className="p-4 space-y-3.5">
                    <div>
                        <label className="text-[13px] lg:text-sm font-semibold text-[var(--text-secondary)] block mb-1.5">
                            {t('search_select_supplier', 'Search & Select Supplier')} <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <Select
                            options={suppliers}
                            value={selectedOption}
                            onChange={setSelectedOption}
                            isLoading={isLoading}
                            placeholder={isBn ? 'কোম্পানি বা প্রতিনিধির নাম লিখুন...' : 'Type company or agent name...'}
                            isClearable
                            isSearchable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                        />
                    </div>

                    {selectedOption && (
                        <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs lg:text-[13px]">
                            <div>
                                <span className="text-[var(--text-muted)] block">{isBn ? 'কোম্পানি / প্রতিনিধি' : 'Company / Agent'}</span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    {selectedOption.company_name} ({selectedOption.agent_name})
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <Phone size={11} /> {isBn ? 'যোগাযোগ' : 'Contact'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                                    {selectedOption.phone || (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <MapPin size={11} /> {isBn ? 'ঠিকানা' : 'Address'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] truncate block">
                                    {selectedOption.address || (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs lg:text-[13px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isBn
                            ? 'পরবর্তী পেজে সাপ্লায়ারের পণ্য ও ক্রয়মূল্য স্বয়ংক্রিয়ভাবে লোড হবে।'
                            : 'Supplier products and purchase rates will auto-load on the next screen.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className="h-9 lg:h-10 px-5 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                    >
                        {t('go_to_purchase', 'Go to Purchase')} <ArrowRight size={15} />
                    </button>
                </div>
            </div>
            )}
        </div>
    );
};

export default Purchase;
