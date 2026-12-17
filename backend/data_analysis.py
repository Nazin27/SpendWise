import pandas as pd

df = pd.read_csv("dataset/fraud.csv")

print("First five transactions:")
print(df.head())

print("\nDataset shape:")
print(df.shape)

print("\nColumn names:")
print(df.columns.tolist())

print("\nMissing values:")
print(df.isnull().sum())

if "isFraud" in df.columns:
    print("\nFraud distribution:")
    print(df["isFraud"].value_counts())
