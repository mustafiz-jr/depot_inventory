import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FileText,
    List,
    RotateCcw,
    ArrowRight,
    CheckCircle2,
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';

const SalesReturn = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { hasPermission } = usePermissions();
    const canCreateReturn = hasPermission('sales_return.create');
    const canViewReturnList = hasPermission('sales_return.view');
    const [invoiceNo, setInvoiceNo] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleProceed = async () => {
        if (!invoiceNo.trim()) {
            SweetAlert.warning(
                isBn ? 'যাচাইকরণ ত্রুটি' : 'Validation',
                isBn ? 'অনুগ্রহ করে একটি ইনভয়েস নম্বর লিখুন।' : 'Please enter an invoice number.'
            );
            return;
        }

        const confirmResult = await SweetAlert.confirm(
            isBn ? 'রিটার্ন নিশ্চিত করুন' : 'Confirm Return',
            isBn
                ? `আপনি কি নিশ্চিতভাবে ইনভয়েস ${invoiceNo.trim()}-এর রিটার্ন প্রক্রিয়া করতে চান?`
                : `Are you sure you want to process a return for invoice ${invoiceNo.trim()}?`
        );
        if (!confirmResult.isConfirmed) return;

        setLoading(true);
        try {
            const res = await axios.get(`/api/sales-return-create?invoice_no=${invoiceNo.trim()}`);

            if (res.data.status === 'success') {
                navigate('/sales-return-create', {
                    state: {
                        customer: res.data.customer,
                        returnableProducts: res.data.returnable_products,
                        users: res.data.users,
                        sale: res.data.sale,
                        invoiceNo: invoiceNo.trim(),
                    },
                });
            } else {
                SweetAlert.error('Error', res.data.message || 'Invoice not found or depot mismatch.');
            }
        } catch (error) {
            const msg = error.response?.data?.message || 'Failed to fetch invoice data.';
            SweetAlert.error('Error', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="neu-sales-return w-full p-2.5 sm:p-3 space-y-3">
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
                            {t('sales_return', 'Sales Return')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t('sales_return_sub', 'Enter a sales invoice number to load returnable items.')}
                        </p>
                    </div>
                </div>

                {canViewReturnList && (
                    <button
                        type="button"
                        onClick={() => navigate('/sales-return-list')}
                        className="h-9 lg:h-10 px-4 rounded-xl neu-btn text-[var(--primary)] text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                    >
                        <List size={15} />
                        {t('view_sales_return_list', 'View Sales Return List')}
                    </button>
                )}
            </div>

            {/* INVOICE INPUT CARD */}
            {canCreateReturn && (
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-1.5">
                    <FileText size={14} className="text-[var(--primary)]" />
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                        {t('enter_sales_invoice', '1. Enter Sales Invoice Number')}
                    </span>
                </div>

                <div className="p-4">
                    <label className="text-[13px] font-semibold text-[var(--text-secondary)] block mb-1.5">
                        {t('invoice_number', 'Invoice Number')} <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                        type="text"
                        className="neu-well-inline w-full h-10 px-3 rounded-xl border border-[var(--neu-bevel)] bg-[var(--neu-surface-deep,var(--bg-subtle))] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition"
                        placeholder={isBn ? 'যেমন: SI-250101000001' : 'e.g. SI-250101000001'}
                        value={invoiceNo}
                        onChange={(e) => setInvoiceNo(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && invoiceNo.trim() && !loading) {
                                handleProceed();
                            }
                        }}
                    />
                </div>

                <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isBn
                            ? 'ইনভয়েসের অবশিষ্ট রিটার্নযোগ্য পরিমাণই শুধুমাত্র রিটার্ন করা যাবে।'
                            : 'Only remaining returnable quantities from the invoice can be returned.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={loading || !invoiceNo.trim()}
                        className="h-9 lg:h-10 px-5 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                    >
                        {loading ? t('validating_invoice', 'Validating Invoice...') : t('go_for_return', 'Go For Return')} <ArrowRight size={15} />
                    </button>
                </div>
            </div>
            )}
            <style>{`
                @media (min-width: 1024px) {
                    .neu-sales-return h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-sales-return p {
                        font-size: 0.875rem !important;
                    }
                    .neu-sales-return label {
                        font-size: 0.86rem !important;
                    }
                    .neu-sales-return input {
                        font-size: 0.92rem !important;
                    }
                    .neu-sales-return button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default SalesReturn;
