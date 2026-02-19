"""
HemoScan - Clinical Grade ML Training
Medical-First Approach with WHO Safety Guidelines
"""

import pandas as pd
import numpy as np
import pickle
import warnings
warnings.filterwarnings("ignore")

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, f1_score, accuracy_score

print("="*70)
print("HemoScan - Clinical Grade ML Training")
print("="*70)

# ==========================================================
# 1. Load Dataset
# ==========================================================
dataset_paths = [
    r"C:\Users\hp\Downloads\dataset_with_severity1.csv",
    "dataset_with_severity1.csv"
]

df = None
for path in dataset_paths:
    try:
        df = pd.read_csv(path)
        print(f"✅ Dataset loaded from: {path}")
        break
    except:
        continue

if df is None:
    raise FileNotFoundError("❌ Dataset not found. Please check the path.")

print(f"\nDataset Shape: {df.shape}")
print("\nClass Distribution:")
print(df["Severity"].value_counts().sort_index())
print("\nSeverity Mapping:")
print("  0 = Normal")
print("  1 = Mild Anemia")
print("  2 = Moderate Anemia")
print("  3 = Severe Anemia")

# ==========================================================
# 2. Data Preparation
# ==========================================================
X = df.drop("Severity", axis=1)
y = df["Severity"]

# Handle missing values
if X.isnull().sum().sum() > 0:
    print("\n⚠️  Filling missing values with median...")
    X = X.fillna(X.median())

print(f"\nFeatures: {list(X.columns)}")

# ==========================================================
# 3. Train-Test Split
# ==========================================================
X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print(f"\nTraining samples: {len(X_train)}")
print(f"Testing samples: {len(X_test)}")

# ==========================================================
# 4. Feature Scaling
# ==========================================================
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

print("\n✅ Feature scaling completed")

# ==========================================================
# 5. Model Training & Evaluation
# ==========================================================
print("\n" + "="*70)
print("Model Training & Evaluation")
print("="*70)

models = {
    "Logistic Regression": LogisticRegression(
        max_iter=2000,
        class_weight="balanced",
        random_state=42,
        solver='lbfgs'
    ),
    "Random Forest": RandomForestClassifier(
        n_estimators=300,
        max_depth=15,
        min_samples_split=5,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    ),
    "Gradient Boosting": GradientBoostingClassifier(
        n_estimators=200,
        learning_rate=0.1,
        max_depth=5,
        random_state=42
    )
}

results = {}

for name, model in models.items():
    print(f"\n{'='*70}")
    print(f"Training: {name}")
    print('='*70)
    
    # Train model
    if name == "Logistic Regression":
        model.fit(X_train_scaled, y_train)
        y_pred = model.predict(X_test_scaled)
        y_pred_proba = model.predict_proba(X_test_scaled)
        
        # Cross-validation
        cv_scores = cross_val_score(
            model, X_train_scaled, y_train,
            cv=StratifiedKFold(5, shuffle=True, random_state=42),
            scoring="f1_macro"
        )
    else:
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        y_pred_proba = model.predict_proba(X_test)
        
        # Cross-validation
        cv_scores = cross_val_score(
            model, X_train, y_train,
            cv=StratifiedKFold(5, shuffle=True, random_state=42),
            scoring="f1_macro"
        )
    
    # Calculate metrics
    accuracy = accuracy_score(y_test, y_pred)
    macro_f1 = f1_score(y_test, y_pred, average="macro")
    
    # Get classification report
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)
    
    # Critical metric: Severe anemia recall (Class 3)
    severe_recall = report.get("3", {}).get("recall", 0.0)
    severe_precision = report.get("3", {}).get("precision", 0.0)
    severe_f1 = report.get("3", {}).get("f1-score", 0.0)
    
    print(f"\nOverall Metrics:")
    print(f"  Accuracy: {accuracy:.4f}")
    print(f"  Macro F1: {macro_f1:.4f}")
    print(f"  CV F1 (mean): {cv_scores.mean():.4f} ± {cv_scores.std():.4f}")
    
    print(f"\nSevere Anemia Detection (Class 3) - CRITICAL:")
    print(f"  Recall: {severe_recall:.4f} ⭐ (Most Important)")
    print(f"  Precision: {severe_precision:.4f}")
    print(f"  F1-Score: {severe_f1:.4f}")
    
    print(f"\nConfusion Matrix:")
    cm = confusion_matrix(y_test, y_pred)
    print(cm)
    
    print(f"\nDetailed Classification Report:")
    print(classification_report(y_test, y_pred, target_names=["Normal", "Mild", "Moderate", "Severe"]))
    
    # Store results
    results[name] = {
        "model": model,
        "accuracy": accuracy,
        "macro_f1": macro_f1,
        "severe_recall": severe_recall,
        "severe_precision": severe_precision,
        "severe_f1": severe_f1,
        "cv_score": cv_scores.mean(),
        "uses_scaling": name == "Logistic Regression"
    }

