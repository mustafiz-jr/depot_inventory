import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, Save, RotateCcw } from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";

const SalesReturnCreate = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const location = useLocation();
    const navigate = useNavigate();
    const { id: editReturnId } = useParams();
    const isEditMode = Boolean(editReturnId);

    const stateData = location.state || {};
    const [customer, setCustomer] = useState(stateData.customer || null);
    const [sale, setSale] = useState(stateData.sale || null);
    const [users, setUsers] = useState(stateData.users || []);
    const [invoiceNo, setInvoiceNo] = useState(stateData.invoiceNo || "");

    const [productOptions, setProductOptions] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);

    const [stagedItem, setStagedItem] = useState({
        carton_qty: "",
        piece_qty: "",
        carton_price: 0,
        piece_price: 0,
        total: 0,
        sale_item_id: null,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        note: "",
        approved_by: null,
    });

    useEffect(() => {
        if (isEditMode) {
            setLoading(true);
            axios
                .get(`/api/sales-return-edit-data/${editReturnId}`)
                .then((res) => {
                    const sr = res.data.sales_return;
                    setCustomer(res.data.customer);
                    setSale(res.data.sale);
                    setInvoiceNo(res.data.sale?.invoice_no || sr.return_invoice_no);
                    setUsers(res.data.users || []);

                    const options = (res.data.returnable_products || []).map((p) => ({
                        value: p.product_id,
                        label: `${p.name} [Code: ${p.code}] (Avail: ${p.available_qty} ${p.small_unit_name})`,
                        raw: p,
                    }));
                    setProductOptions(options);

                    setFormData({
                        date: sr.date ? sr.date.split("T")[0] : new Date().toISOString().split("T")[0],
                        note: sr.note || "",
                        approved_by: sr.approved_by
                            ? { value: sr.approved_by, label: sr.approved_by }
                            : null,
                    });

                    const mappedItems = (sr.items || []).map((it) => ({
                        product_id: it.product_id,
                        name: it.product?.name || "Product",
                        piece_qty: parseFloat(it.quantity) || 0,
                        unit_name: it.product?.small_unit_name || "Pcs",
                        unit_price: parseFloat(it.unit_price) || 0,
                        total_price: parseFloat(it.total_price) || 0,
                        sale_item_id: it.sale_item_id,
                    }));
                    setItems(mappedItems);
                })
                .catch(() => {
                    SweetAlert.error("Error", "Failed to load sales return for editing.");
                    navigate("/sales-return-list");
                })
                .finally(() => setLoading(false));
            return;
        }

        if (!stateData.customer || !stateData.sale) {
            SweetAlert.error("Error", "Missing sale or customer details.");
            navigate("/sales-return");
            return;
        }

        const options = (stateData.returnableProducts || []).map((p) => ({
            value: p.product_id,
            label: `${p.name} [Code: ${p.code}] (Avail: ${p.available_qty} ${p.small_unit_name})`,
            raw: p,
        }));
        setProductOptions(options);
    }, [editReturnId, isEditMode]);

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const raw = selected.raw;
            const pcsPerCarton = parseFloat(raw.pcs_per_carton) || 1;
            const unitPrice = parseFloat(raw.unit_price) || 0;

            setStagedItem({
                carton_qty: "0",
                piece_qty: "0",
                carton_price: unitPrice * pcsPerCarton,
                piece_price: unitPrice,
                total: 0,
                sale_item_id: raw.sale_item_id,
            });
        }
    };

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.-]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: value };
        const pcsPerCarton = parseFloat(selectedProduct?.raw?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = (val * pcsPerCarton).toString();
        } else if (field === "piece_qty") {
            updated.carton_qty = pcsPerCarton > 0 ? (val / pcsPerCarton).toString() : "0";
        }

        const pieceQty = parseNumber(updated.piece_qty);
        const piecePrice = parseNumber(updated.piece_price);
        updated.total = pieceQty * piecePrice;

        setStagedItem(updated);
    };

    const handleAddItem = () => {
        if (!selectedProduct) {
            SweetAlert.warning("Validation", "Please select a product first.");
            return;
        }

        const returningQty = parseNumber(stagedItem.piece_qty);
        const availableQty = parseFloat(selectedProduct.raw.available_qty);

        if (returningQty <= 0) {
            SweetAlert.warning("Validation", "Enter a valid return quantity.");
            return;
        }
        if (returningQty > availableQty) {
            SweetAlert.error(
                "Over Quantity",
                `Cannot return more than available quantity (${availableQty} ${selectedProduct.raw.small_unit_name}).`
            );
            return;
        }

        const price = parseNumber(stagedItem.piece_price);
        if (price < 0) {
            SweetAlert.warning("Validation", "Enter a valid unit price.");
            return;
        }

        const exists = items.find((i) => i.product_id === selectedProduct.value);
        if (exists) {
            SweetAlert.warning("Duplicate", "This product is already added. Remove it first to modify.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.raw.name,
            code: selectedProduct.raw.code,
            piece_qty: returningQty,
            unit_price: price,
            total_price: stagedItem.total,
            unit_name: selectedProduct.raw.small_unit_name,
            sale_item_id: stagedItem.sale_item_id,
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
        setStagedItem({
            carton_qty: "0",
            piece_qty: "0",
            carton_price: 0,
            piece_price: 0,
            total: 0,
            sale_item_id: null,
        });
    };

    const handleRemoveItem = (index) => {
        const updated = [...items];
        updated.splice(index, 1);
        setItems(updated);
    };

    const totalReturnAmount = items.reduce((sum, item) => sum + item.total_price, 0);


    const handleBack = async () => {

        const result = await SweetAlert.confirm(
            "Unsaved Changes",
            "You have unsaved return data. Are you sure you want to leave?"
        );
        if (!result.isConfirmed) return;

        navigate(-1);
    };


    const handleSave = async () => {

        if (!formData.approved_by) {
            return SweetAlert.error("Validation Error", "Please select an approver.");
        }
        if (items.length === 0) {
            return SweetAlert.warning("Empty Cart", "Please add at least one product to return.");
        }


        const confirmResult = await SweetAlert.confirm(
            isEditMode ? "Update Sales Return" : "Confirm Sales Return",
            isEditMode
                ? "Are you sure you want to update this sales return? Stock and customer ledger will be adjusted."
                : "Are you sure you want to submit this sales return? This action will update stock and customer ledger."
        );
        if (!confirmResult.isConfirmed) return;

        setLoading(true);
        const payload = {
            invoice_no: invoiceNo,
            customer_id: customer?.id,
            date: formData.date,
            note: formData.note,
            approved_by: formData.approved_by?.label || formData.approved_by,
            items: items.map((i) => ({
                product_id: i.product_id,
                quantity: i.piece_qty,
                unit_price: i.unit_price,
                total_price: i.total_price,
                sale_item_id: i.sale_item_id,
            })),
        };

        try {
            const res = isEditMode
                ? await axios.put(`/api/sales-return-update/${editReturnId}`, payload)
                : await axios.post("/api/sales-return-store", payload);
            if (res.data.status === "success") {
                SweetAlert.toast(
                    res.data.message || (isEditMode ? "Sales Return Updated." : "Sales Return Processed."),
                    "success"
                );
                window.open(`/api/sales-return-invoice-pdf/${res.data.return_invoice_no}`, "_blank");
                navigate(-1);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Something went wrong during saving.";
            SweetAlert.error("Error", errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "#991b1b" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: state.isFocused
                ? "0 0 0 2px rgba(153, 27, 27, 0.16), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "#991b1b" },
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
                ? "#991b1b"
                : state.isFocused
                    ? "rgba(153, 27, 27, 0.1)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const columns = [
        { header: isBn ? "প্রোডাক্ট" : "Product", key: "name", align: "text-left" },
        { header: isBn ? "পরিমাণ (পিস)" : "Qty (Pcs)", render: (row) => `${row.piece_qty} ${row.unit_name}` },
        { header: isBn ? "একক মূল্য" : "Unit Price", render: (row) => Number(row.unit_price || 0).toFixed(2) },
        {
            header: isBn ? "মোট" : "Total",
            render: (row) => <span className="text-red-800 dark:text-red-400 font-bold tabular-nums">{Number(row.total_price || 0).toFixed(2)}</span>,
            align: "text-right font-bold",
        },
        {
            header: isBn ? "অ্যাকশন" : "Action",
            render: (_, index) => (
                <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-red-800 dark:text-red-400 hover:!bg-red-800 hover:!text-white cursor-pointer transition"
                    title={isBn ? "মুছুন" : "Remove"}
                >
                    <Trash2 size={14} />
                </button>
            ),
        },
    ];

    return (
        <div className="neu-sales-return-create w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-red-900/15 dark:border-red-500/20">
                <div className="flex items-center gap-2.5">
                    <div
                        className="neu-icon-well neu-icon-well--lg w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-red-800 dark:text-red-400"
                    >
                        <RotateCcw size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-red-800 dark:text-red-400 tracking-tight leading-tight">
                            {isEditMode
                                ? (isBn ? "সেলস রিটার্ন সম্পাদনা" : "Edit Sales Return")
                                : t("sales_return", "Sales Return")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {isBn
                                ? "ইনভয়েস থেকে রিটার্নযোগ্য পণ্য নির্ধারণ করে সেলস রিটার্ন সংরক্ষণ করুন।"
                                : "Select returnable items from the invoice and save the sales return."}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleBack}
                    className="neu-btn h-9 px-3.5 rounded-xl text-red-800 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                >
                    <ArrowLeft size={14} /> {isBn ? "ফিরে যান" : "Back"}
                </button>
            </div>

            {/* CUSTOMER INFO & PRODUCT ENTRY CARD */}
            <div className="tvx-card overflow-hidden">
                <div
                    className="px-3.5 py-2 bg-red-950/[0.04] dark:bg-red-950/25 border-b border-red-900/15 dark:border-red-500/20 flex flex-wrap items-center justify-between gap-2"
                >
                    <span className="text-xs font-semibold text-red-800 dark:text-red-400 flex items-center gap-1.5">
                        <RotateCcw size={13} />
                        {isBn ? "কাস্টমার তথ্য ও প্রোডাক্ট নির্বাচন" : "Customer Info & Product Selection"}
                    </span>
                    <span className="neu-chip px-2.5 py-1 rounded-full text-xs font-mono font-semibold text-red-800 dark:text-red-400 tabular-nums">
                        {invoiceNo || "—"}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    {/* Info Grid */}
                    <div className="neu-well-inline p-3 rounded-2xl border border-red-900/15 dark:border-red-500/20 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs lg:text-[13px]">
                        <div>
                            <span className="text-[var(--text-muted)] block">
                                {isBn ? "কাস্টমার" : "Customer"}
                            </span>
                            <p className="font-semibold text-[var(--text-primary)] truncate">
                                {customer?.organization_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-[var(--text-muted)] block">
                                {isBn ? "মালিক" : "Owner"}
                            </span>
                            <p className="font-medium text-[var(--text-primary)] truncate">
                                {customer?.owner_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-[var(--text-muted)] block">
                                {isBn ? "ফোন" : "Phone"}
                            </span>
                            <p className="font-medium text-[var(--text-primary)] tabular-nums">
                                {customer?.phone || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-[var(--text-muted)] block">
                                {isBn ? "ঠিকানা" : "Address"}
                            </span>
                            <p className="font-medium text-[var(--text-primary)] truncate">
                                {customer?.address || "N/A"}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <span className="text-[var(--text-muted)] block">
                                {isBn ? "সেল ইনভয়েস নং" : "Sale Invoice No"}
                            </span>
                            <p className="font-mono font-semibold text-red-800 dark:text-red-400 tabular-nums">
                                {invoiceNo || "N/A"}
                            </p>
                        </div>
                    </div>

                    {/* Product Search */}
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {isBn ? "প্রোডাক্ট সার্চ ও নির্ধারণ করুন" : "Search & Select Product"}
                        </label>
                        <Select
                            options={productOptions}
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
                            <div className="neu-well-inline grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 items-end gap-2.5 mt-3 p-3 rounded-2xl border border-red-900/20 dark:border-red-500/25 bg-red-950/[0.03] dark:bg-red-950/20">
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "কার্টন পরিমাণ" : "Ctn Qty"}
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-red-800 tabular-nums"
                                        value={stagedItem.carton_qty}
                                        onChange={(e) => updateStagedItem("carton_qty", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `পিস (সর্বোচ্চ: ${selectedProduct?.raw?.available_qty})` : `Pcs (Max: ${selectedProduct?.raw?.available_qty})`}
                                    </label>
                                    <input
                                        type="text"
                                        className={`w-full h-[36px] px-2.5 rounded-xl border text-xs sm:text-sm text-center focus:outline-none tabular-nums ${
                                            parseNumber(stagedItem.piece_qty) > selectedProduct?.raw?.available_qty
                                                ? "border-red-700 bg-red-100/70 dark:bg-red-950/50 text-red-800 dark:text-red-300 font-semibold"
                                                : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] focus:border-red-800"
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
                                        readOnly
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs sm:text-sm text-center tabular-nums"
                                        value={stagedItem.piece_price}
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "মোট মূল্য" : "Total Price"}
                                    </label>
                                    <input
                                        type="text"
                                        readOnly
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-red-900/25 dark:border-red-500/30 bg-[var(--bg-subtle)] text-red-800 dark:text-red-400 font-bold text-xs sm:text-sm text-center tabular-nums"
                                        value={stagedItem.total.toFixed(2)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAddItem}
                                    className="col-span-2 sm:col-span-1 h-[36px] px-3 rounded-xl bg-red-800 hover:bg-red-900 text-white text-xs font-semibold cursor-pointer transition shadow-sm"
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                <div className="lg:col-span-4 tvx-card overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2 bg-red-950/[0.04] dark:bg-red-950/25 border-b border-red-900/15 dark:border-red-500/20 flex items-center justify-between">
                        <span className="text-xs font-semibold text-red-800 dark:text-red-400">
                            {isBn ? "রিটার্ন সারসংক্ষেপ" : "Return Summary"}
                        </span>
                    </div>

                    <div className="p-3 sm:p-3.5 space-y-3 flex-grow">
                        <div>
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "রিটার্নের তারিখ" : "Return Date"}
                            </label>
                            <input
                                type="date"
                                className="neu-well-inline w-full h-[36px] px-2.5 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-xs sm:text-[13px] focus:outline-none focus:border-red-800"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "অনুমোদনকারী" : "Approved By"} <span className="text-red-700 dark:text-red-400">*</span>
                            </label>
                            <Select
                                options={users.map((u) => ({ value: u.id, label: u.name }))}
                                value={formData.approved_by}
                                onChange={(opt) => setFormData({ ...formData, approved_by: opt })}
                                placeholder={isBn ? "দায়িত্বপ্রাপ্ত ব্যক্তি নির্ধারণ করুন" : "Select Authority"}
                                isClearable
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                                classNamePrefix="react-select"
                            />
                        </div>

                        <div className="neu-well-inline flex justify-between items-center p-3 rounded-2xl border border-red-900/25 dark:border-red-500/30 bg-red-950/[0.05] dark:bg-red-950/30">
                            <span className="text-xs sm:text-[13px] font-semibold text-red-800 dark:text-red-400">
                                {t("total_return_amount", "Total Amount")}:
                            </span>
                            <span className="text-sm sm:text-base font-bold text-red-800 dark:text-red-400 tabular-nums">
                                {isBn ? "৳" : ""}{totalReturnAmount.toFixed(2)}
                            </span>
                        </div>
                    </div>

                    <div className="px-3.5 py-2 bg-red-950/[0.04] dark:bg-red-950/25 border-t border-red-900/15 dark:border-red-500/20">
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={loading || items.length === 0}
                            className="w-full h-9 px-4 rounded-xl bg-red-800 hover:bg-red-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer transition shadow-sm"
                        >
                            <Save size={14} />
                            {loading ? t("processing", "Processing...") : t("confirm_return_btn", "Submit Return")}
                        </button>
                    </div>
                </div>

                <div className="lg:col-span-8 tvx-card overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2 bg-red-950/[0.04] dark:bg-red-950/25 border-b border-red-900/15 dark:border-red-500/20">
                        <span className="text-xs font-semibold text-red-800 dark:text-red-400">
                            {t("note_remarks", "Return Reason / Note")}
                        </span>
                    </div>
                    <div className="p-3 sm:p-3.5 flex-grow flex">
                        <textarea
                            className="neu-well-inline w-full p-3 rounded-2xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-xs sm:text-[13px] outline-none focus:border-red-800 flex-grow transition"
                            placeholder={isBn ? "রিটার্নের কারণ লিখুন..." : "Returning reason..."}
                            rows={7}
                            value={formData.note}
                            onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                        ></textarea>
                    </div>
                </div>
            </div>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-sales-return-create h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-sales-return-create p {
                        font-size: 0.875rem !important;
                    }
                    .neu-sales-return-create label {
                        font-size: 0.88rem !important;
                    }
                    .neu-sales-return-create .text-\\[11px\\] {
                        font-size: 0.8rem !important;
                    }
                    .neu-sales-return-create .text-xs {
                        font-size: 0.85rem !important;
                    }
                    .neu-sales-return-create .text-\\[13px\\] {
                        font-size: 0.9rem !important;
                    }
                    .neu-sales-return-create .text-sm {
                        font-size: 0.96rem !important;
                    }
                    .neu-sales-return-create button {
                        font-size: 0.86rem !important;
                    }
                    .neu-sales-return-create .react-select__control {
                        font-size: 0.94rem !important;
                    }
                    .neu-sales-return-create .tabular-nums {
                        font-size: 0.85rem;
                    }
                }
            `}</style>
        </div>
    );
};

export default SalesReturnCreate;