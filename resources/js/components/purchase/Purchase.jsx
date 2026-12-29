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
    const { t } = useLanguage();
    const { hasPermission } = usePermissions();
    const canCreatePurchase = hasPermission('purchase.create');
    const canViewPurchaseList = hasPermission('purchase.view');

    const [suppliers, setSuppliers] = useState([]);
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
                        <ShoppingCart size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('product_purchase', 'Product Purchase')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('product_purchase_sub', 'Select a supplier account to start creating a new purchase invoice.')}
                        </p>
                    </div>
                </div>

                {canViewPurchaseList && (
                    <button
                        type="button"
                        onClick={() => navigate('/purchase-list')}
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
                        {t('view_purchase_list', 'View Purchase List')}
                    </button>
                )}
            </div>

            {/* SUPPLIER SELECTION CARD */}
            {canCreatePurchase && (
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={13} className="text-[var(--primary)]" />
                        {t('select_supplier_account', '1. Select Supplier Account')}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {suppliers.length} {t('suppliers_count', 'Suppliers')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {t('search_select_supplier', 'Search & Select Supplier')} <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <Select
                            options={suppliers}
                            value={selectedOption}
                            onChange={setSelectedOption}
                            isLoading={isLoading}
                            placeholder="Type company or agent name..."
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
                                <span className="text-[var(--text-muted)] block">Company / Agent</span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    {selectedOption.company_name} ({selectedOption.agent_name})
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <Phone size={11} /> Contact
                                </span>
                                <span className="font-medium text-[var(--text-primary)]">
                                    {selectedOption.phone || 'N/A'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <MapPin size={11} /> Address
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
                        Supplier products and purchase rates will auto-load on the next screen.
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                    >
                        {t('go_to_purchase', 'Go to Purchase')} <ArrowRight size={14} />
                    </button>
                </div>
            </div>
            )}
        </div>
    );
};

export default Purchase;
