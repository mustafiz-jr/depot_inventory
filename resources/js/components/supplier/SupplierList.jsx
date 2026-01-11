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
            Swal.fire({ icon: 'error', title: 'Data Load Failed' });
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
        } else {
            setSelectedDepot("all");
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
            title: 'Are you sure to delete the Supplier?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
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
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span>{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Company and agent",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3 p-1">
                    <div className="w-8 h-8 bg-slate-100 flex items-center justify-center text-[#07508f] rounded-sm">
                        <Truck size={16} />
                    </div>
                    <div>
                        <div className="font-bold text-slate-900">{row.company_name}</div>
                        <div className="text-slate-500 flex items-center gap-1">
                            <ul size={10} /> {row.agent_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "Contact details",
            width: "25%",
            render: (row) => (
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-slate-700">
                        <Phone size={12} className="text-[#07508f]" /> {row.phone || 'N/A'}
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 text-xs">
                        <Mail size={12} /> {row.email || 'N/A'}
                    </div>
                </div>
            )
        },
        {
            header: "Company Address",
            width: "30%",
            render: (row) => (
                <div>
                    <div className="text-slate-600 flex items-start gap-1.5 leading-tight">
                        <MapPin size={12} className="shrink-0 mt-0.5 text-slate-400" />
                        <span className="line-clamp-1">{row.address || 'No Address'}</span>
                    </div>

                    {userRole === 'super-admin' ?
                        <div className="text-[10px] mt-1 text-[#07508f] font-bold flex items-center gap-1">
                            <Building2 size={10} /> {row.depot?.name || 'Unknown Depot'}
                        </div>
                        : ''}
                </div>
            )
        }
    ];

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="max-w-[1400px] mx-auto space-y-4 flex flex-col h-[calc(100vh-40px)]">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 shrink-0">
                    <div>
                        <h2 className="text-2xl font-bold text-slate-900">Suppliers Ledger</h2>
                        <p className="text-sm text-slate-500 mt-1">Total {filteredSuppliers.length} supply chain partners</p>
                    </div>
                    <button
                        onClick={() => navigate('/supplier-create')}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                    >
                        <Plus size={18} /> Add New Supplier
                    </button>
                </div>

                {/* Filter Section */}
                <div className="flex flex-col md:flex-row gap-3 p-3 shrink-0">
                    <div className="flex-1 flex items-center gap-3 px-3 border border-slate-200 rounded-sm focus-within:border-[#07508f] transition-all">
                        <Search className="text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search by company, agent, email or phone..."
                            className="w-full bg-white py-2 outline-none text-sm "
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' ?
                        <div className="w-full md:w-64 flex items-center gap-2 px-3 border border-slate-200 rounded-sm bg-slate-50 focus-within:border-[#07508f] transition-all">
                            <Building2 className="text-[#07508f] shrink-0" size={18} />
                            <select
                                className="w-full py-2 outline-none text-sm bg-transparent font-medium cursor-pointer"
                                value={selectedDepot}
                                onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                            >
                                <option value="all">All Depots</option>
                                {depots.map(depot => (
                                    <option key={depot.id} value={depot.id.toString()}>{depot.name}</option>
                                ))}
                            </select>
                        </div>
                        : ''}
                </div>

                {/* Table Body */}
                <div className="flex-1 min-h-0">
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