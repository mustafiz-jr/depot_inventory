import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Truck, User, Phone, Mail, MapPin, Building2, Hash, Navigation } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate } from 'react-router-dom';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';


const SupplierList = () => {
    const navigate = useNavigate();
    const [suppliers, setSuppliers] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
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
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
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

    const paginatedData = filteredSuppliers.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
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
                // Replaced success alert with toast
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
                    <span>SL</span>
                </div>
            ),
            width: '5%',
            align: 'text-center',
            render: (_, index) => (
                <span className="font-semibold text-muted">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Truck size={14} className="text-primary" />
                    <span>Supplier</span>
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
                    <span>Contact Info</span>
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
                    <span>Location</span>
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
        <div className="p-3">
            <div className="mx-auto space-y-2">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                    <div>
                        <h2 className="page-title">Suppliers List</h2>
                        <p className="text-xs mt-1">
                            Total: <span className="text-[var(--primary)] font-bold">{filteredSuppliers.length}</span> Suppliers
                        </p>
                    </div>
                    <ListImportExport
                        listType="suppliers"
                        onImportSuccess={fetchData}
                    />
                    <button
                        onClick={() => navigate('/supplier-create')}
                        className="btn btn-primary flex items-center justify-center gap-2 py-2 text-xs"
                    >
                        <Plus size={16} /> Register New Supplier
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded border border-[var(--border)]  transition-all">
                        <Search className="text-[var(--text-secondary)]" size={16} />
                        <input
                            type="text"
                            placeholder="Search partners..."
                            className="w-full bg-transparent outline-none text-[13px]"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full">
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(opt => opt.value === selectedDepot)}
                                onChange={(opt) => {
                                    setSelectedDepot(opt ? opt.value : "all");
                                    setCurrentPage(1);
                                }}
                                styles={customSelectStyles}
                                isSearchable={true}
                                isClearable={true}
                                placeholder="Filter by Depot"
                            />
                        </div>
                    )}
                </div>

                <div>
                    <Table
                        columns={columns}
                        data={paginatedData}
                        loading={loading}
                        totalItems={filteredSuppliers.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={(row) => navigate(`/supplier-edit/${row.id}`)}
                        onDelete={handleDelete}
                    />
                </div>
            </div>
        </div>
    );
};

export default SupplierList;