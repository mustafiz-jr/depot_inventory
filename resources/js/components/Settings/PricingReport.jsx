import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import Select from "react-select";
import { ArrowRight, DollarSign, TrendingUp } from "lucide-react";

const PricingReport = () => {
    const roleId = parseInt(localStorage.getItem("role_id"));
    const authDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [selectedDepot, setSelectedDepot] = useState(
        roleId === 2 ? authDepotId : ""
    );
    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [reportType, setReportType] = useState("");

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

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        const fetchDepots = async () => {
            if (roleId === 1 && depots.length === 0) {
                try {
                    const config = getAuthConfig();
                    const depotRes = await axios.get("/api/depot-list", config);
                    setDepots(
                        depotRes.data.map((d) => ({ value: d.id, label: d.name }))
                    );
                } catch (error) {
                    console.error("Failed to load depots:", error);
                }
            }
        };
        fetchDepots();
    }, [roleId]);

    useEffect(() => {
        const fetchSuppliers = async () => {
            if (!selectedDepot) {
                setSuppliers([]);
                setSelectedSupplierOption(null);
                setSelectedSupplierId("");
                return;
            }
            setIsLoading(true);
            try {
                const config = getAuthConfig();
                const supplierRes = await axios.get(
                    `/api/supplier-list?depot_id=${selectedDepot}`,
                    config
                );
                setSuppliers(supplierRes.data);
            } catch (error) {
                console.error("Failed to load suppliers:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, [selectedDepot]);

    const supplierOptions = useMemo(() => {
        return suppliers.map((s) => ({
            value: s.id,
            label: s.company_name || s.name,
        }));
    }, [suppliers]);

    const reportOptions = [
        { value: "buy-price", label: "Purchase Price List" },
        { value: "sale-price", label: "Selling Price List" },
        { value: "master-price-list", label: "Master Price List" },
        { value: "profit-margin", label: "Profit Margin" },
    ];

    const handleViewReport = async () => {
        if (!selectedDepot) {
            alert("Please select a depot first!");
            return;
        }
        if (!selectedSupplierId) {
            alert("Please select a supplier!");
            return;
        }
        if (!reportType) {
            alert("Please select a report type!");
            return;
        }

        const token = localStorage.getItem("token");
        const params = new URLSearchParams({
            depot: selectedDepot,
            supplier: selectedSupplierId,
            token: token,
            type: reportType,
        });
        const url = `/api/reports/product-stock?${params.toString()}`;
        window.open(url, "_blank");
    };

    return (
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex items-center gap-2 mb-5 border-l-4 border-[#567C8D] pl-3">
                <DollarSign className="text-[#567C8D]" size={22} />
                <h2 className="page-title">Pricing & Profit Margin Reports</h2>
            </div>

            <div className="space-y-4">
                {roleId === 1 && (
                    <div>
                        <label className="form-label">Select Depot</label>
                        <Select
                            options={depots}
                            value={selectedDepotOption}
                            onChange={(option) => {
                                setSelectedDepotOption(option);
                                setSelectedDepot(option ? option.value : "");
                                // reset dependent fields
                                setSelectedSupplierOption(null);
                                setSelectedSupplierId("");
                                setReportType("");
                            }}
                            isLoading={isLoading}
                            placeholder="Select a Depot..."
                            isClearable
                            styles={customSelectStyles}
                        />
                    </div>
                )}

                <div>
                    <label className="form-label">Select Supplier</label>
                    <Select
                        options={supplierOptions}
                        value={selectedSupplierOption}
                        onChange={(option) => {
                            setSelectedSupplierOption(option);
                            setSelectedSupplierId(option ? option.value : "");
                        }}
                        placeholder={selectedDepot ? "Select Supplier..." : "Select Depot First"}
                        isClearable
                        isDisabled={!selectedDepot || supplierOptions.length === 0}
                        styles={customSelectStyles}
                    />
                </div>

                <div>
                    <label className="form-label">Report Type</label>
                    <select
                        className="w-full p-2 border border-[var(--border)] text-sm rounded-md focus:outline-none focus:ring-1 focus:ring-[#567C8D]"
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value)}
                    >
                        <option value="">--- Choose Report ---</option>
                        {reportOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    onClick={handleViewReport}
                    disabled={!selectedDepot || !selectedSupplierId || !reportType}
                    className="btn btn-primary flex items-center w-full justify-center"
                >
                    View Report <ArrowRight className="ml-2" size={16} />
                </button>

                <div className="text-xs text-gray-500 mt-2">
                    Note: These reports show product prices and profit margins based on the selected supplier.
                </div>
            </div>
        </div>
    );
};

export default PricingReport;