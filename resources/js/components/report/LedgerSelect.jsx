import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import CustomerLedgerSelect from '../customer/CustomerLedgerSelect';
import SupplierLedgerSelect from '../supplier/SupplierLedgerSelect';
import SweetAlert from '../form/SweetAlert';
import EmployeeLedgerSelect from '../employee/EmployeeLedgerSelect';
import LoanLedgerSelect from '../loan/LoanLedgerSelect';

const LedgerSelect = () => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depot-list')
                .then(res => setDepots(res.data))
                .catch(err => {
                    console.error("Error fetching depots:", err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [userRole]);
    return (
        <div className="p-4">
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
                <div className="shadow-sm">
                    <CustomerLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="shadow-sm">
                    <SupplierLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="shadow-sm">
                    <EmployeeLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="shadow-sm">
                    <LoanLedgerSelect selectedDepot={selectedDepot} />
                </div>
            </div>
        </div>
    );
};

export default LedgerSelect;