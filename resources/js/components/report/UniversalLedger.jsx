import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Printer,
    ArrowLeft,
    EditIcon,
    Trash2,
    FileText,
    Calendar,
    Clock,
    User,
    Phone,
    MapPin,
    Building2,
    Wallet,
    ArrowUpRight,
    ArrowDownLeft,
    Scale,
    RefreshCw,
    Receipt,
} from 'lucide-react';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions, AccessDenied } from '../permission/PermissionContext';
import { normalizeFromRaw } from '../../utils/balanceSign';
import BalanceBadge from '../BalanceBadge';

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

const isReturnRow = (row) => {
    const ref = String(row?.reference_no || '').toUpperCase();
    const tType = String(row?.transaction_type || '').toLowerCase();
    return ref.startsWith('SR') || ref.startsWith('PR') || ref.includes('RET') || tType.includes('return');
};

const UniversalLedger = () => {
    const { t, lang, isBangla } = useLanguage();
    const { hasPermission, loaded: permissionsLoaded } = usePermissions();
    const isBn = Boolean(isBangla || lang === 'bn');
    const tk = isBn ? '৳' : 'BDT ';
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
                debitLabel: isBn ? 'ডেবিট (আসল / সুদ)' : 'Debit (Principal / Interest)',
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
                if (typeof response.data.display_opening_balance === 'number') {
                    setOpeningBalance(response.data.display_opening_balance);
                } else {
                    const rawConv = type === 'customer' ? 'credit-debit' : 'debit-credit';
                    setOpeningBalance(normalizeFromRaw(type, Number(response.data.opening_balance) || 0, rawConv));
                }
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
    }, [entityId, type, startDate, endDate, depotId, permissionsLoaded, canViewThisLedger]); // eslint-disable-line react-hooks/exhaustive-deps

    const rows = useMemo(() => {
        let running = openingBalance;
        return ledgerEntries.map((entry, idx) => {
            const debit = Number(entry.debit) || 0;
            const credit = Number(entry.credit) || 0;

            if (type === 'loan') {
                running = running + credit - debit;
            } else {
                running = running + debit - credit;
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

    const handlePrintReport = () => {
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
    };

    const showActions = (canEditLedger || canDeleteLedger) && rows.some((r) => r.payment_id || r.salary_id);
    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
    const finalBalance = rows.length > 0 ? rows[rows.length - 1].balance : openingBalance;
    const printedAt = useMemo(() => formatPrintedAt(isBn), [isBn]);

    const entityFields = useMemo(() => {
        const na = isBn ? 'প্রযোজ্য নয়' : 'N/A';
        const phoneEmail = entityInfo?.phone && entityInfo?.email
            ? `${localizeText(entityInfo.phone, isBn)} / ${entityInfo.email}`
            : (entityInfo?.phone ? localizeText(entityInfo.phone, isBn) : (entityInfo?.email || na));

        if (type === 'customer') {
            return [
                { icon: Building2, label: isBn ? 'কাস্টমার' : 'Customer', value: entityInfo?.organization_name || na, primary: true },
                { icon: User, label: isBn ? 'মালিক' : 'Owner', value: entityInfo?.owner_name || na },
                { icon: Phone, label: isBn ? 'ফোন / ইমেইল' : 'Phone / Email', value: phoneEmail },
                { icon: MapPin, label: isBn ? 'ঠিকানা' : 'Address', value: entityInfo?.address || na },
            ];
        }
        if (type === 'supplier') {
            return [
                { icon: Building2, label: isBn ? 'সাপ্লায়ার' : 'Supplier', value: entityInfo?.company_name || na, primary: true },
                { icon: User, label: isBn ? 'প্রতিনিধি' : 'Agent', value: entityInfo?.agent_name || na },
                { icon: Phone, label: isBn ? 'ফোন / ইমেইল' : 'Phone / Email', value: phoneEmail },
                { icon: MapPin, label: isBn ? 'ঠিকানা' : 'Address', value: entityInfo?.address || na },
            ];
        }
        if (type === 'employee') {
            return [
                { icon: User, label: isBn ? 'কর্মচারী' : 'Employee', value: entityInfo?.name || na, primary: true },
                { icon: Building2, label: isBn ? 'পদবি' : 'Designation', value: entityInfo?.designation || na },
                { icon: Phone, label: isBn ? 'ফোন / ইমেইল' : 'Phone / Email', value: phoneEmail },
                { icon: MapPin, label: isBn ? 'ঠিকানা' : 'Address', value: entityInfo?.address || na },
            ];
        }
        if (type === 'loan') {
            const list = [
                { icon: User, label: isBn ? 'ঋণদাতা' : 'Lender', value: entityInfo?.lender_name || na, primary: true },
                { icon: Building2, label: isBn ? 'ধরন' : 'Type', value: entityInfo?.lender_type ? translateToken(entityInfo.lender_type, isBn) : na },
                { icon: Wallet, label: isBn ? 'মূল টাকা' : 'Principal', value: formatCurrency(entityInfo?.principal_amount || 0, isBn) },
            ];
            if (entityInfo?.note) {
                list.push({ icon: FileText, label: isBn ? 'নোট' : 'Note', value: localizeText(entityInfo.note, isBn) });
            }
            return list;
        }
        return [];
    }, [type, entityInfo, isBn]);

    const entityDisplayName = entityFields.find((f) => f.primary)?.value;

    if (!permissionsLoaded || loading) {
        return (
            <div className="w-full p-2.5 sm:p-3">
                <div className="neu-card rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="neu-icon-well w-11 h-11 rounded-xl flex items-center justify-center text-[var(--primary)]">
                        <RefreshCw size={18} className="animate-spin" />
                    </div>
                    <p className="text-sm font-medium text-[var(--text-muted)]">
                        {isBn ? 'লেজার বিবরণী লোড হচ্ছে...' : 'Loading ledger statement...'}
                    </p>
                </div>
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
        <div
            className={`neu-ledger-page w-full p-2.5 sm:p-3 space-y-3 ${isBn ? 'is-bn-font' : ''}`}
            style={{ '--ledger-accent': accentColor }}
        >
            {/* PAGE HEADER */}
            <div className="neu-card rounded-2xl p-3 sm:p-3.5 print:hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-primary)] shrink-0 cursor-pointer"
                            title={t('back', isBn ? 'ফিরে যান' : 'Back')}
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                            <FileText size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base sm:text-lg lg:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                    {config.title}
                                </h1>
                                <span className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                                    {localizeText(rows.length, isBn)}
                                </span>
                            </div>
                            <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                                {entityDisplayName && <span className="font-semibold text-[var(--text-secondary)]">{entityDisplayName}</span>}
                                {entityDisplayName && depotName && <span> • </span>}
                                {depotName || ''}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {hasPermission('reports.ledger_print') && (
                            <button
                                type="button"
                                onClick={handlePrintReport}
                                className="neu-btn-primary h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                                <Printer size={14} /> {t('print_report', isBn ? 'প্রিন্ট রিপোর্ট' : 'Print Report')}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* PRINT-ONLY FORMAL HEADER */}
            <div className="hidden print:block mb-4 border-b-2 pb-2" style={{ borderColor: accentColor }}>
                <div className="flex items-center justify-between gap-3">
                    <div className="w-12" />
                    <div className="text-center">
                        <h1 className="text-xl font-bold" style={{ color: accentColor }}>
                            {depotName || (isBn ? 'প্রতিষ্ঠানের নাম' : 'Company Name')}
                        </h1>
                        <div className="text-sm font-semibold text-gray-700">{config.title}</div>
                    </div>
                    <img src="/favicon/android-chrome-192x192.png" alt="Torvexpos" className="w-11 h-11 object-contain" />
                </div>
            </div>

            {/* ENTITY INFO & STATEMENT META */}
            <div className="neu-card rounded-2xl p-3 sm:p-3.5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                    <div className="lg:col-span-7 neu-well-inline rounded-2xl border border-[var(--neu-bevel)] p-3 sm:p-3.5">
                        {entityFields.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                {entityFields.map((field) => (
                                    <div key={field.label} className="min-w-0">
                                        <span className="text-[11px] font-medium text-[var(--text-muted)] inline-flex items-center gap-1 mb-0.5">
                                            <field.icon size={11} className="text-[var(--primary)] shrink-0" />
                                            {field.label}
                                        </span>
                                        <div
                                            className={`truncate ${
                                                field.primary
                                                    ? 'font-bold text-[var(--text-primary)] text-[13px]'
                                                    : 'font-medium text-[var(--text-secondary)]'
                                            }`}
                                        >
                                            {field.value}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-xs text-[var(--text-muted)]">
                                {isBn ? 'কোনো তথ্য নেই' : 'No entity selected'}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-5 neu-well-inline rounded-2xl border border-[var(--neu-bevel)] p-3 sm:p-3.5 flex flex-col justify-center gap-2 text-xs">
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-subtle)]">
                            <span className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                                <Calendar size={12} className="text-[var(--primary)] shrink-0" />
                                {isBn ? 'সময়কাল:' : 'Period:'}
                            </span>
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums text-right">
                                {startDate ? formatDateDMY(startDate, isBn) : (isBn ? 'শুরু' : 'Start')} →{' '}
                                {endDate ? formatDateDMY(endDate, isBn) : (isBn ? 'শেষ' : 'End')}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-subtle)]">
                            <span className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                                <Clock size={12} className="text-[var(--primary)] shrink-0" />
                                {isBn ? 'প্রিন্টের সময়:' : 'Printed At:'}
                            </span>
                            <span className="font-medium text-[var(--text-secondary)] tabular-nums text-right">
                                {printedAt}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                                <User size={12} className="text-[var(--primary)] shrink-0" />
                                {isBn ? 'প্রস্তুতকারী:' : 'Generated By:'}
                            </span>
                            <span className="font-medium text-[var(--text-secondary)] text-right truncate">
                                {authUserName}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* 4 KPI SUMMARY CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="neu-card dr-kpi-pop dr-stagger-1 rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {isBn ? 'প্রারম্ভিক ব্যালেন্স' : 'Opening Balance'}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-[var(--primary)]">
                            <Wallet size={16} />
                        </div>
                    </div>
                    <div
                        className={`text-lg sm:text-xl font-bold tabular-nums tracking-tight break-words ${
                            openingBalance < 0 ? 'text-red-800 dark:text-red-400' : 'text-[var(--text-primary)]'
                        }`}
                    >
                        {tk}{formatCurrency(openingBalance, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                        {startDate ? formatDateDMY(startDate, isBn) : (isBn ? 'শুরুর তারিখ' : 'Start of period')}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {config.debitLabel}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-red-800 dark:text-red-400">
                            <ArrowUpRight size={16} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold tabular-nums tracking-tight break-words text-[var(--text-primary)]">
                        {tk}{formatCurrency(totalDebit, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                        {isBn ? 'মোট ডেবিট লেনদেন' : 'Total accumulated debit'}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {config.creditLabel}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ color: 'var(--success)' }}>
                            <ArrowDownLeft size={16} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold tabular-nums tracking-tight break-words" style={{ color: 'var(--success)' }}>
                        {tk}{formatCurrency(totalCredit, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                        {isBn ? 'মোট ক্রেডিট লেনদেন' : 'Total accumulated credit'}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {isBn ? 'সর্বশেষ স্থিতি ব্যালেন্স' : 'Closing Balance'}
                        </span>
                        <div
                            className={`neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                finalBalance < 0 ? 'text-red-800 dark:text-red-400' : ''
                            }`}
                            style={finalBalance >= 0 ? { color: 'var(--success)' } : undefined}
                        >
                            <Scale size={16} />
                        </div>
                    </div>
                    <div
                        className={`text-lg sm:text-xl font-bold tabular-nums tracking-tight break-words ${
                            finalBalance < 0 ? 'text-red-800 dark:text-red-400' : ''
                        }`}
                        style={finalBalance >= 0 ? { color: 'var(--success)' } : undefined}
                    >
                        {tk}{formatCurrency(finalBalance, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                        {localizeText(rows.length, isBn)} {isBn ? 'টি লেনদেন' : 'entries'}
                    </div>
                </div>
            </div>

            {/* STATEMENT TABLE CARD */}
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <div className="neu-icon-well w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-[var(--primary)]">
                            <Receipt size={15} />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            {isBn ? 'লেনদেনের বিবরণী' : 'Transaction Statement'}
                        </span>
                    </div>
                    <span className="neu-well-inline px-2.5 py-1 rounded-lg border border-[var(--neu-bevel)] text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                        {isBn ? 'প্রারম্ভিক:' : 'Opening:'}{' '}
                        <span className={openingBalance < 0 ? 'text-red-800 dark:text-red-400' : 'text-[var(--text-primary)]'}>
                            {tk}{formatCurrency(openingBalance, isBn)}
                        </span>
                    </span>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="text-[var(--text-secondary)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider">
                                <th className="py-2.5 px-3 text-center font-semibold" style={{ width: '5%' }}>{isBn ? 'ক্রমিক' : 'SL'}</th>
                                <th className="py-2.5 px-3 text-center font-semibold" style={{ width: '11%' }}>{isBn ? 'তারিখ' : 'Date'}</th>
                                <th className="py-2.5 px-3 text-center font-semibold" style={{ width: '14%' }}>{isBn ? 'রেফারেন্স নং' : 'Reference No.'}</th>
                                <th className="py-2.5 px-3 text-left font-semibold" style={{ width: showActions ? '25%' : '30%' }}>{isBn ? 'বিবরণ' : 'Particulars'}</th>
                                <th className="py-2.5 px-3 text-right font-semibold" style={{ width: '12%' }}>{config.debitLabel}</th>
                                <th className="py-2.5 px-3 text-right font-semibold" style={{ width: '12%' }}>{config.creditLabel}</th>
                                <th className="py-2.5 px-3.5 text-right font-semibold" style={{ width: '13%' }}>{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                                {showActions && (
                                    <th className="py-2.5 px-3 text-center font-semibold print:hidden" style={{ width: '8%' }}>{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {/* Opening Balance Row */}
                            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 font-semibold">
                                <td colSpan={showActions ? 6 : 5} className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                                    {isBn ? 'প্রারম্ভিক ব্যালেন্স:' : 'Opening Balance:'}
                                </td>
                                <td
                                    className={`py-2.5 px-3.5 text-right tabular-nums ${
                                        openingBalance < 0 ? 'text-red-800 dark:text-red-400' : 'text-[var(--text-primary)]'
                                    }`}
                                >
                                    {formatCurrency(openingBalance, isBn)}
                                </td>
                                {showActions && <td className="print:hidden" />}
                            </tr>

                            {rows.length > 0 ? (
                                rows.map((row, index) => {
                                    const hasId = !!(row.payment_id || row.salary_id);
                                    const isRet = isReturnRow(row);
                                    return (
                                        <tr
                                            key={row.id || index}
                                            className="dr-row-cascade border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]/60 transition-colors"
                                            style={{ '--dr-i': Math.min(index, 11) }}
                                        >
                                            <td className="py-2.5 px-3 text-center text-[var(--text-muted)] tabular-nums">
                                                {localizeText(row.sl, isBn)}
                                            </td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap tabular-nums text-[var(--text-secondary)]">
                                                {formatDateDMY(row.date, isBn)}
                                            </td>
                                            <td className="py-2.5 px-3 text-center">
                                                {row.reference_no ? (
                                                    <span
                                                        className={`neu-well-inline px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold inline-block whitespace-nowrap ${
                                                            isRet
                                                                ? 'text-red-800 dark:text-red-400'
                                                                : 'text-[var(--primary)]'
                                                        }`}
                                                    >
                                                        {localizeText(row.reference_no, isBn)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[var(--text-muted)]">—</span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-left text-[var(--text-primary)] leading-snug">
                                                {config.particularsBuilder(row)}
                                            </td>
                                            <td
                                                className={`py-2.5 px-3 text-right tabular-nums ${
                                                    row.debit > 0
                                                        ? 'font-semibold text-[var(--text-primary)]'
                                                        : 'text-[var(--text-muted)]'
                                                }`}
                                            >
                                                {formatCurrency(row.debit, isBn)}
                                            </td>
                                            <td
                                                className={`py-2.5 px-3 text-right tabular-nums ${
                                                    row.credit > 0
                                                        ? 'font-semibold'
                                                        : 'text-[var(--text-muted)]'
                                                }`}
                                                style={row.credit > 0 ? { color: 'var(--success)' } : undefined}
                                            >
                                                {formatCurrency(row.credit, isBn)}
                                            </td>
                                            <td
                                                className={`py-2.5 px-3.5 text-right tabular-nums font-bold ${
                                                    row.balance < 0 ? 'text-red-800 dark:text-red-400' : ''
                                                }`}
                                                style={row.balance >= 0 ? { color: 'var(--success)' } : undefined}
                                            >
                                                {formatCurrency(row.balance, isBn)}
                                            </td>
                                            {showActions && (
                                                <td className="py-2.5 px-3 text-center print:hidden">
                                                    {hasId ? (
                                                        <div className="flex justify-center items-center gap-1.5">
                                                            {canEditLedger && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(row)}
                                                                    className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] cursor-pointer transition"
                                                                    title={isBn ? 'সম্পাদনা' : 'Edit'}
                                                                >
                                                                    <EditIcon size={14} />
                                                                </button>
                                                            )}
                                                            {canDeleteLedger && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(row)}
                                                                    className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-red-800 dark:text-red-400 hover:!bg-red-800 hover:!text-white cursor-pointer transition"
                                                                    title={isBn ? 'মুছুন' : 'Delete'}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-[var(--text-muted)]">—</span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={totalCols} className="text-center text-[var(--text-muted)] italic py-10">
                                        {isBn
                                            ? 'নির্বাচিত সময়ে কোনো লেনদেনের তথ্য পাওয়া যায়নি।'
                                            : 'No transaction history found for this period.'}
                                    </td>
                                </tr>
                            )}

                            {rows.length > 0 && (
                                <tr className="border-t-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 font-bold text-[13px]">
                                    <td colSpan={4} className="py-3 px-3 text-right text-[var(--text-primary)]">
                                        {isBn ? 'মোট:' : 'Total:'}
                                    </td>
                                    <td className="py-3 px-3 text-right tabular-nums text-[var(--text-primary)]">
                                        {formatCurrency(totalDebit, isBn)}
                                    </td>
                                    <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--success)' }}>
                                        {formatCurrency(totalCredit, isBn)}
                                    </td>
                                    <td
                                        className={`py-3 px-3.5 text-right tabular-nums ${
                                            finalBalance < 0 ? 'text-red-800 dark:text-red-400' : ''
                                        }`}
                                        style={finalBalance >= 0 ? { color: 'var(--success)' } : undefined}
                                    >
                                        {formatCurrency(finalBalance, isBn)}
                                    </td>
                                    {showActions && <td className="print:hidden" />}
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden p-2.5 space-y-2">
                    {rows.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[var(--text-muted)] italic">
                            {isBn
                                ? 'নির্বাচিত সময়ে কোনো লেনদেনের তথ্য পাওয়া যায়নি।'
                                : 'No transaction history found for this period.'}
                        </div>
                    ) : (
                        rows.map((row, index) => {
                            const hasId = !!(row.payment_id || row.salary_id);
                            const isRet = isReturnRow(row);
                            return (
                                <div key={row.id || index} className="neu-well-inline rounded-xl border border-[var(--neu-bevel)] p-3 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                                            <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                                                #{localizeText(row.sl, isBn)}
                                            </span>
                                            {row.reference_no && (
                                                <span
                                                    className={`font-mono text-[11px] font-semibold ${
                                                        isRet ? 'text-red-800 dark:text-red-400' : 'text-[var(--primary)]'
                                                    }`}
                                                >
                                                    {localizeText(row.reference_no, isBn)}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                                            {formatDateDMY(row.date, isBn)}
                                        </span>
                                    </div>
                                    <div className="text-xs text-[var(--text-primary)] leading-snug">
                                        {config.particularsBuilder(row)}
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-[var(--border-subtle)] text-[11px]">
                                        <div>
                                            <span className="text-[var(--text-muted)] block">{isBn ? 'ডেবিট' : 'Debit'}</span>
                                            <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                                                {formatCurrency(row.debit, isBn)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[var(--text-muted)] block">{isBn ? 'ক্রেডিট' : 'Credit'}</span>
                                            <span className="font-semibold tabular-nums" style={{ color: row.credit > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                                                {formatCurrency(row.credit, isBn)}
                                            </span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[var(--text-muted)] block">{isBn ? 'ব্যালেন্স' : 'Balance'}</span>
                                            <span
                                                className={`font-bold tabular-nums ${
                                                    row.balance < 0 ? 'text-red-800 dark:text-red-400' : ''
                                                }`}
                                                style={row.balance >= 0 ? { color: 'var(--success)' } : undefined}
                                            >
                                                {formatCurrency(row.balance, isBn)}
                                            </span>
                                        </div>
                                    </div>
                                    {showActions && hasId && (
                                        <div className="flex justify-end items-center gap-1.5 pt-1 print:hidden">
                                            {canEditLedger && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(row)}
                                                    className="neu-btn h-8 px-2.5 rounded-lg text-[11px] font-semibold text-[var(--primary)] inline-flex items-center gap-1 cursor-pointer"
                                                >
                                                    <EditIcon size={12} /> {isBn ? 'সম্পাদনা' : 'Edit'}
                                                </button>
                                            )}
                                            {canDeleteLedger && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(row)}
                                                    className="neu-btn h-8 px-2.5 rounded-lg text-[11px] font-semibold text-red-800 dark:text-red-400 hover:!bg-red-800 hover:!text-white inline-flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Trash2 size={12} /> {isBn ? 'মুছুন' : 'Delete'}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* CLOSING SUMMARY BOX */}
            {rows.length > 0 && (
                <div className="flex justify-end">
                    <div className="neu-card dr-summary-glow rounded-2xl p-3.5 sm:p-4 w-full sm:max-w-md space-y-2 text-xs sm:text-[13px]">
                        <div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                            <span>{isBn ? 'মোট' : 'Total Accumulated'} {config.debitLabel}</span>
                            <span className="font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                                {formatCurrency(totalDebit, isBn)} {isBn ? 'টাকা' : 'TK'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                            <span>{isBn ? 'মোট' : 'Total Accumulated'} {config.creditLabel}</span>
                            <span className="font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--success)' }}>
                                {formatCurrency(totalCredit, isBn)} {isBn ? 'টাকা' : 'TK'}
                            </span>
                        </div>
                        <div className="neu-well-inline flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--neu-bevel)]">
                            <span className="font-bold text-[var(--text-primary)]">
                                {isBn ? 'সর্বশেষ স্থিতি ব্যালেন্স' : 'Closing Standing Balance'}
                            </span>
                            <span
                                className={`text-sm sm:text-base font-bold tabular-nums whitespace-nowrap ${
                                    finalBalance < 0 ? 'text-red-800 dark:text-red-400' : ''
                                }`}
                                style={finalBalance >= 0 ? { color: 'var(--success)' } : undefined}
                            >
                                {formatCurrency(finalBalance, isBn)} {isBn ? 'টাকা' : 'TK'}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* PRINT FOOTER SIGNATURE */}
            <div className="hidden print:flex justify-between items-end mt-12 pt-4">
                <div className="text-xs text-gray-500">{isBn ? 'পৃষ্ঠা ১ / ১' : 'Page 1 / 1'}</div>
                <div className="w-48 border-t border-gray-600 pt-1 text-center text-xs font-bold text-gray-800">
                    {isBn ? 'অনুমোদিত স্বাক্ষর' : 'Authorized Signature'}
                </div>
            </div>

            <style>{`
                .neu-ledger-page.is-bn-font {
                    font-family: 'Hind Siliguri', 'Kalpurush', 'Noto Sans Bengali', sans-serif;
                }
                @media (min-width: 1024px) {
                    .neu-ledger-page h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-ledger-page .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-ledger-page .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-ledger-page table th {
                        font-size: 0.76rem !important;
                    }
                    .neu-ledger-page table td {
                        font-size: 0.86rem !important;
                    }
                }
                @media print {
                    .neu-ledger-page .neu-card,
                    .neu-ledger-page .neu-well-inline {
                        box-shadow: none !important;
                        border: none !important;
                        background: #ffffff !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default UniversalLedger;
