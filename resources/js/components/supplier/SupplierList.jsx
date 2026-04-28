import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Truck, User, Phone, Mail, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate } from 'react-router-dom';
import Table from '../table/Table';
import Select from 'react-select'; // react-select ইমপোর্ট করা হয়েছে

const SupplierList = () => {
    const navigate = useNavigate();
    const [suppliers, setSuppliers] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]); // react-select এর ফরম্যাটে ডাটা রাখার জন্য
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    // react-select custom styles
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'white',
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--border)',
            borderRadius: '4px',
            minHeight: '38px',
            fontSize: '13px',
            boxShadow: 'none',
            '&:hover': { borderColor: 'var(--primary)' }
        }),
        placeholder: (base) => ({ ...base, color: 'var(--text-secondary)', opacity: 0.6 }),
        menu: (base) => ({ ...base, fontSize: '13px', zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected ? 'var(--primary)' : state.isFocused ? '#f3f4f6' : 'white',
            color: state.isSelected ? 'white' : 'black',
            cursor: 'pointer'
        })
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [supplierRes, depotRes] = await Promise.all([
                axios.get('/api/supplier-list'),
                axios.get('/api/depot-list')
            ]);
            setSuppliers(Array.isArray(supplierRes.data) ? supplierRes.data : []);
            
            // Depot options formatting for react-select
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
                SweetAlert.success('Deleted!', 'Supplier has been removed.');
            } catch (error) {
                SweetAlert.error('Error!', 'Failed to delete supplier.');
            }
        }
    };

    const columns = [
        {
            header: "SL",
            width: '3%',
            align: 'text-center',
            render: (_, index) =>{(currentPage - 1) * itemsPerPage + index + 1}
        },
        {
            header: "Supplier",
            render: (row) => (
                <div className="flex flex-col">
                   <div className="flex gap-1 items-center">
                    
                        <Truck size={14} />
                  
                        <div className="">{row.company_name}</div>
                   </div>
                    <div>
                        <div className="flex gap-1 items-center">
                            <User size={10} className="" /> {row.agent_name}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "Contact Info",
            render: (row) => (
                <div className="">
                    <div className="flex items-center gap-1">
                        <Phone size={12} className="" /> {row.phone || 'N/A'}
                    </div>
                    <div className="flex items-center gap-1">
                        <Mail size={12} /> {row.email || 'N/A'}
                    </div>
                </div>
            )
        },
        {
            header: "Location",
            render: (row) => (
                <div className="">
                    <div className=" flex items-start gap-1">
                        <MapPin size={12} className="" />
                        <span className="">{row.address || 'N/A'}</span>
                    </div>
                    {isSuperAdmin && (
                        <span className="border rounded p-1 bg-teal-50">
                            {row.depot?.name || 'Central'}
                        </span>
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
                    <button
                        onClick={() => navigate('/supplier-create')}
                        className="btn btn-primary flex items-center justify-center gap-2 py-2 text-xs "
                    >
                        <Plus size={16} /> Register New Supplier
                    </button>
                </div>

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