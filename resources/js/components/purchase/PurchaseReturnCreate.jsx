import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, Save, RotateCcw } from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";

const PurchaseReturnCreate = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const location = useLocation();
    const navigate = useNavigate();
    const { id: editReturnId } = useParams();
    const isEditMode = Boolean(editReturnId);
    const { supplierId } = location.state || {};
    const [effectiveSupplierId, setEffectiveSupplierId] = useState(supplierId || "");
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [supplierData, setSupplierData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [returnInvoiceNo, setReturnInvoiceNo] = useState("");
    const [users, setUsers] = useState([]);
    const [stagedItem, setStagedItem] = useState({
        carton_qty: "0",
        piece_qty: "0",
        carton_price: 0,
        piece_price: 0,
        total: 0,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        depot_id: depotId,
        note: "",
    });

    useEffect(() => {
        if (isEditMode) {
            setLoading(true);
            axios
                .get(`/api/purchase-return-edit-data/${editReturnId}`)
                .then((res) => {
                    const pr = res.data.purchase_return;
                    setEffectiveSupplierId(pr.supplier_id);
                    setSupplierData(res.data.supplier);
                    setReturnInvoiceNo(pr.return_invoice_no);

                    const mappedUsers = (res.data.users || []).map((u) => ({
                        value: u.id,
                        label: u.name,
                    }));
                    setUsers(mappedUsers);

                    setFormData((prev) => ({
                        ...prev,
                        date: pr.date ? pr.date.split("T")[0] : prev.date,
                        depot_id: pr.depot_id,
                        note: pr.note || "",
                        returned_by: pr.returned_by
                            ? { value: pr.returned_by, label: pr.returned_by }
                            : mappedUsers[0] || null,
                    }));

                    const mappedItems = (pr.items || []).map((it) => ({
                        product_id: it.product_id,
                        name: it.product?.name || "Product",
                        piece_qty: parseFloat(it.quantity) || 0,
                        unit_price: parseFloat(it.unit_price) || 0,
                        total_price: parseFloat(it.total_price) || 0,
                    }));
                    setItems(mappedItems);

                    const productOptions = (res.data.products || [])
                        .filter((p) => parseFloat(p.stock) > 0)
                        .map((p) => ({
                            value: p.id,
                            label: `${p.name} (Stock: ${p.stock})`,
                            ...p,
                        }));
                    setProducts(productOptions);
                })
                .catch(() => {
                    SweetAlert.error("Error", "Failed to load return data for editing.");
                    navigate("/purchase-return-list");
                })
                .finally(() => setLoading(false));
            return;
        }

        if (supplierId) {
            setLoading(true);
            axios
                .get(`/api/purchase-return-create?supplier_id=${supplierId}`)
                .then((res) => {
                    const data = res.data.data;
                    setSupplierData(data.selected_supplier);
                    setReturnInvoiceNo(data.return_invoice_no);
                    setUsers(
                        data.users.map((u) => ({ value: u.id, label: u.name })),
                    );
                    const productOptions = data.products
                        .filter((p) => parseFloat(p.stock) > 0)
                        .map((p) => ({
                            value: p.id,
                            label: `${p.name} (Stock: ${p.stock})`,
                            ...p,
                        }));
                    setProducts(productOptions);
                })
                .catch(() =>
                    SweetAlert.error("Error", "Failed to load return data"),
                )
                .finally(() => setLoading(false));
        }
    }, [supplierId]);

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.-]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const sizing = parseFloat(selected.pcs_per_carton) || 1;
            const ctnPrice = parseFloat(selected.buy_price_big_unit) || 0;
            const pcsPrice =
                parseFloat(selected.buy_price_small_unit) || ctnPrice / sizing;

            setStagedItem({
                carton_qty: "0",
                piece_qty: "0",
                carton_price: ctnPrice,
                piece_price: pcsPrice,
                total: 0,
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: value };
        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = (val * sizing).toString();
        } else if (field === "piece_qty") {
            updated.carton_qty = sizing > 0 ? (val / sizing).toString() : "0";
        }

        const currentCartonQty = parseNumber(updated.carton_qty);
        const cartonPrice = parseNumber(updated.carton_price);

        updated.total = currentCartonQty * cartonPrice;

        setStagedItem(updated);
    };

    const addItem = () => {
        if (!selectedProduct) return;
        const returningQty = parseNumber(stagedItem.piece_qty);
        const availableStock = parseFloat(selectedProduct.stock);

        if (returningQty <= 0)
            return SweetAlert.error(
                "Validation Error",
                "Please enter valid quantity.",
            );
        if (returningQty > availableStock)
            return SweetAlert.error("Stock Limit", "Exceeds available stock.");

        const existingItemIndex = items.findIndex(
            (item) => item.product_id === selectedProduct.value,
        );

        if (existingItemIndex !== -1) {
            const newTotalQty =
                items[existingItemIndex].piece_qty + returningQty;
            if (newTotalQty > availableStock)
                return SweetAlert.error(
                    "Stock Limit",
                    "Total return exceeds stock.",
                );

            const updatedItems = [...items];
            updatedItems[existingItemIndex].piece_qty = newTotalQty;
            updatedItems[existingItemIndex].total_price += stagedItem.total;
            setItems(updatedItems);
        } else {
            setItems([
                ...items,
                {
                    product_id: selectedProduct.value,
                    name: selectedProduct.name,
                    code: selectedProduct.code,
                    piece_qty: returningQty,
                    unit_price: parseNumber(stagedItem.piece_price),
                    total_price: stagedItem.total,
                },
            ]);
        }

        setSelectedProduct(null);
    };

    const totalReturnAmount = items.reduce(
        (acc, item) => acc + item.total_price,
        0,
    );


    const handleBack = async () => {

        const result = await SweetAlert.confirm(
            "Are you sure?",
            "Any unsaved changes will be lost. Do you want to leave?"
        );
        if (!result.isConfirmed) return;

        navigate(-1);
    };


    const handleSave = async () => {
        if (!formData.returned_by) {
            return SweetAlert.error(
                "Validation Error",
                "Please select the authority (Returned By).",
            );
        }
        if (items.length === 0)
            return SweetAlert.error("Validation", "Add items first.");
        const result = await SweetAlert.confirm(
            isEditMode ? "Update Return?" : "Confirm?",
            isEditMode ? "Update this purchase return?" : "Process this return?",
        );
        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            const payload = {
                ...formData,
                supplier_id: effectiveSupplierId || supplierId,
                return_invoice_no: returnInvoiceNo,
                total_amount: totalReturnAmount,
                returned_by: formData.returned_by?.label,
                items: items.map((i) => ({
                    product_id: i.product_id,
                    quantity: i.piece_qty,
                    unit_price: i.unit_price,
                    total_price: i.total_price,
                })),
            };
            const response = isEditMode
                ? await axios.put(`/api/purchase-return-update/${editReturnId}`, payload)
                : await axios.post("/api/purchase-return-store", payload);
            if (response.data.status === "success") {
                SweetAlert.toast(
                    isEditMode ? "Return updated." : "Return saved.",
                    "success",
                );
                window.open(
                    `/api/purchase-return-invoice-pdf/${response.data.return_invoice_no || returnInvoiceNo}`,
                    "_blank",
                );
                navigate(-1);
            }
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message || "Failed.",
            );
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { header: isBn ? "প্রোডাক্ট" : "Product", key: "name", align: "text-left" },
        { header: isBn ? "পরিমাণ (পিস)" : "Qty (Pcs)", render: (row) => row.piece_qty },
        { header: isBn ? "একক মূল্য" : "Unit Price", render: (row) => Number(row.unit_price || 0).toFixed(2) },
        {
            header: isBn ? "মোট" : "Total",
            render: (row) => Number(row.total_price || 0).toFixed(2),
            align: "text-right font-bold",
        },
        {
            header: isBn ? "অ্যাকশন" : "Action",
            render: (_, index) => (
                <Trash2
                    size={16}
                    className="text-red-500 cursor-pointer"
                    onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                    }
                />
            ),
        },
    ];

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "#dc2626" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "#dc2626" },
        }),
        valueContainer: (base) => ({ ...base, height: "34px", padding: "0 8px" }),
        indicatorsContainer: (base) => ({ ...base, height: "34px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
            backgroundColor: state.isSelected
                ? "#dc2626"
                : state.isFocused
                    ? "rgba(220, 38, 38, 0.08)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5 text-xs sm:text-[13px] lg:text-sm">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "rgba(220, 38, 38, 0.1)",
                            borderColor: "rgba(220, 38, 38, 0.3)",
                            color: "#dc2626",
                        }}
                    >
                        <RotateCcw size={16} />
                    </div>
                    <div>
                        <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-red-600 tracking-tight leading-tight">
                            {isEditMode
                                ? (isBn ? "পারচেজ রিটার্ন সম্পাদনা" : "Edit Purchase Return")
                                : t("purchase_return", "Purchase Return")}
                        </h1>
                        <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                            {isBn
                                ? "সাপ্লায়ারকে স্টক থেকে পণ্য রিটার্ন করুন ও ইনভয়েস সংরক্ষণ করুন।"
                                : "Return products from stock to the supplier and save the return invoice."}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleBack}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                >
                    <ArrowLeft size={14} /> {isBn ? "ফিরে যান" : "Back"}
                </button>
            </div>

            {/* SUPPLIER INFO & PRODUCT ENTRY CARD */}
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden border-red-200/70">
                <div
                    className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
                    style={{
                        backgroundColor: "rgba(220, 38, 38, 0.06)",
                        borderColor: "rgba(220, 38, 38, 0.18)",
                    }}
                >
                    <span className="text-[11px] sm:text-xs font-semibold text-red-700 flex items-center gap-1.5">
                        <RotateCcw size={13} />
                        {isBn ? "সাপ্লায়ার তথ্য ও প্রোডাক্ট নির্বাচন" : "Supplier Info & Product Selection"}
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold text-red-600 tabular-nums">
                        {returnInvoiceNo || "—"}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    {/* Info Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 p-2.5 rounded border border-red-200/60 bg-[var(--bg-subtle)]">
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "সাপ্লায়ার" : "Supplier"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-semibold text-[var(--text-primary)] truncate">
                                {supplierData?.company_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ফোন" : "Phone"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                {supplierData?.phone || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ঠিকানা" : "Address"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] truncate">
                                {supplierData?.address || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ইনভয়েস নং" : "Invoice No"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-semibold text-red-600 tabular-nums">
                                {returnInvoiceNo || "—"}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "বর্তমান ব্যালেন্স" : "Current Balance"}
                            </span>
                            <p
                                className={`text-xs sm:text-[13px] lg:text-sm font-bold tabular-nums ${
                                    supplierData?.current_balance < 0 ? "text-red-600" : "text-emerald-600"
                                }`}
                            >
                                {isBn ? "৳" : "BDT "}
                                {parseFloat(supplierData?.current_balance || 0).toFixed(2)}
                            </p>
                        </div>
                    </div>

                    {/* Product Search */}
                    <div>
                        <label className="text-[11.5px] sm:text-xs lg:text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {isBn ? "প্রোডাক্ট সার্চ ও নির্ধারণ করুন" : "Search & Select Product"}
                        </label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={handleProductSelect}
                            isClearable
                            placeholder={isBn ? "প্রোডাক্ট সার্চ করুন..." : "Search product..."}
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                        />

                        {selectedProduct && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 items-end gap-2.5 mt-3 p-2.5 rounded border border-red-200/70 bg-red-50/40">
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "কার্টন পরিমাণ" : "Ctn Qty"}
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-red-600 tabular-nums"
                                        value={stagedItem.carton_qty}
                                        onChange={(e) => updateStagedItem("carton_qty", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `পিস (সর্বোচ্চ: ${selectedProduct?.stock})` : `Pcs (Max: ${selectedProduct?.stock})`}
                                    </label>
                                    <input
                                        type="text"
                                        className={`w-full h-[36px] px-2.5 rounded border text-xs sm:text-sm text-center focus:outline-none tabular-nums ${
                                            parseNumber(stagedItem.piece_qty) > selectedProduct?.stock
                                                ? "border-red-500 bg-red-50 text-red-600 font-semibold"
                                                : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] focus:border-red-600"
                                        }`}
                                        value={stagedItem.piece_qty}
                                        onChange={(e) => updateStagedItem("piece_qty", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "পিস মূল্য" : "Pcs Price"}
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-red-600 tabular-nums"
                                        value={stagedItem.piece_price}
                                        onChange={(e) => updateStagedItem("piece_price", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "মোট মূল্য" : "Total Price"}
                                    </label>
                                    <input
                                        type="text"
                                        readOnly
                                        className="w-full h-[36px] px-2.5 rounded border border-red-200 bg-[var(--bg-subtle)] text-red-700 font-bold text-xs sm:text-sm text-center tabular-nums"
                                        value={stagedItem.total.toFixed(2)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={addItem}
                                    className="col-span-2 sm:col-span-1 h-[36px] px-3 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer transition shadow-none"
                                >
                                    {isBn ? "কার্টে যোগ করুন" : "Add to Cart"}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ITEMS TABLE */}
            <Table
                columns={columns}
                data={items}
                loading={loading}
                totalItems={items.length}
                itemsPerPage={100}
            />

            {/* SUMMARY & NOTE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
                <div className="lg:col-span-4 tvx-card !rounded-md !shadow-none overflow-hidden border-red-200/70">
                    <div
                        className="px-3.5 py-2 border-b flex items-center justify-between"
                        style={{
                            backgroundColor: "rgba(220, 38, 38, 0.06)",
                            borderColor: "rgba(220, 38, 38, 0.18)",
                        }}
                    >
                        <span className="text-[11px] sm:text-xs font-semibold text-red-700">
                            {isBn ? "রিটার্ন সারসংক্ষেপ" : "Return Summary"}
                        </span>
                    </div>

                    <div className="p-3 space-y-2.5">
                        <div>
                            <label className="text-[11.5px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "রিটার্নের তারিখ" : "Return Date"}
                            </label>
                            <input
                                type="date"
                                className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm focus:outline-none focus:border-red-600"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-[11.5px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "রিটার্নকারী" : "Returned By"} <span className="text-red-500">*</span>
                            </label>
                            <Select
                                options={users}
                                value={formData.returned_by}
                                onChange={(opt) => setFormData({ ...formData, returned_by: opt })}
                                placeholder={isBn ? "দায়িত্বপ্রাপ্ত ব্যক্তি নির্ধারণ করুন" : "Select Authority"}
                                isClearable
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                                classNamePrefix="react-select"
                            />
                        </div>

                        <div className="flex justify-between items-center p-2.5 rounded border border-red-200 bg-red-50/60">
                            <span className="text-xs sm:text-[13px] font-semibold text-red-700">
                                {t("total_return_amount", "Total Amount")}:
                            </span>
                            <span className="text-sm sm:text-base font-bold text-red-700 tabular-nums">
                                {isBn ? "৳" : ""}{totalReturnAmount.toFixed(2)}
                            </span>
                        </div>
                    </div>

                    <div className="px-3 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)]">
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={loading || items.length === 0}
                            className="w-full h-9 px-4 rounded bg-red-600 hover:bg-red-700 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition shadow-none"
                        >
                            <Save size={15} />
                            {loading ? t("processing", "Processing...") : t("confirm_return_btn", "Submit Return")}
                        </button>
                    </div>
                </div>

                <div className="lg:col-span-8 tvx-card !rounded-md !shadow-none overflow-hidden">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                        <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">
                            {t("note_remarks", "Return Reason / Note")}
                        </span>
                    </div>
                    <div className="p-3">
                        <textarea
                            className="w-full p-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm outline-none focus:border-red-600"
                            placeholder={isBn ? "রিটার্নের কারণ লিখুন..." : "Returning reason..."}
                            rows={7}
                            value={formData.note}
                            onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                        ></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseReturnCreate;