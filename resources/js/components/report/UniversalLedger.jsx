import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Printer, ArrowLeft, EditIcon, Trash } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions, AccessDenied } from '../permission/PermissionContext';

const DEPOT_COLORS = [
    '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
    '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
    '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
    '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BN_MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

const toBnDigits = (val) => String(val ?? '').replace(/\d/g, (d) => BN_DIGITS[d]);

const localizeText = (val, isBn) => (isBn ? toBnDigits(val) : String(val ?? ''));

const formatCurrency = (value, isBn = false) => {
    const v = Number(value) || 0;
    const formatted = v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return isBn ? toBnDigits(formatted) : formatted;
};

const formatDateDMY = (dateString, isBn = false) => {
    if (!dateString) return isBn ? 'প্রযোজ্য নয়' : 'N/A';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return localizeText(dateString, isBn);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const out = `${dd}-${mm}-${yyyy}`;
    return isBn ? toBnDigits(out) : out;
};

const formatPrintedAt = (isBn = false) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hours24 = now.getHours();
    const ampm = hours24 >= 12 ? 'PM' : 'AM';
    const hh = String(hours24 % 12 || 12).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    if (isBn) {
        return `${toBnDigits(dd)}-${BN_MONTHS[now.getMonth()]}-${toBnDigits(yyyy)} ${toBnDigits(hh)}:${toBnDigits(min)} ${ampm}`;
    }
    const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${dd}-${enMonths[now.getMonth()]}-${yyyy} ${hh}:${min} ${ampm}`;
};

const TOKEN_BN = {
    sale: 'বিক্রয়',
    sales: 'বিক্রয়',
    credit_sale: 'বাকিতে বিক্রয়',
    'credit sale': 'বাকিতে বিক্রয়',
    sales_return: 'বিক্রয় ফেরত',
    'sales return': 'বিক্রয় ফেরত',
    return: 'ফেরত',
    purchase: 'ক্রয়',
    purchase_return: 'ক্রয় ফেরত',
    'purchase return': 'ক্রয় ফেরত',
    payment: 'পেমেন্ট',
    payment_adjustment: 'পেমেন্ট সমন্বয়',
    'payment adjustment': 'পেমেন্ট সমন্বয়',
    due_collection: 'বাকি আদায়',
    'due collection': 'বাকি আদায়',
    adjustment: 'সমন্বয়',
    collection: 'কালেকশন',
    opening_balance: 'প্রারম্ভিক ব্যালেন্স',
    'opening balance': 'প্রারম্ভিক ব্যালেন্স',
    cash: 'নগদ',
    cash_payment: 'নগদ পেমেন্ট',
    'cash payment': 'নগদ পেমেন্ট',
    'hand cash': 'হাতে নগদ',
    bank: 'ব্যাংক',
    bank_payment: 'ব্যাংক পেমেন্ট',
    'bank payment': 'ব্যাংক পেমেন্ট',
    bank_transfer: 'ব্যাংক ট্রান্সফার',
    'bank transfer': 'ব্যাংক ট্রান্সফার',
    mobile_banking: 'মোবাইল ব্যাংকিং',
    'mobile banking': 'মোবাইল ব্যাংকিং',
    mobile_bank: 'মোবাইল ব্যাংকিং',
    'mobile bank': 'মোবাইল ব্যাংকিং',
    bkash: 'বিকাশ',
    nagad: 'নগদ (অ্যাপ)',
    rocket: 'রকেট',
    upay: 'উপায়',
    check: 'চেক',
    cheque: 'চেক',
    card: 'কার্ড',
    discount: 'কমিশন / ছাড়',
    commission: 'কমিশন',
    gift: 'গিফট',
    damage: 'ড্যামেজ',
    other: 'অন্যান্য',
    salary: 'বেতন',
    salary_payment: 'বেতন প্রদান',
    'salary payment': 'বেতন প্রদান',
    salary_paid: 'বেতন প্রদান',
    'salary paid': 'বেতন প্রদান',
    salary_generated: 'বেতন তৈরি',
    'salary generated': 'বেতন তৈরি',
    monthly_salary: 'মাসিক বেতন',
    'monthly salary': 'মাসিক বেতন',
    advance: 'অগ্রিম',
    bonus: 'বোনাস',
    deduction: 'কর্তন',
    loan: 'ঋণ',
    loan_taken: 'ঋণ গ্রহণ',
    'loan taken': 'ঋণ গ্রহণ',
    loan_payment: 'ঋণ পরিশোধ',
    'loan payment': 'ঋণ পরিশোধ',
    loan_interest: 'ঋণের সুদ',
    'loan interest': 'ঋণের সুদ',
    interest: 'সুদ',
    principal: 'মূল টাকা',
    individual: 'ব্যক্তিগত',
    ngo: 'এনজিও',
    company: 'কোম্পানি',
    family: 'পারিবারিক',
    friend: 'বন্ধু',
    system: 'সিস্টেম',
    approved: 'অনুমোদিত',
};

const translateToken = (raw, isBn) => {
    if (!raw) return '';
    const str = String(raw).trim();
    if (str.includes('|')) {
        return str
            .split('|')
            .map((part) => translateToken(part, isBn))
            .join(' | ');
    }
    const key = str.toLowerCase();
    if (isBn) {
        if (TOKEN_BN[key]) return TOKEN_BN[key];
        const normalized = key.replace(/_/g, ' ');
        if (TOKEN_BN[normalized]) return TOKEN_BN[normalized];
        return toBnDigits(str);
    }
    return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const UniversalLedger = () => {
    const { t, lang, isBangla } = useLanguage();
    const { hasPermission, loaded: permissionsLoaded } = usePermissions();
    const isBn = Boolean(isBangla || lang === 'bn');
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    const type = queryParams.get('type') || 'customer';
    const requiredLedgerPerm =
        type === 'supplier'
            ? 'supplier_ledger.view'
            : type === 'employee'
                ? 'employee_ledger.view'
                : type === 'loan'
                    ? 'loans.view'
                    : 'customer_ledger.view';
    const ledgerEditPerm =
        type === 'supplier'
            ? 'supplier_ledger.edit'
            : type === 'employee'
                ? 'employee_ledger.edit'
                : type === 'loan'
                    ? 'loan_ledger.edit'
                    : 'customer_ledger.edit';
    const ledgerDeletePerm =
        type === 'supplier'
            ? 'supplier_ledger.delete'
            : type === 'employee'
                ? 'employee_ledger.delete'
                : type === 'loan'
                    ? 'loan_ledger.delete'
                    : 'customer_ledger.delete';
    const canViewThisLedger = permissionsLoaded && hasPermission(requiredLedgerPerm);
    const canEditLedger = permissionsLoaded && hasPermission(ledgerEditPerm);
    const canDeleteLedger = permissionsLoaded && hasPermission(ledgerDeletePerm);
    const entityId = queryParams.get('id');
    const startDate = queryParams.get('start_date');
    const endDate = queryParams.get('end_date');
    const depotId = queryParams.get('depot_id');

    const depotName = localStorage.getItem('depot_name');
    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem('user_role');
    const authUserName = localStorage.getItem('user_name') || (isBn ? 'সিস্টেম' : 'System');

    const effectiveDepotId = Number(depotId && depotId !== 'null' ? depotId : storedDepotId) || 1;
    const accentColor = DEPOT_COLORS[Math.max(0, effectiveDepotId - 1) % DEPOT_COLORS.length];

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [entityInfo, setEntityInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    const config = useMemo(() => {
        const base = {
            customer: {
                api: '/api/customer-ledger-show',
                idKey: 'customer_id',
                title: isBn ? 'কাস্টমার লেজার বিবরণী' : 'Customer Ledger Statement',
                debitLabel: isBn ? 'ডেবিট (বিক্রয় / বাকি)' : 'Debit (Sale / Due)',
                creditLabel: isBn ? 'ক্রেডিট (কালেকশন)' : 'Credit (Collection)',
                deleteApi: '/api/customer-ledger-delete',
                editPath: '/dashboard/customer-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry?.transaction_type) parts.push(translateToken(entry.transaction_type, isBn));
                    if (entry.payment_method) parts.push(translateToken(entry.payment_method, isBn));
                    if (entry.note) parts.push(localizeText(entry.note, isBn));
                    return parts.length ? parts.join(' | ') : '—';
                },
            },
            supplier: {
                api: '/api/supplier-ledger-show',
                idKey: 'supplier_id',
                title: isBn ? 'সাপ্লায়ার লেজার বিবরণী' : 'Supplier Ledger Statement',
                debitLabel: isBn ? 'ডেবিট (পরিশোধ)' : 'Debit (Payment)',
                creditLabel: isBn ? 'ক্রেডিট (ক্রয়)' : 'Credit (Purchase)',
                deleteApi: '/api/supplier-ledger-delete',
                editPath: '/dashboard/supplier-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.transaction_type) parts.push(translateToken(entry.transaction_type, isBn));
                    if (entry.payment_method) parts.push(translateToken(entry.payment_method, isBn));
                    if (entry.note) parts.push(localizeText(entry.note, isBn));
                    return parts.length ? parts.join(' | ') : '—';
                },
            },
            employee: {
                api: '/api/employee-ledger-show',
                idKey: 'employee_id',
                title: isBn ? 'কর্মচারী লেজার বিবরণী' : 'Employee Ledger Statement',
                debitLabel: isBn ? 'ডেবিট (বেতন প্রদান)' : 'Debit (Salary Paid)',
                creditLabel: isBn ? 'ক্রেডিট (বেতন তৈরি)' : 'Credit (Salary Generated)',
                deleteApi: '/api/employee-ledger-delete',
                editPath: '/dashboard/employee-salary/edit',
                idField: 'salary_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.payment_type) parts.push(translateToken(entry.payment_type, isBn));
                    if (entry.note) parts.push(localizeText(entry.note, isBn));
                    if (entry.base_salary) parts.push(`${isBn ? 'মূল বেতন' : 'Base'}: ${formatCurrency(entry.base_salary, isBn)}`);
                    if (entry.bonus) parts.push(`${isBn ? 'বোনাস' : 'Bonus'}: ${formatCurrency(entry.bonus, isBn)}`);
                    if (entry.deduction) parts.push(`${isBn ? 'কর্তন' : 'Deduction'}: ${formatCurrency(entry.deduction, isBn)}`);
                    return parts.length ? parts.join(' | ') : '—';
                },
            },
            loan: {
                api: '/api/loan-ledger-show',
                idKey: 'loan_id',
                title: isBn ? 'লোন লেজার বিবরণী' : 'Loan Ledger Statement',
                debitLabel: isBn ? 'ডেবিট (সুদ)' : 'Debit (Interest)',
                creditLabel: isBn ? 'ক্রেডিট (পরিশোধ)' : 'Credit (Payment)',
                deleteApi: '/api/loan-ledger-delete',
                editPath: '/dashboard/loan-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.payment_method) parts.push(translateToken(entry.payment_method, isBn));
                    if (entry.note) parts.push(localizeText(entry.note, isBn));
                    if (entry.principal_paid) parts.push(`${isBn ? 'আসল' : 'Principal'}: ${formatCurrency(entry.principal_paid, isBn)}`);
                    if (entry.interest_paid) parts.push(`${isBn ? 'সুদ' : 'Interest'}: ${formatCurrency(entry.interest_paid, isBn)}`);
                    return parts.length ? parts.join(' | ') : '—';
                },
            },
        };
        return base[type] || base.customer;
    }, [type, isBn]);

    const fetchLedgerData = async () => {
        if (!entityId || !type) return;
        setLoading(true);
        try {
            const params = {
                start_date: startDate,
                end_date: endDate,
                depot_id: depotId,
                [config.idKey]: entityId,
            };
            const response = await axios.get(config.api, { params });

            if (response.data && response.data.status === 'success') {
                setLedgerEntries(response.data.ledger_data || []);
                setOpeningBalance(Number(response.data.opening_balance) || 0);
                setEntityInfo(response.data.meta?.[type] || null);
            } else {
                throw new Error(response.data?.message || 'Invalid response format');
            }
        } catch (err) {
            console.error('Fetch error:', err);
            const errorMsg =
                err.response?.data?.message ||
                err.message ||
                (isBn ? 'লেজার ডেটা লোড করা যায়নি।' : 'Could not fetch ledger data.');
            SweetAlert.error(isBn ? 'ব্যর্থ হয়েছে!' : 'Failed!', errorMsg);
            setLedgerEntries([]);
            setOpeningBalance(0);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!permissionsLoaded) return;
        if (!canViewThisLedger) {
            setLoading(false);
            return;
        }
        fetchLedgerData();
    }, [entityId, type, startDate, endDate, depotId, permissionsLoaded, canViewThisLedger]);

    const rows = useMemo(() => {
        let running = openingBalance;
        return ledgerEntries.map((entry, idx) => {
            const debit = Number(entry.debit) || 0;
            const credit = Number(entry.credit) || 0;

            if (type === 'supplier' || type === 'employee') {
                running = running + debit - credit;
            } else {
                running = running + credit - debit;
            }
            return {
                ...entry,
                sl: idx + 1,
                debit,
                credit,
                balance: running,
                payment_id: entry.payment_id || null,
                salary_id: entry.salary_id || null,
            };
        });
    }, [ledgerEntries, openingBalance, type]);

    const handleDelete = async (row) => {
        const ledgerId = row.id;
        if (!ledgerId) {
            SweetAlert.error(
                isBn ? 'মুছে ফেলা যাবে না' : 'Cannot Delete',
                isBn ? 'কোনো লেজার এন্ট্রি পাওয়া যায়নি।' : 'No ledger entry found.'
            );
            return;
        }

        const confirmed = await SweetAlert.confirm(
            isBn ? 'আপনি কি নিশ্চিত?' : 'Are you sure?',
            isBn ? 'এই লেনদেনটি স্থায়ীভাবে মুছে ফেলা হবে!' : 'This transaction will be permanently deleted!',
            isBn ? 'হ্যাঁ, মুছে ফেলুন' : 'Yes, Delete it'
        );
        if (!confirmed.isConfirmed) return;

        try {
            await axios.delete(`${config.deleteApi}/${ledgerId}`, {
                params: {
                    supplier_id: row.supplier_id,
                    depot_id: row.depot_id,
                    ...(row.payment_id && { payment_id: row.payment_id }),
                },
            });
            SweetAlert.toast(isBn ? 'লেনদেন সফলভাবে মুছে ফেলা হয়েছে।' : 'Deleted! Transaction deleted successfully.', 'success');
            fetchLedgerData();
        } catch (err) {
            console.error(err);
            const msg =
                err.response?.data?.message ||
                (isBn ? 'কিছু একটা সমস্যা হয়েছে।' : 'Something went wrong.');
            SweetAlert.error(isBn ? 'মুছে ফেলা ব্যর্থ' : 'Delete Failed', msg);
        }
    };

    const handleEdit = (row) => {
        const targetId = config.idField === 'salary_id' ? row.salary_id : row.payment_id;
        if (!targetId) {
            SweetAlert.error(
                isBn ? 'এডিট করা যাবে না' : 'Cannot Edit',
                isBn ? 'সংশ্লিষ্ট কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।' : 'No associated payment record found.'
            );
            return;
        }
        navigate(`${config.editPath}/${targetId}`);
    };

    const showActions = (canEditLedger || canDeleteLedger) && rows.some((r) => r.payment_id || r.salary_id);
    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
    const finalBalance = rows.length > 0 ? rows[rows.length - 1].balance : openingBalance;
    const printedAt = useMemo(() => formatPrintedAt(isBn), [isBn]);

    const renderEntityLeft = () => {
        const na = isBn ? 'প্রযোজ্য নয়' : 'N/A';
        const phoneEmail = entityInfo?.phone && entityInfo?.email
            ? `${localizeText(entityInfo.phone, isBn)} / ${entityInfo.email}`
            : (entityInfo?.phone ? localizeText(entityInfo.phone, isBn) : (entityInfo?.email || na));

        if (type === 'customer') {
            return (
                <>
                    <div><strong>{isBn ? 'কাস্টমার:' : 'Customer:'}</strong> <span className="ledger-entity-strong">{entityInfo?.organization_name || na}</span></div>
                    <div><strong>{isBn ? 'মালিক:' : 'Owner:'}</strong> {entityInfo?.owner_name || na}</div>
                    <div><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {phoneEmail}</div>
                    <div><strong>{isBn ? 'ঠিকানা:' : 'Address:'}</strong> {entityInfo?.address || na}</div>
                </>
            );
        }
        if (type === 'supplier') {
            return (
                <>
                    <div><strong>{isBn ? 'সাপ্লায়ার:' : 'Supplier:'}</strong> <span className="ledger-entity-strong">{entityInfo?.company_name || na}</span></div>
                    <div><strong>{isBn ? 'প্রতিনিধি:' : 'Agent:'}</strong> {entityInfo?.agent_name || na}</div>
                    <div><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {phoneEmail}</div>
                    <div><strong>{isBn ? 'ঠিকানা:' : 'Address:'}</strong> {entityInfo?.address || na}</div>
                </>
            );
        }
        if (type === 'employee') {
            return (
                <>
                    <div><strong>{isBn ? 'কর্মচারী:' : 'Employee:'}</strong> <span className="ledger-entity-strong">{entityInfo?.name || na}</span></div>
                    <div><strong>{isBn ? 'পদবি:' : 'Designation:'}</strong> {entityInfo?.designation || na}</div>
                    <div><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {phoneEmail}</div>
                    <div><strong>{isBn ? 'ঠিকানা:' : 'Address:'}</strong> {entityInfo?.address || na}</div>
                </>
            );
        }
        if (type === 'loan') {
            return (
                <>
                    <div><strong>{isBn ? 'ঋণদাতা:' : 'Lender:'}</strong> <span className="ledger-entity-strong">{entityInfo?.lender_name || na}</span></div>
                    <div><strong>{isBn ? 'ধরন:' : 'Type:'}</strong> {entityInfo?.lender_type ? translateToken(entityInfo.lender_type, isBn) : na}</div>
                    <div><strong>{isBn ? 'মূল টাকা:' : 'Principal:'}</strong> {formatCurrency(entityInfo?.principal_amount || 0, isBn)}</div>
                    {entityInfo?.note && <div><strong>{isBn ? 'নোট:' : 'Note:'}</strong> {localizeText(entityInfo.note, isBn)}</div>}
                </>
            );
        }
        return <div className="ledger-muted">{isBn ? 'কোনো তথ্য নেই' : 'No entity selected'}</div>;
    };

    if (!permissionsLoaded || loading) {
        return (
            <div className="flex justify-center items-center h-96">
                <BeatLoader color={accentColor} />
            </div>
        );
    }

    if (!canViewThisLedger) {
        return (
            <AccessDenied
                message={
                    isBn
                        ? 'আপনার ডিপো প্যাকেজে এই লেজারটি দেখার অনুমতি নেই।'
                        : 'This ledger is disabled for your depot package or role.'
                }
            />
        );
    }

    const totalCols = showActions ? 8 : 7;

    return (
        <div className="p-3 sm:p-5">
            {/* Top action bar */}
            <div className="flex justify-between items-center mb-4 print:hidden">
                <button className="back-btn" onClick={() => navigate(-1)}>
                    <ArrowLeft size={18} /> {t('back', isBn ? 'ফিরে যান' : 'Back')}
                </button>
                {hasPermission('reports.ledger_print') && (
                    <button
                        onClick={() => {
                            const params = new URLSearchParams({
                                type,
                                id: entityId,
                                start_date: startDate,
                                end_date: endDate,
                                lang,
                            });
                            if (depotId && depotId !== 'null') {
                                params.append('depot_id', depotId);
                            }
                            window.open(`/api/ledger-print?${params.toString()}`, '_blank');
                        }}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Printer size={16} /> {t('print_report', isBn ? 'প্রিন্ট রিপোর্ট' : 'Print Report')}
                    </button>
                )}
            </div>

            {/* Unified blade-style ledger sheet */}
            <div
                id="ledger-print-area"
                className={`ledger-sheet ${isBn ? 'is-bn-font' : ''}`}
                style={{ '--ledger-accent': accentColor }}
            >
                {depotName && (
                    <div className="ledger-watermark" aria-hidden="true">
                        {depotName}
                    </div>
                )}

                <div className="ledger-content">
                    {/* Center-aligned header with top-right brand logo */}
                    <div className="ledger-hdr">
                        <div className="ledger-hdr-spacer" />
                        <div className="ledger-hdr-center">
                            <h1 className="ledger-company-name">
                                {depotName || (isBn ? 'প্রতিষ্ঠানের নাম' : 'Company Name')}
                            </h1>
                            <div className={`ledger-report-title ${isBn ? 'is-bn' : 'is-en'}`}>
                                {config.title}
                            </div>
                        </div>
                        <div className="ledger-hdr-logo">
                            <img
                                src="/favicon/android-chrome-192x192.png"
                                alt="Torvexpos"
                                className="ledger-logo-img"
                            />
                        </div>
                    </div>
                    <div className="ledger-hdr-rule" />

                    {/* Borderless metadata section */}
                    <div className="ledger-info-row">
                        <div className="ledger-info-left">{renderEntityLeft()}</div>
                        <div className="ledger-info-right">
                            <div>
                                <strong>{isBn ? 'সময়কাল:' : 'Period:'}</strong>{' '}
                                {startDate ? formatDateDMY(startDate, isBn) : (isBn ? 'শুরু' : 'Start')} &rarr;{' '}
                                {endDate ? formatDateDMY(endDate, isBn) : (isBn ? 'শেষ' : 'End')}
                            </div>
                            <div>
                                <strong>{isBn ? 'প্রিন্টের সময়:' : 'Printed At:'}</strong>{' '}
                                {printedAt}
                            </div>
                            <div>
                                <strong>{isBn ? 'প্রস্তুতকারী:' : 'Generated By:'}</strong>{' '}
                                {authUserName}
                            </div>
                        </div>
                    </div>

                    {/* Data table */}
                    <div className="overflow-x-auto">
                        <table className="ledger-data-table">
                            <thead>
                                <tr>
                                    <th className="text-center" style={{ width: '5%' }}>{isBn ? 'ক্রমিক' : 'SL'}</th>
                                    <th className="text-center" style={{ width: '11%' }}>{isBn ? 'তারিখ' : 'Date'}</th>
                                    <th className="text-center" style={{ width: '14%' }}>{isBn ? 'রেফারেন্স নং' : 'Reference No.'}</th>
                                    <th className="text-left" style={{ width: showActions ? '25%' : '30%' }}>{isBn ? 'বিবরণ' : 'Particulars'}</th>
                                    <th className="text-right" style={{ width: '12%' }}>{config.debitLabel}</th>
                                    <th className="text-right" style={{ width: '12%' }}>{config.creditLabel}</th>
                                    <th className="text-right" style={{ width: '13%' }}>{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                                    {showActions && (
                                        <th className="text-center print:hidden" style={{ width: '8%' }}>{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="ledger-row-subtotal">
                                    <td colSpan={showActions ? 6 : 5} className="text-right">
                                        {isBn ? 'প্রারম্ভিক ব্যালেন্স:' : 'Opening Balance:'}
                                    </td>
                                    <td className="text-right">{formatCurrency(openingBalance, isBn)}</td>
                                    {showActions && <td className="print:hidden" />}
                                </tr>

                                {rows.length > 0 ? (
                                    rows.map((row, index) => {
                                        const hasId = !!(row.payment_id || row.salary_id);
                                        return (
                                            <tr key={row.id || index} className={index % 2 === 1 ? 'ledger-row-alt' : ''}>
                                                <td className="text-center ledger-muted">{localizeText(row.sl, isBn)}</td>
                                                <td className="text-center">{formatDateDMY(row.date, isBn)}</td>
                                                <td className="text-center font-medium">{row.reference_no ? localizeText(row.reference_no, isBn) : '—'}</td>
                                                <td className="text-left">{config.particularsBuilder(row)}</td>
                                                <td className="text-right tabular-nums">{formatCurrency(row.debit, isBn)}</td>
                                                <td className="text-right tabular-nums">{formatCurrency(row.credit, isBn)}</td>
                                                <td className={`text-right tabular-nums font-medium ${row.balance >= 0 ? 'ledger-pos' : 'ledger-neg'}`}>
                                                    {formatCurrency(row.balance, isBn)}
                                                </td>
                                                {showActions && (
                                                    <td className="text-center print:hidden">
                                                        {hasId ? (
                                                            <div className="flex justify-center gap-1.5">
                                                                {canEditLedger && (
                                                                    <button
                                                                        onClick={() => handleEdit(row)}
                                                                        className="btn btn-edit btn-tiny"
                                                                        title={isBn ? 'সম্পাদনা' : 'Edit'}
                                                                    >
                                                                        <EditIcon size={15} />
                                                                    </button>
                                                                )}
                                                                {canDeleteLedger && (
                                                                    <button
                                                                        onClick={() => handleDelete(row)}
                                                                        className="btn btn-delete btn-tiny"
                                                                        title={isBn ? 'মুছুন' : 'Delete'}
                                                                    >
                                                                        <Trash size={15} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="ledger-muted">—</span>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={totalCols} className="text-center ledger-muted italic py-6">
                                            {isBn
                                                ? 'নির্বাচিত সময়ে কোনো লেনদেনের তথ্য পাওয়া যায়নি।'
                                                : 'No transaction history found for this period.'}
                                        </td>
                                    </tr>
                                )}

                                {rows.length > 0 && (
                                    <tr className="ledger-row-net">
                                        <td colSpan={4} className="text-right">{isBn ? 'মোট:' : 'Total:'}</td>
                                        <td className="text-right tabular-nums">{formatCurrency(totalDebit, isBn)}</td>
                                        <td className="text-right tabular-nums">{formatCurrency(totalCredit, isBn)}</td>
                                        <td className="text-right tabular-nums">{formatCurrency(finalBalance, isBn)}</td>
                                        {showActions && <td className="print:hidden" />}
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Right-aligned summary box matching blade report */}
                    {rows.length > 0 && (
                        <div className="ledger-summary-wrap">
                            <table className="ledger-summary-table">
                                <tbody>
                                    <tr>
                                        <td className="text-left">
                                            {isBn ? 'মোট' : 'Total Accumulated'} {config.debitLabel}
                                        </td>
                                        <td className="text-right tabular-nums">
                                            {formatCurrency(totalDebit, isBn)} {isBn ? 'টাকা' : 'TK'}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td className="text-left">
                                            {isBn ? 'মোট' : 'Total Accumulated'} {config.creditLabel}
                                        </td>
                                        <td className="text-right tabular-nums">
                                            {formatCurrency(totalCredit, isBn)} {isBn ? 'টাকা' : 'TK'}
                                        </td>
                                    </tr>
                                    <tr className="ledger-summary-closing">
                                        <td className="text-left">
                                            {isBn ? 'সর্বশেষ স্থিতি ব্যালেন্স' : 'Closing Standing Balance'}
                                        </td>
                                        <td className="text-right tabular-nums">
                                            {formatCurrency(finalBalance, isBn)} {isBn ? 'টাকা' : 'TK'}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Minimal footer with single signature */}
                    <div className="ledger-footer">
                        <div className="ledger-muted text-xs">{isBn ? 'পৃষ্ঠা ১ / ১' : 'Page 1 / 1'}</div>
                        <div className="ledger-sig-line">
                            {isBn ? 'অনুমোদিত স্বাক্ষর' : 'Authorized Signature'}
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                .ledger-sheet {
                    position: relative;
                    background: var(--bg-card);
                    border: 1px solid var(--border);
                    border-radius: 8px;
                    padding: 28px 30px 24px;
                    overflow: hidden;
                    color: var(--text-primary);
                    font-size: 13px;
                    line-height: 1.45;
                }
                .ledger-sheet.is-bn-font {
                    font-family: 'Hind Siliguri', 'Kalpurush', 'Noto Sans Bengali', sans-serif;
                }
                .ledger-watermark {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%) rotate(-32deg);
                    font-size: clamp(32px, 5vw, 58px);
                    font-weight: 700;
                    color: var(--text-primary);
                    opacity: 0.04;
                    white-space: nowrap;
                    pointer-events: none;
                    user-select: none;
                    z-index: 0;
                }
                .ledger-content {
                    position: relative;
                    z-index: 1;
                }
                .ledger-hdr {
                    display: grid;
                    grid-template-columns: 60px 1fr 60px;
                    align-items: center;
                    gap: 8px;
                }
                .ledger-hdr-center {
                    text-align: center;
                }
                .ledger-company-name {
                    margin: 0;
                    font-size: clamp(20px, 2.4vw, 24px);
                    font-weight: 700;
                    color: var(--ledger-accent);
                    line-height: 1.15;
                }
                .ledger-report-title {
                    margin-top: 3px;
                    color: var(--text-secondary);
                    font-weight: 700;
                    letter-spacing: 0.2px;
                }
                .ledger-report-title.is-en {
                    font-family: 'Segoe Script', 'Brush Script MT', cursive;
                    font-size: 16.5px;
                }
                .ledger-report-title.is-bn {
                    font-style: italic;
                    font-size: 17px;
                }
                .ledger-hdr-logo {
                    display: flex;
                    justify-content: flex-end;
                    align-items: center;
                }
                .ledger-logo-img {
                    width: 46px;
                    height: 46px;
                    object-fit: contain;
                }
                .ledger-hdr-rule {
                    margin-top: 8px;
                    margin-bottom: 16px;
                    border-bottom: 2px solid var(--ledger-accent);
                }
                .ledger-info-row {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 16px;
                    margin-bottom: 16px;
                    font-size: 12.5px;
                    color: var(--text-secondary);
                    line-height: 1.6;
                }
                .ledger-info-right {
                    text-align: right;
                    white-space: nowrap;
                }
                .ledger-entity-strong {
                    color: var(--text-primary);
                    font-weight: 700;
                }
                .ledger-muted {
                    color: var(--text-muted, var(--text-secondary));
                }
                .ledger-pos { color: #16a34a; }
                .ledger-neg { color: #dc2626; }

                .ledger-data-table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 12.5px;
                }
                .ledger-data-table thead th {
                    background: color-mix(in srgb, var(--ledger-accent) 12%, var(--bg-card));
                    color: var(--ledger-accent);
                    font-weight: 700;
                    padding: 8px 8px;
                    border-top: 1px solid var(--border);
                    border-bottom: 1px solid var(--ledger-accent);
                    border-left: 1px solid var(--border);
                    border-right: 1px solid var(--border);
                    white-space: nowrap;
                }
                .ledger-data-table tbody td {
                    border-bottom: 1px solid var(--border);
                    border-left: 1px solid var(--border-subtle, var(--border));
                    border-right: 1px solid var(--border-subtle, var(--border));
                    padding: 7px 8px;
                    vertical-align: middle;
                    color: var(--text-primary);
                }
                .ledger-row-alt td {
                    background: var(--bg-subtle, rgba(148, 163, 184, 0.06));
                }
                .ledger-row-subtotal td {
                    background: var(--bg-subtle, rgba(148, 163, 184, 0.1));
                    font-weight: 700;
                    border-bottom: 1px solid var(--border);
                    color: var(--text-primary);
                }
                .ledger-row-net td {
                    background: color-mix(in srgb, var(--ledger-accent) 7%, var(--bg-card));
                    font-weight: 700;
                    font-size: 13px;
                    color: var(--ledger-accent);
                    padding: 8px 8px;
                }
                .ledger-data-table thead th.text-left,
                .ledger-data-table tbody td.text-left { text-align: left; }
                .ledger-data-table thead th.text-right,
                .ledger-data-table tbody td.text-right { text-align: right; }
                .ledger-data-table thead th.text-center,
                .ledger-data-table tbody td.text-center { text-align: center; }

                .ledger-summary-wrap {
                    display: flex;
                    justify-content: flex-end;
                    margin-top: 16px;
                }
                .ledger-summary-table {
                    width: 100%;
                    max-width: 390px;
                    border: 1px solid var(--border);
                    border-collapse: collapse;
                    font-size: 12.5px;
                }
                .ledger-summary-table td {
                    padding: 7px 10px;
                    border-bottom: 1px solid var(--border-subtle, var(--border));
                    color: var(--text-secondary);
                }
                .ledger-summary-closing td {
                    background: color-mix(in srgb, var(--ledger-accent) 8%, var(--bg-card));
                    border-top: 1px solid var(--ledger-accent);
                    border-bottom: 1px solid var(--ledger-accent);
                    font-weight: 700;
                    font-size: 13.5px;
                    color: var(--ledger-accent);
                    padding: 8px 10px;
                }

                .ledger-footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-end;
                    margin-top: 44px;
                }
                .ledger-sig-line {
                    width: 190px;
                    border-top: 1px solid var(--text-secondary);
                    padding-top: 5px;
                    text-align: center;
                    font-size: 12px;
                    font-weight: 700;
                    color: var(--text-primary);
                }

                @media (max-width: 640px) {
                    .ledger-sheet { padding: 18px 14px; }
                    .ledger-hdr { grid-template-columns: 36px 1fr 36px; }
                    .ledger-logo-img { width: 34px; height: 34px; }
                    .ledger-info-row { flex-direction: column; gap: 10px; }
                    .ledger-info-right { text-align: left; white-space: normal; }
                    .ledger-summary-table { max-width: 100%; }
                }

                @media print {
                    .ledger-sheet {
                        border: none;
                        padding: 0;
                        border-radius: 0;
                    }
                }
            `}</style>
        </div>
    );
};

export default UniversalLedger;
