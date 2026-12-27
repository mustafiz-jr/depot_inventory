import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Truck, User, Phone, Mail, MapPin, Building2, Hash, Navigation } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate } from 'react-router-dom';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';


const SupplierList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === 'bn';
    const [suppliers, setSuppliers] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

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

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [supplierRes, depotRes] = await Promise.all([
                axios.get('/api/supplier-list'),
                axios.get('/api/depot-list')
            ]);
            setSuppliers(Array.isArray(supplierRes.data) ? supplierRes.data : []);

            const formattedDepots = [
                { value: "all", label: "ALL DEPOTS" },
                ...(Array.isArray(depotRes.data) ? depotRes.data : []).map(d => ({
                    value: String(d.id),
                    label: d.name.toUpperCase()
                }))
            ];
            setDepotOptions(formattedDepots);

        } catch (error) {
            console.error("Fetch Error:", error);
            SweetAlert.error('Error!', 'Data Load Failed');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (!isSuperAdmin && userDepotId) {
            setSelectedDepot(userDepotId.toString());
        }
    }, [isSuperAdmin, userDepotId]);

    const filteredSuppliers = useMemo(() => {
        return suppliers.filter(item => {
            const matchesSearch =
                (item.company_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
                (item.agent_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
                (item.email?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
                (item.phone || "").includes(searchTerm);

            const matchesDepot = selectedDepot === "all" || item.depot_id?.toString() === selectedDepot;
            return matchesSearch && matchesDepot;
        });
    }, [suppliers, searchTerm, selectedDepot]);

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredSuppliers.length, 1) : itemsPerPage;
    const paginatedData = filteredSuppliers.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            'Delete Supplier?',
            'This action cannot be undone!'
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/supplier-delete/${id}`);
                setSuppliers(prev => prev.filter(s => s.id !== id));
                SweetAlert.toast('Supplier has been deleted.', 'success');
            } catch (error) {
                SweetAlert.error('Error!', 'Failed to delete supplier.');
            }
        }
    };

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? 'ক্রমিক' : 'SL'}</span>
                </div>
            ),
            width: '5%',
            align: 'text-center',
            render: (_, index) => (
                <span className="font-semibold text-muted">
                    {index + 1}
                </span>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Truck size={14} className="text-primary" />
                    <span>{isBn ? 'সাপ্লায়ার' : 'Supplier'}</span>
                </div>
            ),
            width: '30%',
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <Building2 size={14} className="text-primary/70" />
                        <span className="font-semibold text-body">{row.company_name}</span>
                    </div>
                    <div className="flex items-center gap-2 ml-5">
                        <User size={12} className="text-muted-foreground" />
                        <span className="text-small text-muted-foreground">{row.agent_name}</span>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Phone size={14} className="text-primary" />
                    <Mail size={14} className="text-primary" />
                    <span>{isBn ? 'যোগাযোগের তথ্য' : 'Contact Info'}</span>
                </div>
            ),
            width: '25%',
            render: (row) => (
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Phone size={12} className="text-muted-foreground" />
                        <span className="text-body">{row.phone || 'N/A'}</span>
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
            width: '30%',
            render: (row) => (
                <div className="space-y-1.5">
                    <div className="flex items-start gap-2">
                        <MapPin size={12} className="text-muted-foreground shrink-0 mt-0.5" />
                        <span className="text-body break-words">{row.address || 'N/A'}</span>
                    </div>
                    {isSuperAdmin && row.depot?.name && (
                        <div className="flex items-center gap-2">
                            <Building2 size={12} className="text-primary/70" />
                            <span className="text-xs bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full border">
                                {row.depot.name}
                            </span>
                        </div>
                    )}
                </div>
            )
        }
    ];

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
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('suppliers_list', 'Suppliers List')}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {filteredSuppliers.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('suppliers_list_sub', 'Manage supplier companies, contacts, and purchase accounts.')}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ListImportExport
                        listType="suppliers"
                        onImportSuccess={fetchData}
                    />
                    <button
                        type="button"
                        onClick={() => navigate('/supplier-create')}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t('add_supplier', 'Add Supplier')}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t('search_suppliers', 'Search suppliers...')}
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
                loading={loading}
                totalItems={filteredSuppliers.length}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                onEdit={hasPermission('suppliers.edit') ? (row) => navigate(`/supplier-edit/${row.id}`) : null}
                onDelete={hasPermission('suppliers.delete') ? handleDelete : null}
            />
        </div>
    );
};

export default SupplierList;