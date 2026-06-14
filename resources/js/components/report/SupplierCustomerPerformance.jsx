import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";

const SupplierCustomerPerformance = ({ selectedDepot }) => {
    const [suppliers, setSuppliers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    useEffect(() => {
        fetchSuppliers();
        fetchCustomers();
    }, [selectedDepot]);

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

    const fetchSuppliers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        const res = await axios.get(`/api/supplier-list${depotParam}`);
        setSuppliers(res.data.map(s => ({ value: s.id, label: `${s.company_name} (${s.agent_name || s.phone})` })));
    };

    const fetchCustomers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
        setCustomers(res.data.map(c => ({ value: c.id, label: `${c.organization_name} (${c.phone})` })));
    };

    const generateReport = () => {
        if (!selectedSupplier || !selectedCustomer || !startDate || !endDate) {
            SweetAlert.error("Incomplete", "Please select supplier, customer and date range.");
            return;
        }
        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const url = `api/supplier-customer-performance-report?supplier_id=${selectedSupplier.value}&customer_id=${selectedCustomer.value}&start_date=${startDate}&end_date=${endDate}${depotParam}`;
        window.open(url, "_blank");
    };

    return (
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle">Supplier Wise Customer Performance Report</h2>
                <button onClick={generateReport} className="btn btn-primary">View Report</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="form-label">Supplier</label>
                    <Select
                        options={suppliers}
                        onChange={setSelectedSupplier}
                        isSearchable
                        isClearable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>
                <div>
                    <label className="form-label">Customer</label>
                    <Select
                        options={customers}
                        onChange={setSelectedCustomer}
                        isSearchable
                        isClearable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>
                <div>
                    <Input label="Start Date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div>
                    <Input label="End Date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
            </div>
        </div>
    );
};

export default SupplierCustomerPerformance;