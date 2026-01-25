import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Search, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';

const SupplierLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [suppliers, setSuppliers] = useState([]);
    const [search, setSearch] = useState('');
    const [dropdown, setDropdown] = useState(false);
    const [filter, setFilter] = useState({ id: '', startDate: '', endDate: '' });

    const ref = useRef(null);

    const fetchSuppliers = async (depotId = null) => {
        try {
            const res = await axios.get('/api/ledgerSupplier', {
                params: { depot_id: depotId }
            });

            if (Array.isArray(res.data)) {
                setSuppliers(res.data);
            } else {
                setSuppliers([]);
            }
        } catch (err) {
            console.error("Error fetching suppliers:", err);
            setSuppliers([]);
            Swal.fire({
                icon: 'error',
                title: 'Fetch Error',
                text: 'Could not load supplier list.',
                timer: 2000,
                showConfirmButton: false
            });
        }
    };

    useEffect(() => {
        if (userRole === 'super-admin') {
            if (selectedDepot) {
                fetchSuppliers(selectedDepot);
            } else {
                setSuppliers([]);
                setSearch('');
                setFilter(prev => ({ ...prev, id: '' }));
            }
        } else {
            fetchSuppliers();
        }
    }, [selectedDepot, userRole]);

    useEffect(() => {
        const handler = e => {
            if (ref.current && !ref.current.contains(e.target)) setDropdown(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const highlightText = (text, query) => {
        if (!query) return text;
        const parts = text.split(new RegExp(`(${query})`, 'gi'));
        return parts.map((part, index) =>
            part.toLowerCase() === query.toLowerCase()
                ? <u key={index} className="font-bold text-blue-600">{part}</u>
                : part
        );
    };

    const viewLedger = () => {
        if (!filter.id || !filter.startDate || !filter.endDate) {
            Swal.fire({
                icon: 'warning',
                title: 'Missing Information',
                text: 'Please choose both start and end dates.',
                confirmButtonColor: '#07508f',
            });
            return;
        }

        let url = `/supplier-ledger-show?supplier_id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') url += `&depot_id=${selectedDepot}`;
        navigate(url);
    };

    return (
        <div ref={ref} className="bg-slate-50 border p-4 rounded-lg">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-black flex items-center gap-2 text-gray-700">
                    <Truck size={18} className="text-blue-600" /> Supplier Ledger
                </h2>
                <button onClick={viewLedger} className="bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm">
                    View Ledger
                </button>
            </div>

            <div className="relative">
                <label className="text-xs font-bold text-gray-500 block mb-1">Supplier Search</label>
                <div className="relative">
                    <input
                        disabled={userRole === 'super-admin' && !selectedDepot}
                        placeholder={userRole === 'super-admin' && !selectedDepot ? '⚠️ Select depot first' : 'Search supplier...'}
                        className={`border p-3 w-full text-sm rounded ${userRole === 'super-admin' && !selectedDepot ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`}
                        value={search}
                        onFocus={() => setDropdown(true)}
                        onChange={e => { setSearch(e.target.value); setDropdown(true); }}
                    />
                    <Search className="absolute right-3 top-3 text-gray-400" size={18} />
                </div>

                {dropdown && suppliers.length > 0 && (
                    <div className="absolute z-10 w-full bg-white border border-t-0 max-h-60 overflow-y-auto rounded-b-md shadow-lg">
                        {suppliers
                            .filter(s => s.company_name?.toLowerCase().includes(search.toLowerCase()) || s.agent_name?.toLowerCase().includes(search.toLowerCase()))
                            .map(s => (
                                <div key={s.id} onClick={() => { setSearch(s.company_name); setFilter({ ...filter, id: s.id }); setDropdown(false); }} className="p-3 text-sm hover:bg-blue-50 cursor-pointer border-b last:border-0">
                                    <div className="font-semibold text-gray-800">{highlightText(s.company_name, search)}</div>
                                    <div className="text-xs text-gray-500">Agent: {s.agent_name}</div>
                                </div>
                            ))}
                    </div>
                )}
            </div>
            <div className="grid grid-cols-2 gap-4 mt-6">
                <Input label="From Date" type="date" value={filter.startDate} onChange={e => setFilter({ ...filter, startDate: e.target.value })} />
                <Input label="End Date" type="date" value={filter.endDate} onChange={e => setFilter({ ...filter, endDate: e.target.value })} />
            </div>
        </div>
    );
};

export default SupplierLedgerSelect;