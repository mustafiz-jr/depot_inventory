import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import {
    BookOpen,
    Building2,
    FileBarChart,
    Users,
    Truck,
    Briefcase,
    Landmark,
    Eye,
    Calendar,
    Printer,
} from 'lucide-react';
import SweetAlert from '../form/SweetAlert';
import { usePermissions } from '../permission/PermissionContext';
import { useLanguage } from '../../context/LanguageContext';
import { getReportSelectStyles, formatRichOption } from './reportSelectHelpers';

const LedgerSelect = ({ lockedType = null, externalDepot = undefined }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const userRole = localStorage.getItem('user_role');
    const storageDepotId = localStorage.getItem('depot_id') || '';
    const isSuperAdmin = userRole === 'super-admin';
    const { hasPermission } = usePermissions();

    const [depots, setDepots] = useState([]);
    const [internalDepot, setInternalDepot] = useState('');
    const selectedDepot = externalDepot !== undefined ? (externalDepot || '') : internalDepot;
    const isEmbedded = Boolean(lockedType);

    // Available ledger types filtered by RBAC permissions
    const ledgerTypes = useMemo(() => {
        const all = [
            { key: 'customer', label: lang === 'bn' ? 'কাস্টমার' : 'Customer', icon: Users, permission: 'customer_ledger.view' },
            { key: 'supplier', label: lang === 'bn' ? 'সাপ্লায়ার' : 'Supplier', icon: Truck, permission: 'supplier_ledger.view' },
            { key: 'employee', label: lang === 'bn' ? 'কর্মচারী' : 'Employee', icon: Briefcase, permission: 'employee_ledger.view' },
            { key: 'loan', label: lang === 'bn' ? 'লোন' : 'Loan', icon: Landmark, permission: 'loans.view' },
        ];
        const filtered = all.filter((item) => hasPermission(item.permission));
        return lockedType ? filtered.filter((item) => item.key === lockedType) : filtered;
    }, [hasPermission, lang, lockedType]);

    const dueTypes = useMemo(() => {
        const all = [
            { key: 'customer', label: lang === 'bn' ? 'কাস্টমার বাকি' : 'Customer Due', permission: 'customer_ledger.view', reportPerm: 'reports.due_customer_supplier' },
            { key: 'supplier', label: lang === 'bn' ? 'সাপ্লায়ার বাকি' : 'Supplier Due', permission: 'supplier_ledger.view', reportPerm: 'reports.due_customer_supplier' },
            { key: 'employee', label: lang === 'bn' ? 'কর্মচারী বাকি' : 'Employee Due', permission: 'employee_ledger.view', reportPerm: 'reports.due_loan_employee' },
            { key: 'loan', label: lang === 'bn' ? 'প্রদেয় লোন' : 'Payable Loan', permission: 'loans.view', reportPerm: 'reports.due_loan_employee' },
        ];
        const filtered = all.filter((item) => hasPermission(item.permission) && hasPermission(item.reportPerm));
        return lockedType ? filtered.filter((item) => item.key === lockedType) : filtered;
    }, [hasPermission, lang, lockedType]);

    const [ledgerType, setLedgerType] = useState('');
    const [dueType, setDueType] = useState('');
    const [entityOptions, setEntityOptions] = useState([]);
    const [selectedEntity, setSelectedEntity] = useState(null);
    const [isFetching, setIsFetching] = useState(false);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    // Initialize default ledgerType & dueType once permissions are ready
    useEffect(() => {
        if (ledgerTypes.length > 0 && !ledgerTypes.some((t) => t.key === ledgerType)) {
            setLedgerType(ledgerTypes[0].key);
        }
    }, [ledgerTypes, ledgerType]);

    useEffect(() => {
        if (dueTypes.length > 0 && !dueTypes.some((t) => t.key === dueType)) {
            setDueType(dueTypes[0].key);
        }
    }, [dueTypes, dueType]);

    useEffect(() => {
        if (isSuperAdmin && externalDepot === undefined) {
            axios
                .get('/api/depot-list')
                .then((res) => setDepots(res.data || []))
                .catch((err) => {
                    console.error('Error fetching depots:', err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [isSuperAdmin, externalDepot]);

    // Fetch party/account list whenever ledgerType or selectedDepot changes
    useEffect(() => {
        setSelectedEntity(null);
        setEntityOptions([]);

        if (!ledgerType) return;
        if (isSuperAdmin && !selectedDepot && ledgerType !== 'loan') return;

        const fetchEntities = async () => {
            setIsFetching(true);
            try {
                const params = selectedDepot ? { depot_id: selectedDepot } : {};
                let options = [];

                if (ledgerType === 'customer') {
                    const res = await axios.get('/api/ledgerCustomer', { params });
                    if (Array.isArray(res.data)) {
                        options = res.data.map((c) => ({
                            value: c.id,
                            title: c.organization_name,
                            meta: [c.owner_name, c.address].filter(Boolean).join(' • '),
                            badge: c.phone || null,
                            label: `${c.organization_name} ${c.owner_name || ''} ${c.phone || ''} ${c.address || ''}`,
                        }));
                    }
                } else if (ledgerType === 'supplier') {
                    const res = await axios.get('/api/ledgerSupplier', { params });
                    if (Array.isArray(res.data)) {
                        options = res.data.map((s) => ({
                            value: s.id,
                            title: s.company_name,
                            meta: s.agent_name || null,
                            badge: s.phone || null,
                            label: `${s.company_name} ${s.agent_name || ''} ${s.phone || ''}`,
                        }));
                    }
                } else if (ledgerType === 'employee') {
                    const res = await axios.get('/api/employee-list-ledger', { params });
                    if (Array.isArray(res.data)) {
                        options = res.data.map((e) => ({
                            value: e.id,
                            title: e.name,
                            meta: e.designation || null,
                            badge: e.phone || null,
                            label: `${e.name} ${e.phone || ''} ${e.designation || ''}`,
                        }));
                    }
                } else if (ledgerType === 'loan') {
                    const res = await axios.get('/api/loan-list');
                    if (Array.isArray(res.data)) {
                        let data = res.data;
                        if (isSuperAdmin && selectedDepot) {
                            data = data.filter((l) => l.depot_id === parseInt(selectedDepot, 10));
                        }
                        options = data.map((l) => ({
                            value: l.id,
                            title: l.lender_name,
                            meta: l.lender_type ? l.lender_type.replace(/_/g, ' ') : null,
                            badge: l.loan_code_display || l.lender_phone || null,
                            label: `${l.lender_name} ${l.lender_phone || ''} ${l.loan_code_display || ''}`,
                        }));
                    }
                }

                setEntityOptions(options);
            } catch (err) {
                console.error('Error fetching ledger entities:', err);
                SweetAlert.error('Load Failed', 'Failed to load account list.');
            } finally {
                setIsFetching(false);
            }
        };

        fetchEntities();
    }, [ledgerType, selectedDepot, isSuperAdmin]);

    const handleViewLedger = (e) => {
        e.preventDefault();
        if (!ledgerType) {
            return SweetAlert.error('Selection Required', 'Please select a ledger type.');
        }
        if (!selectedEntity?.value) {
            return SweetAlert.error('Selection Required', `Please select a ${ledgerType} account.`);
        }
        if (!startDate || !endDate) {
            return SweetAlert.error('Date Required', 'Please select both start and end dates.');
        }

        const params = new URLSearchParams({
            type: ledgerType,
            id: selectedEntity.value,
            start_date: startDate,
            end_date: endDate,
        });
        if (isSuperAdmin && selectedDepot) {
            params.append('depot_id', selectedDepot);
        }
        navigate(`/ledger?${params.toString()}`);
    };

    const handleViewDueReport = () => {
        if (!dueType) {
            return SweetAlert.error('Selection Required', 'Please select a due report type.');
        }
        const depotParam = isSuperAdmin ? selectedDepot : storageDepotId;
        const url = `/api/due-report/${dueType}?pdf=1${depotParam ? `&depot_id=${depotParam}` : ''}`;
        window.open(url, '_blank');
    };

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'var(--neu-surface, var(--bg-card))',
            borderColor: state.isFocused ? 'color-mix(in srgb, var(--primary) 55%, transparent)' : 'var(--neu-bevel, var(--border))',
            borderRadius: '12px',
            fontSize: '0.85rem',
            minHeight: '40px',
            height: '40px',
            boxShadow: state.isFocused ? 'var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent)' : 'var(--neu-inset-sm)',
            '&:hover': { borderColor: 'color-mix(in srgb, var(--primary) 45%, transparent)' },
        }),
        valueContainer: (base) => ({ ...base, height: '38px', padding: '0 10px' }),
        indicatorsContainer: (base) => ({ ...base, height: '38px' }),
        singleValue: (base) => ({ ...base, color: 'var(--text-primary)' }),
        input: (base) => ({ ...base, color: 'var(--text-primary)', margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: 'var(--text-muted)' }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: 'var(--neu-surface, var(--bg-card))',
            border: '1px solid var(--neu-bevel, var(--border))',
            borderRadius: '14px',
            padding: '4px',
            boxShadow: 'var(--neu-shadow-lg)',
            overflow: 'hidden',
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
        }),
        option: (base, state) => ({
            ...base,
            fontSize: '0.85rem',
            borderRadius: '9px',
            margin: '2px 0',
            backgroundColor: state.isSelected
                ? 'var(--primary)'
                : state.isFocused
                    ? 'color-mix(in srgb, var(--primary) 12%, var(--neu-surface, var(--bg-card)))'
                    : 'transparent',
            color: state.isSelected ? '#ffffff' : state.isFocused ? 'var(--primary)' : 'var(--text-primary)',
            cursor: 'pointer',
        }),
    };

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const activeLedgerMeta = ledgerTypes.find((t) => t.key === ledgerType);

    if (isEmbedded && ledgerTypes.length === 0 && dueTypes.length === 0) {
        return null;
    }

    return (
        <div className={isEmbedded ? 'w-full space-y-3' : 'w-full p-2.5 sm:p-3 space-y-3'}>
            {/* HEADER */}
            {!isEmbedded && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--neu-bevel)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                        <BookOpen size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('ledger_due_reports', 'Ledger & Due Reports')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('ledger_due_reports_sub', 'View party-wise account statements or print due summary reports.')}
                        </p>
                    </div>
                </div>

                {isSuperAdmin && externalDepot === undefined && (
                    <div className="flex items-center gap-2 w-full sm:w-64 shrink-0">
                        <Building2 size={14} className="text-[var(--primary)] shrink-0" />
                        <div className="flex-1">
                            <Select
                                options={depotOptions}
                                value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot, 10)) || null}
                                onChange={(selected) => setInternalDepot(selected ? selected.value : '')}
                                isClearable
                                placeholder="Filter by depot..."
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    </div>
                )}
            </div>
            )}

            {/* MAIN 2-COLUMN WORKSPACE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                {/* LEFT: UNIFIED ACCOUNT LEDGER */}
                {ledgerTypes.length > 0 && (
                    <form
                        onSubmit={handleViewLedger}
                        className={`${
                            dueTypes.length > 0
                                ? 'lg:col-span-7'
                                : 'lg:col-span-12'
                        } tvx-card overflow-hidden`}
                    >
                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                                <BookOpen size={13} className="text-[var(--primary)]" />
                                {t('account_ledger_statement', 'Account Ledger Statement')}
                            </span>
                            {activeLedgerMeta && (
                                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                    {activeLedgerMeta.label} {lang === 'bn' ? 'লেজার' : 'Ledger'}
                                </span>
                            )}
                        </div>

                        <div className="p-3 sm:p-3.5 space-y-3">
                            {/* Step 1: Ledger Type (hidden when locked to one department) */}
                            {!isEmbedded && (
                            <div>
                                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                                    {t('select_ledger_type', '1. Select Ledger Type')}
                                </label>
                                <div className="neu-tab-track grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl">
                                    {ledgerTypes.map((item) => {
                                        const Icon = item.icon;
                                        const active = ledgerType === item.key;
                                        return (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setLedgerType(item.key)}
                                                className={`neu-tab-btn min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                                    active ? 'neu-tab-btn--active' : ''
                                                }`}
                                            >
                                                <Icon size={13} />
                                                {item.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            )}

                            {/* Step 2: Account / Party Select */}
                            <div>
                                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                    {lang === 'bn'
                                        ? `২. ${activeLedgerMeta?.label || 'অ্যাকাউন্ট'} সিলেক্ট করুন`
                                        : `2. Select ${activeLedgerMeta?.label || 'Account'}`}
                                </label>
                                <Select
                                    options={entityOptions}
                                    value={selectedEntity}
                                    onChange={setSelectedEntity}
                                    isLoading={isFetching}
                                    formatOptionLabel={formatRichOption}
                                    styles={getReportSelectStyles()}
                                    isClearable
                                    isSearchable
                                    placeholder={
                                        isSuperAdmin && !selectedDepot && ledgerType !== 'loan'
                                            ? (lang === 'bn' ? 'প্রথমে একটি ডিপো সিলেক্ট করুন...' : 'Select a depot first...')
                                            : (lang === 'bn'
                                                ? `${activeLedgerMeta?.label || 'অ্যাকাউন্ট'} সার্চ ও সিলেক্ট করুন...`
                                                : `Search & select ${ledgerType}...`)
                                    }
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>

                            {/* Step 3: Date Range */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1">
                                        <Calendar size={13} className="text-[var(--primary)]" />
                                        {t('start_date', 'Start Date')}
                                    </label>
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1">
                                        <Calendar size={13} className="text-[var(--primary)]" />
                                        {t('end_date', 'End Date')}
                                    </label>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                            <button
                                type="submit"
                                className="h-9 px-4 rounded neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Eye size={14} /> {t('view_ledger', 'View Ledger')}
                            </button>
                        </div>
                    </form>
                )}

                {/* RIGHT: DUE REPORTS */}
                {dueTypes.length > 0 && (
                    <div
                        className={`${
                            ledgerTypes.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'
                        } tvx-card overflow-hidden`}
                    >
                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                            <FileBarChart size={13} className="text-[var(--primary)]" />
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                {t('due_reports_pdf', 'Due Reports (PDF)')}
                            </span>
                        </div>

                        <div className="p-3 sm:p-3.5 space-y-3">
                            {isEmbedded ? (
                                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                    {lang === 'bn'
                                        ? `${dueTypes[0]?.label || ''} এর হালনাগাদ বকেয়া তালিকা PDF আকারে প্রিন্ট বা ডাউনলোড করুন।`
                                        : `Download or print the latest ${dueTypes[0]?.label || 'due'} summary report as PDF.`}
                                </p>
                            ) : (
                            <div>
                                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                                    {t('select_due_report_type', 'Select Due Report Type')}
                                </label>
                                <div className="neu-tab-track grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-xl">
                                    {dueTypes.map((d) => {
                                        const active = dueType === d.key;
                                        return (
                                            <button
                                                key={d.key}
                                                type="button"
                                                onClick={() => setDueType(d.key)}
                                                className={`neu-tab-btn min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer ${
                                                    active ? 'neu-tab-btn--active' : ''
                                                }`}
                                            >
                                                {d.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            )}
                        </div>

                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                            <button
                                type="button"
                                onClick={handleViewDueReport}
                                className="h-9 px-4 rounded neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Printer size={14} /> {t('view_report', 'View Report')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LedgerSelect;
