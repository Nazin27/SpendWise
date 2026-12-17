
export type TransactionType =
    | "TRANSFER"
    | "PAYMENT"
    | "CASH_OUT"
    | "CASH_IN"
    | "DEBIT";

export interface FraudResult {
    prediction: number;
    status: string;
    model_score: number;
    threshold: number;
    recommendation: string;
    model: string;
    prototype: boolean;
}

export async function predictFraud(
    type: TransactionType,
    amount: number,
    balance: number
): Promise<FraudResult> {

    const response = await fetch(
        "http://127.0.0.1:8000/predict",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                type: type,
                amount: amount,
                oldbalanceOrg: balance
            })
        }
    );

    if (!response.ok) {
        throw new Error(
            "Unable to analyse the transaction"
        );
    }

    return await response.json();
}
