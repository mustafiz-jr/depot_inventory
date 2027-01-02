import React, { useEffect, useState } from "react";
import axios from "axios";
import SweetAlert from "./components/form/SweetAlert";
import {
    Sidebar as ProSidebar,
    Menu,
    MenuItem,
    SubMenu,
} from "react-pro-sidebar";
import { Link, useLocation } from "react-router-dom";
import {
    LayoutDashboard,
    X,
    Settings as SettingsIcon,
    LogOut,
    ArrowLeftCircle,
} from "lucide-react";
import { ClipLoader } from "react-spinners";
import { useLanguage } from "./context/LanguageContext";
import { usePermissions } from "./components/permission/PermissionContext";

const CHILD_ROUTE_MAP = {
    sale: ["sale-create", "sale-list", "sale-edit/"],
    purchase: ["purchase-create", "purchase-list", "purchase-edit/"],
    "sales-return": [
        "sales-return-create",
        "sales-return-list",
        "sales-return-edit/",
    ],
    "purchase-return": [
        "purchase-return-create",
        "purchase-return-list",
        "purchase-return-edit/",
    ],
    "customer-list": [
        "customer-create",
        "customer-update/",
        "customer-performance/",
    ],
    "supplier-list": [
        "supplier-create",
        "supplier-edit/",
        "supplier-performance/",
    ],
    "employee-portal": [
        "employee-create",
        "employee-update/",
        "employee-attendance",
    ],
    "product-inventory": ["products/create", "products/edit/"],
    "loan-list": ["loan-create", "loan-update/"],
    "user-management": ["user-create", "user-update/"],
    "depot-management": ["depot-create", "depot-update/", "permissions/depots"],
    "role-permissions": ["role-create", "role-update/", "permissions/roles"],
};

const isItemActive = (itemId, pathId) => {
    if (pathId === itemId) return true;
    const children = CHILD_ROUTE_MAP[itemId] || [];
    return children.some(
        (prefix) => pathId === prefix || pathId.startsWith(prefix),
    );
};

