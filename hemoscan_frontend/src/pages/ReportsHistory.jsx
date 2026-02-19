import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

function ReportsHistory() {
  const [profiles, setProfiles] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      const res = await API.get("/profiles");
      setProfiles(res.data);
      if (res.data.length > 0) {
        setSelectedProfile(res.data[0].profile_id);
        fetchReports(res.data[0].profile_id);
      }
    } catch (error) {
      console.error("Error fetching profiles:", error);
      if (error.response?.status === 401) {
        navigate("/");
      }
    }
  };

  const fetchReports = async (profileId) => {
    try {
      setLoading(true);
      const res = await API.get(`/profile/${profileId}/reports`);
      setReports(res.data);
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleProfileChange = (profileId) => {
    setSelectedProfile(profileId);
    fetchReports(profileId);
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

  const viewReport = (report) => {
    const reconstructedResult = {
      report_id: report.report_id,
      Severity: report.severity,
      Risk_Percentage: report.risk,
      Patient_Name: report.patient_name,
      Extracted: {
        Hb: report.hb,
        RBC: report.rbc,
        PCV: report.pcv,
        MCV: report.mcv,
        MCH: report.mch,
        MCHC: report.mchc,
        Gender: 1,
        Age: 30
      }
    };
    navigate("/analysis", { state: { result: reconstructedResult } });
  };

  return (
    <div className="history-container">
      {/* Header */}
      <header className="history-header">
        <button className="btn-back" onClick={() => navigate("/home")}>
          ← Back to Dashboard
        </button>
        <h1>Reports History</h1>
        <div></div>
      </header>

      {/* Profile Selector */}
      <div className="history-controls">
        <div className="profile-selector">
          <label>Select Profile:</label>
          <select
            value={selectedProfile || ""}
            onChange={(e) => handleProfileChange(parseInt(e.target.value))}
            className="profile-select"
          >
            {profiles.map(p => (
              <option key={p.profile_id} value={p.profile_id}>
                {p.profile_name} ({p.age} years, {p.gender})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="reports-grid">
        {loading ? (
          <div className="loading-state">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="empty-state">
            <p>📋 No reports found for this profile</p>
            <button className="btn-primary" onClick={() => navigate("/home")}>
              Upload First Report
            </button>
          </div>
        ) : (
          reports.map((report) => (
            <div key={report.report_id} className="report-card">
              <div className="report-card-header">
                <h3>{report.patient_name}</h3>
                <span
                  className="severity-badge"
                  style={{ backgroundColor: getSeverityColor(report.severity) }}
                >
                  {report.severity}
                </span>
              </div>
              
              <div className="report-card-body">
                <div className="report-stat">
                  <span className="stat-label">Risk Level</span>
                  <span className="stat-value">{report.risk}%</span>
                </div>
                
                <div className="report-stat">
                  <span className="stat-label">Hemoglobin</span>
                  <span className="stat-value">{report.hb} g/dL</span>
                </div>
                
                <div className="report-stat">
                  <span className="stat-label">RBC Count</span>
                  <span className="stat-value">{report.rbc} M/mcL</span>
                </div>
                
                <div className="report-stat">
                  <span className="stat-label">Date</span>
                  <span className="stat-value">
                    {new Date(report.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
              
              <div className="report-card-footer">
                <button
                  className="btn-view-full"
                  onClick={() => viewReport(report)}
                >
                  View Full Report & Chat
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default ReportsHistory;
