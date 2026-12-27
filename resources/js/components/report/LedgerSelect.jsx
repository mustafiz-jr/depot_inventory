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

const LedgerSelect = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const userRole = localStorage.getItem('user_role');
    const storageDepotId = localStorage.getItem('depot_id') || '';
    const isSuperAdmin = userRole === 'super-admin';
    const { hasPermission } = usePermissions();

    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');

    // Available ledger types filtered by RBAC permissions
    const ledgerTypes = useMemo(() => {
        const all = [
            { key: 'customer', label: lang === 'bn' ? 'কাস্টমার' : 'Customer', icon: Users, permission: 'customer_ledger.view' },
            { key: 'supplier', label: lang === 'bn' ? 'সাপ্লায়ার' : 'Supplier', icon: Truck, permission: 'supplier_ledger.view' },
            { key: 'employee', label: lang === 'bn' ? 'কর্মচারী' : 'Employee', icon: Briefcase, permission: 'employee_ledger.view' },
            { key: 'loan', label: lang === 'bn' ? 'লোন' : 'Loan', icon: Landmark, permission: 'loans.view' },
        ];
        return all.filter((item) => hasPermission(item.permission));
    }, [hasPermission, lang]);

    const dueTypes = useMemo(() => {
        const all = [
            { key: 'customer', label: lang === 'bn' ? 'কাস্টমার বাকি' : 'Customer Due', permission: 'customer_ledger.view', reportPerm: 'reports.due_customer_supplier' },
            { key: 'supplier', label: lang === 'bn' ? 'সাপ্লায়ার বাকি' : 'Supplier Due', permission: 'supplier_ledger.view', reportPerm: 'reports.due_customer_supplier' },
            { key: 'employee', label: lang === 'bn' ? 'কর্মচারী বাকি' : 'Employee Due', permission: 'employee_ledger.view', reportPerm: 'reports.due_loan_employee' },
            { key: 'loan', label: lang === 'bn' ? 'প্রদেয় লোন' : 'Payable Loan', permission: 'loans.view', reportPerm: 'reports.due_loan_employee' },
        ];
        return all.filter((item) => hasPermission(item.permission) && hasPermission(item.reportPerm));
    }, [hasPermission, lang]);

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
        if (isSuperAdmin) {
            axios
                .get('/api/depot-list')
                .then((res) => setDepots(res.data || []))
                .catch((err) => {
                    console.error('Error fetching depots:', err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [isSuperAdmin]);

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
                            label: `${c.organization_name} (${c.owner_name})${c.address ? ` | ${c.address}` : ''}`,
                        }));
                    }
                } else if (ledgerType === 'supplier') {
                    const res = await axios.get('/api/ledgerSupplier', { params });
                    if (Array.isArray(res.data)) {
                        options = res.data.map((s) => ({
                            value: s.id,
                            label: `${s.company_name}${s.agent_name ? ` (${s.agent_name})` : ''}`,
                        }));
                    }
                } else if (ledgerType === 'employee') {
                    const res = await axios.get('/api/employee-list-ledger', { params });
                    if (Array.isArray(res.data)) {
                        options = res.data.map((e) => ({
                            value: e.id,
                            label: `${e.name}${e.phone ? ` | ${e.phone}` : ''}${e.designation ? ` | ${e.designation}` : ''}`,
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
                            label: `${l.lender_name}${l.lender_phone ? ` | ${l.lender_phone}` : ''}${l.lender_type ? ` | ${l.lender_type.replace(/_/g, ' ')}` : ''}`,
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
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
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

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const activeLedgerMeta = ledgerTypes.find((t) => t.key === ledgerType);

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-3">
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
                        <BookOpen size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t('ledger_due_reports', 'Ledger & Due Reports')}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('ledger_due_reports_sub', 'View party-wise account statements or print due summary reports.')}
                        </p>
                    </div>
                </div>

                {isSuperAdmin && (
                    <div className="flex items-center gap-2 w-full sm:w-64 shrink-0">
                        <Building2 size={14} className="text-[var(--primary)] shrink-0" />
                        <div className="flex-1">
                            <Select
                                options={depotOptions}
                                value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot, 10)) || null}
                                onChange={(selected) => setSelectedDepot(selected ? selected.value : '')}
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
                        } tvx-card !rounded-md !shadow-none overflow-hidden`}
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
                            {/* Step 1: Ledger Type */}
                            <div>
                                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                                    {t('select_ledger_type', '1. Select Ledger Type')}
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                    {ledgerTypes.map((item) => {
                                        const Icon = item.icon;
                                        const active = ledgerType === item.key;
                                        return (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setLedgerType(item.key)}
                                                className="h-9 px-2.5 rounded border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                                                style={{
                                                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-card)',
                                                    color: active ? '#ffffff' : 'var(--text-secondary)',
                                                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                                                }}
                                            >
                                                <Icon size={13} />
                                                {item.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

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
                                    styles={customSelectStyles}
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                            <button
                                type="submit"
                                className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none cursor-pointer"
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
                        } tvx-card !rounded-md !shadow-none overflow-hidden`}
                    >
                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                            <FileBarChart size={13} className="text-[var(--primary)]" />
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                {t('due_reports_pdf', 'Due Reports (PDF)')}
                            </span>
                        </div>

                        <div className="p-3 sm:p-3.5 space-y-3">
                            <div>
                                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                                    {t('select_due_report_type', 'Select Due Report Type')}
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {dueTypes.map((d) => {
                                        const active = dueType === d.key;
                                        return (
                                            <button
                                                key={d.key}
                                                type="button"
                                                onClick={() => setDueType(d.key)}
                                                className="h-9 px-3 rounded border text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer"
                                                style={{
                                                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-card)',
                                                    color: active ? '#ffffff' : 'var(--text-secondary)',
                                                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                                                }}
                                            >
                                                {d.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                            <button
                                type="button"
                                onClick={handleViewDueReport}
                                className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none cursor-pointer"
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
