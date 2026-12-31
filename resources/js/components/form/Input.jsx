import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { BarLoader } from "react-spinners";

const Input = ({
    label = "",
    name,
    value = "",
    type = "text",
    onChange,
    readOnly = false,
    disabled = false,
    placeholder = "",
    className = "",
    icon: Icon = null,
    required = false,
    loading = false,
    autoComplete = undefined,
}) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputType = type === "password" && showPassword ? "text" : type;

    return (
        <div className="form-group neu-input-group" style={{ width: "100%", minWidth: 0 }}>
            {label && (
                <label
                    htmlFor={name}
                    className="form-label text-label neu-input-label"
                    style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px", maxWidth: "100%", overflowWrap: "anywhere" }}
                >
                    {label}{" "}
                    {required && (
                        <span style={{ color: "var(--danger)" }}>*</span>
                    )}
                </label>
            )}

            <div className="neu-input-field" style={{ position: "relative", display: "flex", alignItems: "center", width: "100%", minWidth: 0 }}>
                {Icon && !loading && (
                    <span
                        className="neu-input-icon"
                        style={{
                            position: "absolute",
                            left: "9px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "24px",
                            height: "24px",
                            borderRadius: "8px",
                            color: "var(--text-secondary)",
                            pointerEvents: "none",
                            zIndex: 2,
                        }}
                    >
                        <Icon size={14} strokeWidth={2.2} />
                    </span>
                )}

                {loading ? (
                    <div
                        className={`form-control neu-input-loading ${className}`}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "100%",
                            height: "40px",
                            minHeight: "40px",
                            paddingLeft: Icon ? "40px" : "12px",
                            paddingRight: type === "password" ? "40px" : "12px",
                            borderRadius: "12px",
                            cursor: "default",
                        }}
                    >
                        <BarLoader
                            color="var(--primary, #3b82f6)"
                            width="100%"
                            height={4}
                            speedMultiplier={0.8}
                        />
                    </div>
                ) : (
                    <input
                        id={name}
                        name={name}
                        type={inputType}
                        value={value}
                        placeholder={placeholder}
                        onChange={onChange}
                        readOnly={readOnly}
                        disabled={disabled}
                        required={required}
                        autoComplete={autoComplete}
                        className={`form-control neu-input-control ${className}`}
                        style={{
                            width: "100%",
                            minWidth: 0,
                            boxSizing: "border-box",
                            height: "40px",
                            minHeight: "40px",
                            borderRadius: "12px",
                            color: "var(--text-primary)",
                            opacity: disabled ? 0.68 : 1,
                            cursor: disabled ? "not-allowed" : undefined,
                            paddingLeft: Icon ? "40px" : "13px",
                            paddingRight: type === "password" ? "40px" : "13px",
                        }}
                    />
                )}

                {type === "password" && !loading && (
                    <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword(!showPassword)}
                        className="neu-input-toggle"
                        style={{
                            position: "absolute",
                            right: "6px",
                            border: "none",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "28px",
                            height: "28px",
                            borderRadius: "8px",
                            color: "var(--text-secondary)",
                            padding: 0,
                            zIndex: 2,
                        }}
                    >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                )}
            </div>
        </div>
    );
};

export default Input;
