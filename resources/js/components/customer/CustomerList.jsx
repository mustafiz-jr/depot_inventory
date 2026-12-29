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
    const [loading, setLoading] = useState(true);
    const canPerformance = hasPermission('customers.performance');
    const tk = currencySymbol(isBn);


    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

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
                <div className="flex items-center gap-3">
                    <div className="ui-card-soft text-primary rounded p-1.5 bg-primary/10">
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="font-semibold tracking-tight text-body">
                            {row.organization_name}
                        </div>
                        <div className="text-small text-muted-foreground">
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
                        <Phone size={12} className="text-muted-foreground" />
                        <span className="font-medium text-body">{row.phone || 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Mail size={12} className="text-muted-foreground" />
                        <span className="text-small text-muted-foreground lowercase">{row.email || 'N/A'}</span>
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
                    <MapPin size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-body break-words">{row.address || (isBn ? 'কোনো ঠিকানা দেওয়া হয়নি' : 'No address provided')}</span>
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
                            <span className="font-semibold text-xs tabular-nums" style={{ color: isAdv ? 'var(--success)' : 'var(--text-primary)' }}>
                                {isAdv
                                    ? (isBn ? `অগ্রিম ${tk}${fmtCompact(Math.abs(s.current_due), isBn)}` : `Adv ${tk}${fmtCompact(Math.abs(s.current_due), isBn)}`)
                                    : `${tk}${fmtCompact(s.current_due, isBn)}`}
                            </span>
                            <StatusBadge status={s.status} kind="customer" isBn={isBn} compact />
                        </div>
                        {s.days_since_payment !== null && s.days_since_payment !== undefined && (
                            <span className="text-[10.5px] text-[var(--text-muted)]">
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

    const filteredCustomers = customers.filter(c => {
        const matchesSearch = (c.organization_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (c.owner_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (c.phone?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (c.email?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "all" || String(c.depot_id) === selectedDepot;
        return matchesSearch && matchesDepot;
    });

    const handlePrintList = () => {
        const params = new URLSearchParams();
        params.set('lang', lang || 'en');
        if (selectedDepot && selectedDepot !== 'all') {
            params.set('depot_id', selectedDepot);
        }
        if (searchTerm.trim()) {
            params.set('search', searchTerm.trim());
        }
        window.open(`/api/customer-list-pdf?${params.toString()}`, '_blank');
    };

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredCustomers.length, 1) : itemsPerPage;
    const paginatedData = filteredCustomers.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <User size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('customer_registry', 'Customer Registry')}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {filteredCustomers.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('customer_registry_sub', 'Manage customer profiles, contacts, and active ledger records.')}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handlePrintList}
                        className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                        title={isBn ? 'কাস্টমার লিস্ট PDF প্রিন্ট করুন' : 'Print Customer List PDF'}
                    >
                        <Printer size={14} style={{ color: 'var(--primary)' }} /> {isBn ? 'প্রিন্ট PDF' : 'Print PDF'}
                    </button>
                    <ListImportExport
                        listType="customers"
                        onImportSuccess={() => { fetchData(); fetchSummaries(); }}
                    />
                    <button
                        type="button"
                        onClick={() => navigate('/customer-create')}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t('add_customer', 'Add Customer')}
                    </button>
                </div>
            </div>

            {/* VIEW SWITCHER: LIST | OVERVIEW */}
            {canPerformance && (
                <div className="flex items-center gap-1.5 border-b border-[var(--border)]">
                    <button
                        type="button"
                        onClick={() => setActiveView('list')}
                        className="px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition cursor-pointer"
                        style={{
                            borderColor: activeView === 'list' ? 'var(--primary)' : 'transparent',
                            color: activeView === 'list' ? 'var(--primary)' : 'var(--text-secondary)',
                        }}
                    >
                        <ListIcon size={14} /> {isBn ? 'কাস্টমার লিস্ট' : 'Customer List'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveView('overview')}
                        className="px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition cursor-pointer"
                        style={{
                            borderColor: activeView === 'overview' ? 'var(--primary)' : 'transparent',
                            color: activeView === 'overview' ? 'var(--primary)' : 'var(--text-secondary)',
                        }}
                    >
                        <BarChart3 size={14} /> {isBn ? 'একনজরে (Overview)' : 'Overview & Speed'}
                    </button>
                </div>
            )}

            {activeView === 'overview' && canPerformance ? (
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
                                />
                            </div>
                        </div>
                    )}
                    <PartyPerformanceOverview kind="customer" selectedDepot={selectedDepot} />
                </div>
            ) : (
                <>
                    {/* FILTER TOOLBAR */}
                    <div className="py-2 border-y border-[var(--border-subtle)]">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                            <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 transition">
                                <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                                <input
                                    type="text"
                                    placeholder={t('search_customers', 'Search by company, agent, email or phone...')}
                                    className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
                                    value={searchTerm}
                                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                />
                            </div>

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
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <Table
                        columns={columns}
                        data={paginatedData}
                        extraActions={canPerformance ? (row) => (
                            <button
                                type="button"
                                onClick={() => navigate(`/customer-performance/${row.id}`)}
                                className="btn btn-tiny cursor-pointer transition-all duration-150"
                                style={{
                                    backgroundColor: "var(--primary-soft)",
                                    borderColor: "var(--primary)",
                                    color: "var(--primary)",
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = "var(--primary)";
                                    e.currentTarget.style.color = "#ffffff";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = "var(--primary-soft)";
                                    e.currentTarget.style.color = "var(--primary)";
                                }}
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