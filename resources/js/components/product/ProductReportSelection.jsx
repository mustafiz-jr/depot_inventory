import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
    TrendingUp,
    UserCircle,
    ArrowRight,
    Package,
    ArrowLeft,
} from "lucide-react";
import Select from "react-select";
import Input from "../form/Input";
import SweetAlert from "../form/SweetAlert";

const ProductReportSelection = () => {
    const navigate = useNavigate();

    const roleId = parseInt(localStorage.getItem("role_id"));
    const authDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [allProducts, setAllProducts] = useState([]);

    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [selectedDepot, setSelectedDepot] = useState(
        roleId === 2 ? authDepotId : "",
    );

    const [selectedProductOption, setSelectedProductOption] = useState(null);
    const [selectedProductId, setSelectedProductId] = useState("");
    const [productReportType, setProductReportType] = useState("");
    const [productStartDate, setProductStartDate] = useState("");
    const [productEndDate, setProductEndDate] = useState("");

    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [supplierReportType, setSupplierReportType] = useState("");
    const [supplierStartDate, setSupplierStartDate] = useState("");
    const [supplierEndDate, setSupplierEndDate] = useState("");

    const filteredProductOptions = useMemo(() => {
        let filtered = [...allProducts];
        if (selectedDepot) {
            filtered = filtered.filter(p => p.depot_id == selectedDepot);
        }
        return filtered.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code})`,
        }));
    }, [allProducts, selectedDepot]);

    const supplierOptions = useMemo(() => {
        return suppliers.map(s => ({
            value: s.id,
            label: s.company_name || s.name,
        }));
    }, [suppliers]);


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

    const isProductDateRequired = () => {
        const dateRequiredReports = ["product-movement", "bonus-tracking", "damage-return", "performance"];
        return dateRequiredReports.includes(productReportType);
    };

    const isSupplierDateRequired = () => {
        const dateRequiredReports = ["performance"];
        return dateRequiredReports.includes(supplierReportType);
    };

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const config = getAuthConfig();

                if (roleId === 1 && depots.length === 0) {
                    const depotRes = await axios.get("/api/depot-list", config);
                    setDepots(
                        depotRes.data.map((d) => ({
                            value: d.id,
                            label: d.name,
                        })),
                    );
                }

                if (selectedDepot) {
                    const supplierRes = await axios.get(
                        `/api/supplier-list?depot_id=${selectedDepot}`,
                        config,
                    );
                    setSuppliers(supplierRes.data);
                } else {
                    setSuppliers([]);
                    setSelectedSupplierOption(null);
                    setSelectedSupplierId("");
                }
            } catch (error) {
                console.error("Fetch Error:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [roleId, selectedDepot]);

    useEffect(() => {
        const fetchAllProducts = async () => {
            try {
                const config = getAuthConfig();
                const response = await axios.get("/api/product-list", config);
                setAllProducts(response.data);
            } catch (error) {
                console.error("Error fetching all products:", error);
            }
        };
        fetchAllProducts();
    }, []);

    useEffect(() => {
        setSelectedProductOption(null);
        setSelectedProductId("");
        setProductReportType("");
        setProductStartDate("");
        setProductEndDate("");
        setSelectedSupplierOption(null);
        setSelectedSupplierId("");
        setSupplierReportType("");
        setSupplierStartDate("");
        setSupplierEndDate("");
    }, [selectedDepot]);

    const handleProductWiseReport = async () => {
        if (!selectedDepot) {
            SweetAlert.error("Please select a Depot first!");
            return;
        }
        if (!selectedProductId) {
            SweetAlert.error("Please select a product!");
            return;
        }
        if (!productReportType) {
            SweetAlert.error("Please select a report type!");
            return;
        }

        const token = localStorage.getItem("token");
        const params = new URLSearchParams({
            depot: selectedDepot,
            start_date: productStartDate,
            end_date: productEndDate,
            token: token,
            product_id: selectedProductId,
        });

        let url = "";
        const reportKey = productReportType;

        if (reportKey === "product-movement") {
            url = `/api/reports/product-movement?${params.toString()}`;
        } else if (reportKey === "bonus-tracking") {
            url = `/api/reports/bonus-tracking?${params.toString()}`;
        } else if (reportKey === "damage-return") {
            url = `/api/reports/damage-tracking?${params.toString()}`;
        } else if (reportKey === "performance") {
            params.append("performance_type", "product_wise");
            url = `/api/reports/product-performance?${params.toString()}`;
        } else {
            SweetAlert.error("Invalid report type");
            return;
        }

        window.open(url, "_blank");
    };

    const handleSupplierWiseReport = async () => {
        if (!selectedDepot) {
            SweetAlert.error("Please select a Depot first!");
            return;
        }
        if (!supplierReportType) {
            SweetAlert.error("Please select a report type!");
            return;
        }
        // Performance report requires supplier
        if (supplierReportType === "performance" && !selectedSupplierId) {
            SweetAlert.error("Supplier is required for Performance Report!");
            return;
        }

        const token = localStorage.getItem("token");
        const baseParams = {
            depot: selectedDepot,
            token: token,
        };

        // Only add supplier if selected (except performance, already handled)
        if (selectedSupplierId) {
            baseParams.supplier = selectedSupplierId;
        }

        if (supplierStartDate) baseParams.start_date = supplierStartDate;
        if (supplierEndDate) baseParams.end_date = supplierEndDate;

        const params = new URLSearchParams(baseParams);
        let url = "";

        switch (supplierReportType) {
            case "stock-summary":
            case "low-stock":
            case "non-moving":
            case "stock-price-list":
            case "out-of-stock":
                // These use the product-stock endpoint
                url = `/api/reports/product-stock?type=${supplierReportType}`;
                // Append depot and optional supplier
                url += '&' + params.toString();
                break;
            case "performance":
                params.append("performance_type", "supplier_wise");
                params.append("supplier_id", selectedSupplierId);
                url = `/api/reports/product-performance?${params.toString()}`;
                break;
            default:
                SweetAlert.error("Invalid report type");
                return;
        }

        window.open(url, "_blank");
    };

    const productReportOptions = [
        { value: "product-movement", label: "Product Movement Report (Sale/Purchase/Return)" },
        { value: "bonus-tracking", label: "Bonus Tracking Report (Sale/Purchase)" },
        { value: "damage-return", label: "Damage/Return Tracking Report" },
        { value: "performance", label: "Product Performance Report" },
    ];

    const supplierReportOptions = [
        { value: "stock-summary", label: "Current Stock Summary" },
        { value: "low-stock", label: "Low Stock" },
        { value: "non-moving", label: "Non Moving Items" },
        { value: "stock-price-list", label: "Stock With Price" },
        { value: "out-of-stock", label: "Out Of Stock" },
        { value: "performance", label: "Supplier Performance Report" },
    ];

    return (
        <div className="p-4">
            <div className="page-header mb-2">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={14} /> Back
                </button>
                <div className="flex items-center mb-3 gap-2">
                    <TrendingUp
                        className="text-[#567C8D]"
                        strokeWidth={3}
                        size={22}
                    />
                    <h1 className="text-title">
                        Product Report Control Panel
                    </h1>
                </div>
            </div>

            {roleId === 1 && (
                <div className="mb-6 max-w-md">
                    <div className="flex flex-col space-y-1.5">
                        <label className="form-label">
                            Select Depot
                        </label>
                        <Select
                            options={depots}
                            value={selectedDepotOption}
                            onChange={(option) => {
                                setSelectedDepotOption(option);
                                setSelectedDepot(option ? option.value : "");
                            }}
                            isLoading={isLoading}
                            placeholder="Select a Depot..."
                            isClearable
                            className="text-sm font-bold"
                            styles={customSelectStyles}
                        />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-5 border-l-4 border-[#567C8D] pl-3">
                        <Package className="text-[#567C8D]" size={22} />
                        <h2 className="page-title">
                            Single Product Wise Reports
                        </h2>
                    </div>

                    <div className="space-y-2">
                        <div className="flex flex-col">
                            <label className="form-label flex items-center gap-2">
                                <Package size={14} /> Select Product
                            </label>
                            <Select
                                options={filteredProductOptions}
                                value={selectedProductOption}
                                onChange={(option) => {
                                    setSelectedProductOption(option);
                                    setSelectedProductId(option ? option.value : "");
                                }}
                                placeholder={selectedDepot ? "Search Product..." : "Select Depot First"}
                                isClearable
                                isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                                className="text-sm"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="flex flex-col">
                            <label className="form-label">
                                Select Report Type
                            </label>
                            <select
                                className="w-full p-2 border border-[var(--border)] text-sm  rounded-md focus:outline-none focus:ring-1 focus:ring-[#567C8D]"
                                value={productReportType}
                                onChange={(e) => setProductReportType(e.target.value)}
                            >
                                <option value="">--- Choose Report ---</option>
                                {productReportOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>


                        {isProductDateRequired() && (
                            <div className="grid grid-cols-2 gap-4">
                                <Input
                                    label="Start Date"
                                    type="date"
                                    value={productStartDate}
                                    onChange={(e) => setProductStartDate(e.target.value)}
                                />
                                <Input
                                    label="End Date"
                                    type="date"
                                    value={productEndDate}
                                    onChange={(e) => setProductEndDate(e.target.value)}
                                />
                            </div>
                        )}

                        <button
                            onClick={handleProductWiseReport}
                            disabled={!selectedProductId || !productReportType || !selectedDepot}
                            className=" btn btn-primary flex items-center w-full justify-center"
                        >
                            View Product Report <ArrowRight className="ml-2" size={16} />
                        </button>
                    </div>
                </div>


                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-5 border-l-4 border-[#7A9FB0] pl-3">
                        <UserCircle className="text-[#7A9FB0]" size={22} />
                        <h2 className="page-title">
                            Supplier Wise Reports
                        </h2>
                    </div>

                    <div className="space-y-2">
                        <div className="flex flex-col">
                            <label className="form-label flex items-center gap-2">
                                <UserCircle size={14} /> Select Supplier
                            </label>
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
                                className="text-sm"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="flex flex-col ">
                            <label className="form-label">
                                Select Report Type
                            </label>
                            <select
                                className="w-full p-2 border border-[var(--border)] text-sm  rounded-md focus:outline-none focus:ring-1 focus:ring-[#567C8D]"
                                value={supplierReportType}
                                onChange={(e) => setSupplierReportType(e.target.value)}
                            >
                                <option value="">--- Choose Report ---</option>
                                {supplierReportOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>


                        {isSupplierDateRequired() && (
                            <div className="grid grid-cols-2 gap-4">
                                <Input
                                    label="Start Date"
                                    type="date"
                                    value={supplierStartDate}
                                    onChange={(e) => setSupplierStartDate(e.target.value)}
                                />
                                <Input
                                    label="End Date"
                                    type="date"
                                    value={supplierEndDate}
                                    onChange={(e) => setSupplierEndDate(e.target.value)}
                                />
                            </div>
                        )}

                        <button
                            onClick={handleSupplierWiseReport}
                            disabled={!supplierReportType || !selectedDepot} // Supplier optional
                            className="btn btn-primary flex items-center w-full justify-center"
                        >
                            View Supplier Report <ArrowRight className="ml-2" size={16} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="text-xs text-center text-gray-400 mt-6">
                Note: Date range is only required for Movement, Bonus, Damage and Performance reports. For stock and price reports, date range is not applicable.
            </div>
        </div>
    );
};

export default ProductReportSelection;