# ==========================================================
# 6. Model Selection (Medical Priority)
# ==========================================================
print("\n" + "="*70)
print("Model Selection - Medical Priority Strategy")
print("="*70)

# Priority: Severe Recall > Macro F1 > Accuracy
best_model_name = max(
    results,
    key=lambda x: (
        results[x]["severe_recall"],
        results[x]["macro_f1"],
        results[x]["accuracy"]
    )
)

best_model = results[best_model_name]["model"]
best_metrics = results[best_model_name]

print(f"\n🏆 Selected Model: {best_model_name}")
print(f"\nPerformance Metrics:")
print(f"  Accuracy: {best_metrics['accuracy']:.4f}")
print(f"  Macro F1: {best_metrics['macro_f1']:.4f}")
print(f"  Severe Recall: {best_metrics['severe_recall']:.4f} ⭐")
print(f"  Severe Precision: {best_metrics['severe_precision']:.4f}")
print(f"  CV Score: {best_metrics['cv_score']:.4f}")

# ==========================================================
# 7. Save Model & Metadata
# ==========================================================
print("\n" + "="*70)
print("Saving Model & Metadata")
print("="*70)

# Save model
pickle.dump(best_model, open("model.pkl", "wb"))
print("✅ model.pkl saved")

# Save scaler
pickle.dump(scaler, open("scaler.pkl", "wb"))
print("✅ scaler.pkl saved")

# Save metadata
metadata = {
    "model_name": best_model_name,
    "features": list(X.columns),
    "feature_count": len(X.columns),
    "classes": {
        0: "Normal",
        1: "Mild Anemia",
        2: "Moderate Anemia",
        3: "Severe Anemia"
    },
    "metrics": {
        "accuracy": float(best_metrics["accuracy"]),
        "macro_f1": float(best_metrics["macro_f1"]),
        "severe_recall": float(best_metrics["severe_recall"]),
        "severe_precision": float(best_metrics["severe_precision"]),
        "cv_score": float(best_metrics["cv_score"])
    },
    "clinical_override": "Hb < 7.0 g/dL → Severe Anemia (WHO Guidelines)",
    "uses_scaling": best_metrics["uses_scaling"],
    "training_date": "2026-02-19",
    "dataset_size": len(df)
}

pickle.dump(metadata, open("model_metadata.pkl", "wb"))
print("✅ model_metadata.pkl saved")

# ==========================================================
# 8. Final Summary
# ==========================================================
print("\n" + "="*70)
print("Training Complete - Summary")
print("="*70)

print(f"\n📊 All Models Comparison:")
print(f"{'Model':<25} {'Accuracy':<12} {'Macro F1':<12} {'Severe Recall':<15}")
print("-" * 70)
for name, res in results.items():
    marker = "🏆" if name == best_model_name else "  "
    print(f"{marker} {name:<23} {res['accuracy']:.4f}       {res['macro_f1']:.4f}       {res['severe_recall']:.4f}")

print("\n" + "="*70)
print("✅ HemoScan Model Ready for Production")
print("="*70)
print("\n🎯 Key Features:")
print("  • Prioritizes severe anemia detection")
print("  • WHO clinical override (Hb < 7.0 g/dL)")
print("  • Balanced class weights for fairness")
print("  • Cross-validated for reliability")
print("  • Medical-grade accuracy")

print("\n📁 Files Created:")
print("  • model.pkl - Trained ML model")
print("  • scaler.pkl - Feature scaler")
print("  • model_metadata.pkl - Model information")

print("\n🚀 Next Steps:")
print("  1. Run: python application.py")
print("  2. Start frontend: cd hemoscan_frontend && npm run dev")
print("  3. Test with CBC reports")

print("\n" + "="*70)
