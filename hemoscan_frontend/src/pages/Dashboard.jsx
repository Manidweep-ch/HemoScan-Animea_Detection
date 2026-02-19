import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

// Helper function to format chat messages
const formatMessage = (text) => {
  if (!text) return "";
  
  // Convert markdown-style bold (**text**) to HTML
  let formatted = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  
  // Convert bullet points (• or -) to proper list items
  formatted = formatted.replace(/^[•\-]\s+(.+)$/gm, '<li>$1</li>');
  
  // Wrap consecutive list items in ul tags
  formatted = formatted.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');
  
  // Convert numbered lists (1. 2. etc)
  formatted = formatted.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');
  formatted = formatted.replace(/(<li>.*<\/li>\n?)+/g, (match) => {
    if (!match.includes('<ul>')) {
      return '<ol>' + match + '</ol>';
    }
    return match;
  });
  
  // Convert line breaks to <br> tags
  formatted = formatted.replace(/\n\n/g, '<br><br>');
  formatted = formatted.replace(/\n/g, '<br>');
  
  return formatted;
};

function Dashboard() {
  const [profiles, setProfiles] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [result, setResult] = useState(null);
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reports, setReports] = useState([]);

  const navigate = useNavigate();

  // =============================
  // FETCH PROFILES ON MOUNT
  // =============================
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
        handleLogout();
      }
    }
  };

  // =============================
  // FETCH REPORTS FOR PROFILE
  // =============================
  const fetchReports = async (profileId) => {
    try {
      const res = await API.get(`/profile/${profileId}/reports`);
      setReports(res.data);
    } catch (error) {
      console.error("Error fetching reports:", error);
    }
  };

  // =============================
  // CREATE NEW PROFILE
  // =============================
  const handleCreateProfile = async () => {
    const profileName = prompt("Enter profile name:");
    const age = prompt("Enter age:");
    const gender = prompt("Enter gender (Male/Female):");

    if (!profileName || !age || !gender) {
      alert("All fields are required");
      return;
    }

    try {
      await API.post("/create-profile", {
        profile_name: profileName,
        age: parseInt(age),
        gender: gender
      });

      alert("Profile created successfully!");
      fetchProfiles();
    } catch (error) {
      alert(error.response?.data?.error || "Failed to create profile");
    }
  };

  // =============================
  // LOGOUT
  // =============================
  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  // =============================
  // UPLOAD PDF
  // =============================
  const handlePdfUpload = async () => {
    if (!pdfFile) {
      alert("Please select a PDF file");
      return;
    }

    if (!selectedProfile) {
      alert("Please select a profile first");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("file", pdfFile);
    formData.append("profile_id", selectedProfile);

    try {
      const response = await API.post("/upload-pdf", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      setResult(response.data);
      setChatHistory([]);
      alert("PDF analyzed successfully!");
      fetchReports(selectedProfile);
    } catch (error) {
      console.error("UPLOAD ERROR:", error.response?.data);
      alert(error.response?.data?.error || "Upload failed");
      
      if (error.response?.status === 401) {
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  // =============================
  // CHAT FUNCTION
  // =============================
  const handleChat = async () => {
    if (!chatMessage.trim() || !result?.report_id) return;

    const userInput = chatMessage;

    setChatHistory((prev) => [
      ...prev,
      { role: "user", content: userInput }
    ]);

    setChatMessage("");

    // Enhanced context with all available data
    const context = `
PATIENT CBC REPORT ANALYSIS:

Severity Classification: ${result?.Severity || 'N/A'}
Anemia Risk Percentage: ${result?.Risk_Percentage || 'N/A'}%

COMPLETE BLOOD COUNT (CBC) VALUES:
- Hemoglobin (Hb): ${result?.Extracted?.Hb || 'N/A'} g/dL
  Normal Range: 12-16 g/dL (Female), 14-18 g/dL (Male)
  
- Red Blood Cell Count (RBC): ${result?.Extracted?.RBC || 'N/A'} million cells/mcL
  Normal Range: 4.5-5.5 million cells/mcL (Female), 5.0-6.0 million cells/mcL (Male)
  
- Packed Cell Volume (PCV/Hematocrit): ${result?.Extracted?.PCV || 'N/A'}%
  Normal Range: 36-46% (Female), 41-53% (Male)
  
- Mean Corpuscular Volume (MCV): ${result?.Extracted?.MCV || 'N/A'} fL
  Normal Range: 80-100 fL
  Interpretation: Indicates average size of red blood cells
  
- Mean Corpuscular Hemoglobin (MCH): ${result?.Extracted?.MCH || 'N/A'} pg
  Normal Range: 27-33 pg
  Interpretation: Average amount of hemoglobin per red blood cell
  
- Mean Corpuscular Hemoglobin Concentration (MCHC): ${result?.Extracted?.MCHC || 'N/A'} g/dL
  Normal Range: 32-36 g/dL
  Interpretation: Average concentration of hemoglobin in red blood cells

CLINICAL REASONING:
${result?.Reasoning ? result.Reasoning.map((r, i) => `${i + 1}. ${r}`).join('\n') : 'No specific reasoning provided'}

IDENTIFIED DEFICIENCIES:
${result?.Deficiencies ? result.Deficiencies.map((d, i) => `${i + 1}. ${d}`).join('\n') : 'None identified'}

MEDICAL SUGGESTIONS:
${result?.Suggestions ? result.Suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n') : 'No specific suggestions'}

Patient Name: ${result?.Patient_Name || 'Not specified'}
Age: ${result?.Age || 'Not specified'}
`;

    try {
      const response = await API.post("/chat", {
        message: userInput,
        context: context,
        report_id: result.report_id
      });

      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: response.data.reply }
      ]);
    } catch (error) {
      console.error("CHAT ERROR:", error.response?.data);
      
      const errorMessage = error.response?.data?.error || "I'm having trouble connecting right now. Please try again.";
      
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: `⚠️ ${errorMessage}` }
      ]);
      
      if (error.response?.status === 401) {
        handleLogout();
      }
    }
  };

  // =============================
  // LOAD REPORT
  // =============================
  const handleLoadReport = async (reportId) => {
    try {
      const chatRes = await API.get(`/report/${reportId}/chat`);
      setChatHistory(
        chatRes.data.map((msg) => ({
          role: msg.role,
          content: msg.message
        }))
      );

      const report = reports.find((r) => r.report_id === reportId);
      if (report) {
        setResult({
          report_id: reportId,
          Severity: report.severity,
          Risk_Percentage: report.risk,
          Patient_Name: report.patient_name
        });
      }
    } catch (error) {
      console.error("Error loading report:", error);
      alert("Failed to load report");
    }
  };

  return (
    <div className="dashboard-container">
      {/* HEADER */}
      <div className="dashboard-header">
        <h2>HemoScan Dashboard</h2>
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>

      {/* PROFILE SECTION */}
      <div className="profile-section">
        <h3>Select Profile</h3>
        <select
          value={selectedProfile || ""}
          onChange={(e) => {
            const profileId = parseInt(e.target.value);
            setSelectedProfile(profileId);
            fetchReports(profileId);
            setResult(null);
            setChatHistory([]);
          }}
        >
          <option value="">-- Select Profile --</option>
          {profiles.map((profile) => (
            <option key={profile.profile_id} value={profile.profile_id}>
              {profile.profile_name} (Age: {profile.age}, {profile.gender})
            </option>
          ))}
        </select>
        <button onClick={handleCreateProfile}>Create New Profile</button>
      </div>

      {/* REPORTS SECTION */}
      {selectedProfile && reports.length > 0 && (
        <div className="reports-section">
          <h3>Previous Reports</h3>
          <div className="reports-list">
            {reports.map((report) => (
              <div
                key={report.report_id}
                className="report-item"
                onClick={() => handleLoadReport(report.report_id)}
              >
                <p>
                  <strong>{report.patient_name}</strong>
                </p>
                <p>Severity: {report.severity}</p>
                <p>Risk: {report.risk}%</p>
                <p>Date: {new Date(report.created_at).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* UPLOAD SECTION */}
      {selectedProfile && (
        <div className="upload-section">
          <h3>Upload New Report</h3>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setPdfFile(e.target.files[0])}
          />
          <button onClick={handlePdfUpload} disabled={loading}>
            {loading ? "Analyzing..." : "Upload & Analyze"}
          </button>
        </div>
      )}

      {/* RESULT SECTION */}
      {result && (
        <div className="result-section">
          <div className="result-header">
            <h3>📋 Analysis Report</h3>
            {result.Patient_Name && (
              <span className="patient-badge">{result.Patient_Name}</span>
            )}
          </div>

          {/* Severity Card */}
          <div className={`severity-card severity-${result.Severity?.toLowerCase().replace(' ', '-')}`}>
            <div className="severity-content">
              <div className="severity-label">Diagnosis</div>
              <div className="severity-value">{result.Severity}</div>
              <div className="risk-indicator">
                <div className="risk-label">Anemia Risk</div>
                <div className="risk-bar-container">
                  <div 
                    className="risk-bar" 
                    style={{ width: `${result.Risk_Percentage}%` }}
                  ></div>
                </div>
                <div className="risk-percentage">{result.Risk_Percentage}%</div>
              </div>
            </div>
          </div>

          {/* CBC Values Grid */}
          {result.Extracted && (
            <div className="cbc-grid">
              <h4>Complete Blood Count (CBC) Values</h4>
              <div className="cbc-cards">
                {Object.entries(result.Extracted).map(([key, value]) => {
                  const ranges = {
                    'Hb': { min: 12, max: 16, unit: 'g/dL', name: 'Hemoglobin' },
                    'RBC': { min: 4.5, max: 5.5, unit: 'M/mcL', name: 'Red Blood Cells' },
                    'PCV': { min: 36, max: 46, unit: '%', name: 'Packed Cell Volume' },
                    'MCV': { min: 80, max: 100, unit: 'fL', name: 'Mean Corpuscular Volume' },
                    'MCH': { min: 27, max: 33, unit: 'pg', name: 'Mean Corpuscular Hemoglobin' },
                    'MCHC': { min: 32, max: 36, unit: 'g/dL', name: 'Mean Corpuscular Hb Concentration' }
                  };
                  
                  const range = ranges[key] || { min: 0, max: 100, unit: '', name: key };
                  const isLow = value < range.min;
                  const isHigh = value > range.max;
                  const isNormal = !isLow && !isHigh;
                  
                  return (
                    <div key={key} className={`cbc-card ${isLow ? 'low' : isHigh ? 'high' : 'normal'}`}>
                      <div className="cbc-name">{range.name}</div>
                      <div className="cbc-value">
                        {value !== null ? value : 'N/A'}
                        <span className="cbc-unit">{range.unit}</span>
                      </div>
                      <div className="cbc-range">
                        Normal: {range.min}-{range.max} {range.unit}
                      </div>
                      <div className="cbc-status">
                        {isLow && '⬇️ Low'}
                        {isHigh && '⬆️ High'}
                        {isNormal && '✅ Normal'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clinical Insights */}
          <div className="insights-container">
            {result.Reasoning && result.Reasoning.length > 0 && (
              <div className="insight-box reasoning">
                <h4>🔬 Clinical Reasoning</h4>
                <ul>
                  {result.Reasoning.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.Deficiencies && result.Deficiencies.length > 0 && (
              <div className="insight-box deficiencies">
                <h4>⚠️ Identified Deficiencies</h4>
                <ul>
                  {result.Deficiencies.map((def, idx) => (
                    <li key={idx}>{def}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.Suggestions && result.Suggestions.length > 0 && (
              <div className="insight-box suggestions">
                <h4>💡 Medical Suggestions</h4>
                <ul>
                  {result.Suggestions.map((suggestion, idx) => (
                    <li key={idx}>{suggestion}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="disclaimer">
            <strong>⚕️ Medical Disclaimer:</strong> This analysis is for informational purposes only. 
            Always consult with a qualified healthcare provider for proper diagnosis and treatment.
          </div>
        </div>
      )}

      {/* CHAT SECTION */}
      {result && (
        <div className="chat-section">
          <h3>💬 Ask Dr. HemoScan</h3>
          <p className="chat-subtitle">Get expert insights about your CBC report</p>

          <div className="chat-box">
            {chatHistory.length === 0 && (
              <div className="chat-placeholder">
                <p>👋 Hello! I'm Dr. HemoScan, your AI medical assistant.</p>
                <p>Ask me anything about your blood test results!</p>
                <div className="suggested-questions">
                  <p><strong>Try asking:</strong></p>
                  <button onClick={() => setChatMessage("What does my hemoglobin level mean?")}>
                    What does my hemoglobin level mean?
                  </button>
                  <button onClick={() => setChatMessage("What foods should I eat?")}>
                    What foods should I eat?
                  </button>
                  <button onClick={() => setChatMessage("Explain my results in simple terms")}>
                    Explain my results in simple terms
                  </button>
                </div>
              </div>
            )}
            {chatHistory.map((msg, index) => (
              <div
                key={index}
                className={msg.role === "user" ? "chat-user" : "chat-bot"}
              >
                {msg.role === "assistant" ? (
                  <div 
                    className="chat-content"
                    dangerouslySetInnerHTML={{ __html: formatMessage(msg.content) }}
                  />
                ) : (
                  <div className="chat-content">{msg.content}</div>
                )}
              </div>
            ))}
          </div>

          <div className="chat-input-row">
            <input
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleChat()}
              placeholder="Type your question here..."
            />
            <button onClick={handleChat} disabled={!chatMessage.trim()}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
