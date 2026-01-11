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
}) => {
    const [showPassword, setShowPassword] = useState(false);

    const inputType = type === "password" && showPassword ? "text" : type;

    return (
        <div className="flex flex-col gap-1 w-full">
            {label && (
                <label htmlFor={name} className="block text-[11px] font-black text-slate-500  ">
                    {label}
                </label>
            )}

            <div className="relative group">
                {/* Left Side Icon (Optional) */}
                {Icon && (
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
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
                    className={`w-full bg-[#F8F9FA] border border-[#E9ECEF] py-2.5 text-sm outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm
                        ${Icon ? "pl-10" : "pl-3"} 
                        ${type === "password" ? "pr-10" : "pr-3"}
                        ${className}
                    `}
                />

                {/* Password Toggle Button */}
                {type === "password" && (
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-[#07508f] transition-colors"
                    >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                )}
            </div>
        </div>
    );
};

export default Input;