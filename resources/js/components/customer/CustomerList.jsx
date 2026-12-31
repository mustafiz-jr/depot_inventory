import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    Search,
    Building2,
    User,
    Phone,
    Mail,
    MapPin,
    Hash,
    Edit,
    Trash2,
    BarChart3,
    List as ListIcon,
    Printer
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';
import PartyPerformanceOverview from '../party/PartyPerformanceOverview';
import { StatusBadge, fmtCompact, currencySymbol } from '../party/partyStatusMeta';
import LedgerSelect from '../report/LedgerSelect';
import CustomerProductPerformance from '../report/CustomerProductPerformance';
import CustomerProfitReport from '../Settings/CustomerProfitReport';

const CustomerList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === 'bn';
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const [customers, setCustomers] = useState([]);
    const [summaries, setSummaries] = useState({});
    const [activeView, setActiveView] = useState('list');
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [loading, setLoading] = useState(true);
    const canPerformance = hasPermission('customers.performance');
    const canCustomerLedger = hasPermission('customer_ledger.view');
    const canCustomerDue = canCustomerLedger && hasPermission('reports.due_customer_supplier');
    const canCustomerProductPerf = hasPermission('reports.customer_product');
    const canCustomerProfit = hasPermission('reports.profit_margin') || canCustomerProductPerf || canCustomerLedger;
    const canCustomerReports = canCustomerLedger || canCustomerDue || canCustomerProductPerf || canCustomerProfit;
    const tk = currencySymbol(isBn);


    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({
            ...base,
            color: "var(--text-primary)",
        }),
        placeholder: (base) => ({
            ...base,
            color: "var(--text-muted)",
        }),
        input: (base) => ({
            ...base,
            color: "var(--text-primary)",
        }),
        menu: (base) => ({
            ...base,
            zIndex: 60,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const statusOptions = [
        { value: "all", label: isBn ? "সকল অবস্থা" : "All Status" },
        { value: "clear", label: isBn ? "কোনো বাকি নেই" : "All Clear" },
        { value: "fast", label: isBn ? "নিয়মিত / ভালো" : "Fast / Good" },
        { value: "normal", label: isBn ? "নজর দিন" : "Watch / Normal" },
        { value: "slow", label: isBn ? "দেরি হচ্ছে" : "Slow / Overdue" },
        { value: "inactive", label: isBn ? "লেনদেন বন্ধ" : "Inactive" },
    ];

    const fetchSummaries = async () => {
        if (!canPerformance) return;
        try {
            const summaryRes = await axios.get('/api/customer-performance/summary');
            setSummaries(summaryRes?.data?.summaries || {});
        } catch {
            setSummaries({});
        }
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customerRes, depotRes] = await Promise.all([
                axios.get('/api/customer-list'),
                axios.get('/api/depot-list'),
            ]);
            setCustomers(customerRes.data || []);


            const formattedDepots = [
                { value: "all", label: "ALL DEPOTS" },
                ...(depotRes.data || []).map(d => ({
                    value: String(d.id),
                    label: (d.name || "N/A").toUpperCase()
                }))
            ];
            setDepotOptions(formattedDepots);

            if (!isSuperAdmin && userDepotId) {
                setSelectedDepot(String(userDepotId));
            }
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (canPerformance) {
            fetchSummaries();
        } else {
            setSummaries({});
        }
    }, [canPerformance]); // eslint-disable-line react-hooks/exhaustive-deps


    const columns = [
        {
            key: 'sl',
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? 'ক্রমিক' : 'SL'}</span>
                </div>
            ),
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="font-semibold text-muted">{index + 1}</span>
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Building2 size={14} className="text-primary" />
                    <span>{isBn ? 'প্রতিষ্ঠান ও মালিক' : 'Entity & Stakeholder'}</span>
                </div>
            ),
            width: canPerformance ? "26%" : "30%",
            render: (row) => (
                <div className="flex items-center gap-3 min-w-0">
                    <div className="neu-well-inline w-8 h-8 rounded-lg text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Building2 size={15} />
                    </div>
                    <div className="min-w-0">
                        <div className="font-semibold text-sm lg:text-[15px] tracking-tight text-[var(--text-primary)] truncate">
                            {row.organization_name}
                        </div>
                        <div className="text-xs lg:text-[13px] text-[var(--text-muted)] truncate">
                            {row.owner_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Phone size={14} className="text-primary" />
                    <Mail size={14} className="text-primary" />
                    <span>{isBn ? 'যোগাযোগের তথ্য' : 'Contact Details'}</span>
                </div>
            ),
            width: canPerformance ? "26%" : "30%",
            render: (row) => (
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Phone size={13} className="text-[var(--text-muted)] shrink-0" />
                        <span className="font-medium text-xs lg:text-sm text-[var(--text-primary)] tabular-nums">{row.phone || 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Mail size={13} className="text-[var(--text-muted)] shrink-0" />
                        <span className="text-xs lg:text-[13px] text-[var(--text-muted)] lowercase break-all">{row.email || 'N/A'}</span>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-primary" />
                    <span>{isBn ? 'ঠিকানা' : 'Location'}</span>
                </div>
            ),
            width: canPerformance ? "21%" : "35%",
            render: (row) => (
                <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-[var(--text-muted)] shrink-0 mt-0.5" />
                    <span className="text-xs lg:text-sm text-[var(--text-primary)] break-words leading-snug">{row.address || (isBn ? 'কোনো ঠিকানা দেওয়া হয়নি' : 'No address provided')}</span>
                </div>
            )
        },
        ...(canPerformance ? [{
            header: (
                <div className="flex items-center gap-1.5">
                    <BarChart3 size={14} className="text-primary" />
                    <span>{isBn ? 'বাকি ও অবস্থা' : 'Due & Status'}</span>
                </div>
            ),
            width: "22%",
            render: (row) => {
                const s = summaries[String(row.id)];
                if (!s) return <span className="text-xs text-[var(--text-muted)]">—</span>;
                const isAdv = s.current_due < -0.01;
                return (
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-xs lg:text-sm tabular-nums" style={{ color: isAdv ? 'var(--success)' : 'var(--text-primary)' }}>
                                {isAdv
                                    ? (isBn ? `অগ্রিম ${tk}${fmtCompact(Math.abs(s.current_due), isBn)}` : `Adv ${tk}${fmtCompact(Math.abs(s.current_due), isBn)}`)
                                    : `${tk}${fmtCompact(s.current_due, isBn)}`}
                            </span>
                            <StatusBadge status={s.status} kind="customer" isBn={isBn} compact />
                        </div>
                        {s.days_since_payment !== null && s.days_since_payment !== undefined && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                                {isBn ? `শেষ আদায় ${s.days_since_payment} দিন আগে` : `Last pay ${s.days_since_payment}d ago`}
                            </span>
                        )}
                    </div>
                );
            }
        }] : [])
    ];

    const handleEdit = (row) => {
        navigate(`/customer-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            'Delete Customer Record?',
            'This action cannot be undone!'
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/customer-delete/${id}`);
                setCustomers(prev => prev.filter(c => c.id !== id));
                setSummaries(prev => {
                    const next = { ...prev };
                    delete next[String(id)];
                    return next;
                });
                SweetAlert.toast('Record removed successfully.', 'success');
            } catch (error) {
                const msg = error.response?.data?.message || 'Deletion failed!';
                SweetAlert.error('Error!', msg);
            }
        }
    };

    const normalizedSearch = searchTerm.trim().toLowerCase();
    const filteredCustomers = customers.filter(c => {
        const matchesSearch = !normalizedSearch ||
            (c.organization_name?.toLowerCase() || "").includes(normalizedSearch) ||
            (c.owner_name?.toLowerCase() || "").includes(normalizedSearch) ||
            (c.email?.toLowerCase() || "").includes(normalizedSearch) ||
            (c.phone?.toLowerCase() || "").includes(normalizedSearch) ||
            (c.address?.toLowerCase() || "").includes(normalizedSearch);
        const matchesDepot = selectedDepot === "all" || String(c.depot_id) === selectedDepot;
        const rowStatus = summaries[String(c.id)]?.status || 'inactive';
        const matchesStatus = !canPerformance || selectedStatus === "all" || rowStatus === selectedStatus;
        return matchesSearch && matchesDepot && matchesStatus;
    });

    const handlePrintList = async () => {
        const params = { lang: lang || 'en' };
        if (selectedDepot && selectedDepot !== 'all') {
            params.depot_id = selectedDepot;
        }
        if (searchTerm.trim()) {
            params.search = searchTerm.trim();
        }
        if (selectedStatus && selectedStatus !== 'all') {
            params.ids = filteredCustomers.map(c => c.id).join(',');
        }
        try {
            const res = await axios.get('/api/customer-list-pdf', {
                params,
                responseType: 'blob',
            });
            const blob = new Blob([res.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener,noreferrer');
            setTimeout(() => window.URL.revokeObjectURL(url), 60000);
        } catch (error) {
            console.error('Error generating customer list PDF:', error);
            SweetAlert.error(
                isBn ? 'ত্রুটি!' : 'Error!',
                isBn ? 'PDF তৈরি করতে সমস্যা হয়েছে।' : 'Failed to generate PDF.'
            );
        }
    };

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredCustomers.length, 1) : itemsPerPage;
    const paginatedData = filteredCustomers.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    return (
        <div className="w-full p-3 sm:p-4 space-y-3.5">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: "var(--primary)" }}
                    >
                        <User size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('customer_registry', 'Customer Registry')}
                            </h1>
                            <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-xs lg:text-[13px] font-semibold tabular-nums">
                                {filteredCustomers.length}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t('customer_registry_sub', 'Manage customer profiles, contacts, and active ledger records.')}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={handlePrintList}
                        className="h-9 lg:h-10 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                        title={isBn ? 'কাস্টমার লিস্ট PDF প্রিন্ট করুন' : 'Print Customer List PDF'}
                    >
                        <Printer size={15} style={{ color: 'var(--primary)' }} /> {isBn ? 'প্রিন্ট PDF' : 'Print PDF'}
                    </button>
                    <ListImportExport
                        listType="customers"
                        onImportSuccess={() => { fetchData(); fetchSummaries(); }}
                    />
                    <button
                        type="button"
                        onClick={() => navigate('/customer-create')}
                        className="h-9 lg:h-10 px-4 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                        <Plus size={15} /> {t('add_customer', 'Add Customer')}
                    </button>
                </div>
            </div>

            {/* VIEW SWITCHER: LIST | OVERVIEW | REPORTS */}
            {(canPerformance || canCustomerReports) && (
                <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                    <button
                        type="button"
                        onClick={() => setActiveView('list')}
                        className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            activeView === 'list' ? 'neu-tab-btn--active' : ''
                        }`}
                    >
                        <ListIcon size={15} /> {isBn ? 'কাস্টমার লিস্ট' : 'Customer List'}
                    </button>
                    {canPerformance && (
                        <button
                            type="button"
                            onClick={() => setActiveView('overview')}
                            className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                activeView === 'overview' ? 'neu-tab-btn--active' : ''
                            }`}
                        >
                            <BarChart3 size={15} /> {isBn ? 'একনজরে (Overview)' : 'Overview & Speed'}
                        </button>
                    )}
                    {canCustomerReports && (
                        <button
                            type="button"
                            onClick={() => setActiveView('reports')}
                            className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                activeView === 'reports' ? 'neu-tab-btn--active' : ''
                            }`}
                        >
                            <BarChart3 size={15} /> {isBn ? 'রিপোর্ট' : 'Reports'}
                        </button>
                    )}
                </div>
            )}

            {activeView === 'reports' && canCustomerReports ? (
                <div className="space-y-3.5">
                    {isSuperAdmin && (
                        <div className="neu-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                {isBn ? 'রিপোর্টের জন্য ডিপো নির্বাচন করুন' : 'Select Depot for Reports'}
                            </span>
                            <div className="w-full sm:w-56">
                                <Select
                                    options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                    value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                    onChange={(opt) => {
                                        setSelectedDepot(opt ? opt.value : "all");
                                        setCurrentPage(1);
                                    }}
                                    styles={customSelectStyles}
                                    isSearchable={true}
                                    isClearable={true}
                                    placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                        </div>
                    )}

                    <LedgerSelect
                        lockedType="customer"
                        externalDepot={selectedDepot === "all" ? "" : selectedDepot}
                    />

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                        {canCustomerProductPerf && (
                            <div className="h-full min-w-0 [&>*]:h-full [&>*]:flex [&>*]:flex-col [&>*]:justify-between">
                                <CustomerProductPerformance
                                    selectedDepot={selectedDepot === "all" ? "" : selectedDepot}
                                />
                            </div>
                        )}
                        {canCustomerProfit && (
                            <div className="h-full min-w-0 [&>*]:h-full [&>*]:flex [&>*]:flex-col [&>*]:justify-between">
                                <CustomerProfitReport
                                    selectedDepot={selectedDepot === "all" ? "" : selectedDepot}
                                    requirePassword
                                />
                            </div>
                        )}
                    </div>
                </div>
            ) : activeView === 'overview' && canPerformance ? (
                <div className="space-y-2.5">
                    {isSuperAdmin && (
                        <div className="flex justify-end">
                            <div className="w-full md:w-56">
                                <Select
                                    options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                    value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                    onChange={(opt) => {
                                        setSelectedDepot(opt ? opt.value : "all");
                                        setCurrentPage(1);
                                    }}
                                    styles={customSelectStyles}
                                    isSearchable={true}
                                    isClearable={true}
                                    placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                        </div>
                    )}
                    <PartyPerformanceOverview kind="customer" selectedDepot={selectedDepot} />
                </div>
            ) : (
                <>
                    {/* FILTER TOOLBAR */}
                    <div className="neu-card p-2.5 sm:p-3">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                            <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full md:flex-1 min-w-0 border border-[var(--neu-bevel)] transition">
                                <Search className="text-[var(--text-muted)] shrink-0" size={16} />
                                <input
                                    type="text"
                                    placeholder={isBn ? 'কোম্পানি, এজেন্ট, ইমেইল, ফোন বা ঠিকানা দিয়ে খুঁজুন...' : 'Search by company, agent, email, phone or address...'}
                                    className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                                    value={searchTerm}
                                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                />
                            </div>

                            {canPerformance && (
                                <div className="w-full md:w-48 shrink-0">
                                    <Select
                                        options={statusOptions}
                                        value={statusOptions.find(opt => opt.value === selectedStatus) || statusOptions[0]}
                                        onChange={(opt) => {
                                            setSelectedStatus(opt ? opt.value : "all");
                                            setCurrentPage(1);
                                        }}
                                        styles={customSelectStyles}
                                        isSearchable={false}
                                        isClearable={selectedStatus !== "all"}
                                        placeholder={isBn ? "অবস্থা অনুযায়ী ফিল্টার..." : "Filter by status..."}
                                        classNamePrefix="react-select"
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                            )}

                            {isSuperAdmin && (
                                <div className="w-full md:w-56 shrink-0">
                                    <Select
                                        options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                        value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                        onChange={(opt) => {
                                            setSelectedDepot(opt ? opt.value : "all");
                                            setCurrentPage(1);
                                        }}
                                        styles={customSelectStyles}
                                        isSearchable={true}
                                        isClearable={true}
                                        placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                        classNamePrefix="react-select"
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <Table
                        columns={columns}
                        data={paginatedData}
                        rowAnimation="dr-row-slide-right"
                        extraActions={canPerformance ? (row) => (
                            <button
                                type="button"
                                onClick={() => navigate(`/customer-performance/${row.id}`)}
                                className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] hover:opacity-90 cursor-pointer transition"
                                title={isBn ? 'পারফরম্যান্স ও গতি দেখুন' : 'Performance & Speed'}
                            >
                                <BarChart3 size={15} />
                            </button>
                        ) : null}
                        onEdit={hasPermission('customers.edit') ? handleEdit : null}
                        onDelete={hasPermission('customers.delete') ? handleDelete : null}
                        currentPage={currentPage}
                        itemsPerPage={effectiveItemsPerPage}
                        itemsPerPageValue={itemsPerPage}
                        onItemsPerPageChange={setItemsPerPage}
                        setCurrentPage={setCurrentPage}
                        totalItems={filteredCustomers.length}
                        loading={loading}
                    />
                </>
            )}
        </div>
    );
};

export default CustomerList;