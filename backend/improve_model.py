import pandas as pd
import numpy as np
import joblib

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    precision_recall_curve,
    average_precision_score,
)

# 1. Load dataset
print("Loading dataset...")

df = pd.read_csv(
    "dataset/fraud.csv", usecols=["type", "amount", "oldbalanceOrg", "isFraud"]
)

df = df.dropna()

# 2. Feature engineering
df["balance_ratio"] = df["amount"] / (df["oldbalanceOrg"] + 1)

features = ["type", "amount", "oldbalanceOrg", "balance_ratio"]

X = df[features]
y = df["isFraud"]

# 3. Split dataset
X_train, X_temp, y_train, y_temp = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

X_val, X_test, y_val, y_test = train_test_split(
    X_temp, y_temp, test_size=0.5, random_state=42, stratify=y_temp
)

# 4. Prepare training sample
train = X_train.copy()
train["isFraud"] = y_train

fraud = train[train["isFraud"] == 1]
normal = train[train["isFraud"] == 0]

normal = normal.sample(n=min(150000, len(normal)), random_state=42)

train = pd.concat([fraud, normal])

X_train = train[features]
y_train = train["isFraud"]

print("Training records:", len(X_train))

# 5. Preprocessing
preprocessor = ColumnTransformer(
    [("category", OneHotEncoder(handle_unknown="ignore"), ["type"])],
    remainder="passthrough",
)

# 6. Create improved Random Forest
model = Pipeline(
    [
        ("preprocessing", preprocessor),
        (
            "classifier",
            RandomForestClassifier(
                n_estimators=100,
                max_depth=18,
                min_samples_leaf=5,
                class_weight="balanced",
                random_state=42,
                n_jobs=2,
            ),
        ),
    ]
)

# 7. Train model
print("\nTraining improved Random Forest...")

model.fit(X_train, y_train)

# 8. Optimise threshold using validation data
print("\nOptimising decision threshold...")

val_scores = model.predict_proba(X_val)[:, 1]

precision, recall, thresholds = precision_recall_curve(y_val, val_scores)

f1_scores = 2 * precision[:-1] * recall[:-1] / (precision[:-1] + recall[:-1] + 1e-10)

best_index = np.argmax(f1_scores)
best_threshold = thresholds[best_index]

print("Best threshold:", best_threshold)
print("Validation F1:", f1_scores[best_index])

# 9. Evaluate on unseen testing data
test_scores = model.predict_proba(X_test)[:, 1]

predictions = (test_scores >= best_threshold).astype(int)

print("\nIMPROVED MODEL RESULTS:")

print(classification_report(y_test, predictions, zero_division=0))

print("\nCONFUSION MATRIX:")
print(confusion_matrix(y_test, predictions))

print("\nAVERAGE PRECISION:")
print(average_precision_score(y_test, test_scores))

# 10. Save model and threshold
joblib.dump(
    {"model": model, "threshold": float(best_threshold), "features": features},
    "improved_fraud_model.pkl",
)

print("\nImproved model saved successfully!")
