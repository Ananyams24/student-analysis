
import pandas as pd
from app.database import SessionLocal
from app.models import Student

DATA_FILE = "CIMS_1000_Student_Performance.csv"


def restore_branches():
    df = pd.read_csv(DATA_FILE)

    # Normalize column names
    df.columns = df.columns.str.strip().str.upper()

    required = {"REGNO", "BRANCH"}

    if not required.issubset(df.columns):
        raise ValueError(
            f"CSV must contain REGNO and BRANCH. Found: {list(df.columns)}"
        )

    df = df[["REGNO", "BRANCH"]].copy()

    df["REGNO"] = df["REGNO"].astype(str).str.strip()
    df["BRANCH"] = df["BRANCH"].fillna("").astype(str).str.strip()

    if df["REGNO"].duplicated().any():
        raise ValueError("Duplicate registration numbers found in CSV.")

    session = SessionLocal()

    try:
        updated = 0
        not_found = []

        for _, row in df.iterrows():
            student = (
                session.query(Student)
                .filter(Student.regno == row["REGNO"])
                .first()
            )

            if student:
                student.branch = row["BRANCH"] or "Unassigned"
                updated += 1
            else:
                not_found.append(row["REGNO"])

        session.commit()

        print("\nBranch restoration completed!")
        print("Updated records:", updated)
        print("Not found:", len(not_found))

        if not_found:
            print("Missing registration numbers:", not_found[:20])

    except Exception:
        session.rollback()
        raise

    finally:
        session.close()


if __name__ == "__main__":
    restore_branches()
