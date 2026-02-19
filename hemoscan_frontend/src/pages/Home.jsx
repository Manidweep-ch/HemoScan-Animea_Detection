import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

function Home() {
  const [stats, setStats] = useState({
    totalScans: 0,
    criticalFlags: 0,
    pendingVerifications: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Check if token exists
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/");
        return;
      }

      // Fetch profiles
      const profilesRes = await API.get("/profiles");
      setProfiles(profilesRes.data);

      // Fetch all reports for stats
      let allReports = [];
      for (const profile of profilesRes.data) {
        const reportsRes = await API.get(`/profile/${profile.profile_id}/reports`);
        allReports = [...allReports, ...reportsRes.data.map(r => ({
          ...r,
          profile_name: profile.profile_name
        }))];
      }

      // Calculate stats
      const totalScans = allReports.length;
      const criticalFlags = allReports.filter(r => 
        r.severity === "Severe Anemia" || r.risk > 80
      ).length;
      const pendingVerifications = allReports.filter(r => 
        r.severity !== "Normal"
      ).length;

      setStats({ totalScans, criticalFlags, pendingVerifications });

      // Sort by date and take recent 5
      const recent = allReports
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 5);
      setRecentActivity(recent);

    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      // If unauthorized, redirect to login
      if (error.response?.status === 401) {
        localStorage.clear();
        navigate("/");
      }
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    
    if (profiles.length === 0) {
      alert("Please create a profile first");
      navigate("/analysis");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("profile_id", profiles[0].profile_id);

    try {
      const response = await API.post("/upload-pdf", formData);
      // Ensure Gender and Age are included
      if (!response.data.Extracted.Gender) {
        response.data.Extracted.Gender = 1; // Default to Male
      }
      if (!response.data.Age) {
        response.data.Age = 30; // Default age
      }
      navigate("/analysis", { state: { result: response.data } });
    } catch (error) {
      alert(error.response?.data?.error || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const getSeverityColor = (severity) => {
    const colors = {
      "Normal": "#10b981",
      "Mild Anemia": "#f59e0b",
      "Moderate Anemia": "#f97316",
      "Severe Anemia": "#ef4444"
    };
    return colors[severity] || "#6b7280";
  };

  const getConfidenceScore = (risk) => {
    return Math.round(100 - (risk * 0.5));
  };

  return (
    <div className="home-container">
      {/* Header */}
      <header className="home-header">
        <div className="header-left">
          <h1 className="logo">🩺 HemoScan</h1>
          <p className="tagline">AI-Powered CBC Analysis</p>
        </div>
        <div className="header-right">
          <button className="btn-secondary" onClick={() => navigate("/history")}>
            📋 View History
          </button>
          <button className="btn-secondary" onClick={() => navigate("/analysis")}>
            Analysis Suite
          </button>
          <button className="btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* Hero Section - Drop Zone */}
      <section className="hero-section">
        <div className="drop-zone-container">
          <div
            className={`drop-zone ${dragActive ? "drag-active" : ""} ${selectedFile ? "has-file" : ""}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {!selectedFile ? (
              <>
                <div className="drop-icon">📄</div>
                <h2>Drop CBC Lab Report Here</h2>
                <p>or click to browse files</p>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileSelect}
                  className="file-input"
                />
              </>
            ) : (
              <>
                <div className="file-preview">
                  <div className="file-icon">✓</div>
                  <div className="file-info">
                    <p className="file-name">{selectedFile.name}</p>
                    <p className="file-size">
                      {(selectedFile.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                </div>
                <div className="drop-actions">
                  <button
                    className="btn-primary"
                    onClick={handleUpload}
                    disabled={uploading}
                  >
                    {uploading ? "Analyzing..." : "Analyze Report"}
                  </button>
                  <button
                    className="btn-text"
                    onClick={() => setSelectedFile(null)}
                  >
                    Remove
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="stats-section">
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <h3>{stats.totalScans}</h3>
            <p>Total Scans</p>
          </div>
        </div>
        <div className="stat-card critical">
          <div className="stat-icon">⚠️</div>
          <div className="stat-content">
            <h3>{stats.criticalFlags}</h3>
            <p>Critical Anemia Flags</p>
          </div>
        </div>
        <div className="stat-card pending">
          <div className="stat-icon">⏳</div>
          <div className="stat-content">
            <h3>{stats.pendingVerifications}</h3>
            <p>Pending Verifications</p>
          </div>
        </div>
      </section>

      {/* Recent Activity */}
      <section className="activity-section">
        <h2>Recent Activity</h2>
        <div className="activity-table-container">
          <table className="activity-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Profile</th>
                <th>Date</th>
                <th>Severity</th>
                <th>Scan Confidence</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentActivity.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-state">
                    No recent activity. Upload your first report!
                  </td>
                </tr>
              ) : (
                recentActivity.map((report) => (
                  <tr key={report.report_id}>
                    <td className="patient-name">{report.patient_name}</td>
                    <td>{report.profile_name}</td>
                    <td>{new Date(report.created_at).toLocaleDateString()}</td>
                    <td>
                      <span
                        className="severity-badge"
                        style={{ backgroundColor: getSeverityColor(report.severity) }}
                      >
                        {report.severity}
                      </span>
                    </td>
                    <td>
                      <div className="confidence-bar">
                        <div
                          className="confidence-fill"
                          style={{ width: `${getConfidenceScore(report.risk)}%` }}
                        ></div>
                        <span className="confidence-text">
                          {getConfidenceScore(report.risk)}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <button
                        className="btn-view"
                        onClick={() => navigate("/analysis", { 
                          state: { reportId: report.report_id } 
                        })}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Home;
