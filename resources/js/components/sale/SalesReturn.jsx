import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, ArrowRight, Tag } from 'lucide-react';

import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';

const SalesReturn = () => {
    const [invoiceNo, setInvoiceNo] = useState('');
    const navigate = useNavigate();

    const handleGoNext = () => {
        if (!invoiceNo.trim()) {
            return SweetAlert.error("Error", "Please enter an Invoice Number");
        }

        navigate('/sales-return-create', { state: { invoiceNo: invoiceNo } });
    };

    return (
        <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-1 gap-6">
                <h2 className='text-title'>Sales Return</h2>
                <div className="border p-5 rounded border-[#d1dbe5]">
                    <div className="flex items-center gap-2 mb-6 border-l-4 border-[#567C8D] pl-3">
                        <Package className="text-[#567C8D]" size={20} />
                        <h2 className='text-lg font-bold text-[#2F4156]'>Product Return from Invoice</h2>
                    </div>
                    <div>
                        <label className="form-label">Enter Invoice Number</label>
                        <Input
                            type="text"
                            placeholder="Enter Invoice No (e.g. 241019001)..."
                            value={invoiceNo}
                            onChange={(e) => setInvoiceNo(e.target.value)}
                            className="form-control"
                        />
                    </div>
                    <button
                        onClick={handleGoNext}
                        className='btn-primary btn'
                    >
                        Go Forward
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SalesReturn;