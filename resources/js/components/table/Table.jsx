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
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const userRole = localStorage.getItem("user_role");

    return (
        <>
            <div className="ui-card" style={{ padding: 0 }}>

                {/* TABLE */}
                <div style={{ overflowX: "auto", position: "relative" }}>
                    <table className="ui-table">

                        <thead>
                            <tr>
                                {columns.map((col, index) => (
                                    <th
                                        key={index}
                                        className={`text-table-head ${col.align || ""}`}
                                        style={{ width: col.width || "auto" }}
                                    >
                                        {col.header}
                                    </th>
                                ))}

                                {userRole !== "manager" && (onEdit || onDelete) && (
                                    <th
                                        className="text-table-head"
                                        style={{ textAlign: "center", width: "80px" }}
                                    >
                                        Actions
                                    </th>
                                )}
                            </tr>
                        </thead>

                        <tbody>

                            {/* LOADING */}
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={columns.length + 1}
                                        style={{ padding: "4rem 0", textAlign: "center" }}
                                    >
                                        <ScaleLoader
                                            color="var(--primary)"
                                            height={35}
                                            width={4}
                                            radius={2}
                                            margin={2}
                                        />
                                        <div className="text-small" style={{ marginTop: "10px" }}>
                                            Loading Records...
                                        </div>
                                    </td>
                                </tr>
                            ) : data.length > 0 ? (

                                data.map((row, rowIndex) => (
                                    <tr key={row.id || rowIndex}>

                                        {columns.map((col, colIndex) => (
                                            <td
                                                key={colIndex}
                                                className={`text-body ${col.align || ""}`}
                                            >
                                                {col.render
                                                    ? col.render(row, indexOfFirstItem + rowIndex)
                                                    : row[col.key]}
                                            </td>
                                        ))}

                                        {userRole !== "manager" && (onEdit || onDelete) && (
                                            <td style={{ textAlign: "center" }}>

                                                <div style={{
                                                    display: "flex",
                                                    justifyContent: "center",
                                                    gap: "10px"
                                                }}>

                                                    {onEdit && (
                                                        <button
                                                            onClick={() => onEdit(row)}
                                                            className="btn btn-edit"
                                                            style={{ padding: "6px 8px" }}
                                                        >
                                                            <EditIcon size={16} />
                                                        </button>
                                                    )}

                                                    {onDelete && (
                                                        <button
                                                            onClick={() => onDelete(row.id)}
                                                            className="btn btn-delete"
                                                            style={{ padding: "6px 8px" }}
                                                        >
                                                            <Trash size={16} />
                                                        </button>
                                                    )}

                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))

                            ) : (
                                <tr>
                                    <td
                                        colSpan={columns.length + 1}
                                        className="text-muted"
                                        style={{
                                            textAlign: "center",
                                            padding: "3rem 0",
                                            fontStyle: "italic"
                                        }}
                                    >
                                        No records found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* PAGINATION */}
                {totalPages > 1 && (
                    <div
                        style={{
                            borderTop: "1px solid var(--border)",
                            padding: "12px 16px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px"
                        }}
                    >
                        <div className="text-small">
                            Showing {totalItems > 0 ? indexOfFirstItem + 1 : 0} to{" "}
                            {Math.min(indexOfLastItem, totalItems)} of {totalItems}
                        </div>

                        <div style={{ display: "flex", gap: "6px" }}>

                            <button
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage(currentPage - 1)}
                                className="btn btn-primary"
                                style={{ padding: "6px 10px", opacity: currentPage === 1 ? 0.4 : 1 }}
                            >
                                <ChevronLeft size={14} />
                            </button>

                            {[...Array(totalPages)].map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`btn ${currentPage === i + 1
                                        ? "btn-primary"
                                        : ""
                                        }`}
                                    style={{
                                        padding: "6px 10px",
                                        background:
                                            currentPage === i + 1
                                                ? "var(--primary)"
                                                : "white",
                                        color:
                                            currentPage === i + 1
                                                ? "white"
                                                : "var(--text-primary)",
                                        border:
                                            "1px solid var(--border)"
                                    }}
                                >
                                    {i + 1}
                                </button>
                            ))}

                            <button
                                disabled={currentPage === totalPages}
                                onClick={() => setCurrentPage(currentPage + 1)}
                                className="btn btn-primary"
                                style={{
                                    padding: "6px 10px",
                                    opacity: currentPage === totalPages ? 0.4 : 1
                                }}
                            >
                                <ChevronRight size={14} />
                            </button>

                        </div>
                    </div>
                )}
            </div>

            {/* PRINT FIX */}
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    thead {
                        display: table-header-group;
                        background-color: var(--accent) !important;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
                `
            }} />
        </>
    );
};

export default Table;