const Sidebar = ({
    isSidebarOpen,
    setIsSidebarOpen,
    sidebarGroups,
    ownerName = localStorage.getItem("owner_name") || "Torvexpos",
    userEmail = localStorage.getItem("user_email") || "",
    isMobile = false,
    onClose = () => {},
    showDashboard = true,
    showSettings = false,
    onSettingsClick = () => {},
    onLogoutClick = () => {},
    isLoggingOut = false,
    userRole = localStorage.getItem("user_role") || "",
}) => {
    const location = useLocation();
    const { t } = useLanguage();
    const { isSuperAdmin, depotLogoUrl } = usePermissions();
    const currentPathId = location.pathname.slice(1) || "dashboard";

    const DEFAULT_BRAND_LOGO = "/favicon/android-chrome-192x192.png";
    const isRealSuperAdmin = !localStorage.getItem("impersonating_admin_name") && (isSuperAdmin || userRole === "super-admin");
    const savedDepotName = localStorage.getItem("depot_name") || "";
    const resolvedBrandLogo = !isRealSuperAdmin && depotLogoUrl ? depotLogoUrl : DEFAULT_BRAND_LOGO;
    const brandTitle = !isRealSuperAdmin && savedDepotName
        ? savedDepotName
        : "Torvexpos";

    // ---------------------------------------------------------
    // Impersonation state — "Return to Admin" button
    // ---------------------------------------------------------
    const [impersonatingAdmin] = useState(() => {
        try {
            return localStorage.getItem("impersonating_admin_name") || "";
        } catch {
            return "";
        }
    });
    const [returning, setReturning] = useState(false);

    const handleReturnToAdmin = async () => {
        if (returning) return;
        setReturning(true);
        try {
            const res = await axios.post("/api/return-to-admin");
            if (res.data?.status === "success") {
                const u = res.data?.user;
                const roleNameRaw = u?.role?.name || "";
                const formattedRole = roleNameRaw.toLowerCase().replace(/\s+/g, "-");

                localStorage.setItem("user_name", u?.name || "");
                localStorage.setItem("user_email", u?.email || "");
                localStorage.setItem("user_role", u?.role?.slug || formattedRole);
                localStorage.setItem("role_name", roleNameRaw);
                localStorage.setItem("role_id", String(u?.role_id ?? "1"));
                localStorage.removeItem("depot_id");
                localStorage.removeItem("depot_name");
                localStorage.removeItem("owner_name");
                localStorage.removeItem("depot_username");
                localStorage.removeItem("depot_logo_url");
                localStorage.removeItem("impersonating_admin_name");

                window.location.replace(res.data.redirect || "/dashboard");
            }
        } catch (error) {
            const status = error.response?.status;
            if (status === 400 || status === 404) {
                // Stale localStorage — self-heal
                localStorage.removeItem("impersonating_admin_name");
                window.location.reload();
                return;
            }
            SweetAlert.error(
                "Error!",
                error.response?.data?.message || "Failed to return to admin.",
            );
        } finally {
            setReturning(false);
        }
    };

    useEffect(() => {
        if (isMobile && isSidebarOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
        return () => {
            document.body.style.overflow = "";
        };
    }, [isMobile, isSidebarOpen]);

    return (
        <>
            {isMobile && isSidebarOpen && (
                <div
                    className="mobile-overlay"
                    onClick={onClose}
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(10, 20, 25, 0.42)",
                        backdropFilter: "blur(4px)",
                        WebkitBackdropFilter: "blur(4px)",
                        zIndex: 1040,
                    }}
                />
            )}

            <div
                className={`sidebar-root neu-sidebar ${isMobile ? "mobile-sidebar" : "desktop-sidebar"}`}
            >
                <ProSidebar
                    collapsed={!isSidebarOpen}
                    transitionDuration={260}
                    collapsedWidth="74px"
                    width="248px"
                    className="custom-sidebar"
                    rootStyles={{
                        border: "none",
                        ...(isMobile && {
                            position: "fixed",
                            left: isSidebarOpen ? 0 : "-100%",
                            top: 0,
                            height: "100dvh",
                            width: "min(268px, 86vw)",
                            maxWidth: "100vw",
                            zIndex: 1050,
                            transition: "left 0.25s ease-in-out",
                            boxShadow: "10px 0 28px rgba(0,0,0,0.22)",
                        }),
                    }}
                >
                    {isMobile && isSidebarOpen && (
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(false)}
                            aria-label="Close menu"
                            className="neu-sidebar-close"
                        >
                            <X size={17} />
                        </button>
                    )}

                    <div className="sidebar-inner">
                        <div className="sidebar-header">
                            {isSidebarOpen ? (
                                <div className="brand-wrap min-w-0">
                                    <span
                                        className="brand-logo"
                                        style={{
                                            overflow: "hidden",
                                            padding: 0,
                                            background: "transparent",
                                        }}
                                    >
                                        <img
                                            src={resolvedBrandLogo}
                                            alt={brandTitle}
                                            className="w-full h-full object-contain rounded-md"
                                            onError={(e) => {
                                                if (e.currentTarget.src !== window.location.origin + DEFAULT_BRAND_LOGO) {
                                                    e.currentTarget.src = DEFAULT_BRAND_LOGO;
                                                }
                                            }}
                                        />
                                    </span>
                                    <div className="brand-text min-w-0">
                                        <div
                                            className="brand-name truncate text-[13px] sm:text-sm lg:text-[15px] leading-tight"
                                            title={ownerName || localStorage.getItem("user_name") || brandTitle}
                                        >
                                            {ownerName || localStorage.getItem("user_name") || brandTitle}
                                        </div>
                                        <div className="brand-sub truncate text-[11px] sm:text-xs">
                                            {userEmail || ownerName}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div
                                    className="brand-logo-collapsed"
                                    title={brandTitle}
                                    style={{
                                        overflow: "hidden",
                                        padding: 0,
                                        background: "transparent",
                                    }}
                                >
                                    <img
                                        src={resolvedBrandLogo}
                                        alt={brandTitle}
                                        className="w-full h-full object-contain rounded-md"
                                        onError={(e) => {
                                            if (e.currentTarget.src !== window.location.origin + DEFAULT_BRAND_LOGO) {
                                                e.currentTarget.src = DEFAULT_BRAND_LOGO;
                                            }
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        <Menu className="sidebar-menu">
                            {showDashboard && (
                                <MenuItem
                                    icon={
                                        <LayoutDashboard
                                            size={18}
                                            strokeWidth={1.75}
                                        />
                                    }
                                    active={currentPathId === "dashboard"}
                                    component={<Link to="/dashboard" />}
                                    onClick={() =>
                                        isMobile && setIsSidebarOpen(false)
                                    }
                                >
                                    {t("dashboard", "Dashboard")}
                                </MenuItem>
                            )}

                            {sidebarGroups.map((group) => (
                                <SubMenu
                                    key={group.title}
                                    label={group.title}
                                    icon={
                                        <group.icon
                                            size={18}
                                            strokeWidth={1.75}
                                        />
                                    }
                                    defaultOpen={group.items.some((item) =>
                                        isItemActive(item.id, currentPathId),
                                    )}
                                    onClick={() => {
                                        if (!isSidebarOpen && !isMobile) {
                                            setIsSidebarOpen(true);
                                        }
                                    }}
                                >
                                    {group.items.map((item) => (
                                        <MenuItem
                                            key={item.id}
                                            active={isItemActive(
                                                item.id,
                                                currentPathId,
                                            )}
                                            icon={
                                                <item.icon
                                                    size={16}
                                                    strokeWidth={1.75}
                                                />
                                            }
                                            component={
                                                <Link to={`/${item.id}`} />
                                            }
                                            onClick={() =>
                                                isMobile &&
                                                setIsSidebarOpen(false)
                                            }
                                        >
                                            {item.name}
                                        </MenuItem>
                                    ))}
                                </SubMenu>
                            ))}
                        </Menu>
                    </div>

                    <div className="sidebar-footer">
                        {/* ⬇️ Return to Admin — only when impersonating */}
                        {impersonatingAdmin && (
                            <button
                                type="button"
                                onClick={handleReturnToAdmin}
                                disabled={returning}
                                title={`Return to ${impersonatingAdmin}`}
                                className={`sidebar-footer-btn return-admin ${!isSidebarOpen && !isMobile ? "collapsed" : ""}`}
                            >
                                {returning ? (
                                    <ClipLoader
                                        size={15}
                                        color="var(--primary)"
                                    />
                                ) : (
                                    <ArrowLeftCircle
                                        size={17}
                                        strokeWidth={1.75}
                                        className="shrink-0"
                                    />
                                )}
                                {(isSidebarOpen || isMobile) && (
                                    <span className="truncate">
                                        {returning
                                            ? t("returning", "Returning...")
                                            : t(
                                                  "return_to_admin",
                                                  "Return to Admin",
                                              )}
                                    </span>
                                )}
                            </button>
                        )}

                        {showSettings && (
                            <button
                                type="button"
                                onClick={() => {
                                    onSettingsClick();
                                    if (isMobile) setIsSidebarOpen(false);
                                }}
                                title={t("settings", "Settings")}
                                className={`sidebar-footer-btn ${!isSidebarOpen && !isMobile ? "collapsed" : ""}`}
                            >
                                <SettingsIcon
                                    size={17}
                                    strokeWidth={1.75}
                                    className="shrink-0"
                                />
                                {(isSidebarOpen || isMobile) && (
                                    <span>{t("settings", "Settings")}</span>
                                )}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                onLogoutClick();
                                if (isMobile) setIsSidebarOpen(false);
                            }}
                            disabled={isLoggingOut}
                            title={t("logout", "Logout")}
                            className={`sidebar-footer-btn logout ${!isSidebarOpen && !isMobile ? "collapsed" : ""}`}
                        >
                            {isLoggingOut ? (
                                <ClipLoader size={15} color="var(--danger)" />
                            ) : (
                                <LogOut
                                    size={17}
                                    strokeWidth={1.75}
                                    className="shrink-0"
                                />
                            )}
                            {(isSidebarOpen || isMobile) && (
                                <>
                                    <span>{t("logout", "Logout")}</span>
                                    {userRole && (
                                        <span className="ml-auto text-[10px] font-semibold capitalize px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                                            {userRole}
                                        </span>
                                    )}
                                </>
                            )}
                        </button>
                    </div>
                </ProSidebar>
            </div>

            <style>{`
                .sidebar-root.neu-sidebar {
                    --neu-sb-bg: var(--neu-surface-deep, #e4ecf2);
                    --neu-sb-light: var(--neu-light, rgba(255, 255, 255, 0.9));
                    --neu-sb-dark: var(--neu-dark, rgba(156, 174, 190, 0.58));
                    --neu-sb-inset-dark: var(--neu-inset-dark, rgba(154, 172, 188, 0.52));
                    --neu-sb-inset-light: var(--neu-inset-light, rgba(255, 255, 255, 0.86));
                    --neu-sb-bevel: var(--neu-bevel, rgba(255, 255, 255, 0.6));
                    height: 100%;
                    position: relative;
                    z-index: 30;
                    background-color: var(--neu-sb-bg);
                    border-right: 1px solid var(--neu-sb-bevel);
                    box-shadow: 6px 0 18px -8px var(--neu-sb-dark);
                    transition: background-color 0.25s ease, box-shadow 0.25s ease;
                }
                :root[data-theme="dark"] .sidebar-root.neu-sidebar {
                    box-shadow: 8px 0 22px -8px rgba(0, 0, 0, 0.72);
                }
                .neu-sidebar-close {
                    position: absolute;
                    top: 14px;
                    right: 12px;
                    width: 30px;
                    height: 30px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: var(--neu-sb-bg);
                    border: 1px solid var(--neu-sb-bevel);
                    color: var(--text-secondary);
                    box-shadow:
                        3px 3px 6px var(--neu-sb-dark),
                        -2.5px -2.5px 6px var(--neu-sb-light);
                    cursor: pointer;
                    z-index: 1060;
                    transition: box-shadow 0.18s ease, color 0.18s ease;
                }
                .neu-sidebar-close:active {
                    box-shadow:
                        inset 2px 2px 5px var(--neu-sb-inset-dark),
                        inset -2px -2px 5px var(--neu-sb-inset-light);
                }
                .custom-sidebar,
                .sidebar-root.neu-sidebar .ps-sidebar-container {
                    background-color: var(--neu-sb-bg) !important;
                    color: var(--text-primary);
                    height: 100%;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    overflow-y: auto;
                }
                .sidebar-inner {
                    flex: 1;
                    min-height: 0;
                    overflow-y: auto;
                    padding-bottom: 14px;
                    scrollbar-width: thin;
                }
                .sidebar-header {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 12px 14px;
                    min-height: 76px;
                    margin-bottom: 8px;
                    position: relative;
                }
                .sidebar-header::after {
                    content: "";
                    position: absolute;
                    left: 16px;
                    right: 16px;
                    bottom: 0;
                    height: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, transparent, var(--neu-sb-dark), transparent);
                    opacity: 0.35;
                }
                .brand-wrap {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 11px;
                    max-width: 100%;
                    padding: 8px 12px;
                    border-radius: 16px;
                    background: var(--neu-sb-bg);
                    border: 1px solid var(--neu-sb-bevel);
                    box-shadow:
                        4px 4px 10px var(--neu-sb-dark),
                        -4px -4px 10px var(--neu-sb-light);
                }
                .brand-text {
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    line-height: 1.2;
                }
                .brand-name {
                    font-weight: 700;
                    font-size: 15px;
                    color: var(--text-primary);
                    letter-spacing: -0.02em;
                }
                .brand-sub {
                    font-size: 10.5px;
                    color: var(--text-muted);
                    margin-top: 2px;
                }
                .brand-logo,
                .brand-logo-collapsed {
                    width: 44px;
                    height: 44px;
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    background: var(--neu-sb-bg) !important;
                    border: 1px solid var(--neu-sb-bevel);
                    box-shadow:
                        inset 2.5px 2.5px 5px var(--neu-sb-inset-dark),
                        inset -2.5px -2.5px 5px var(--neu-sb-inset-light);
                }
                .brand-logo-collapsed {
                    width: 46px;
                    height: 46px;
                    margin: 0 auto;
                    box-shadow:
                        4px 4px 9px var(--neu-sb-dark),
                        -3.5px -3.5px 8px var(--neu-sb-light);
                }
                .sidebar-root.neu-sidebar .sidebar-menu > ul {
                    padding: 4px 0;
                }
                .sidebar-root.neu-sidebar .sidebar-menu > ul > li {
                    border-bottom: none;
                    padding-bottom: 2px;
                    margin-bottom: 3px;
                }
                .sidebar-root.neu-sidebar .ps-menu-button {
                    font-size: 13px !important;
                    font-weight: 600 !important;
                    color: var(--text-secondary) !important;
                    height: 40px !important;
                    margin: 3px 10px !important;
                    padding-left: 10px !important;
                    padding-right: 10px !important;
                    border-radius: 12px !important;
                    border: 1px solid transparent !important;
                    background: transparent !important;
                    transition:
                        background-color 0.2s ease,
                        color 0.2s ease,
                        box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1),
                        border-color 0.2s ease,
                        transform 0.16s ease !important;
                }
                .sidebar-root.neu-sidebar .ps-menu-icon {
                    color: var(--text-muted) !important;
                    min-width: 28px !important;
                    width: 28px !important;
                    height: 28px !important;
                    border-radius: 9px !important;
                    margin-right: 9px !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    background: var(--neu-sb-bg) !important;
                    box-shadow:
                        2.5px 2.5px 5px var(--neu-sb-dark),
                        -2px -2px 5px var(--neu-sb-light) !important;
                    transition: color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease !important;
                }
                .sidebar-root.neu-sidebar .ps-menu-button:hover {
                    background: var(--neu-sb-bg) !important;
                    color: var(--text-primary) !important;
                    border-color: var(--neu-sb-bevel) !important;
                    box-shadow:
                        4px 4px 9px var(--neu-sb-dark),
                        -3.5px -3.5px 8px var(--neu-sb-light) !important;
                    transform: translateY(-0.5px);
                }
                .sidebar-root.neu-sidebar .ps-menu-button:hover .ps-menu-icon {
                    color: var(--primary) !important;
                }
                .sidebar-root.neu-sidebar .ps-menu-button:active {
                    transform: translateY(0) scale(0.985);
                    box-shadow:
                        inset 2.5px 2.5px 5px var(--neu-sb-inset-dark),
                        inset -2.5px -2.5px 5px var(--neu-sb-inset-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-menu-button:focus-visible {
                    outline: 2px solid var(--primary) !important;
                    outline-offset: 1px !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-root.ps-open > .ps-menu-button {
                    background: var(--neu-sb-bg) !important;
                    color: var(--text-primary) !important;
                    border-color: var(--neu-sb-bevel) !important;
                    box-shadow:
                        3.5px 3.5px 8px var(--neu-sb-dark),
                        -3px -3px 7px var(--neu-sb-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-root.ps-open > .ps-menu-button .ps-menu-icon {
                    color: var(--primary) !important;
                    box-shadow:
                        inset 2px 2px 4px var(--neu-sb-inset-dark),
                        inset -2px -2px 4px var(--neu-sb-inset-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-active > .ps-menu-button {
                    background: color-mix(in srgb, var(--primary) 16%, var(--neu-sb-bg)) !important;
                    color: var(--primary) !important;
                    border-color: color-mix(in srgb, var(--primary) 22%, transparent) !important;
                    font-weight: 700 !important;
                    box-shadow:
                        inset 3.5px 3.5px 7px var(--neu-sb-inset-dark),
                        inset -3px -3px 6px var(--neu-sb-inset-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-active > .ps-menu-button .ps-menu-icon {
                    color: #ffffff !important;
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 88%, #ffffff), var(--primary-dark)) !important;
                    box-shadow:
                        2.5px 2.5px 6px color-mix(in srgb, var(--primary) 42%, transparent),
                        -1.5px -1.5px 4px var(--neu-sb-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content {
                    background-color: transparent !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    overflow: hidden !important;
                    transition: height 260ms cubic-bezier(0.22, 1, 0.36, 1) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content > ul {
                    padding: 4px 0 6px 0 !important;
                    margin: 2px 10px 4px 16px !important;
                    border-radius: 12px !important;
                    background: color-mix(in srgb, var(--neu-sb-bg) 92%, var(--neu-sb-inset-dark)) !important;
                    box-shadow:
                        inset 3px 3px 6px var(--neu-sb-inset-dark),
                        inset -2.5px -2.5px 5px var(--neu-sb-inset-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content .ps-menu-button {
                    margin: 2px 6px !important;
                    padding-left: 8px !important;
                    padding-right: 8px !important;
                    font-size: 12px !important;
                    font-weight: 500 !important;
                    color: var(--text-secondary) !important;
                    height: 34px !important;
                    border: 1px solid transparent !important;
                    border-radius: 9px !important;
                    background: transparent !important;
                    box-shadow: none !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content .ps-menu-icon {
                    min-width: 24px !important;
                    width: 24px !important;
                    height: 24px !important;
                    border-radius: 7px !important;
                    margin-right: 8px !important;
                    box-shadow:
                        1.5px 1.5px 3.5px var(--neu-sb-dark),
                        -1.5px -1.5px 3.5px var(--neu-sb-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content .ps-menu-button:hover {
                    color: var(--text-primary) !important;
                    background: var(--neu-sb-bg) !important;
                    border-color: var(--neu-sb-bevel) !important;
                    box-shadow:
                        2.5px 2.5px 6px var(--neu-sb-dark),
                        -2px -2px 5px var(--neu-sb-light) !important;
                    transform: translateX(1px);
                }
                .sidebar-root.neu-sidebar .ps-submenu-content .ps-active > .ps-menu-button {
                    background: color-mix(in srgb, var(--primary) 18%, var(--neu-sb-bg)) !important;
                    color: var(--primary) !important;
                    font-weight: 700 !important;
                    border-color: color-mix(in srgb, var(--primary) 24%, transparent) !important;
                    box-shadow:
                        3px 3px 6px var(--neu-sb-dark),
                        -2.5px -2.5px 5px var(--neu-sb-light) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-content .ps-active > .ps-menu-button .ps-menu-icon {
                    color: #ffffff !important;
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 88%, #ffffff), var(--primary-dark)) !important;
                }
                .sidebar-root.neu-sidebar .ps-submenu-expand-icon {
                    color: var(--text-muted) !important;
                }
                .sidebar-root.neu-sidebar .ps-collapsed .ps-submenu-expand-icon,
                .sidebar-root.neu-sidebar .ps-collapsed .ps-menu-label {
                    display: none !important;
                }
                .sidebar-root.neu-sidebar .ps-collapsed .ps-menu-button {
                    justify-content: center !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin: 5px 12px !important;
                    height: 44px !important;
                }
                .sidebar-root.neu-sidebar .ps-collapsed .ps-menu-icon {
                    margin-right: 0 !important;
                    box-shadow: none !important;
                    background: transparent !important;
                }
                .sidebar-root.neu-sidebar .ps-collapsed .ps-active > .ps-menu-button .ps-menu-icon {
                    color: var(--primary) !important;
                    background: transparent !important;
                    box-shadow: none !important;
                }
                .sidebar-root.neu-sidebar .ps-collapsed .ps-submenu-content {
                    display: none !important;
                    visibility: hidden !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                }
                .sidebar-footer {
                    padding: 12px 10px 14px;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    background-color: var(--neu-sb-bg);
                    flex-shrink: 0;
                    position: relative;
                }
                .sidebar-footer::before {
                    content: "";
                    position: absolute;
                    left: 16px;
                    right: 16px;
                    top: 0;
                    height: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, transparent, var(--neu-sb-dark), transparent);
                    opacity: 0.3;
                }
                .sidebar-footer-btn {
                    width: 100%;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 9px 12px;
                    border-radius: 12px;
                    font-size: 13px;
                    font-weight: 600;
                    color: var(--text-secondary);
                    background: var(--neu-sb-bg);
                    border: 1px solid var(--neu-sb-bevel);
                    box-shadow:
                        3.5px 3.5px 8px var(--neu-sb-dark),
                        -3px -3px 7px var(--neu-sb-light);
                    cursor: pointer;
                    transition: box-shadow 0.18s ease, color 0.18s ease, transform 0.15s ease, background-color 0.18s ease;
                }
                .sidebar-footer-btn.collapsed {
                    justify-content: center;
                    padding: 10px 0;
                }
                .sidebar-footer-btn:hover {
                    color: var(--text-primary);
                    transform: translateY(-1px);
                    box-shadow:
                        4.5px 4.5px 10px var(--neu-sb-dark),
                        -4px -4px 9px var(--neu-sb-light);
                }
                .sidebar-footer-btn:active {
                    transform: translateY(0) scale(0.98);
                    box-shadow:
                        inset 2.5px 2.5px 5px var(--neu-sb-inset-dark),
                        inset -2.5px -2.5px 5px var(--neu-sb-inset-light);
                }
                .sidebar-footer-btn.logout {
                    color: var(--danger);
                }
                .sidebar-footer-btn.logout:hover {
                    background-color: color-mix(in srgb, var(--danger) 10%, var(--neu-sb-bg));
                    color: var(--danger);
                }
                /* ⬇️ Return to Admin highlight */
                .sidebar-footer-btn.return-admin {
                    color: var(--primary);
                }
                .sidebar-footer-btn.return-admin:hover {
                    background-color: color-mix(in srgb, var(--primary) 12%, var(--neu-sb-bg));
                    color: var(--primary);
                }
                .sidebar-footer-btn.return-admin:disabled {
                    opacity: 0.55;
                    cursor: wait;
                    transform: none;
                }
                @media (min-width: 769px) {
                    .mobile-sidebar .mobile-overlay {
                        display: none;
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .sidebar-root.neu-sidebar,
                    .sidebar-root.neu-sidebar .ps-menu-button,
                    .sidebar-root.neu-sidebar .ps-menu-icon,
                    .sidebar-footer-btn {
                        transition: none !important;
                    }
                }
            `}</style>
        </>
    );
};

export default Sidebar;
