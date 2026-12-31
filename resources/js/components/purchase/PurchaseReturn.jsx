import React, { useState, useEffect } from 'react';
import {
    RotateCcw,
    UserCircle,
    List,
    ArrowRight,
    Phone,
    MapPin,
    CheckCircle2,
} from 'lucide-react';
import Select from 'react-select';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';

export default function PurchaseReturn() {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { hasPermission } = usePermissions();
    const canCreateReturn = hasPermission('purchase_return.create');
    const canViewReturnList = hasPermission('purchase_return.view');
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [loading, setLoading] = useState(false);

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

    const depotId = localStorage.getItem('depot_id');
    const navigate = useNavigate();

    useEffect(() => {
        if (!canCreateReturn) return;
        const fetchSuppliers = async () => {
            try {
                setLoading(true);
                const response = await axios.get('/api/supplier-list');

                const filteredSuppliers = (response.data || []).filter(
                    (supplier) => String(supplier.depot_id) === String(depotId)
                );

                const options = filteredSuppliers.map((sup) => ({
                    value: sup.id,
                    label: `${sup.company_name} | (${sup.agent_name})`,
                    ...sup,
                }));

                setSuppliers(options);
            } catch (error) {
                SweetAlert.error(
                    isBn ? 'লোড ত্রুটি' : 'Fetch Error',
                    isBn ? 'সাপ্লায়ার তালিকা লোড করা যায়নি।' : 'Failed to load supplier list.'
                );
            } finally {
                setLoading(false);
            }
        };

        if (depotId) {
            fetchSuppliers();
        } else {
            SweetAlert.error(
                isBn ? 'সেশন ত্রুটি' : 'Session Error',
                isBn ? 'ডিপো তথ্য পাওয়া যায়নি। অনুগ্রহ করে আবার লগইন করুন।' : 'Depot information not found. Please log in again.'
            );
        }
    }, [depotId, canCreateReturn]);

    const handleStockReturn = () => {
        if (!selectedSupplier) {
            return SweetAlert.error(
                isBn ? 'নির্বাচন আবশ্যক' : 'Selection Required',
                isBn ? 'অনুগ্রহ করে প্রথমে একটি সাপ্লায়ার নির্ধারণ করুন।' : 'Please search and select a supplier first.'
            );
        }

        SweetAlert.confirm(
            isBn ? 'রিটার্ন এগিয়ে নিতে চান?' : 'Proceed with Return?',
            isBn
                ? `আপনি ${selectedSupplier.label}-এর জন্য রিটার্ন শুরু করতে যাচ্ছেন।`
                : `You are initiating a return for ${selectedSupplier.label}.`
        ).then((result) => {
            if (result.isConfirmed) {
                navigate('/purchase-return-create', {
                    state: { supplierId: selectedSupplier.value },
                });
            }
        });
    };

    return (
        <div className="neu-purchase-return w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: 'var(--primary)' }}
                    >
                        <RotateCcw size={19} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('purchase_return', 'Purchase Return')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t('purchase_return_sub', 'Select a supplier account to return products from stock.')}
                        </p>
                    </div>
                </div>

                {canViewReturnList && (
                    <button
                        type="button"
                        onClick={() => navigate('/purchase-return-list')}
                        className="h-9 lg:h-10 px-4 rounded-xl neu-btn text-[var(--primary)] text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                    >
                        <List size={15} />
                        {t('view_purchase_return_list', 'View Purchase Return List')}
                    </button>
                )}
            </div>

            {/* SUPPLIER SELECTION CARD */}
            {canCreateReturn && (
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={14} className="text-[var(--primary)]" />
                        {t('product_return_from_stock', '1. Product Return from Stock')}
                    </span>
                    <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                        {suppliers.length} {t('suppliers_count', 'Suppliers')}
                    </span>
                </div>

                <div className="p-4 space-y-3">
                    <div>
                        <label className="text-[13px] font-semibold text-[var(--text-secondary)] block mb-1.5">
                            {t('search_select_supplier', 'Search & Select Supplier')} <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <Select
                            options={suppliers}
                            value={selectedSupplier}
                            isLoading={loading}
                            onChange={setSelectedSupplier}
                            placeholder={isBn ? 'সাপ্লায়ার খুঁজতে টাইপ করুন...' : 'Type to search supplier...'}
                            isClearable
                            isSearchable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            className="react-select-container"
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                        />
                    </div>

                    {selectedSupplier && (
                        <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div>
                                <span className="text-[var(--text-muted)] block">{isBn ? 'কোম্পানি / এজেন্ট' : 'Company / Agent'}</span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    {selectedSupplier.company_name} ({selectedSupplier.agent_name})
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <Phone size={11} /> {isBn ? 'যোগাযোগ' : 'Contact'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                                    {selectedSupplier.phone || (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <MapPin size={11} /> {isBn ? 'ঠিকানা' : 'Address'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] truncate block">
                                    {selectedSupplier.address || (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isBn
                            ? 'কনফার্ম করলে স্টক এবং সাপ্লায়ার লেজার স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                            : 'Stock quantities and supplier ledger will update upon confirmation.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleStockReturn}
                        disabled={!selectedSupplier}
                        className="h-9 lg:h-10 px-5 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                    >
                        {t('go_to_purchase_return', 'Go to Purchase Return')} <ArrowRight size={15} />
                    </button>
                </div>
            </div>
            )}
            <style>{`
                @media (min-width: 1024px) {
                    .neu-purchase-return h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-purchase-return p {
                        font-size: 0.875rem !important;
                    }
                    .neu-purchase-return label {
                        font-size: 0.86rem !important;
                    }
                    .neu-purchase-return .react-select__control {
                        font-size: 0.92rem !important;
                    }
                    .neu-purchase-return button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
}
