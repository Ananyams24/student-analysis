
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  CloudUpload,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  getBranchAnalytics,
  getDashboard,
  getStudents,
  uploadStudentFile,
} from "./services/api";

import "./App.css";

const COLORS = [
  "#8b5cf6",
  "#38bdf8",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#a78bfa",
];

const getNumber = (...values) => {
  for (const value of values) {
    if (
      value !== null &&
      value !== undefined &&
      value !== "" &&
      Number.isFinite(Number(value))
    ) {
      return Number(value);
    }
  }
  return 0;
};

const getArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.students)) return data.students;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

function App() {
  const [students, setStudents] = useState([]);
  const [dashboard, setDashboard] = useState({});
  const [branches, setBranches] = useState([]);

  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [activePage, setActivePage] = useState("Overview");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  // Load all information from FastAPI.
  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);

    setError("");

    try {
      const [studentResponse, dashboardResponse, branchResponse] =
        await Promise.all([
          getStudents(),
          getDashboard(),
          getBranchAnalytics(),
        ]);

      const studentList = getArray(studentResponse);

      let branchList = [];

      if (Array.isArray(branchResponse)) {
        branchList = branchResponse;
      } else if (Array.isArray(branchResponse?.branches)) {
        branchList = branchResponse.branches;
      } else if (Array.isArray(branchResponse?.data)) {
        branchList = branchResponse.data;
      }

      setStudents(studentList);
      setDashboard(dashboardResponse || {});
      setBranches(branchList);
    } catch (err) {
      console.error("Dashboard API error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load dashboard data. Please check that your FastAPI backend is running."
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadData(true);
    }, 0);

    return () => window.clearTimeout(loadTimer);
  }, [loadData]);

  // Calculate statistics from the student records.
  // These calculations provide fallbacks when API fields are missing.
  const calculatedStats = useMemo(() => {
    const total = students.length;

    const percentages = students
      .map((student) =>
        getNumber(student.percentage, student.average)
      )
      .filter((value) => value >= 0);

    const average =
      total > 0
        ? percentages.reduce((sum, value) => sum + value, 0) /
          percentages.length
        : 0;

    const passed = students.filter(
      (student) =>
        String(student.result || "").toLowerCase() === "pass"
    ).length;

    const failed = students.filter(
      (student) =>
        String(student.result || "").toLowerCase() === "fail"
    ).length;

    const grades = {};

    students.forEach((student) => {
      const grade = student.grade || "Not assigned";
      grades[grade] = (grades[grade] || 0) + 1;
    });

    return {
      total,
      average,
      passed,
      failed,
      passPercentage: total ? (passed / total) * 100 : 0,
      gradeDistribution: grades,
    };
  }, [students]);

  // Use API values when available, otherwise calculate from students.
  const totalStudents = getNumber(
    dashboard.total_students,
    dashboard.total,
    calculatedStats.total
  );

  const classAverage = getNumber(
    dashboard.average_percentage,
    dashboard.average,
    dashboard.class_average,
    calculatedStats.average
  );

  const passCount = getNumber(
    dashboard.pass_count,
    dashboard.passed_students,
    calculatedStats.passed
  );

  const failCount = getNumber(
    dashboard.fail_count,
    dashboard.failed_students,
    calculatedStats.failed
  );

  const passPercentage = getNumber(
    dashboard.pass_percentage,
    dashboard.pass_rate,
    calculatedStats.passPercentage
  );

  // Search and filter students by name, registration number, branch and semester.
  const branchOptions = useMemo(
    () => [...new Set(students.map((student) => student.branch).filter((value) => value && value.trim()))].sort(),
    [students]
  );

  const semesterOptions = useMemo(
    () => [...new Set(students.map((student) => student.semester).filter((value) => value !== null && value !== undefined && value !== ""))].map(Number).sort((a, b) => a - b),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const query = search.toLowerCase().trim();
    return students.filter((student) => {
      const matchesSearch = !query || [
        student.name, student.regno, student.branch, student.grade, student.result,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
      const matchesBranch = branchFilter === "all" || student.branch === branchFilter;
      const matchesSemester = semesterFilter === "all" || String(student.semester ?? "") === semesterFilter;
      return matchesSearch && matchesBranch && matchesSemester;
    });
  }, [students, search, branchFilter, semesterFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const paginatedStudents = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, branchFilter, semesterFilter, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Grade distribution: use backend data or calculate from records.
  const gradeData = useMemo(() => {
    const apiGrades = dashboard.grade_distribution;

    if (apiGrades && typeof apiGrades === "object") {
      if (Array.isArray(apiGrades)) {
        return apiGrades.map((item) => ({
          name: item.grade || item.name || "Unknown",
          value: getNumber(item.count, item.value, item.total),
        }));
      }

      return Object.entries(apiGrades).map(([name, value]) => ({
        name,
        value: getNumber(value),
      }));
    }

    return Object.entries(calculatedStats.gradeDistribution).map(
      ([name, value]) => ({ name, value })
    );
  }, [dashboard, calculatedStats]);

  // Branch analytics: use backend data, with a student-based fallback.
  const branchData = useMemo(() => {
    if (branches.length > 0) {
      return branches.map((item) => ({
        branch: item.branch || item.name || "Unknown",
        average: getNumber(
          item.average_percentage,
          item.average,
          item.percentage
        ),
      }));
    }

    const branchGroups = {};

    students.forEach((student) => {
      const branch = student.branch || "Unassigned";

      if (!branchGroups[branch]) {
        branchGroups[branch] = {
          total: 0,
          sum: 0,
        };
      }

      branchGroups[branch].total += 1;
      branchGroups[branch].sum += getNumber(
        student.percentage,
        student.average
      );
    });

    return Object.entries(branchGroups).map(([branch, data]) => ({
      branch,
      average: data.total
        ? Number((data.sum / data.total).toFixed(2))
        : 0,
    }));
  }, [branches, students]);

  // Dashboard statistic cards.
  const stats = [
    {
      label: "Total Students",
      value: totalStudents.toLocaleString("en-IN"),
      icon: Users,
      color: "purple",
      note: "Students in database",
    },
    {
      label: "Class Average",
      value: `${classAverage.toFixed(1)}%`,
      icon: Activity,
      color: "blue",
      note: "Overall academic performance",
    },
    {
      label: "Pass Rate",
      value: `${passPercentage.toFixed(1)}%`,
      icon: CheckCircle2,
      color: "green",
      note: `${passCount.toLocaleString("en-IN")} students passed`,
    },
    {
      label: "Needs Attention",
      value: failCount.toLocaleString("en-IN"),
      icon: XCircle,
      color: "orange",
      note: "Students below pass criteria",
    },
  ];

  // Upload CSV or Excel file.
  const handleUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const valid = /\.(csv|xlsx|xls)$/i.test(file.name);

    if (!valid) {
      setError("Please select a CSV or Excel file.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    setMessage("");
    setError("");

    try {
      const result = await uploadStudentFile(file);

      const imported =
        result.imported ??
        result.imported_count ??
        result.total_imported;

      setMessage(
        result.message ||
          `File uploaded successfully. ${
            imported !== undefined ? `${imported} students imported.` : ""
          }`
      );

      await loadData(false);
    } catch (err) {
      console.error("File upload error:", err);

      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : "Upload failed. Check your file format and required columns."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Students", icon: Users },
    { name: "Analytics", icon: BarChart3 },
  ];

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside
        className={`sidebar ${
          mobileMenu ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={25} />
          </div>

          <div>
            <h2>CIMS</h2>
            <span>Academic Intelligence</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <XCircle size={20} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${
                activePage === name ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(name);
                setMobileMenu(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>

              {activePage === name && (
                <ChevronRight
                  size={16}
                  className="nav-arrow"
                />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="promo-icon">
              <BookOpen size={20} />
            </div>

            <strong>Academic insights</strong>

            <p>
              Turn student results into meaningful decisions.
            </p>
          </div>

          <div className="sidebar-footer">
            <span className="online-dot" />
            System connected interface
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <div className="breadcrumb">
                CIMS <span>/</span> {activePage}
              </div>

              <h1>
                {activePage === "Overview"
                  ? "Performance Overview"
                  : activePage}
              </h1>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="live-status">
              <span />
              Live dashboard
            </span>

            <button
              className="icon-button"
              onClick={() => {
                setMessage("");
                loadData(true);
              }}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
            >
              <RefreshCw size={18} />
            </button>

            <div className="avatar">A</div>
          </div>
        </header>

        <section className="page-content">
          {/* Welcome section */}
          <div className="welcome-row">
            <div>
              <p className="eyebrow">
                ACADEMIC YEAR · STUDENT INSIGHTS
              </p>

              <h2>
                {activePage === "Overview"
                  ? "Hello, welcome back!"
                  : `${activePage} management`}
              </h2>

              <p className="subheading">
                Monitor academic performance and make
                data-driven decisions.
              </p>
            </div>

            <label
              className={`upload-button ${
                uploading ? "disabled" : ""
              }`}
            >
              {uploading ? (
                <RefreshCw size={18} className="spin" />
              ) : (
                <CloudUpload size={18} />
              )}

              {uploading ? "Uploading..." : "Import results"}

              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleUpload}
                disabled={uploading}
                hidden
              />
            </label>
          </div>

          {/* Messages */}
          {error && (
            <div className="alert alert-error">
              {error}
            </div>
          )}

          {message && (
            <div className="alert alert-success">
              {message}
            </div>
          )}

          {loading ? (
            <div className="loading-panel">
              <RefreshCw
                className="spin"
                size={25}
              />
              <span>Loading student analytics...</span>
            </div>
          ) : (
            <>
              {/* Overview and Analytics */}
              {(activePage === "Overview" ||
                activePage === "Analytics") && (
                <>
                  <div className="stats-grid">
                    {stats.map(
                      ({
                        label,
                        value,
                        icon: Icon,
                        color,
                        note,
                      }) => (
                        <div
                          className="stat-card"
                          key={label}
                        >
                          <div
                            className={`stat-icon ${color}`}
                          >
                            <Icon size={21} />
                          </div>

                          <div className="stat-label">
                            {label}
                          </div>

                          <div className="stat-value">
                            {value}
                          </div>

                          <div className="stat-note">
                            {note}
                          </div>
                        </div>
                      )
                    )}
                  </div>

                  <div className="charts-grid">
                    {/* Branch performance */}
                    <section className="panel performance-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Branch performance</h3>
                          <p>
                            Average percentage by department
                          </p>
                        </div>

                        <span className="chart-tag">
                          AVERAGE
                        </span>
                      </div>

                      {branchData.length > 0 ? (
                        <ResponsiveContainer
                          width="100%"
                          height={260}
                        >
                          <BarChart
                            data={branchData}
                            margin={{
                              top: 12,
                              right: 8,
                              left: -22,
                              bottom: 4,
                            }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                              stroke="#26334a"
                            />

                            <XAxis
                              dataKey="branch"
                              tick={{
                                fill: "#94a3b8",
                                fontSize: 10,
                              }}
                              axisLine={false}
                              tickLine={false}
                              interval={0}
                              angle={-15}
                              textAnchor="end"
                              height={55}
                            />

                            <YAxis
                              domain={[0, 100]}
                              tick={{
                                fill: "#94a3b8",
                                fontSize: 11,
                              }}
                              axisLine={false}
                              tickLine={false}
                            />

                            <Tooltip
                              formatter={(value) => [
                                `${Number(value).toFixed(1)}%`,
                                "Average",
                              ]}
                              contentStyle={{
                                background: "#111c30",
                                border: "1px solid #34445f",
                                borderRadius: 12,
                                color: "#fff",
                              }}
                            />

                            <Bar
                              dataKey="average"
                              name="Average %"
                              fill="#8b5cf6"
                              radius={[7, 7, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="empty-chart">
                          Branch analytics will appear when
                          branch information is available.
                        </div>
                      )}
                    </section>

                    {/* Grade distribution */}
                    <section className="panel grade-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Grade distribution</h3>
                          <p>
                            Student grade breakdown
                          </p>
                        </div>

                        <span className="chart-tag">
                          GRADES
                        </span>
                      </div>

                      {gradeData.length > 0 ? (
                        <>
                          <ResponsiveContainer
                            width="100%"
                            height={210}
                          >
                            <PieChart>
                              <Pie
                                data={gradeData}
                                dataKey="value"
                                nameKey="name"
                                innerRadius={58}
                                outerRadius={85}
                                paddingAngle={4}
                              >
                                {gradeData.map(
                                  (entry, index) => (
                                    <Cell
                                      key={entry.name}
                                      fill={
                                        COLORS[
                                          index % COLORS.length
                                        ]
                                      }
                                    />
                                  )
                                )}
                              </Pie>

                              <Tooltip
                                contentStyle={{
                                  background: "#111c30",
                                  border: "1px solid #34445f",
                                  borderRadius: 12,
                                  color: "#fff",
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>

                          <div className="grade-legend">
                            {gradeData.map(
                              (item, index) => (
                                <span key={item.name}>
                                  <i
                                    style={{
                                      background:
                                        COLORS[
                                          index % COLORS.length
                                        ],
                                    }}
                                  />
                                  {item.name}: {item.value}
                                </span>
                              )
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="empty-chart">
                          Grade distribution will appear
                          when students are added.
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}

              {/* Student records */}
              {(activePage === "Overview" || activePage === "Students") && (
                <section className="panel students-panel">
                  <div className="panel-heading student-heading">
                    <div>
                      <h3>Student records</h3>
                      <p>Search, filter and inspect individual academic records</p>
                    </div>
                    <span className="record-count">{filteredStudents.length.toLocaleString("en-IN")} matching records</span>
                  </div>

                  <div className="student-filters">
                    <div className="search-box student-search">
                      <Search size={16} />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search name or registration number..."
                        aria-label="Search students"
                      />
                    </div>
                    <label className="filter-field">
                      <span>Branch</span>
                      <select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)}>
                        <option value="all">All branches</option>
                        {branchOptions.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
                      </select>
                    </label>
                    <label className="filter-field">
                      <span>Semester</span>
                      <select value={semesterFilter} onChange={(event) => setSemesterFilter(event.target.value)}>
                        <option value="all">All semesters</option>
                        {semesterOptions.map((semester) => <option key={semester} value={String(semester)}>Semester {semester}</option>)}
                      </select>
                    </label>
                    <label className="filter-field page-size-field">
                      <span>Rows</span>
                      <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </label>
                    {(search || branchFilter !== "all" || semesterFilter !== "all") && (
                      <button className="clear-filters" onClick={() => { setSearch(""); setBranchFilter("all"); setSemesterFilter("all"); }}>
                        Clear filters
                      </button>
                    )}
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>REGISTRATION NO.</th>
                          <th>STUDENT NAME</th>
                          <th>BRANCH</th>
                          <th>SEMESTER</th>
                          <th>TOTAL</th>
                          <th>PERCENTAGE</th>
                          <th>GRADE</th>
                          <th>RESULT</th>
                          <th>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedStudents.map((student, index) => {
                          const result = String(student.result || "").toLowerCase();
                          return (
                            <tr key={student.id ?? student.regno ?? index}>
                              <td className="regno">{student.regno || "—"}</td>
                              <td>
                                <div className="student-name">
                                  <span className="student-avatar">{(student.name || "S").charAt(0).toUpperCase()}</span>
                                  {student.name || "Unknown"}
                                </div>
                              </td>
                              <td>{student.branch || "Unassigned"}</td>
                              <td>{student.semester ? `Sem ${student.semester}` : "—"}</td>
                              <td>{getNumber(student.total).toFixed(0)} / 500</td>
                              <td className="percentage">{getNumber(student.percentage, student.average).toFixed(1)}%</td>
                              <td><span className="grade-pill">{student.grade || "—"}</span></td>
                              <td><span className={`result-pill ${result === "pass" ? "pass" : "fail"}`}>{student.result || "—"}</span></td>
                              <td>
                                <button className="view-student-button" onClick={() => setSelectedStudent(student)} aria-label={`View ${student.name || "student"} details`}>
                                  <Eye size={14} /> View
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {filteredStudents.length === 0 && (
                      <div className="empty-table">
                        <FileSpreadsheet size={28} />
                        <strong>No student records found</strong>
                        <span>Try changing your search or filters.</span>
                      </div>
                    )}
                  </div>

                  <div className="pagination-bar">
                    <span>
                      Showing {filteredStudents.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredStudents.length)} of {filteredStudents.length.toLocaleString("en-IN")}
                    </span>
                    <div className="pagination-actions">
                      <button disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Previous page">
                        <ChevronLeft size={16} /> Previous
                      </button>
                      <span className="page-indicator">Page {page} of {totalPages}</span>
                      <button disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} aria-label="Next page">
                        Next <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {selectedStudent && (
                <div className="modal-backdrop" role="presentation" onClick={() => setSelectedStudent(null)}>
                  <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="student-detail-title" onClick={(event) => event.stopPropagation()}>
                    <div className="modal-heading">
                      <div>
                        <p className="eyebrow">STUDENT PROFILE</p>
                        <h2 id="student-detail-title">{selectedStudent.name}</h2>
                        <span>{selectedStudent.regno}</span>
                      </div>
                      <button className="modal-close" onClick={() => setSelectedStudent(null)} aria-label="Close student details"><XCircle size={21} /></button>
                    </div>
                    <div className="detail-summary-grid">
                      <div><span>Branch</span><strong>{selectedStudent.branch || "Unassigned"}</strong></div>
                      <div><span>Semester</span><strong>{selectedStudent.semester ? `Semester ${selectedStudent.semester}` : "Not available"}</strong></div>
                      <div><span>Percentage</span><strong>{getNumber(selectedStudent.percentage, selectedStudent.average).toFixed(1)}%</strong></div>
                      <div><span>Grade / Result</span><strong>{selectedStudent.grade || "—"} · {selectedStudent.result || "—"}</strong></div>
                    </div>
                    <div className="marks-heading"><h3>Subject marks</h3><span>Total {getNumber(selectedStudent.total).toFixed(0)} / 500</span></div>
                    <div className="marks-grid">
                      {[1, 2, 3, 4, 5].map((number) => {
                        const mark = getNumber(selectedStudent[`subject${number}`]);
                        return <div className="mark-card" key={number}><span>Subject {number}</span><strong>{mark.toFixed(0)}<small> / 100</small></strong><div className="mark-track"><i style={{ width: `${Math.max(0, Math.min(100, mark))}%` }} /></div></div>;
                      })}
                    </div>
                    <div className="modal-footer">
                      <span className={`result-pill ${String(selectedStudent.result).toLowerCase() === "pass" ? "pass" : "fail"}`}>{selectedStudent.result || "Result unavailable"}</span>
                      <button className="modal-done" onClick={() => setSelectedStudent(null)}>Close details</button>
                    </div>
                  </section>
                </div>
              )}
            </>
          )}

          <footer className="page-footer">
            <span>
              © 2026 CIMS · Student Performance Analytics
            </span>

            <span>
              Powered by FastAPI + React
            </span>
          </footer>
        </section>
      </main>
    </div>
  );
}

export default App;
