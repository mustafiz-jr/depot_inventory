import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Search, Users } from 'lucide-react';
import Input from '../form/Input';
import { useNavigate } from 'react-router-dom';
import CustomerLedgerSelect from '../customer/CustomerLedgerSelect';
import SupplierLedgerSelect from '../supplier/SupplierLedgerSelect';
import Swal from 'sweetalert2';
import EmployeeLedgerSelect from '../employee/EmployeeLedgerSelect';
import LoanLedgerSelect from '../loan/LoanLedgerSelect';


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

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depot-list')
                .then(res => setDepots(res.data))
                .catch(err => {
                    console.error("Error fetching depots:", err);
                    Swal.fire({
                        icon: 'error',
                        title: 'Oops...',
                        text: 'Failed to load depots. Please try again later.',
                        confirmButtonColor: 'var(--primary)',
                    });
                });
        } else {
            fetchCustomers();
        }
    }, [userRole]);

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
            Swal.fire({
                icon: 'error',
                title: 'Connection Error',
                text: 'Could not fetch customer data.',
                confirmButtonColor: 'var(--primary)',
            });
        }
    };

    useEffect(() => {
        const handler = e => {
            if (ref.current && !ref.current.contains(e.target)) {
                setDropdown(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const viewLedger = () => {
        if (!filter.id || !filter.startDate || !filter.endDate) {
            Swal.fire({
                icon: 'warning',
                title: 'Required Fields',
                text: 'Please select a customer and both start/end dates before proceeding.',
                confirmButtonColor: 'var(--primary)',
            });
            return;
        }

        let url = `/customer-ledger-show?customer_id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') {
            url += `&depot_id=${selectedDepot}`;
        }
        navigate(url);
    };

    return (
        <div className="p-4 bg-[var(--bg-main)] min-h-screen">
            <div className="flex justify-between items-center mb-6 p-2 border-b border-[var(--border)]">
                <h1 className="text-title">Ledger Reports</h1>

                {userRole === 'super-admin' && (
                    <div className="flex flex-col min-w-[200px]">
                        <label className="form-label">Select Depot *</label>
                        <select
                            value={selectedDepot}
                            onChange={e => setSelectedDepot(e.target.value)}
                            className="form-control"
                        >
                            <option value="">-- Choose Depot --</option>
                            {depots.map(d => (
                                <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                <div className="">
                    <CustomerLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <SupplierLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <EmployeeLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <LoanLedgerSelect selectedDepot={selectedDepot} />
                </div>
            </div>
        </div>
    );
};

export default LedgerSelect;