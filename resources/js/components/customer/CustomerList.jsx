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
            render: (_, index) => <span className="font-bold text-slate-400">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Entity & Stakeholder",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 text-[#07508f] rounded-sm">
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="font-black text-xs text-slate-800 leading-none mb-1">
                            {row.organization_name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium">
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
                    <div className="font-bold text-slate-700">{row.phone || 'N/A'}</div>
                    <div className="text-[11px] text-slate-400 lowercase">{row.email || 'no-email@store.com'}</div>
                </div>
            )
        },
        {
            header: "Location",
            width: "20%",
            key: "address",
            cellClassName: "text-slate-500 font-medium truncate"
        }
    ];
    const [loading, setLoading] = useState(true);
    const handleEdit = (row) => {
        navigate(`/customer-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Are you sure to delete the Customer?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/customer-delete/${id}`);
                    setCustomers(customers.filter(c => c.id !== id));

                    Swal.fire({
                        title: 'DELETED!',
                        text: 'Customer record has been purged.',
                        icon: 'success',
                        timer: 1500,
                        showConfirmButton: false
                    });
                } catch (error) {
                    Swal.fire('ERROR!', 'Failed to delete customer record.', 'error');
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
        <div className="space-y-3 flex flex-col h-full">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4">
                <div>
                    <h2 className="text-xl font-black text-slate-900 ">
                        Customer Registry
                    </h2>
                    <p className="text-[10px] mt-1 text-slate-400 font-bold  ">
                        Active Database Records: {filteredCustomers.length}
                    </p>
                </div>
                <button
                    onClick={() => navigate('/customer-create')}
                    className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                >
                    <Plus size={16} strokeWidth={3} /> Register New Customer
                </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row gap-3 p-3 rounded-sm">
                <div className="flex-1 flex items-center gap-3 px-3 border border-slate-200 rounded-sm focus-within:border-[#07508f] transition-all">
                    <Search className="text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search by company, agent, email or phone..."
                        className="w-full py-2 outline-none text-sm bg-white"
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

            {/* Table Component */}
            <div className="flex-1 min-h-[400px]">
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
    );
};

export default CustomerList;