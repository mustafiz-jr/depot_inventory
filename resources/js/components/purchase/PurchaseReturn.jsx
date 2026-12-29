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
                        <RotateCcw size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('purchase_return', 'Purchase Return')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('purchase_return_sub', 'Select a supplier account to return products from stock.')}
                        </p>
                    </div>
                </div>

                {canViewReturnList && (
                    <button
                        type="button"
                        onClick={() => navigate('/purchase-return-list')}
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
                        {t('view_purchase_return_list', 'View Purchase Return List')}
                    </button>
                )}
            </div>

            {/* SUPPLIER SELECTION CARD */}
            {canCreateReturn && (
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <UserCircle size={13} className="text-[var(--primary)]" />
                        {t('product_return_from_stock', '1. Product Return from Stock')}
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
                        <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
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
                                <span className="font-medium text-[var(--text-primary)]">
                                    {selectedSupplier.phone || 'N/A'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] flex items-center gap-1">
                                    <MapPin size={11} /> {isBn ? 'ঠিকানা' : 'Address'}
                                </span>
                                <span className="font-medium text-[var(--text-primary)] truncate block">
                                    {selectedSupplier.address || 'N/A'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? 'কনফার্ম করলে স্টক এবং সাপ্লায়ার লেজার স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                            : 'Stock quantities and supplier ledger will update upon confirmation.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleStockReturn}
                        disabled={!selectedSupplier}
                        className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                    >
                        {t('go_to_purchase_return', 'Go to Purchase Return')} <ArrowRight size={14} />
                    </button>
                </div>
            </div>
            )}
        </div>
    );
}
