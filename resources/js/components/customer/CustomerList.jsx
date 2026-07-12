import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    Search,
    Building2,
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


const CustomerList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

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
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>SL</span>
                </div>
            ),
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="font-semibold text-muted">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Building2 size={14} className="text-primary" />
                    <span>Entity & Stakeholder</span>
                </div>
            ),
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="ui-card-soft text-primary rounded-md p-1.5 bg-primary/10">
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
                    <span>Contact Details</span>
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
                    <span>Location</span>
                </div>
            ),
            width: "25%",
            render: (row) => (
                <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-body break-words">{row.address || 'No address provided'}</span>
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

    const paginatedData = filteredCustomers.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="flex flex-col animate-in fade-in duration-500">

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-3">
                <div>
                    <h2 className="page-title">Customer Registry</h2>
                    <p className="text-xs mt-1 text-[var(--primary)]">
                        Active Database Records: <span className="font-semibold">{filteredCustomers.length}</span>
                    </p>
                </div>
                <ListImportExport
                    listType="customers"
                    onImportSuccess={fetchData}
                />
                <button
                    onClick={() => navigate('/customer-create')}
                    className="btn btn-primary flex justify-center gap-2"
                >
                    <Plus size={18} strokeWidth={3} /> Register New Customer
                </button>
            </div>

            <div className="flex flex-col flex-1">
                {/* Filter & Search Bar */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded border border-[var(--border)] focus-within:border-[var(--primary)] transition-all">
                        <Search className="text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search by company, agent, email or phone..."
                            className="w-full bg-transparent outline-none text-[13px]"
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