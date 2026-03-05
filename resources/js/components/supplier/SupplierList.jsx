import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Truck, User, Phone, Mail, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';
import Table from '../table/Table';

const SupplierList = () => {
    const navigate = useNavigate();
    const [suppliers, setSuppliers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role');
    const userDepotId = localStorage.getItem('depot_id');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [supplierRes, depotRes] = await Promise.all([
                axios.get('/api/supplier-list'),
                axios.get('/api/depot-list')
            ]);
            setSuppliers(Array.isArray(supplierRes.data) ? supplierRes.data : []);
            setDepots(Array.isArray(depotRes.data) ? depotRes.data : []);
        } catch (error) {
            console.error("Fetch Error:", error);
            Swal.fire({ icon: 'error', title: 'Data Load Failed', customClass: { popup: 'swal-card' } });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (userRole !== 'super-admin' && userDepotId) {
            setSelectedDepot(userDepotId.toString());
        }
    }, [userRole, userDepotId]);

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

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Delete Supplier?',
            text: "This action cannot be undone!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, delete it!',
            confirmButtonColor: 'var(--danger)',
            cancelButtonColor: 'var(--primary)',
            customClass: { popup: 'swal-card' }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/supplier-delete/${id}`);
                    setSuppliers(prev => prev.filter(s => s.id !== id));
                    Swal.fire('Deleted!', '', 'success');
                } catch (error) {
                    Swal.fire('Error!', 'Failed to delete.', 'error');
                }
            }
        });
    };

    const columns = [
        {
            header: "SL",
            width: '50px',
            align: 'text-center',
            render: (_, index) => <span className="text-[11px] font-bold text-[var(--text-secondary)]">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "SUPPLY PARTNER",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-[var(--accent-soft)] flex items-center justify-center text-[var(--primary)] rounded shrink-0 border border-[var(--border)]">
                        <Truck size={14} />
                    </div>
                    <div>
                        <div className="text-[13px] font-bold text-[var(--primary-dark)] leading-tight">{row.company_name}</div>
                        <div className="text-[11px] flex items-center gap-1 text-[var(--text-secondary)]">
                            <User size={10} className="text-[var(--primary-light)]" /> {row.agent_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "CONTACT INFO",
            render: (row) => (
                <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                        <Phone size={12} className="text-[var(--primary)]" /> {row.phone || 'N/A'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <Mail size={12} /> {row.email || 'N/A'}
                    </div>
                </div>
            )
        },
        {
            header: "LOCATION & DEPOT",
            render: (row) => (
                <div className="space-y-1">
                    <div className="text-[12px] flex items-start gap-1">
                        <MapPin size={12} className="shrink-0 mt-0.5 text-[var(--danger)] opacity-60" />
                        <span className="line-clamp-1 italic text-[var(--text-secondary)]">{row.address || 'N/A'}</span>
                    </div>
                    {userRole === 'super-admin' && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[9px] font-bold text-[var(--primary-dark)] uppercase border border-[var(--border)]">
                            {row.depot?.name || 'Central'}
                        </span>
                    )}
                </div>
            )
        }
    ];

    return (
        <div className="p-3 md:p-5 bg-[var(--bg-main)] min-h-screen">
            <div className="mx-auto space-y-4">

                {/* Header Section: Single column on mobile, Two columns on MD+ */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <div>
                        <h2 className="text-lg font-black text-[var(--primary-dark)] uppercase tracking-tight leading-none">Suppliers List</h2>
                        <p className="text-[11px] font-semibold text-[var(--text-secondary)] mt-1">
                            TOTAL: <span className="text-[var(--primary)] font-bold">{filteredSuppliers.length}</span> PARTNERS
                        </p>
                    </div>
                    <button
                        onClick={() => navigate('/supplier-create')}
                        className="btn btn-primary flex items-center justify-center gap-2 py-2 text-xs"
                    >
                        <Plus size={16} /> REGISTER SUPPLIER
                    </button>
                </div>

                {/* Filter Section: Single column on mobile, Two columns on MD+ */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded border border-[var(--border)] focus-within:border-[var(--primary)] transition-all">
                        <Search className="text-[var(--text-secondary)]" size={16} />
                        <input
                            type="text"
                            placeholder="Search partners..."
                            className="w-full bg-transparent outline-none text-[13px]"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded border border-[var(--border)]">
                            <Building2 className="text-[var(--primary)] shrink-0" size={16} />
                            <select
                                className="w-full bg-transparent outline-none text-[13px] font-semibold cursor-pointer"
                                value={selectedDepot}
                                onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                            >
                                <option value="all">ALL DEPOTS</option>
                                {depots.map(depot => (
                                    <option key={depot.id} value={depot.id.toString()}>{depot.name.toUpperCase()}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* Table Section: Full Width */}
                <div className=" overflow-hidden">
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