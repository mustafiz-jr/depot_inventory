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
    Trash2
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';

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
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);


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

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customerRes, depotRes] = await Promise.all([
                axios.get('/api/customer-list'),
                axios.get('/api/depot-list')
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
            width: "30%",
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
            width: "30%",
            render: (row) => (
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Phone size={12} className="text-muted-foreground" />
                        <span className="font-medium text-body">{row.phone || 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Mail size={12} className="text-muted-foreground" />
                        <span className="text-small text-muted-foreground lowercase">{row.email || 'no-email@store.com'}</span>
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
            width: "25%",
            render: (row) => (
                <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-body break-words">{row.address || (isBn ? 'কোনো ঠিকানা দেওয়া হয়নি' : 'No address provided')}</span>
                </div>
            )
        }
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
                setCustomers(customers.filter(c => c.id !== id));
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
                    <ListImportExport
                        listType="customers"
                        onImportSuccess={fetchData}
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
        </div>
    );
};

export default CustomerList;