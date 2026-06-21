import React, { useEffect } from "react";
import { Sidebar as ProSidebar, Menu, MenuItem, SubMenu } from "react-pro-sidebar";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, ChevronLeft, ChevronRight, X, User2 } from "lucide-react";

const Sidebar = ({
    isSidebarOpen,
    setIsSidebarOpen,
    sidebarGroups,
    ownerName = localStorage.getItem("owner_name") || "Company Owner Name",
    userEmail = localStorage.getItem("user_email") || "Company Owner Email",
    isMobile = false,
    onClose = () => { },
}) => {
    const location = useLocation();
    const currentPathId = location.pathname.split("/")[1] || "dashboard";


    useEffect(() => {
        if (isMobile && isSidebarOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
        return () => (document.body.style.overflow = "");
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
                        backgroundColor: "rgba(0,0,0,0.5)",
                        zIndex: 1040,
                        transition: "all 0.3s",
                    }}
                />
            )}

            <div className={`sidebar-root ${isMobile ? "mobile-sidebar" : "desktop-sidebar"}`}>
                <ProSidebar
                    collapsed={!isSidebarOpen}
                    transitionDuration={400}
                    collapsedWidth="80px"
                    width="260px"
                    className="custom-sidebar"
                    rootStyles={{
                        border: 'none',
                        ...(isMobile && {
                            position: "fixed",
                            left: isSidebarOpen ? 0 : "-100%",
                            top: 0,
                            height: "100vh",
                            width: "70%",
                            maxWidth: "280px",
                            zIndex: 1050,
                            transition: "left 0.3s ease-in-out",
                            boxShadow: "2px 0 10px rgba(0,0,0,0.2)",
                        }),
                    }}
                >

                    {isMobile && isSidebarOpen && (
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            style={{
                                position: "absolute",
                                top: "12px",
                                right: "12px",
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                zIndex: 1060,
                                color: "#2f4156",
                            }}
                        >
                            <X size={22} />
                        </button>
                    )}

                    <div className="sidebar-inner">
                        <div className="sidebar-header border-b border-[var(--accent)]">
                            {isSidebarOpen && (
                                <div className="">
                                    <div className="brand-name"><User2 className="brand-logo" />{ownerName}</div>
                                    <span className="text-sm">{userEmail}</span>
                                </div>
                            )}

                            {!isSidebarOpen && !isMobile && (
                                <div className="brand-logo-collapsed"><User2 size={20} /></div>
                            )}


                        </div>

                        <Menu className="sidebar-menu">
                            <MenuItem
                                icon={<LayoutDashboard size={18} />}
                                active={currentPathId === "dashboard"}
                                component={<Link to="/dashboard" />}
                                onClick={() => isMobile && setIsSidebarOpen(false)}
                            >
                                Dashboard
                            </MenuItem>

                            {sidebarGroups.map((group) => (
                                <SubMenu
                                    key={group.title}
                                    label={group.title}
                                    icon={<group.icon size={18} />}
                                    defaultOpen={group.items.some((item) => item.id === currentPathId)}
                                >
                                    {group.items.map((item) => (
                                        <MenuItem
                                            key={item.id}
                                            active={currentPathId === item.id}
                                            icon={<item.icon size={16} />}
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
                </ProSidebar >
            </div >

            <style>{`
                .desktop-sidebar .sidebar-root {
                    height: 100vh;
                }
                .custom-sidebar {
                    
                    background-color: #97bccc;
                    overflow: hidden;
                    height: 100%;
                }
                .sidebar-root .ps-sidebar-container {
                    background-color: #97bccc;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    overflow-y: auto;
                }
                .sidebar-root .ps-sidebar-container::-webkit-scrollbar {
                    width: 4px;
                }
                .sidebar-root .ps-sidebar-container::-webkit-scrollbar-track {
                    background: transparent;
                }
                .sidebar-root .ps-sidebar-container::-webkit-scrollbar-thumb {
                    background: #7a9fb0;
                }
                .sidebar-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 0.8rem ;
                    min-height: 64px;
                }
                .sidebar-brand {
                    display: flex;
                    align-items: center;
                    gap: 0.625rem;
                    min-width: 0;
                    transition: all 0.3s;
                }
                .brand-logo {
                    width: 2rem;
                    height: 2rem;
                    background-color: #2f4156;
                    border-radius: 0.375rem;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                   font-size:18px;
                   padding:5px;
                    flex-shrink: 0;
                }
                .brand-name {
                    font-weight: 700;
                    font-size: 1rem;
                    color: #2f4156;
                    white-space: nowrap;
                    overflow: hidden;
                    display:flex;
                    align-items:center;
                    gap:3px;
                    text-overflow: ellipsis;
                    letter-spacing: -0.025em;
                }
                .brand-logo-collapsed {
                    width: 2rem;
                    height: 2rem;
                    background-color: #2f4156;
                    border-radius: 0.375rem;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-weight: 700;
                    font-size: 0.875rem;
                    margin: 0 auto;
                }
                .toggle-btn {
                    padding: 0.375rem;
                    background-color: rgba(47, 65, 86, 0.1);
                    border-radius: 0.25rem;
                    color: #2f4156;
                    transition: all 0.2s;
                    cursor: pointer;
                    border: none;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .toggle-btn:hover {
                    background-color: rgba(47, 65, 86, 0.2);
                }
                .collapsed-toggle-wrap {
                    display: flex;
                    justify-content: center;
                    margin-bottom: 1rem;
                }
                .sidebar-root .ps-menu-button {
                 
                    font-size: 0.875rem !important;
                    font-weight: 600 !important;
                    transition: all 0.2s !important;
                    color: #2f4156 !important;
                }
                .sidebar-root .ps-menu-icon {
                    color: #2f4156 !important;
                    min-width: 30px !important;
                }
                .sidebar-root .ps-menu-button:hover {
                    background-color: rgba(122, 159, 176, 0.4) !important;
                }
                .sidebar-root .ps-active .ps-menu-button {
                    background-color: #567c8d !important;
                    color: white !important;
                }
                .sidebar-root .ps-active .ps-menu-button .ps-menu-icon {
                    color: white !important;
                }
                .sidebar-root .ps-submenu-content {
                    background-color: #7a9fb0 !important;
                  
                }
                .sidebar-root .ps-submenu-content .ps-menu-button {
                    color: whitesmoke !important;
                     padding-left: 0.5rem !important;
                }
                .sidebar-root .ps-submenu-content .ps-menu-icon {
                    color: whitesmoke !important;
                }
                .sidebar-root .ps-submenu-content .ps-menu-button:hover {
                    background-color: rgba(122, 159, 176, 0.1) !important;
                    color: #2f4156 !important;
                }
                .sidebar-root .ps-submenu-content .ps-menu-button:hover .ps-menu-icon {
                    color: #2f4156 !important;
                }
                .sidebar-root .ps-submenu-content .ps-active .ps-menu-button {
                    background-color: #567c8d !important;
                    color: white !important;
                }
                .sidebar-root .ps-submenu-content .ps-active .ps-menu-button .ps-menu-icon {
                    color: white !important;
                }
                .sidebar-root .ps-submenu-expand-icon {
                    color: #2f4156 !important;
                }

               
                .mobile-sidebar .sidebar-header {
                    padding: 0.75rem 1rem;
                    min-height: auto;
                }
                .mobile-sidebar .brand-logo,
                .mobile-sidebar .brand-logo-collapsed {
                    width: 1.75rem;
                    height: 1.75rem;
                    font-size: 0.75rem;
                }
                .mobile-sidebar .brand-name {
                    font-size: 0.9rem;
                }
                .mobile-sidebar .sidebar-menu {
                 
                }
            
                @media (min-width: 769px) {
                    .mobile-sidebar .custom-sidebar {
                        position: relative !important;
                        left: 0 !important;
                         width: auto !important;
                    }
                    .mobile-sidebar .mobile-overlay {
                        display: none;
                    }
                }
            `}</style>
        </>
    );
};

export default Sidebar;