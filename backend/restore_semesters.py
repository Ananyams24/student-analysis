from pathlib import Path
import pandas as pd
from sqlalchemy import inspect, text
from app.database import SessionLocal, engine
from app.models import Student

DATA_FILE = Path(__file__).with_name("CIMS_1000_Student_Performance.csv")

def restore_semesters():
    # Add the new column safely if this script is run before the API startup.
    with engine.begin() as connection:
        columns = {column["name"] for column in inspect(connection).get_columns("students")}
        if "semester" not in columns:
            connection.execute(text("ALTER TABLE students ADD COLUMN semester INTEGER"))

    if not DATA_FILE.exists():
        raise FileNotFoundError(f"Dataset not found: {DATA_FILE}")

    df = pd.read_csv(DATA_FILE)
    df.columns = df.columns.astype(str).str.strip().str.upper()
    required = {"REGNO", "SEMESTER"}
    if not required.issubset(df.columns):
        raise ValueError(f"CSV must contain {sorted(required)}")

    df = df[["REGNO", "SEMESTER"]].copy()
    df["REGNO"] = df["REGNO"].astype(str).str.strip()
    df["SEMESTER"] = pd.to_numeric(df["SEMESTER"], errors="coerce")
    if df["REGNO"].duplicated().any():
        raise ValueError("Duplicate registration numbers found in CSV")
    if df["SEMESTER"].isna().any() or not df["SEMESTER"].between(1, 8).all():
        raise ValueError("Semester values must be between 1 and 8")

    db = SessionLocal()
    try:
        updated, not_found = 0, []
        for row in df.itertuples(index=False):
            student = db.query(Student).filter(Student.regno == row.REGNO).first()
            if student:
                student.semester = int(row.SEMESTER)
                updated += 1
            else:
                not_found.append(row.REGNO)
        db.commit()
        print("Semester restoration completed!")
        print("Updated records:", updated)
        print("Not found:", len(not_found))
        if not_found:
            print("Missing registration numbers:", not_found[:20])
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    restore_semesters()
