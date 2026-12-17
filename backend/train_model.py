import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline

from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
    classification_report,
)

# 1. Load dataset
print("Loading dataset...")

df = pd.read_csv("dataset/fraud.csv", usecols=["type", "amount", "isFraud"])

# 2. Data cleaning
df = df.dropna()

# 3. Feature selection
X = df[["type", "amount"]]
y = df["isFraud"]

# 4. Split dataset
X_train, X_temp, y_train, y_temp = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

X_val, X_test, y_val, y_test = train_test_split(
    X_temp, y_temp, test_size=0.5, random_state=42, stratify=y_temp
)

# 5. Reduce training size for laptop
train = X_train.copy()
train["isFraud"] = y_train

fraud = train[train["isFraud"] == 1]
normal = train[train["isFraud"] == 0]

normal = normal.sample(n=min(100000, len(normal)), random_state=42)

train = pd.concat([fraud, normal])
train = train.sample(frac=1, random_state=42)

X_train = train[["type", "amount"]]
y_train = train["isFraud"]

print("Training records:", len(X_train))

# 6. Data preprocessing
preprocessor = ColumnTransformer(
    [
        ("category", OneHotEncoder(handle_unknown="ignore"), ["type"]),
        ("numeric", StandardScaler(), ["amount"]),
    ]
)

# 7. Define ML algorithms
models = {
    "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced"),
    "Decision Tree": DecisionTreeClassifier(
        max_depth=10, class_weight="balanced", random_state=42
    ),
    "Random Forest": RandomForestClassifier(
        n_estimators=50,
        max_depth=12,
        class_weight="balanced",
        random_state=42,
        n_jobs=2,
    ),
}

# 8. Train and compare models
results = []
best_model = None
best_score = -1
best_name = ""

for name, classifier in models.items():

    print("\nTraining:", name)

    model = Pipeline([("preprocessing", preprocessor), ("classifier", classifier)])

    model.fit(X_train, y_train)

    predictions = model.predict(X_val)
    scores = model.predict_proba(X_val)[:, 1]

    ap = average_precision_score(y_val, scores)

    results.append(
        {
            "Model": name,
            "Accuracy": accuracy_score(y_val, predictions),
            "Precision": precision_score(y_val, predictions, zero_division=0),
            "Recall": recall_score(y_val, predictions, zero_division=0),
            "F1 Score": f1_score(y_val, predictions, zero_division=0),
            "Average Precision": ap,
        }
    )

    if ap > best_score:
        best_score = ap
        best_model = model
        best_name = name

# 9. Display comparison
results_df = pd.DataFrame(results)

print("\nMODEL COMPARISON:")
print(results_df.to_string(index=False))

results_df.to_csv("model_comparison.csv", index=False)

# 10. Evaluate selected model
test_predictions = best_model.predict(X_test)

print("\nBEST MODEL:", best_name)

print("\nCLASSIFICATION REPORT:")
print(classification_report(y_test, test_predictions, zero_division=0))

print("\nCONFUSION MATRIX:")
print(confusion_matrix(y_test, test_predictions))

# 11. Save best model
joblib.dump(best_model, "fraud_model.pkl")

print("\nModel saved successfully!")
