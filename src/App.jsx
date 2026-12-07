import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from "react";
import { loadFromStorage, saveToStorage } from "./utils/storage";
import { TODAY } from "./data/students";
import { Icon, Modal } from "./components/ui";
import logo from "./assets/logo.webp";
import Login from "./pages/Login";
import { DEFAULT_CLASS_MASTER } from "./data/classMaster";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";


// Pages are loaded only when they are opened, so the first screen loads faster.
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const ClassAttendance = lazy(() => import("./pages/ClassAttendance"));
const StudentAttendance = lazy(() => import("./pages/StudentAttendance"));
const MarkAttendance = lazy(() => import("./pages/MarkAttendance"));
const StudentDirectory = lazy(() => import("./pages/StudentDirectory"));
const LeaveRequests = lazy(() => import("./pages/LeaveRequests"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Settings = lazy(() => import("./pages/Settings"));
const ClassMaster = lazy(() => import("./pages/ClassMaster"));
const AddStudent = lazy(() => import("./pages/AddStudent"));
const PhotoUploadPage = lazy(() => import("./pages/PhotoUploadPage"));

// Left side menu. Add a new line here to add a new page.
// "page" is the id used by navigateToPage() and by the page switch inside App().
const MENU_ITEMS = [
    { page: "dashboard", icon: "home", label: "Dashboard" },
    { page: "classAttendance", icon: "layers", label: "Class & Section" },
    { page: "studentAttendance", icon: "userCheck", label: "Student Wise" },
    { page: "markAttendance", icon: "checkCircle", label: "Mark Attendance" },
    { page: "studentDirectory", icon: "graduationCap", label: "Student Directory" },
    { page: "classMaster", icon: "book", label: "Class Master" },
    { page: "leaveRequests", icon: "document", label: "Leave Approvals" },
    { page: "notifications", icon: "bell", label: "Notifications" },
    { page: "upload", icon: "upload", label: "Upload" },
    { page: "settings", icon: "sliders", label: "Settings" },
];

// Bottom tab bar shown on phones only (the full menu stays in the side drawer, opened with "More").
const BOTTOM_NAV_ITEMS = [
    { page: "dashboard", icon: "home", label: "Home" },
    { page: "markAttendance", icon: "checkCircle", label: "Attendance" },
    { page: "studentDirectory", icon: "graduationCap", label: "Students" },
    { page: "leaveRequests", icon: "document", label: "Leaves" },
];

// Demo leave requests (later these will come from the API)
const DEMO_LEAVE_REQUESTS = [
    { id: 1, student: "Aarav Sharma", cls: "5A", from: "2026-11-10", to: "2026-11-11", reason: "Fever and rest", status: "Approved", remark: "Get well soon" },
    { id: 2, student: "Diya Patel", cls: "5A", from: TODAY, to: TODAY, reason: "Family function", status: "Pending", remark: "" },
    { id: 3, student: "Kabir Mehta", cls: "6B", from: TODAY, to: TODAY, reason: "Doctor appointment", status: "Pending", remark: "" },
];

function getSystemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function PageLoadingFallback() {
    return <div className="text-muted" style={{ padding: 24 }}>Loading…</div>;
}

export default function App() {
    // ----- State: values that can change and update the screen -----
    // Each value is read from the browser ONCE (a function is passed to useState).
    // The old code read and parsed localStorage on every single render.
    const [loggedIn, setLoggedIn] = useState(() => loadFromStorage("loggedIn", false));
    const [page, setPage] = useState("dashboard");
    const [initialClassSection, setInitialClassSection] = useState(""); // class section opened from dashboard, example "5A"
    const [theme, setTheme] = useState(() => loadFromStorage("theme", getSystemTheme()));
    const [isMenuOpen, setIsMenuOpen] = useState(false); // side menu on mobile
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [toast, setToast] = useState(null); // small popup message: { text, isError }
    const [attendance, setAttendance] = useState(() => loadFromStorage("attendance", {}));
    const [leaveRequests, setLeaveRequests] = useState(() => loadFromStorage("leaves", DEMO_LEAVE_REQUESTS));
    const [classMaster, setClassMaster] = useState(() => loadFromStorage("classMaster", DEFAULT_CLASS_MASTER)); // classes + linked sections
    const [addedStudents, setAddedStudents] = useState(() => loadFromStorage("newStudents", [])); // students added from the form
    const toastTimer = useRef(null);

    // ----- Save data in the browser whenever it changes -----
    useEffect(function () {
        document.documentElement.dataset.theme = theme;
        saveToStorage("theme", theme);
    }, [theme]);

    useEffect(function () {
        saveToStorage("attendance", attendance);
    }, [attendance]);

    useEffect(function () {
        saveToStorage("leaves", leaveRequests);
    }, [leaveRequests]);

    useEffect(function () {
        saveToStorage("loggedIn", loggedIn);
    }, [loggedIn]);

    useEffect(function () {
        saveToStorage("classMaster", classMaster);
    }, [classMaster]);

    useEffect(function () {
        saveToStorage("newStudents", addedStudents);
    }, [addedStudents]);

    // Close the mobile menu with the Escape key
    useEffect(function () {
        if (!isMenuOpen) return;
        function handleKeyDown(event) {
            if (event.key === "Escape") setIsMenuOpen(false);
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isMenuOpen]);

    // ----- Small helper functions (stable, so pages are not re-drawn needlessly) -----
    // Open a page. classSection (optional, example "5A") tells the Class & Section page which class to show first.
    const navigateToPage = useCallback(function (pageName, classSection) {
        setInitialClassSection(classSection || ""); // forget the old class when opened from the menu
        setPage(pageName);
        setIsMenuOpen(false);
        window.scrollTo(0, 0);
    }, []);

    // Show a small popup message for 2.5 seconds (red when isError is true)
    const showToast = useCallback(function (text, isError) {
        clearTimeout(toastTimer.current); // the old code let earlier timers hide newer messages
        setToast({ text: text, isError: isError });
        toastTimer.current = setTimeout(() => setToast(null), 2500);
    }, []);

    useEffect(() => () => clearTimeout(toastTimer.current), []);

    // Save a new student. Photos make the data large, so check that the browser can really store it.
    // Returns true when saved, false when the browser storage is full.
    const saveNewStudent = useCallback(
        function (student) {
            const updatedStudents = addedStudents.concat(student);
            try {
                localStorage.setItem("newStudents", JSON.stringify(updatedStudents));
            } catch (error) {
                showToast("Browser storage is full. Remove a student or use smaller photos.", true);
                return false;
            }
            setAddedStudents(updatedStudents);
            showToast(student.name + " added (" + student.id + ")");
            return true;
        },
        [addedStudents, showToast]
    );

    const closeLogoutModal = useCallback(() => setIsLogoutModalOpen(false), []);
    const handleLogin = useCallback(function () {
        setLoggedIn(true);
        setPage("dashboard");
    }, []);
    const handleLogout = useCallback(function () {
        setLoggedIn(false);
        setIsLogoutModalOpen(false);
        setPage("dashboard");
    }, []);

    const pendingLeaveCount = useMemo(() => leaveRequests.filter((leave) => leave.status === "Pending").length, [leaveRequests]);

    // ----- Not logged in: show only the login page -----
    if (!loggedIn) {
        return <Login onLogin={handleLogin} />;
    }

    // ----- Choose which page to show -----
    let pageContent;
    if (page === "dashboard") {
        pageContent = <AdminDashboard attendance={attendance} navigateToPage={navigateToPage} />;
    } else if (page === "classAttendance") {
        pageContent = <ClassAttendance attendance={attendance} initialClassSection={initialClassSection} />;
    } else if (page === "studentAttendance") {
        pageContent = <StudentAttendance attendance={attendance} />;
    } else if (page === "markAttendance") {
        pageContent = <MarkAttendance attendance={attendance} setAttendance={setAttendance} showToast={showToast} />;
    } else if (page === "studentDirectory") {
        pageContent = <StudentDirectory attendance={attendance} navigateToPage={navigateToPage} addedStudents={addedStudents} />;
    } else if (page === "classMaster") {
        pageContent = <ClassMaster classMaster={classMaster} setClassMaster={setClassMaster} addedStudents={addedStudents} showToast={showToast} />;
    } else if (page === "addStudent") {
        pageContent = <AddStudent classMaster={classMaster} addedStudents={addedStudents} onSave={saveNewStudent} navigateToPage={navigateToPage} showToast={showToast} />;
    } else if (page === "leaveRequests") {
        pageContent = <LeaveRequests leaveRequests={leaveRequests} setLeaveRequests={setLeaveRequests} showToast={showToast} />;
    } else if (page === "notifications") {
        pageContent = <Notifications leaveRequests={leaveRequests} attendance={attendance} />;
    }
    else if (page === "upload") {
        pageContent = <PhotoUploadPage studentId={101} />
    }
    else {
        pageContent = <Settings theme={theme} setTheme={setTheme} />;
    }

    const activeMenuItem = MENU_ITEMS.find((item) => item.page === page);
    const pageTitle = activeMenuItem ? activeMenuItem.label : page === "addStudent" ? "Add Student" : "Smart School";

    return (
        <>
            <div className="app-layout">
                {/* ----- Left side menu ----- */}
                <aside className={isMenuOpen ? "sidebar is-open" : "sidebar"} aria-label="Main menu">
                    <div className="sidebar-brand">
                        <img src={logo} alt="" width="38" height="38" />
                        Smart School
                    </div>

                    <nav>
                        {MENU_ITEMS.map(function (item) {
                            // "Add Student" belongs to the Student Directory menu item
                            const isActive = page === item.page || (page === "addStudent" && item.page === "studentDirectory");
                            return (
                                <button
                                    key={item.page}
                                    className={isActive ? "nav-item is-active" : "nav-item"}
                                    aria-current={isActive ? "page" : undefined}
                                    onClick={() => navigateToPage(item.page)}
                                >
                                    <Icon name={item.icon} />
                                    {item.label}
                                    {item.page === "leaveRequests" && pendingLeaveCount > 0 && <span className="nav-badge">{pendingLeaveCount}</span>}
                                </button>
                            );
                        })}
                    </nav>
                </aside>
                <div className={isMenuOpen ? "sidebar-backdrop is-visible" : "sidebar-backdrop"} onClick={() => setIsMenuOpen(false)} />

                <div className="main-content">
                    {/* ----- Top bar ----- */}
                    <header className="top-bar">
                        <button className="icon-button menu-toggle" aria-label={isMenuOpen ? "Close menu" : "Open menu"} aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
                            <Icon name={isMenuOpen ? "close" : "menu"} />
                        </button>
                        <div className="flex-grow">
                            <h1>{pageTitle}</h1>
                            <div className="text-muted hide-on-mobile">Smart Public School · Admin</div>
                        </div>
                        <button
                            className="icon-button"
                            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                        >
                            <Icon name={theme === "dark" ? "sun" : "moon"} />
                        </button>
                        <button className="icon-button" aria-label={"Notifications" + (pendingLeaveCount ? ", " + pendingLeaveCount + " pending" : "")} onClick={() => navigateToPage("notifications")}>
                            <Icon name="bell" />
                            {pendingLeaveCount > 0 && <span className="notification-badge">{pendingLeaveCount}</span>}
                        </button>
                        <button className="btn btn--secondary btn--small" onClick={() => setIsLogoutModalOpen(true)}>
                            <Icon name="logout" size={16} /> <span className="hide-on-mobile">Log out</span>
                        </button>
                    </header>

                    {/* ----- Page content ----- */}
                    <main className="page-content" key={page}>
                        <Suspense fallback={<PageLoadingFallback />}>{pageContent}</Suspense>
                    </main>
                </div>

                {/* ----- Bottom tab bar (phones only) ----- */}
                <nav className="bottom-nav" aria-label="Quick menu">
                    {BOTTOM_NAV_ITEMS.map(function (item) {
                        const isActive = page === item.page || (page === "addStudent" && item.page === "studentDirectory");
                        return (
                            <button
                                key={item.page}
                                className={isActive ? "bottom-nav__item is-active" : "bottom-nav__item"}
                                aria-current={isActive ? "page" : undefined}
                                onClick={() => navigateToPage(item.page)}
                            >
                                <Icon name={item.icon} size={22} />
                                <span>{item.label}</span>
                                {item.page === "leaveRequests" && pendingLeaveCount > 0 && <span className="notification-badge">{pendingLeaveCount}</span>}
                            </button>
                        );
                    })}
                    <button className="bottom-nav__item" aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
                        <Icon name="menu" size={22} />
                        <span>More</span>
                    </button>
                </nav>

                {/* ----- Logout confirmation popup ----- */}
                {isLogoutModalOpen && (
                    <Modal title="Log out" onClose={closeLogoutModal}>
                        <h3>Log out?</h3>
                        <p className="text-muted">You will return to the login screen. Your saved attendance stays on this device.</p>
                        <div className="flex-row">
                            <button className="btn btn--danger flex-grow" onClick={handleLogout}>Log out</button>
                            <button className="btn btn--secondary flex-grow" onClick={closeLogoutModal}>Stay signed in</button>
                        </div>
                    </Modal>
                )}

                {/* ----- Small message popup ----- */}
                {toast && (
                    <div className={toast.isError ? "toast toast--error" : "toast"} role="status" aria-live="polite">
                        {toast.text}
                    </div>
                )}
            </div>
            <ToastContainer position="bottom-right" autoClose={3000} />
        </>
    );
}