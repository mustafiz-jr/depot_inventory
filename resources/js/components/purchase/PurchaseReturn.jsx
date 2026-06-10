import React, { useState, useEffect } from 'react';
import { Package, ArrowRight, Tag } from 'lucide-react';
import Select from 'react-select';
import Input from "../form/Input";
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate } from 'react-router-dom';
export default function PurchaseReturn() {
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [loading, setLoading] = useState(false);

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
    const depotId = localStorage.getItem('depot_id');
    const userName = localStorage.getItem('user_name');
    const navigate = useNavigate();
    useEffect(() => {
        const fetchSuppliers = async () => {
            try {
                setLoading(true);
                const response = await axios.get('/api/supplier-list');

                const filteredSuppliers = response.data.filter(
                    (supplier) => String(supplier.depot_id) === String(depotId)
                );

                const options = filteredSuppliers.map(sup => ({
                    value: sup.id,
                    label: sup.company_name,
                    ...sup
                }));

                setSuppliers(options);
            } catch (error) {
                SweetAlert.error("Fetch Error", "Failed to load supplier list.");
            } finally {
                setLoading(false);
            }
        };

        if (depotId) {
            fetchSuppliers();
        } else {
            SweetAlert.error("Session Error", "Depot information not found. Please log in again.");
        }
    }, [depotId]);

    const handleStockReturn = () => {
        if (!selectedSupplier) {
            return SweetAlert.error("Selection Required", "Please search and select a supplier first.");
        }

        SweetAlert.confirm(
            "Proceed with Return?",
            `You are initiating a return for ${selectedSupplier.label}.`
        ).then((result) => {
            if (result.isConfirmed) {

                navigate('/purchase-return-create', {
                    state: { supplierId: selectedSupplier.value }
                });
            }
        });
    };

    const handleInvoiceReturn = () => {
        if (!invoiceNumber) {
            return SweetAlert.error("Missing Invoice", "Please enter a valid invoice number to proceed.");
        }

        SweetAlert.toast(`Searching for Invoice #${invoiceNumber}`, 'info');
        console.log("Proceeding with Invoice:", invoiceNumber);
    };

    return (
        <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-1 gap-6">
                <h2 className='text-title'>Purchase Return</h2>
                <div className="border p-5 rounded border-[#d1dbe5]">
                    <div className="flex items-center gap-2 mb-6 border-l-4 border-[#567C8D] pl-3">
                        <Package className="text-[#567C8D]" size={20} />
                        <h2 className='text-lg font-bold text-[#2F4156]'>Product Return from Stock</h2>
                    </div>

                    <div className=''>
                        <label className="form-label">
                            Search and select supplier
                        </label>
                        <Select
                            options={suppliers}
                            isLoading={loading}
                            onChange={setSelectedSupplier}
                            placeholder="Type to search supplier..."
                            className="react-select-container"
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                        />
                    </div>
                    <button
                        onClick={handleStockReturn}
                        className='btn-primary btn mt-4'
                    >
                        Go Forward
                    </button>
                </div>
            </div>
        </div>
    );
}