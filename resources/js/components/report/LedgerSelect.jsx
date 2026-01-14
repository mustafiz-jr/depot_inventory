import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Search, Users } from 'lucide-react';
import Input from '../form/Input'; // নিশ্চিত করুন এই পাথটি সঠিক
import { useNavigate } from 'react-router-dom';

const LedgerSelect = () => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');

    const [customers, setCustomers] = useState([]);
    const [search, setSearch] = useState('');
    const [dropdown, setDropdown] = useState(false);

    const [filter, setFilter] = useState({
        id: '',
        startDate: '',
        endDate: ''
    });

    const ref = useRef(null);

    // ১. ইনিশিয়াল লোড: সুপার এডমিন হলে ডিপো লিস্ট আনবে, নতুবা সরাসরি কাস্টমার লিস্ট আনবে
    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depots')
                .then(res => setDepots(res.data))
                .catch(err => console.error("Error fetching depots:", err));
        } else {
            fetchCustomers(); // নরমাল ইউজার (সরাসরি কাস্টমার ফেচ)
        }
    }, [userRole]);

    // ২. সুপার এডমিনের জন্য ডিপো চেঞ্জ হলে কাস্টমার লিস্ট আপডেট হবে
    useEffect(() => {
        if (userRole === 'super-admin') {
            if (selectedDepot) {
                fetchCustomers(selectedDepot);
            } else {
                setCustomers([]);
                setSearch('');
                setFilter(prev => ({ ...prev, id: '' }));
            }
        }
    }, [selectedDepot, userRole]);

    const fetchCustomers = async (depotId = null) => {
        try {
            const config = depotId ? { params: { depot_id: depotId } } : {};
            const res = await axios.get('/api/ledgerCustomer', config);
            setCustomers(res.data);
        } catch (err) {
            console.error("Error fetching customers:", err);
        }
    };

    // ড্রপডাউন এর বাইরে ক্লিক করলে বন্ধ করার লজিক
    useEffect(() => {
        const handler = e => {
            if (ref.current && !ref.current.contains(e.target)) {
                setDropdown(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // ৩. সার্চ টেক্সট হাইলাইট (Underline) লজিক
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
            alert('Please select customer and dates');
            return;
        }

        let url = `/customer-ledger-show?customer_id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') {
            url += `&depot_id=${selectedDepot}`;
        }
        navigate(url);
    };

    return (
        <div className="p-4">
            <div className="flex justify-between items-center mb-6 p-4">
                <h1 className="font-black text-xl text-gray-800">Ledger Reports</h1>

                {userRole === 'super-admin' && (
                    <div className="flex flex-col">
                        <label className="text-xs font-bold text-gray-500 mb-1">Select Depot *</label>
                        <select
                            value={selectedDepot}
                            onChange={e => setSelectedDepot(e.target.value)}
                            className="border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                        >
                            <option value="">-- Choose Depot --</option>
                            {depots.map(d => (
                                <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <div ref={ref} className="bg-white border p-6 -md max-w-xl mx-auto rounded-lg">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="font-black flex items-center gap-2 text-gray-700">
                        <Users size={18} className="text-blue-600" /> Customer Ledger
                    </h2>
                    <button
                        onClick={viewLedger}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                    >
                        View Ledger
                    </button>
                </div>

                <div className="relative">
                    <label className="text-xs font-bold text-gray-500 block mb-1">Customer Search</label>
                    <div className="relative">
                        <input
                            disabled={userRole === 'super-admin' && !selectedDepot}
                            placeholder={userRole === 'super-admin' && !selectedDepot
                                ? '⚠️ Select depot first to unlock'
                                : 'Start typing customer name...'}
                            className={`border p-3 w-full text-sm rounded ${userRole === 'super-admin' && !selectedDepot ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'
                                }`}
                            value={search}
                            onFocus={() => setDropdown(true)}
                            onChange={e => {
                                setSearch(e.target.value);
                                setDropdown(true);
                            }}
                        />
                        <Search className="absolute right-3 top-3 text-gray-400" size={18} />
                    </div>

                    {dropdown && customers.length > 0 && (
                        <div className="absolute z-10 w-full bg-white border border-t-0 -lg max-h-60 overflow-y-auto rounded-b-md">
                            {customers
                                .filter(c =>
                                    c.organization_name.toLowerCase().includes(search.toLowerCase()) ||
                                    c.owner_name.toLowerCase().includes(search.toLowerCase())
                                )
                                .map(c => (
                                    <div
                                        key={c.id}
                                        onClick={() => {
                                            setSearch(c.organization_name);
                                            setFilter({ ...filter, id: c.id });
                                            setDropdown(false);
                                        }}
                                        className="p-3 text-sm hover:bg-blue-50 cursor-pointer border-b last:border-0"
                                    >
                                        <div className="font-semibold text-gray-800">
                                            {highlightText(c.organization_name, search)}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            Owner: {c.owner_name}
                                        </div>
                                    </div>
                                ))}
                        </div>
                    )}
                </div>

                {/* DATE FILTERS */}
                <div className="grid grid-cols-2 gap-4 mt-6">
                    <Input
                        label="From Date"
                        type="date"
                        value={filter.startDate}
                        onChange={e => setFilter({ ...filter, startDate: e.target.value })}
                    />
                    <Input
                        label="To Date"
                        type="date"
                        value={filter.endDate}
                        onChange={e => setFilter({ ...filter, endDate: e.target.value })}
                    />
                </div>
            </div>
        </div>
    );
};

export default LedgerSelect;