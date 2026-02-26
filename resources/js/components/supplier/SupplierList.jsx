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
                axios.get('/api/depots')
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
            customClass: {
                popup: 'swal-card',
                confirmButton: 'btn btn-delete',
                cancelButton: 'btn btn-edit'
            }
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
            width: '60px',
            align: 'text-center',
            render: (_, index) => <span className="text-small font-bold">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "SUPPLY PARTNER",
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-[var(--accent-soft)] flex items-center justify-center text-[var(--primary)] rounded-lg shrink-0 border border-[var(--border)]">
                        <Truck size={18} />
                    </div>
                    <div>
                        <div className="text-body font-bold text-[var(--primary-dark)]">{row.company_name}</div>
                        <div className="text-small flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <User size={12} className="text-[var(--primary-light)]" /> {row.agent_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "CONTACT INFO",
            width: "25%",
            render: (row) => (
                <div className="space-y-1">
                    <div className="flex items-center gap-2 text-body font-medium">
                        <Phone size={14} className="text-[var(--primary)]" /> {row.phone || 'N/A'}
                    </div>
                    <div className="flex items-center gap-2 text-muted text-xs">
                        <Mail size={14} /> {row.email || 'N/A'}
                    </div>
                </div>
            )
        },
        {
            header: "LOCATION & DEPOT",
            width: "30%",
            render: (row) => (
                <div className="space-y-1">
                    <div className="text-body flex items-start gap-1.5">
                        <MapPin size={14} className="shrink-0 mt-0.5 text-[var(--danger)] opacity-70" />
                        <span className="line-clamp-1 italic">{row.address || 'No Address Provided'}</span>
                    </div>
                    {userRole === 'super-admin' && (
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--primary-dark)] uppercase border border-[var(--border)]">
                            <Building2 size={10} /> {row.depot?.name || 'Central'}
                        </div>
                    )}
                </div>
            )
        }
    ];

    return (
        <div className="p-6 bg-[var(--bg-main)] min-h-screen">
            <div className="max-w-[1600px] mx-auto space-y-6">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-title uppercase tracking-tight">Suppliers Ledger</h2>
                        <p className="text-small font-medium text-[var(--text-secondary)]">
                            Managing <span className="text-[var(--primary-dark)] font-bold">{filteredSuppliers.length}</span> verified supply chain partners
                        </p>
                    </div>
                    <button
                        onClick={() => navigate('/supplier-create')}
                        className="btn btn-primary flex items-center justify-center gap-2 py-2.5 px-6 shadow-md active:scale-95 transition-transform"
                    >
                        <Plus size={20} /> <span className="tracking-wide">REGISTER NEW SUPPLIER</span>
                    </button>
                </div>

                {/* Filter Section */}
                <div className="flex flex-col md:flex-row gap-4 py-4 shadow-sm border-dashed">
                    <div className="flex-1 flex items-center gap-3 px-4 form-control bg-[var(--bg-main)] border-none ring-1 ring-[var(--border)] focus-within:ring-2 focus-within:ring-[var(--primary)] transition-all">
                        <Search className="text-[var(--text-secondary)]" size={18} />
                        <input
                            type="text"
                            placeholder="Search by company, agent, contact details..."
                            className="w-full bg-transparent outline-none text-body"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' && (
                        <div className="w-full md:w-72 flex items-center gap-2 px-4 form-control bg-[var(--bg-main)] border-none ring-1 ring-[var(--border)]">
                            <Building2 className="text-[var(--primary)] shrink-0" size={18} />
                            <select
                                className="w-full py-2 outline-none text-body bg-transparent font-semibold cursor-pointer"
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

                {/* Table Section */}
                <div className="p-0 overflow-hidden border-[var(--border)]">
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