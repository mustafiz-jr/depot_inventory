import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
    TrendingUp,
    UserCircle,
    ArrowRight,
    Package,
    Tag,
    ArrowLeft,
    MoveIcon,
    GiftIcon,
    Undo2,
    Move3dIcon,
} from "lucide-react";
import Select from "react-select";
import Input from "../form/Input";

const ProductReportSelection = () => {
    const navigate = useNavigate();

    const roleId = parseInt(localStorage.getItem("role_id"));
    const authDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [allProducts, setAllProducts] = useState([]); // সব প্রোডাক্ট এখানে রাখব

    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [selectedDepot, setSelectedDepot] = useState(
        roleId === 2 ? authDepotId : "",
    );

    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState("");

    const [selectedStockReport, setSelectedStockReport] = useState("");
    const [selectedPriceReport, setSelectedPriceReport] = useState("");

    // প্রতিটি রিপোর্ট কার্ডের নিজস্ব প্রোডাক্ট সিলেক্ট স্টেট
    const [movementProductOption, setMovementProductOption] = useState(null);
    const [movementProduct, setMovementProduct] = useState("");
    const [bonusProductOption, setBonusProductOption] = useState(null);
    const [bonusProduct, setBonusProduct] = useState("");
    const [damageProductOption, setDamageProductOption] = useState(null);
    const [damageProduct, setDamageProduct] = useState("");
    const [performanceProductOption, setPerformanceProductOption] = useState(null);
    const [performanceProduct, setPerformanceProduct] = useState("");

    // ডেট রেঞ্জের স্টেট
    const [movementStartDate, setMovementStartDate] = useState("");
    const [movementEndDate, setMovementEndDate] = useState("");
    const [bonusStartDate, setBonusStartDate] = useState("");
    const [bonusEndDate, setBonusEndDate] = useState("");
    const [damageStartDate, setDamageStartDate] = useState("");
    const [damageEndDate, setDamageEndDate] = useState("");
    const [performanceStartDate, setPerformanceStartDate] = useState("");
    const [performanceEndDate, setPerformanceEndDate] = useState("");

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    // ১. ডিপো লিস্ট (সুপার অ্যাডমিনের জন্য) ও সাপ্লায়ার লিস্ট fetch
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
                    setSuppliers(
                        supplierRes.data.map((s) => ({
                            value: s.id,
                            label: s.company_name || s.name,
                        })),
                    );
                } else {
                    setSuppliers([]);
                    setSelectedSupplierOption(null);
                    setSelectedSupplier("");
                }
            } catch (error) {
                console.error("Fetch Error:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [roleId, selectedDepot]);

    // ২. সব প্রোডাক্ট একবার fetch করে নাও (ব্যাকএন্ডে রোল অনুযায়ী ফিল্টার হয়ে আসবে)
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

    // ৩. ফ্রন্টএন্ডে ডিপো ও সাপ্লায়ার অনুযায়ী প্রোডাক্ট ফিল্টার করা
    const filteredProductOptions = useMemo(() => {
        let filtered = [...allProducts];

        // সুপার অ্যাডমিন হলে এবং ডিপো সিলেক্ট করা থাকলে ডিপো দিয়ে ফিল্টার
        if (roleId === 1 && selectedDepot) {
            filtered = filtered.filter(p => p.depot_id == selectedDepot);
        }
        // সাপ্লায়ার সিলেক্ট করা থাকলে সাপ্লায়ার দিয়ে ফিল্টার
        if (selectedSupplier) {
            filtered = filtered.filter(p => p.supplier_id == selectedSupplier);
        }

        return filtered.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code})`,
        }));
    }, [allProducts, roleId, selectedDepot, selectedSupplier]);

    // ৪. ডিপো বা সাপ্লায়ার পরিবর্তন হলে সব প্রোডুপ্ট সিলেক্ট ক্লিয়ার
    useEffect(() => {
        setMovementProductOption(null);
        setMovementProduct("");
        setBonusProductOption(null);
        setBonusProduct("");
        setDamageProductOption(null);
        setDamageProduct("");
        setPerformanceProductOption(null);
        setPerformanceProduct("");
    }, [selectedDepot, selectedSupplier]);

    const handleViewReport = (reportType, productId = null, startDate = "", endDate = "") => {
        if (!selectedDepot) {
            alert("Please select a Depot first!");
            return;
        }

        if (!reportType) {
            alert("Please select a report type!");
            return;
        }

        // যে রিপোর্টগুলোর জন্য প্রোডাক্ট আবশ্যক, সেগুলো চেক করি
        if (["product-movement", "bonus-tracking", "damage-return", "performance"].includes(reportType) && !productId) {
            alert("Please select a product for this report!");
            return;
        }

        const token = localStorage.getItem("token");
        const query = new URLSearchParams({
            depot: selectedDepot,
            supplier: selectedSupplier,
            type: reportType,
            token: token,
        });

        if (productId) query.append("product_id", productId);
        if (startDate) query.append("start_date", startDate);
        if (endDate) query.append("end_date", endDate);

        const url = `/api/reports/product-pdf?${query.toString()}`;
        window.open(url, "_blank");
    };

    return (
        <div className="mx-auto space-y-2 p-4 animate-in fade-in duration-500">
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
                    <h1 className="text-[#2F4156] text-xl font-black ">
                        Product Report Control Panel
                    </h1>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 !mb-6">
                {roleId === 1 && (
                    <div className="flex flex-col space-y-1.5">
                        <label className="text-md text-[#567C8D]">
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
                            theme={(theme) => ({
                                ...theme,
                                colors: { ...theme.colors, primary: "#567C8D" },
                            })}
                        />
                    </div>
                )}

                <div className="flex flex-col space-y-1.5">
                    <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                        <UserCircle size={14} /> Select Supplier (Optional)
                    </label>
                    <Select
                        options={suppliers}
                        value={selectedSupplierOption}
                        onChange={(option) => {
                            setSelectedSupplierOption(option);
                            setSelectedSupplier(option ? option.value : "");
                        }}
                        isLoading={isLoading}
                        placeholder={
                            selectedDepot
                                ? "Search Supplier..."
                                : "Select Depot First"
                        }
                        isClearable
                        isDisabled={!selectedDepot}
                        className="text-sm font-bold"
                        theme={(theme) => ({
                            ...theme,
                            colors: { ...theme.colors, primary: "#567C8D" },
                        })}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                {/* Stock Report Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#567C8D] pl-3">
                            <Package className="text-[#567C8D]" size={20} />
                            <h2 className="text-lg font-bold text-[#2F4156]">
                                Product Stock Reports
                            </h2>
                        </div>
                        <select
                            className="w-full p-3 bg-[#F4F7F9] border border-[#D1DBE5] text-sm font-bold rounded-md"
                            value={selectedStockReport}
                            onChange={(e) => setSelectedStockReport(e.target.value)}
                        >
                            <option value="">--- Choose Stock Report ---</option>
                            <option value="stock-summary">Current Stock Summary</option>
                            <option value="low-stock">Low Stock Alert</option>
                            <option value="non-moving">Non Moving Items</option>
                            <option value="stock-price-list">Stock With Price</option>
                            <option value="out-of-stock">Out Of Stock</option>
                        </select>
                    </div>
                    <button
                        onClick={() => handleViewReport(selectedStockReport)}
                        disabled={!selectedStockReport}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Stock Report <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* Price Report Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                            <Tag className="text-[#7A9FB0]" size={20} />
                            <h2 className="text-lg font-bold text-[#2F4156]">
                                Product Price Reports
                            </h2>
                        </div>
                        <select
                            className="w-full p-3 bg-[#F4F7F9] border border-[#D1DBE5] text-sm font-bold rounded-md"
                            value={selectedPriceReport}
                            onChange={(e) => setSelectedPriceReport(e.target.value)}
                        >
                            <option value="">--- Choose Price Report ---</option>
                            <option value="buy-price">Purchase Price List</option>
                            <option value="sale-price">Selling Price List</option>
                            <option value="master-price-list">Master Price List</option>
                            <option value="profit-margin">Profit Margin</option>
                        </select>
                    </div>
                    <button
                        onClick={() => handleViewReport(selectedPriceReport)}
                        disabled={!selectedPriceReport}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Price Report <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* Movement Report Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                        <MoveIcon className="text-[#7A9FB0]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">
                            Product Movement Report{" "}
                            <span className="text-xs">(Sale/Purchase/Return)</span>
                        </h2>
                    </div>

                    <div className="flex flex-col space-y-1.5">
                        <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                            <Package size={14} /> Select Specific Product
                        </label>
                        <Select
                            options={filteredProductOptions}
                            value={movementProductOption}
                            onChange={(option) => {
                                setMovementProductOption(option);
                                setMovementProduct(option ? option.value : "");
                            }}
                            placeholder={selectedDepot ? "Search Product..." : "Select Depot First"}
                            isClearable
                            isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                            className="text-sm font-bold"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-2">
                        <Input
                            label="Start Date"
                            type="date"
                            value={movementStartDate}
                            onChange={(e) => setMovementStartDate(e.target.value)}
                        />
                        <Input
                            label="End Date"
                            type="date"
                            value={movementEndDate}
                            onChange={(e) => setMovementEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() =>
                            handleViewReport("product-movement", movementProduct, movementStartDate, movementEndDate)
                        }
                        disabled={!movementProduct}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Movement Ledger <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* Bonus Tracking Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                        <GiftIcon className="text-[#7A9FB0]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">
                            Bonus Tracking Report{" "}
                            <span className="text-xs">(Sale/Purchase)</span>
                        </h2>
                    </div>

                    <div className="flex flex-col space-y-1.5">
                        <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                            <Package size={14} /> Select Specific Product
                        </label>
                        <Select
                            options={filteredProductOptions}
                            value={bonusProductOption}
                            onChange={(option) => {
                                setBonusProductOption(option);
                                setBonusProduct(option ? option.value : "");
                            }}
                            placeholder={selectedDepot ? "Search Product..." : "Select Depot First"}
                            isClearable
                            isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                            className="text-sm font-bold"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-2">
                        <Input
                            label="Start Date"
                            type="date"
                            value={bonusStartDate}
                            onChange={(e) => setBonusStartDate(e.target.value)}
                        />
                        <Input
                            label="End Date"
                            type="date"
                            value={bonusEndDate}
                            onChange={(e) => setBonusEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() =>
                            handleViewReport("bonus-tracking", bonusProduct, bonusStartDate, bonusEndDate)
                        }
                        disabled={!bonusProduct}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Bonus Ledger <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* Damage/Return Tracking Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                        <Undo2 className="text-[#7A9FB0]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">
                            Damage/Return Tracking Report{" "}
                            <span className="text-xs">(Sale/Purchase)</span>
                        </h2>
                    </div>

                    <div className="flex flex-col space-y-1.5">
                        <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                            <Package size={14} /> Select Specific Product
                        </label>
                        <Select
                            options={filteredProductOptions}
                            value={damageProductOption}
                            onChange={(option) => {
                                setDamageProductOption(option);
                                setDamageProduct(option ? option.value : "");
                            }}
                            placeholder={selectedDepot ? "Search Product..." : "Select Depot First"}
                            isClearable
                            isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                            className="text-sm font-bold"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-2">
                        <Input
                            label="Start Date"
                            type="date"
                            value={damageStartDate}
                            onChange={(e) => setDamageStartDate(e.target.value)}
                        />
                        <Input
                            label="End Date"
                            type="date"
                            value={damageEndDate}
                            onChange={(e) => setDamageEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() =>
                            handleViewReport("damage-return", damageProduct, damageStartDate, damageEndDate)
                        }
                        disabled={!damageProduct}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Return Ledger <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* Performance Report Card */}
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                        <Move3dIcon className="text-[#7A9FB0]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">
                            Performance Report
                        </h2>
                    </div>

                    <div className="flex flex-col space-y-1.5">
                        <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                            <Package size={14} /> Select Specific Product
                        </label>
                        <Select
                            options={filteredProductOptions}
                            value={performanceProductOption}
                            onChange={(option) => {
                                setPerformanceProductOption(option);
                                setPerformanceProduct(option ? option.value : "");
                            }}
                            placeholder={selectedDepot ? "Search Product..." : "Select Depot First"}
                            isClearable
                            isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                            className="text-sm font-bold"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-2">
                        <Input
                            label="Start Date"
                            type="date"
                            value={performanceStartDate}
                            onChange={(e) => setPerformanceStartDate(e.target.value)}
                        />
                        <Input
                            label="End Date"
                            type="date"
                            value={performanceEndDate}
                            onChange={(e) => setPerformanceEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() =>
                            handleViewReport("performance", performanceProduct, performanceStartDate, performanceEndDate)
                        }
                        disabled={!performanceProduct}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Product Performance <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProductReportSelection;