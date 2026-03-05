import React from "react";
import { Trash, ChevronLeft, ChevronRight, EditIcon } from "lucide-react";
import { ScaleLoader } from "react-spinners";

const Table = ({
    columns = [],
    data = [],
    loading = false,
    onEdit,
    onDelete,
    currentPage = 1,
    itemsPerPage = 10,
    setCurrentPage,
    totalItems = 0,
}) => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    const indexOfFirstItem = (currentPage - 1) * itemsPerPage;
    const userRole = localStorage.getItem("user_role");
    const showActions = userRole !== "manager" && (onEdit || onDelete);

    return (
        <div className="table-container">
            {/* --- DESKTOP VIEW --- */}
            <div className="view-desktop">
                <table className="ui-table">
                    <thead>
                        <tr>
                            {/* Manual Sl header removed as it was causing duplication */}
                            {columns.map((col, index) => (
                                <th key={index} className={`text-table-head ${col.align || ""}`} style={{ width: col.width || "auto" }}>
                                    {col.header}
                                </th>
                            ))}
                            {showActions && <th className="text-table-head" style={{ width: "90px", textAlign: "center" }}>Action</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <TableLoader colSpan={columns.length + 1} />
                        ) : data.length > 0 ? (
                            data.map((row, rowIndex) => (
                                <tr key={row.id || rowIndex}>
                                    {columns.map((col, colIndex) => (
                                        <td key={colIndex} className={`text-body ${col.align || ""}`}>
                                            {/* Logic to handle Sl calculation if current column is Sl */}
                                            {col.key === "sl" || col.header === "Sl" || col.header === "SL"
                                                ? indexOfFirstItem + rowIndex + 1
                                                : (col.render ? col.render(row, indexOfFirstItem + rowIndex) : row[col.key])
                                            }
                                        </td>
                                    ))}
                                    {showActions && (
                                        <td style={{ textAlign: "center" }}>
                                            <ActionButtons row={row} onEdit={onEdit} onDelete={onDelete} />
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <NoData colSpan={columns.length + 1} />
                        )}
                    </tbody>
                </table>
            </div>

            {/* --- MOBILE VIEW --- */}
            <div className="view-mobile">
                <div className="mobile-table-header">
                    <div className="sl-header-mini">#</div>
                    <div className="details-header-mini">Record Details</div>
                </div>

                {loading ? (
                    <div className="mobile-loader-mini"><ScaleLoader color="var(--primary)" height={20} /></div>
                ) : data.length > 0 ? (
                    data.map((row, rowIndex) => (
                        <div key={row.id || rowIndex} className="mobile-row-card-mini">
                            <div className="mobile-sl-sidebar">
                                {indexOfFirstItem + rowIndex + 1}
                            </div>

                            <div className="mobile-data-stack">
                                {columns.filter(col => col.header !== "Sl" && col.header !== "SL").map((col, colIndex) => (
                                    <div key={colIndex} className="mobile-grid-row">
                                        <div className="mobile-label-mini">{col.header}</div>
                                        <div className="mobile-value-mini">
                                            {col.render ? col.render(row, indexOfFirstItem + rowIndex) : row[col.key]}
                                        </div>
                                    </div>
                                ))}
                                {showActions && (
                                    <div className="mobile-grid-row action-bg-mini">
                                        <div className="mobile-label-mini">Action</div>
                                        <div className="mobile-value-mini">
                                            <ActionButtons row={row} onEdit={onEdit} onDelete={onDelete} isMobile />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="mobile-no-data-mini">No records found</div>
                )}
            </div>

            {/* --- PAGINATION --- */}
            {totalPages > 1 && (
                <div className="pagi-container-mini">
                    <p className="pagi-info">
                        {indexOfFirstItem + 1}-{Math.min(indexOfFirstItem + itemsPerPage, totalItems)} of {totalItems}
                    </p>
                    <div className="pagi-controls">
                        <button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} className="pagi-btn-sm">
                            <ChevronLeft size={14} />
                        </button>
                        <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} className="pagi-btn-sm">
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                    .table-container { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--bg-card); }
                    .ui-table th, .ui-table td { padding: 8px 10px; border-bottom: 1px solid var(--border); }
                    .view-mobile { display: none; }
                    @media (max-width: 768px) {
                        .view-desktop { display: none; }
                        .view-mobile { display: block; }
                    }
                    .mobile-table-header { display: flex; background: var(--primary); color: #fff; font-size: 0.75rem; font-weight: 600; }
                    .sl-header-mini { width: 35px; padding: 6px; text-align: center; border-right: 1px solid rgba(255,255,255,0.1); }
                    .details-header-mini { flex: 1; padding: 6px 10px; }
                    .mobile-row-card-mini { display: flex; border-bottom: 1px solid var(--border); }
                    .mobile-sl-sidebar { width: 35px; display: flex; align-items: center; justify-content: center; background: var(--accent-soft); font-size: 0.85rem; font-weight: 700; color: var(--primary-dark); border-right: 1px solid var(--border); }
                    .mobile-data-stack { flex: 1; }
                    .mobile-grid-row { display: grid; grid-template-columns: 100px 1fr; border-bottom: 1px solid #f8f9fa; font-size: 0.8rem; }
                    .mobile-label-mini { background: #fcfcfc; padding: 6px 8px; color: var(--text-secondary); font-weight: 500; border-right: 1px solid #f1f1f1; }
                    .mobile-value-mini { padding: 6px 8px; color: var(--text-primary); }
                    .action-bg-mini { background: #f9fbff; }
                    .action-group { display: flex; gap: 6px; justify-content: center; }
                    .btn-tiny { padding: 4px; border-radius: 4px; border: none; cursor: pointer; display: flex; align-items: center; }
                    .pagi-container-mini { padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; background: #fff; border-top: 1px solid var(--border); }
                    .pagi-info { font-size: 0.75rem; color: var(--text-secondary); margin: 0; }
                    .pagi-controls { display: flex; gap: 6px; }
                    .pagi-btn-sm { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 4px; border: 1px solid var(--border); background: #fff; color: var(--primary); cursor: pointer; }
                    .pagi-btn-sm:disabled { opacity: 0.3; }
                    .mobile-loader-mini, .mobile-no-data-mini { padding: 20px; text-align: center; font-size: 0.8rem; color: #999; }
                `}} />
        </div>
    );
};

const ActionButtons = ({ row, onEdit, onDelete, isMobile }) => (
    <div className="action-group" style={{ justifyContent: isMobile ? "flex-start" : "center" }}>
        {onEdit && (
            <button onClick={() => onEdit(row)} className="btn btn-edit btn-tiny" title="Edit">
                <EditIcon size={isMobile ? 14 : 18} />
            </button>
        )}
        {onDelete && (
            <button onClick={() => onDelete(row.id)} className="btn btn-delete btn-tiny" title="Delete">
                <Trash size={isMobile ? 14 : 18} />
            </button>
        )}
    </div>
);

const TableLoader = ({ colSpan }) => (
    <tr>
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "30px" }}>
            <ScaleLoader color="var(--primary)" height={25} />
        </td>
    </tr>
);

const NoData = ({ colSpan }) => (
    <tr>
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "30px", color: "#999", fontSize: "0.85rem" }}>
            No records found
        </td>
    </tr>
);

export default Table;