import React, { useEffect } from "react";
import { Sidebar as ProSidebar, Menu, MenuItem, SubMenu } from "react-pro-sidebar";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, X, Settings as SettingsIcon, LogOut } from "lucide-react";
import { ClipLoader } from "react-spinners";
import { useLanguage } from "./context/LanguageContext";

const CHILD_ROUTE_MAP = {
    sale: ["sale-create", "sale-list", "sale-edit/"],
    purchase: ["purchase-create", "purchase-list", "purchase-edit/"],
    "sales-return": ["sales-return-create", "sales-return-list", "sales-return-edit/"],
    "purchase-return": ["purchase-return-create", "purchase-return-list", "purchase-return-edit/"],
    "customer-list": ["customer-create", "customer-update/", "customer-performance/"],
    "supplier-list": ["supplier-create", "supplier-edit/", "supplier-performance/"],
    "employee-portal": ["employee-create", "employee-update/", "employee-attendance"],
    "product-inventory": ["products/create", "products/edit/"],
    "loan-list": ["loan-create", "loan-update/"],
    "user-management": ["user-create", "user-update/"],
    "depot-management": ["depot-create", "depot-update/", "permissions/depots"],
    "role-permissions": ["role-create", "role-update/", "permissions/roles"],
};

const isItemActive = (itemId, pathId) => {
    if (pathId === itemId) return true;
    const children = CHILD_ROUTE_MAP[itemId] || [];
    return children.some((prefix) => pathId === prefix || pathId.startsWith(prefix));
};

