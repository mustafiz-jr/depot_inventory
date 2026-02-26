import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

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
    required = false, // Required prop add kora hoyeche logical safety-r jonno
}) => {
    const [showPassword, setShowPassword] = useState(false);

    const inputType = type === "password" && showPassword ? "text" : type;

    return (
        <div className="form-group" style={{ width: '100%' }}>
            {label && (
                <label htmlFor={name} className="form-label text-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    {label} {required && <span style={{ color: 'var(--danger)' }}>*</span>}
                </label>
            )}

            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                {/* Left Side Icon (Optional) */}
                {Icon && (
                    <span style={{
                        position: 'absolute',
                        left: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        color: 'var(--text-secondary)',
                        zIndex: 1
                    }}>
                        <Icon size={16} strokeWidth={2.5} />
                    </span>
                )}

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
                        paddingLeft: Icon ? "38px" : "12px",
                        paddingRight: type === "password" ? "38px" : "12px",
                        // Logic thik rekhe padding adjust kora hoyeche jeno iconer upore text na chore
                    }}
                />

                {/* Password Toggle Button */}
                {type === "password" && (
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                            position: 'absolute',
                            right: '12px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            color: 'var(--text-secondary)',
                            padding: 0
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