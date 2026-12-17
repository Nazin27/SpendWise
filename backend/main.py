from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Literal
from pathlib import Path

import pandas as pd
import joblib

# Create FastAPI application
app = FastAPI(title="SpendWise Fraud Detection API", version="1.0")

# Allow frontend to access backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# Load trained ML model
BASE_DIR = Path(__file__).resolve().parent

saved_model = joblib.load(BASE_DIR / "improved_fraud_model.pkl")

model = saved_model["model"]
threshold = saved_model["threshold"]
features = saved_model["features"]


# Define transaction input
class Transaction(BaseModel):
    type: Literal["TRANSFER", "PAYMENT", "CASH_OUT", "CASH_IN", "DEBIT"]
    amount: float = Field(gt=0)
    oldbalanceOrg: float = Field(ge=0)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "SpendWise API is running",
        "model": "Random Forest",
        "status": "Active",
    }


# Fraud prediction endpoint
@app.post("/predict")
def predict(transaction: Transaction):

    balance_ratio = transaction.amount / (transaction.oldbalanceOrg + 1)

    data = pd.DataFrame(
        [
            {
                "type": transaction.type,
                "amount": transaction.amount,
                "oldbalanceOrg": transaction.oldbalanceOrg,
                "balance_ratio": balance_ratio,
            }
        ]
    )

    data = data[features]

    score = float(model.predict_proba(data)[0][1])

    prediction = int(score >= threshold)

    if prediction == 1:
        status = "Suspicious transaction"
        recommendation = (
            "Verify the recipient and payment " "request before proceeding."
        )
    else:
        status = "No fraud flagged"
        recommendation = (
            "Independently verify payment details. "
            "A low score does not guarantee safety."
        )

    return {
        "prediction": prediction,
        "status": status,
        "model_score": round(score * 100, 2),
        "threshold": round(threshold * 100, 2),
        "recommendation": recommendation,
        "model": "Random Forest",
        "prototype": True,
    }
