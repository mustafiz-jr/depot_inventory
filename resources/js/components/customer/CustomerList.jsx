import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Building2 } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const CustomerList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role');
    const userDepotId = localStorage.getItem('depot_id');

    const [customers, setCustomers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customerRes, depotRes] = await Promise.all([
                axios.get('/api/customer-list'),
                axios.get('/api/depots')
            ]);
            setCustomers(customerRes.data || []);
            setDepots(depotRes.data || []);

            if (userRole !== 'super-admin' && userDepotId) {
                setSelectedDepot(userDepotId);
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
            header: "SL",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="font-bold text-muted">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Entity & Stakeholder",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="p-2 ui-card-soft text-primary rounded-md">
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="text-subtitle leading-none mb-1 uppercase tracking-tight">
                            {row.organization_name}
                        </div>
                        <div className="text-small font-medium">
                            {row.owner_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "Contact Details",
            width: "30%",
            render: (row) => (
                <div className="space-y-0.5">
                    <div className="font-bold text-body">{row.phone || 'N/A'}</div>
                    <div className="text-small lowercase opacity-70">{row.email || 'no-email@store.com'}</div>
                </div>
            )
        },
        {
            header: "Location",
            width: "20%",
            key: "address",
            cellClassName: "text-small font-medium truncate max-w-[200px]"
        }
    ];

    const handleEdit = (row) => {
        navigate(`/customer-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Purge Customer Record?',
            text: "This action cannot be undone!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, Delete',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-delete',
                cancelButton: 'btn btn-primary'
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/customer-delete/${id}`);
                    setCustomers(customers.filter(c => c.id !== id));
                    Swal.fire({
                        title: 'PURGED!',
                        text: 'Record removed successfully.',
                        icon: 'success',
                        timer: 1500,
                        showConfirmButton: false
                    });
                } catch (error) {
                    Swal.fire('ERROR!', 'Purge failed.', 'error');
                }
            }
        });
    };

    const filteredCustomers = customers.filter(c => {
        const matchesSearch = (c.organization_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (c.owner_name?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "" || selectedDepot === "all" || String(c.depot_id) === String(selectedDepot);
        return matchesSearch && matchesDepot;
    });

    const paginatedData = filteredCustomers.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="space-y-4 flex flex-col h-full animate-in fade-in duration-500">
            {/* Header Area */}
            <div className="page-header p-6 rounded-xl">
                <div>
                    <h2 className="text-title">Customer Registry</h2>
                    <p className="text-small font-bold text-secondary mt-1">
                        Active Database Records: <span className="text-primary">{filteredCustomers.length}</span>
                    </p>
                </div>
                <button
                    onClick={() => navigate('/customer-create')}
                    className="btn btn-primary flex items-center gap-2 shadow-md hover:scale-105 transition-transform"
                >
                    <Plus size={18} strokeWidth={3} /> REGISTER NEW CUSTOMER
                </button>
            </div>

            <div className="flex flex-col flex-1 overflow-hidden shadow-sm">
                {/* Filter & Search Bar */}
                <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1 flex items-center gap-3 px-4 border border-[var(--border)] rounded-lg bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)] transition-all">
                        <Search className="text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search by company, agent, email or phone..."
                            className="w-full py-2.5 outline-none text-body bg-transparent"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' && (
                        <div className="w-full md:w-72 flex items-center gap-3 px-4 border border-[var(--border)] rounded-lg bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)]">
                            <Building2 className="text-primary shrink-0" size={18} />
                            <select
                                className="w-full py-2.5 outline-none text-body bg-transparent font-semibold cursor-pointer"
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

                {/* Table Component Area */}
                <div className="flex-1 overflow-x-auto">
                    <Table
                        columns={columns}
                        data={paginatedData}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        currentPage={currentPage}
                        itemsPerPage={itemsPerPage}
                        setCurrentPage={setCurrentPage}
                        totalItems={filteredCustomers.length}
                        loading={loading}
                    />
                </div>
            </div>
        </div>
    );
};

export default CustomerList;