import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Search, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';

const EmployeeLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [employees, setEmployees] = useState([]);
    const [search, setSearch] = useState('');
    const [dropdown, setDropdown] = useState(false);
    const [filter, setFilter] = useState({ id: '', startDate: '', endDate: '' });

    const ref = useRef(null);

    const fetchEmployees = async (depotId = null) => {
        try {
            const config = depotId ? { params: { depot_id: depotId } } : {};
            const res = await axios.get('/api/ledgerEmployee', config);

            if (Array.isArray(res.data)) {
                setEmployees(res.data);
            } else {
                setEmployees([]);
            }
        } catch (err) {
            console.error("Error fetching employees:", err);
            setEmployees([]);
            Swal.fire({
                icon: 'error',
                title: 'Fetch Error',
                text: 'Could not load employee list.',
                timer: 2000,
                showConfirmButton: false
            });
        }
    };

    useEffect(() => {
        if (userRole === 'super-admin') {
            if (selectedDepot) {
                fetchEmployees(selectedDepot);
            } else {
                setEmployees([]);
                setSearch('');
                setFilter(prev => ({ ...prev, id: '' }));
            }
        } else {
            fetchEmployees();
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
                ? <u key={index} className="font-bold text-blue-600 no-underline">{part}</u>
                : part
        );
    };

    const viewLedger = () => {
        if (!filter.id || !filter.startDate || !filter.endDate) {
            Swal.fire({
                icon: 'warning',
                title: 'Missing Information',
                text: 'Please select an employee and choose both start and end dates.',
                confirmButtonColor: '#07508f',
            });
            return;
        }

        let url = `/employee-ledger-show?employee_id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') url += `&depot_id=${selectedDepot}`;

        navigate(url);
    };

    return (
        <div ref={ref} className="bg-slate-50 border p-4 rounded-lg h-full">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-black flex items-center gap-2 text-gray-700">
                    <Users size={18} className="text-blue-600" /> Employee Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative">
                <label className="text-xs font-bold text-gray-500 block mb-1">Employee Search</label>
                <div className="relative">
                    <input
                        disabled={userRole === 'super-admin' && !selectedDepot}
                        placeholder={userRole === 'super-admin' && !selectedDepot ? '⚠️ Select depot first' : 'Search by name or phone...'}
                        className={`border p-3 w-full text-sm rounded outline-none focus:border-blue-500 transition-all ${userRole === 'super-admin' && !selectedDepot ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`}
                        value={search}
                        onFocus={() => setDropdown(true)}
                        onChange={e => { setSearch(e.target.value); setDropdown(true); }}
                    />
                    <Search className="absolute right-3 top-3 text-gray-400" size={18} />
                </div>

                {dropdown && employees.length > 0 && (
                    <div className="absolute z-10 w-full bg-white border border-t-0 max-h-60 overflow-y-auto rounded-b-md shadow-lg">
                        {employees
                            .filter(emp =>
                                emp.name?.toLowerCase().includes(search.toLowerCase()) ||
                                emp.phone?.includes(search)
                            )
                            .map(emp => (
                                <div
                                    key={emp.id}
                                    onClick={() => {
                                        setSearch(emp.name);
                                        setFilter({ ...filter, id: emp.id });
                                        setDropdown(false);
                                    }}
                                    className="p-3 text-sm hover:bg-blue-50 cursor-pointer border-b last:border-0"
                                >
                                    <div className="font-semibold text-gray-800">{highlightText(emp.name, search)}</div>
                                    <div className="text-xs text-gray-500">Designation: {emp.designation} | Phone: {emp.phone}</div>
                                </div>
                            ))}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-4 mt-6">
                <Input
                    label="From Date"
                    type="date"
                    value={filter.startDate}
                    onChange={e => setFilter({ ...filter, startDate: e.target.value })}
                />
                <Input
                    label="End Date"
                    type="date"
                    value={filter.endDate}
                    onChange={e => setFilter({ ...filter, endDate: e.target.value })}
                />
            </div>
        </div>
    );
};

export default EmployeeLedgerSelect;