const Sidebar = ({
    isSidebarOpen,
    setIsSidebarOpen,
    sidebarGroups,
    ownerName = localStorage.getItem("owner_name") || "Torvexpos",
    userEmail = localStorage.getItem("user_email") || "",
    isMobile = false,
    onClose = () => { },
    showDashboard = true,
    showSettings = false,
    onSettingsClick = () => { },
    onLogoutClick = () => { },
    isLoggingOut = false,
    userRole = localStorage.getItem("user_role") || "",
}) => {
    const location = useLocation();
    const { t } = useLanguage();
    const currentPathId = location.pathname.slice(1) || "dashboard";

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
                        backgroundColor: "rgba(10, 20, 25, 0.55)",
                        zIndex: 1040,
                    }}
                />
            )}

            <div className={`sidebar-root ${isMobile ? "mobile-sidebar" : "desktop-sidebar"}`}>
                <ProSidebar
                    collapsed={!isSidebarOpen}
                    transitionDuration={260}
                    collapsedWidth="68px"
                    width="240px"
                    className="custom-sidebar"
                    rootStyles={{
                        border: "none",
                        ...(isMobile && {
                            position: "fixed",
                            left: isSidebarOpen ? 0 : "-100%",
                            top: 0,
                            height: "100vh",
                            width: "260px",
                            maxWidth: "82vw",
                            zIndex: 1050,
                            transition: "left 0.25s ease-in-out",
                            boxShadow: "4px 0 20px rgba(0,0,0,0.22)",
                        }),
                    }}
                >
                    {isMobile && isSidebarOpen && (
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(false)}
                            aria-label="Close menu"
                            style={{
                                position: "absolute",
                                top: "14px",
                                right: "12px",
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                zIndex: 1060,
                                color: "var(--text-secondary)",
                            }}
                        >
                            <X size={20} />
                        </button>
                    )}

                    <div className="sidebar-inner">
                        <div className="sidebar-header">
                            {isSidebarOpen ? (
                                <div className="brand-wrap min-w-0">
                                    <span className="brand-logo" style={{ overflow: "hidden", padding: 0, background: "transparent" }}>
                                        <img
                                            src="/favicon/android-chrome-192x192.png"
                                            alt="Torvexpos"
                                            className="w-full h-full object-contain rounded-md"
                                        />
                                    </span>
                                    <div className="brand-text min-w-0">
                                        <div className="brand-name truncate">Torvexpos</div>
                                        <div className="brand-sub truncate">
                                            {userEmail || ownerName}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="brand-logo-collapsed" title="Torvexpos" style={{ overflow: "hidden", padding: 0, background: "transparent" }}>
                                    <img
                                        src="/favicon/android-chrome-192x192.png"
                                        alt="Torvexpos"
                                        className="w-full h-full object-contain rounded-md"
                                    />
                                </div>
                            )}
                        </div>

                        <Menu className="sidebar-menu">
                            {showDashboard && (
                                <MenuItem
                                    icon={<LayoutDashboard size={18} strokeWidth={1.75} />}
                                    active={currentPathId === "dashboard"}
                                    component={<Link to="/dashboard" />}
                                    onClick={() => isMobile && setIsSidebarOpen(false)}
                                >
                                    {t("dashboard", "Dashboard")}
                                </MenuItem>
                            )}

                            {sidebarGroups.map((group) => (
                                <SubMenu
                                    key={group.title}
                                    label={group.title}
                                    icon={<group.icon size={18} strokeWidth={1.75} />}
                                    defaultOpen={group.items.some((item) => isItemActive(item.id, currentPathId))}
                                    onClick={() => {
                                        if (!isSidebarOpen && !isMobile) {
                                            setIsSidebarOpen(true);
                                        }
                                    }}
                                >
                                    {group.items.map((item) => (
                                        <MenuItem
                                            key={item.id}
                                            active={isItemActive(item.id, currentPathId)}
                                            icon={<item.icon size={16} strokeWidth={1.75} />}
                                            component={<Link to={`/${item.id}`} />}
                                            onClick={() => isMobile && setIsSidebarOpen(false)}
                                        >
                                            {item.name}
                                        </MenuItem>
                                    ))}
                                </SubMenu>
                            ))}
                        </Menu>
                    </div>

                    <div className="sidebar-footer">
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
                                <SettingsIcon size={17} strokeWidth={1.75} className="shrink-0" />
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
                                <LogOut size={17} strokeWidth={1.75} className="shrink-0" />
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
                .sidebar-root {
                    height: 100%;
                    border-right: 1px solid var(--border);
                    background-color: var(--bg-sidebar);
                }
                .custom-sidebar,
                .sidebar-root .ps-sidebar-container {
                    background-color: var(--bg-sidebar) !important;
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
                    padding-bottom: 12px;
                }
                .sidebar-header {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0 12px;
                    height: 62px;
                    border-bottom: 1px solid var(--border);
                    margin-bottom: 8px;
                }
                .brand-wrap {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    max-width: 100%;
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
                    width: 36px;
                    height: 36px;
                    background-color: var(--primary);
                    border-radius: 7px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #ffffff;
                    flex-shrink: 0;
                }
                .brand-logo-collapsed {
                    width: 44px;
                    height: 44px;
                    margin: 0 auto;
                }
                .sidebar-root .sidebar-menu > ul > li {
                    border-bottom: 1px solid var(--border-subtle);
                    padding-bottom: 2px;
                    margin-bottom: 2px;
                }
                .sidebar-root .sidebar-menu > ul > li:last-child {
                    border-bottom: none;
                }
                .sidebar-root .ps-menu-button {
                    font-size: 13px !important;
                    font-weight: 600 !important;
                    color: var(--text-secondary) !important;
                    height: 36px !important;
                    margin: 2px 8px !important;
                    padding-left: 10px !important;
                    padding-right: 10px !important;
                    border-radius: 5px !important;
                    border-left: none;
                    border-bottom: none;
                    transition: background-color 0.15s ease, color 0.15s ease !important;
                }
                .sidebar-root .ps-menu-icon {
                    color: var(--text-muted) !important;
                    min-width: 24px !important;
                }
                .sidebar-root .ps-menu-button:hover {
                    background-color: var(--bg-hover) !important;
                    color: var(--text-primary) !important;
                }
                .sidebar-root .ps-menu-button:hover .ps-menu-icon {
                    color: var(--text-primary) !important;
                }
                .sidebar-root .ps-submenu-root.ps-open > .ps-menu-button {
                    background-color: var(--bg-subtle) !important;
                    color: var(--text-primary) !important;
                    border: none !important;
                }
                .sidebar-root .ps-submenu-root.ps-open > .ps-menu-button .ps-menu-icon {
                    color: var(--primary) !important;
                }
                .sidebar-root .ps-active > .ps-menu-button {
                    background-color: color-mix(in srgb, var(--primary) 20%, transparent) !important;
                    color: var(--primary) !important;
                    border: none !important;
                    font-weight: 600 !important;
                }
                .sidebar-root .ps-active > .ps-menu-button .ps-menu-icon {
                    color: var(--primary) !important;
                }
                .sidebar-root .ps-submenu-content {
                    background-color: transparent !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    overflow: hidden !important;
                    transition: height 260ms cubic-bezier(0.22, 1, 0.36, 1) !important;
                }
                .sidebar-root .ps-submenu-content > ul {
                    padding: 2px 0 4px 0 !important;
                    margin: 0 !important;
                }
                .sidebar-root .ps-submenu-content .ps-menu-button {
                    margin: 1px 8px 1px 24px !important;
                    padding-left: 10px !important;
                    font-size: 12px !important;
                    font-weight: 500 !important;
                    color: var(--text-muted) !important;
                    height: 32px !important;
                    border-left: 1.5px solid var(--border) !important;
                    border-bottom: none !important;
                    border-radius: 0 5px 5px 0 !important;
                }
                .sidebar-root .ps-submenu-content .ps-menu-button:hover {
                    color: var(--text-primary) !important;
                    background-color: var(--bg-hover) !important;
                }
                .sidebar-root .ps-submenu-content .ps-active > .ps-menu-button {
                    background-color: color-mix(in srgb, var(--primary) 20%, transparent) !important;
                    color: var(--primary) !important;
                    font-weight: 600 !important;
                    border: none !important;
                }
                .sidebar-root .ps-submenu-expand-icon {
                    color: var(--text-muted) !important;
                }
                .sidebar-root .ps-collapsed .ps-submenu-expand-icon,
                .sidebar-root .ps-collapsed .ps-menu-label {
                    display: none !important;
                }
                .sidebar-root .ps-collapsed .ps-menu-button {
                    justify-content: center !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin: 2px 10px !important;
                }
                .sidebar-root .ps-collapsed .ps-menu-icon {
                    margin-right: 0 !important;
                }
                .sidebar-root .ps-collapsed .ps-submenu-content {
                    display: none !important;
                    visibility: hidden !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                }
                .sidebar-footer {
                    border-top: 1px solid var(--border);
                    padding: 10px 8px;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    background-color: var(--bg-sidebar);
                    flex-shrink: 0;
                }
                .sidebar-footer-btn {
                    width: 100%;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 8px 10px;
                    border-radius: 7px;
                    font-size: 13px;
                    font-weight: 500;
                    color: var(--text-secondary);
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    transition: background-color 0.15s ease, color 0.15s ease;
                }
                .sidebar-footer-btn.collapsed {
                    justify-content: center;
                    padding: 9px 0;
                }
                .sidebar-footer-btn:hover {
                    background-color: var(--bg-hover);
                    color: var(--text-primary);
                }
                .sidebar-footer-btn.logout {
                    color: var(--danger);
                }
                .sidebar-footer-btn.logout:hover {
                    background-color: var(--danger-bg);
                    color: var(--danger);
                }
                @media (min-width: 769px) {
                    .mobile-sidebar .mobile-overlay {
                        display: none;
                    }
                }
            `}</style>
        </>
    );
};

export default Sidebar;
