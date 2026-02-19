import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../api";

function AnalysisSuite() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [profiles, setProfiles] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [result, setResult] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(false);
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [editableData, setEditableData] = useState({});
  const [patientInfo, setPatientInfo] = useState({ gender: 1, age: 30 });
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);

  useEffect(() => {
    fetchProfiles();
    if (location.state?.result) {
      setResult(location.state.result);
      setEditableData(location.state.result.Extracted || {});
      if (location.state.result.Age) {
        setPatientInfo({
          age: location.state.result.Age,
          gender: location.state.result.Extracted?.Gender || 1
        });
      }
      // Load chat history if report_id exists
      if (location.state.result.report_id) {
        loadChatHistory(location.state.result.report_id);
      }
    } else if (location.state?.reportId) {
      // Load existing report by ID
      loadExistingReport(location.state.reportId);
    }
  }, [location.state]);

  const fetchProfiles = async () => {
    try {
      const res = await API.get("/profiles");
      setProfiles(res.data);
      if (res.data.length > 0) {
        setSelectedProfile(res.data[0].profile_id);
      }
    } catch (error) {
      console.error("Error fetching profiles:", error);
    }
  };

  const loadExistingReport = async (reportId) => {
    try {
      setLoading(true);
      // We need to get the report data from the backend
      // For now, we'll fetch it through the reports list
      const profiles = await API.get("/profiles");
      for (const profile of profiles.data) {
        const reportsRes = await API.get(`/profile/${profile.profile_id}/reports`);
        const report = reportsRes.data.find(r => r.report_id === reportId);
        if (report) {
          // Reconstruct result object from report data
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
              Gender: 1, // Default
              Age: 30 // Default
            }
          };
          setResult(reconstructedResult);
          setEditableData(reconstructedResult.Extracted);
          loadChatHistory(reportId);
          break;
        }
      }
    } catch (error) {
      console.error("Error loading report:", error);
      alert("Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  const loadChatHistory = async (reportId) => {
    try {
      setLoadingChat(true);
      const response = await API.get(`/report/${reportId}/chat`);
      const formattedHistory = response.data.map(msg => ({
        role: msg.role,
        content: msg.message
      }));
      setChatHistory(formattedHistory);
    } catch (error) {
      console.error("Error loading chat history:", error);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleUpload = async () => {
    if (!pdfFile || !selectedProfile) {
      alert("Please select a file and profile");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("file", pdfFile);
    formData.append("profile_id", selectedProfile);

    try {
      const response = await API.post("/upload-pdf", formData);
      setResult(response.data);
      setEditableData(response.data.Extracted || {});
      if (response.data.Age) {
        setPatientInfo({
          age: response.data.Age,
          gender: response.data.Extracted?.Gender || 1
        });
      }
      setShowDiagnostic(false);
    } catch (error) {
      alert(error.response?.data?.error || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDataChange = (key, value) => {
    setEditableData(prev => ({ ...prev, [key]: parseFloat(value) || 0 }));
  };

  const isOutOfRange = (key, value) => {
    const ranges = {
      Hb: { min: 12, max: 16 },
      RBC: { min: 4.5, max: 5.5 },
      PCV: { min: 36, max: 46 },
      MCV: { min: 80, max: 100 },
      MCH: { min: 27, max: 33 },
      MCHC: { min: 32, max: 36 }
    };
    const range = ranges[key];
    if (!range) return false;
    return value < range.min || value > range.max;
  };

  const handleAnalyze = () => {
    setShowDiagnostic(true);
  };

  const handleExportPDF = () => {
    window.print();
  };

  const handleChat = async () => {
    if (!chatMessage.trim() || !result?.report_id) return;

    const userInput = chatMessage;
    setChatHistory(prev => [...prev, { role: "user", content: userInput }]);
    setChatMessage("");

    const context = `
PATIENT CBC REPORT ANALYSIS:
Severity: ${result?.Severity}
Risk: ${result?.Risk_Percentage}%

Patient Information:
Age: ${patientInfo.age} years
Gender: ${patientInfo.gender === 1 ? 'Male' : 'Female'}

Complete Blood Count Values:
Hb: ${editableData.Hb} g/dL
RBC: ${editableData.RBC} M/mcL
PCV: ${editableData.PCV}%
MCV: ${editableData.MCV} fL
MCH: ${editableData.MCH} pg
MCHC: ${editableData.MCHC} g/dL
`;

    try {
      const response = await API.post("/chat", {
        message: userInput,
        context: context,
        report_id: result.report_id
      });

      setChatHistory(prev => [
        ...prev,
        { role: "assistant", content: response.data.reply }
      ]);
    } catch (error) {
      console.error("Chat error:", error);
    }
  };

  const formatMessage = (text) => {
    if (!text) return "";
    let formatted = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/^[•\-]\s+(.+)$/gm, '<li>$1</li>');
    formatted = formatted.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');
    formatted = formatted.replace(/\n\n/g, '<br><br>');
    formatted = formatted.replace(/\n/g, '<br>');
    return formatted;
  };

  return (
    <div className="analysis-container">
      {/* Header */}
      <header className="analysis-header">
        <button className="btn-back" onClick={() => navigate("/home")}>
          ← Back to Dashboard
        </button>
        <h1>Analysis Suite</h1>
        <div className="header-actions">
          <span className="shortcut-hint">Ctrl+P to Export</span>
        </div>
      </header>

      {/* Upload Section */}
      {!result && (
        <div className="upload-panel">
          <select
            value={selectedProfile || ""}
            onChange={(e) => setSelectedProfile(parseInt(e.target.value))}
            className="profile-select"
          >
            <option value="">Select Profile</option>
            {profiles.map(p => (
              <option key={p.profile_id} value={p.profile_id}>
                {p.profile_name}
              </option>
            ))}
          </select>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setPdfFile(e.target.files[0])}
            className="file-input-analysis"
          />
          <button
            className="btn-upload"
            onClick={handleUpload}
            disabled={loading || !pdfFile}
          >
            {loading ? "Processing..." : "Upload & Analyze"}
          </button>
        </div>
      )}

      {/* Dual View Layout */}
      {result && (
        <div className="dual-view-layout">
          {/* Left Panel - Original Scan Preview */}
          <div className="left-panel">
            <div className="panel-header">
              <h3>Original Lab Scan</h3>
            </div>
            <div className="scan-preview">
              <div className="scan-placeholder">
                <p>📄 {result.Patient_Name || "CBC Report"}</p>
                <p className="scan-date">
                  Uploaded: {new Date().toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {/* Right Panel - Extracted Data */}
          <div className="right-panel">
            <div className="panel-header">
              <h3>AI-Extracted CBC Data</h3>
              <button className="btn-analyze" onClick={handleAnalyze}>
                🔬 Analyze
              </button>
            </div>

            <div className="data-table-container">
              {/* Patient Info Section */}
              <div className="patient-info-section">
                <h4>Patient Information</h4>
                <div className="patient-info-grid">
                  <div className="info-field">
                    <label>Age (years)</label>
                    <input
                      type="number"
                      value={patientInfo.age}
                      onChange={(e) => setPatientInfo(prev => ({ ...prev, age: parseInt(e.target.value) || 0 }))}
                      className="value-input"
                    />
                  </div>
                  <div className="info-field">
                    <label>Gender</label>
                    <select
                      value={patientInfo.gender}
                      onChange={(e) => setPatientInfo(prev => ({ ...prev, gender: parseInt(e.target.value) }))}
                      className="value-input"
                    >
                      <option value={0}>Female</option>
                      <option value={1}>Male</option>
                    </select>
                  </div>
                </div>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Value</th>
                    <th>Unit</th>
                    <th>Normal Range</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(editableData).map(([key, value]) => {
                    const params = {
                      Hb: { unit: "g/dL", range: "12-16", name: "Hemoglobin" },
                      RBC: { unit: "M/mcL", range: "4.5-5.5", name: "RBC Count" },
                      PCV: { unit: "%", range: "36-46", name: "PCV" },
                      MCV: { unit: "fL", range: "80-100", name: "MCV" },
                      MCH: { unit: "pg", range: "27-33", name: "MCH" },
                      MCHC: { unit: "g/dL", range: "32-36", name: "MCHC" }
                    };
                    const param = params[key] || { unit: "", range: "", name: key };
                    const outOfRange = isOutOfRange(key, value);

                    return (
                      <tr key={key} className={outOfRange ? "alert-row" : ""}>
                        <td className="param-name">
                          {outOfRange && <span className="alert-icon">⚠️</span>}
                          {param.name}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            value={value}
                            onChange={(e) => handleDataChange(key, e.target.value)}
                            className="value-input"
                          />
                        </td>
                        <td>{param.unit}</td>
                        <td>{param.range}</td>
                        <td>
                          {outOfRange ? (
                            <span className="status-alert">Alert</span>
                          ) : (
                            <span className="status-normal">Normal</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Smart Sidebar - Diagnostic Suggestion */}
            {showDiagnostic && (
              <div className="diagnostic-sidebar">
                <h4>🎯 Diagnostic Suggestion</h4>
                <div className="diagnostic-content">
                  {/* WHO Clinical Override Warning */}
                  {result.Clinical_Override && (
                    <div className="clinical-override-warning">
                      <span className="override-icon">🚨</span>
                      <strong>WHO CLINICAL OVERRIDE ACTIVATED</strong>
                      <p>Hemoglobin below critical threshold (7.0 g/dL)</p>
                    </div>
                  )}
                  <p className="diagnostic-title">{result.Severity}</p>
                  <p className="diagnostic-risk">Risk: {result.Risk_Percentage}%</p>
                  {result.Reasoning && result.Reasoning.length > 0 && (
                    <div className="diagnostic-reasoning">
                      <strong>Clinical Reasoning:</strong>
                      <ul>
                        {result.Reasoning.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.Suggestions && result.Suggestions.length > 0 && (
                    <div className="diagnostic-suggestions">
                      <strong>Recommendations:</strong>
                      <ul>
                        {result.Suggestions.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Chat Section */}
            <div className="chat-panel">
              <h4>💬 Ask Dr. HemoScan</h4>
              {loadingChat ? (
                <div className="chat-loading">Loading chat history...</div>
              ) : (
                <>
                  <div className="chat-messages">
                    {chatHistory.length === 0 ? (
                      <div className="chat-empty">
                        <p>No messages yet. Ask a question to get started!</p>
                      </div>
                    ) : (
                      chatHistory.map((msg, idx) => (
                        <div key={idx} className={`chat-msg ${msg.role}`}>
                          {msg.role === "assistant" ? (
                            <div dangerouslySetInnerHTML={{ __html: formatMessage(msg.content) }} />
                          ) : (
                            <div>{msg.content}</div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="chat-input-container">
                    <input
                      type="text"
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && handleChat()}
                      placeholder="Ask about the results..."
                      className="chat-input"
                    />
                    <button onClick={handleChat} className="btn-send">
                      Send
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Export Button */}
      {result && (
        <button className="btn-float-export" onClick={handleExportPDF} title="Generate PDF (Ctrl+P)">
          📄 Generate PDF
        </button>
      )}

      {/* Keyboard Shortcuts Tooltip */}
      {result && (
        <div className="shortcuts-tooltip">
          <p>Tab → Next Alert</p>
          <p>Ctrl+P → Export</p>
        </div>
      )}
    </div>
  );
}

export default AnalysisSuite;
