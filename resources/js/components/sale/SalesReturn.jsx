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
            SweetAlert.warning('Validation', 'Please enter an invoice number.');
            return;
        }

        const confirmResult = await SweetAlert.confirm(
            'Confirm Return',
            `Are you sure you want to process a return for invoice ${invoiceNo.trim()}?`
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
                            {t('sales_return', 'Sales Return')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('sales_return_sub', 'Enter a sales invoice number to load returnable items.')}
                        </p>
                    </div>
                </div>

                {canViewReturnList && (
                    <button
                        type="button"
                        onClick={() => navigate('/sales-return-list')}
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
                        {t('view_sales_return_list', 'View Sales Return List')}
                    </button>
                )}
            </div>

            {/* INVOICE INPUT CARD */}
            {canCreateReturn && (
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                    <FileText size={13} className="text-[var(--primary)]" />
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        {t('enter_sales_invoice', '1. Enter Sales Invoice Number')}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5">
                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                        {t('invoice_number', 'Invoice Number')} <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                        type="text"
                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition shadow-none"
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

                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? 'ইনভয়েসের অবশিষ্ট রিটার্নযোগ্য পরিমাণই শুধুমাত্র রিটার্ন করা যাবে।'
                            : 'Only remaining returnable quantities from the invoice can be returned.'}
                    </span>
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={loading || !invoiceNo.trim()}
                        className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                    >
                        {loading ? t('validating_invoice', 'Validating Invoice...') : t('go_for_return', 'Go For Return')} <ArrowRight size={14} />
                    </button>
                </div>
            </div>
            )}
        </div>
    );
};

export default SalesReturn;
