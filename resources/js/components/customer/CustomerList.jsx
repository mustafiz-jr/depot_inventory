import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Building2 } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select'; // react-select ইমপোর্ট করা হয়েছে

const CustomerList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const [customers, setCustomers] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]); // react-select এর জন্য অপশন স্টেট
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);

    // react-select custom styles (UserList থেকে নেওয়া)
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: '#f8fafc', // bg-slate-50 এর সাথে মিল রেখে
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--border)',
            borderRadius: '8px',
            minHeight: '44px',
            fontSize: '0.875rem',
            boxShadow: 'none',
            '&:hover': { borderColor: 'var(--primary)' }
        }),
        placeholder: (base) => ({ ...base, color: 'var(--text-secondary)', opacity: 0.6 }),
        menu: (base) => ({ ...base, fontSize: '0.875rem', zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected ? 'var(--primary)' : state.isFocused ? '#f3f4f6' : 'white',
            color: state.isSelected ? 'white' : 'black',
            cursor: 'pointer'
        })
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customerRes, depotRes] = await Promise.all([
                axios.get('/api/customer-list'),
                axios.get('/api/depot-list')
            ]);
            setCustomers(customerRes.data || []);
            
            // Depot options formatting for react-select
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
            header: "SL",
            width: '3%',
            align: 'text-center',
            render: (_, index) => <span className="font-bold text-muted">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Entity & Stakeholder",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className=" ui-card-soft text-primary rounded-md">
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className=" tracking-tight">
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
                <div className="">
                    <div className="font-bold text-body">{row.phone || 'N/A'}</div>
                    <div className="text-small lowercase opacity-70">{row.email || 'no-email@store.com'}</div>
                </div>
            )
        },
        {
            header: "Location",
            width: "20%",
            key: "address",
           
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
                SweetAlert.success('Deleted!', 'Record removed successfully.');
            } catch (error) {
                SweetAlert.error('ERROR!', 'Deletation failed.');
            }
        }
    };

    const filteredCustomers = customers.filter(c => {
        const matchesSearch = (c.organization_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (c.owner_name?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "all" || String(c.depot_id) === selectedDepot;
        return matchesSearch && matchesDepot;
    });

    const paginatedData = filteredCustomers.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="flex flex-col animate-in fade-in duration-500">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-3">
                <div>
                    <h2 className="page-title">Customer Registry</h2>
                    <p className="text-xs mt-1 text-[var(--primary)]">
                        Active Database Records: <span className="">{filteredCustomers.length}</span>
                    </p>
                </div>
                <button
                    onClick={() => navigate('/customer-create')}
                    className="btn btn-primary flex justify-center gap-2"
                >
                    <Plus size={18} strokeWidth={3} /> Register New Customer
                </button>
            </div>

            <div className="flex flex-col flex-1 overflow-hidden shadow-sm px-4">
                {/* Filter & Search Bar */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2">
                    <div className="flex-1 flex items-center gap-3 px-4 border border-[var(--border)] rounded bg-slate-50  transition-all">
                        <Search className="text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search by company, agent, email or phone..."
                            className="w-full py-2.5 outline-none text-body bg-transparent"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="">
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

                {/* Table Component Area */}
                <div className="">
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