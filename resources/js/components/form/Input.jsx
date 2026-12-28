import React, { useState } from "react";
import { Eye, EyeOff, DollarSign } from "lucide-react";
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
}) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputType = type === "password" && showPassword ? "text" : type;

    return (
        <div className="form-group" style={{ width: "100%", minWidth: 0 }}>
            {label && (
                <label
                    htmlFor={name}
                    className="form-label text-label"
                    style={{ display: "flex", alignItems: "center", gap: "5px" }}
                >
                    {label}{" "}
                    {required && (
                        <span style={{ color: "var(--danger)" }}>*</span>
                    )}
                </label>
            )}

            <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%", minWidth: 0 }}>
                {Icon && !loading && (
                    <span
                        style={{
                            position: "absolute",
                            left: "10px",
                            display: "flex",
                            alignItems: "center",
                            color: "var(--text-secondary)",
                            pointerEvents: "none",
                        }}
                    >
                        <Icon size={16} strokeWidth={2.25} />
                    </span>
                )}

                {loading ? (
                    <div
                        className={`form-control ${className}`}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "100%",
                            height: "36px",
                            minHeight: "36px",
                            paddingLeft: Icon ? "36px" : "10px",
                            paddingRight: type === "password" ? "36px" : "10px",
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border)",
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
                        className={`form-control ${className}`}
                        style={{
                            width: "100%",
                            minWidth: 0,
                            boxSizing: "border-box",
                            height: "36px",
                            minHeight: "36px",
                            borderRadius: "4px",
                            backgroundColor: disabled ? "var(--bg-subtle)" : "var(--bg-card)",
                            color: "var(--text-primary)",
                            borderColor: "var(--border)",
                            opacity: disabled ? 0.72 : 1,
                            cursor: disabled ? "not-allowed" : undefined,
                            paddingLeft: Icon ? "34px" : "10px",
                            paddingRight: type === "password" ? "36px" : "10px",
                        }}
                    />
                )}

                {type === "password" && !loading && (
                    <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                            position: "absolute",
                            right: "6px",
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "28px",
                            height: "28px",
                            color: "var(--text-secondary)",
                            padding: 0,
                        }}
                    >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                )}
            </div>
        </div>
    );
};

export default Input;