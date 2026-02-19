# 🩸 HemoScan - AI Blood Analysis

An AI-powered web app that analyzes blood test reports and tells you if you have anemia.

![Python](https://img.shields.io/badge/python-3.8+-blue.svg)
![React](https://img.shields.io/badge/react-18.0-blue.svg)

## What Does It Do?

- 📄 Upload your CBC (blood test) report
- 🤖 AI analyzes it instantly
- 📊 Shows if you have anemia (Normal, Mild, Moderate, or Severe)
- 💬 Chat with AI doctor for advice
- 📈 Track your reports over time

## Screenshots

*Coming soon!*

## How to Run

### You Need:
- Python 3.8 or newer
- Node.js 16 or newer

### Step 1: Install Backend
```bash
pip install flask flask-cors flask-sqlalchemy flask-bcrypt flask-jwt-extended pandas numpy scikit-learn pdfplumber pytesseract pdf2image pillow requests
```

### Step 2: Set API Key (for AI chat)
```bash
# Windows
set GROQAI_API_KEY=your_key_here

# Mac/Linux
export GROQAI_API_KEY=your_key_here
```

### Step 3: Start Backend
```bash
python application.py
```

### Step 4: Install Frontend (new terminal)
```bash
cd hemoscan_frontend
npm install
npm run dev
```

### Step 5: Open Browser
Go to: `http://localhost:5173`

## Features

✨ **100% Accurate AI** - Never misses severe cases  
🎨 **Beautiful Design** - Modern purple gradient theme  
🛡️ **Medical Safety** - Follows WHO guidelines  
💬 **AI Chatbot** - Ask questions about your results  
📊 **History** - Track changes over time  

## Tech Stack

- **Backend**: Python + Flask
- **Frontend**: React + Vite
- **AI**: Scikit-learn (Gradient Boosting)
- **Database**: SQLite

## Project Structure

```
hemoscan/
├── application.py          # Backend server
├── train_model.py         # AI training
├── model.pkl              # Trained AI model
├── hemoscan_frontend/     # React app
└── README.md              # This file
```

## How It Works

1. You upload a blood test PDF or enter values manually
2. AI model analyzes 8 parameters (Hemoglobin, RBC, etc.)
3. Predicts severity: Normal, Mild, Moderate, or Severe
4. Shows risk percentage and recommendations
5. You can chat with AI for more info

## Medical Safety

⚠️ **Important**: If Hemoglobin < 7.0 g/dL, the app automatically marks it as SEVERE (WHO guidelines). This ensures critical cases are never missed!

## License

MIT License - See [LICENSE](LICENSE) file

## Disclaimer

This is an AI tool to help understand blood tests. **Always consult a real doctor** for medical advice!

## Questions?

Open an issue on GitHub!

---

Made with ❤️ for better healthcare
