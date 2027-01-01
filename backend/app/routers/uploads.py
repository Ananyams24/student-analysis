
import io
import pandas as pd

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Student
from app.analytics import calculate_performance


router = APIRouter(
    prefix="/api/uploads",
    tags=["Dataset Upload"]
)


REQUIRED_COLUMNS = [
    "REGNO",
    "NAME",
    "SUBJECT1",
    "SUBJECT2",
    "SUBJECT3",
    "SUBJECT4",
    "SUBJECT5"
]

OPTIONAL_COLUMNS = [
    "BRANCH",
    "SEMESTER"
]


@router.post("/csv")
@router.post("/excel")
async def upload_dataset(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    filename = (file.filename or "").lower()

    try:
        # 1. Read uploaded file
        content = await file.read()

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty"
            )

        if filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))

        elif filename.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))

        else:
            raise HTTPException(
                status_code=400,
                detail="Please upload a CSV or Excel file"
            )

        # 2. Normalize column names
        df.columns = (
            df.columns.astype(str)
            .str.strip()
            .str.upper()
        )

        # 3. Check required columns
        missing = set(REQUIRED_COLUMNS) - set(df.columns)

        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Missing columns: {sorted(missing)}"
            )

        # Preserve optional columns instead of discarding them
        available_columns = REQUIRED_COLUMNS + [
            col for col in OPTIONAL_COLUMNS
            if col in df.columns
        ]

        df = df[available_columns].copy()

        # 4. Clean student details
        df["REGNO"] = df["REGNO"].astype("string").str.strip()
        df["NAME"] = df["NAME"].astype("string").str.strip()

        if df[["REGNO", "NAME"]].isna().any().any():
            raise HTTPException(
                status_code=400,
                detail="Student registration number and name cannot be empty"
            )

        if df["REGNO"].eq("").any() or df["NAME"].eq("").any():
            raise HTTPException(
                status_code=400,
                detail="Student registration number and name cannot be blank"
            )

        # 5. Clean branch
        if "BRANCH" in df.columns:
            df["BRANCH"] = (
                df["BRANCH"]
                .fillna("Unassigned")
                .astype(str)
                .str.strip()
            )

            df.loc[df["BRANCH"] == "", "BRANCH"] = "Unassigned"

        else:
            df["BRANCH"] = "Unassigned"

        # 6. Clean optional semester values when the column is supplied.
        if "SEMESTER" in df.columns:
            df["SEMESTER"] = pd.to_numeric(df["SEMESTER"], errors="coerce")
            invalid_semesters = df["SEMESTER"].notna() & ~df["SEMESTER"].between(1, 8)
            if invalid_semesters.any():
                raise HTTPException(
                    status_code=400,
                    detail="Semester values must be between 1 and 8"
                )
        else:
            df["SEMESTER"] = None

        # 7. Check duplicate registration numbers in uploaded file
        if df["REGNO"].duplicated().any():
            duplicates = df.loc[
                df["REGNO"].duplicated(keep=False),
                "REGNO"
            ].tolist()

            raise HTTPException(
                status_code=400,
                detail=f"Duplicate registration numbers found: {duplicates}"
            )

        # 8. Validate subject marks
        mark_columns = REQUIRED_COLUMNS[2:]

        for col in mark_columns:
            df[col] = pd.to_numeric(
                df[col],
                errors="coerce"
            )

        if df[mark_columns].isna().any().any():
            raise HTTPException(
                status_code=400,
                detail="Invalid or missing subject marks found"
            )

        if (
            (df[mark_columns] < 0) |
            (df[mark_columns] > 100)
        ).any().any():

            raise HTTPException(
                status_code=400,
                detail="Subject marks must be between 0 and 100"
            )

        # 9. Check existing registration numbers in database
        registration_numbers = df["REGNO"].tolist()

        existing = {
            row[0]
            for row in db.query(Student.regno)
            .filter(Student.regno.in_(registration_numbers))
            .all()
        }

        if existing:
            raise HTTPException(
                status_code=409,
                detail=(
                    "These registration numbers already exist: "
                    f"{sorted(existing)}"
                )
            )

        # 10. Prepare student records
        records = []

        for _, row in df.iterrows():

            student_data = {
                "regno": str(row["REGNO"]),
                "name": str(row["NAME"]),
                "branch": str(row["BRANCH"]),
                "semester": int(row["SEMESTER"]) if pd.notna(row["SEMESTER"]) else None,

                "subject1": float(row["SUBJECT1"]),
                "subject2": float(row["SUBJECT2"]),
                "subject3": float(row["SUBJECT3"]),
                "subject4": float(row["SUBJECT4"]),
                "subject5": float(row["SUBJECT5"])
            }

            # Calculate total, average, percentage, grade and result
            performance = calculate_performance(student_data)

            student = Student(
                **student_data,
                **performance
            )

            records.append(student)

        # 11. Save all records
        db.add_all(records)
        db.commit()

        return {
            "success": True,
            "message": "Dataset uploaded successfully",
            "total_imported": len(records),
            "branches_detected": int(df["BRANCH"].nunique()),
            "branch_names": sorted(df["BRANCH"].unique().tolist())
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=f"Upload failed: {str(e)}"
        )

    finally:
        await file.close()
