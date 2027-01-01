
from fastapi import APIRouter, Depends  # type: ignore[import-not-found]
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models import Student

router = APIRouter(prefix="/api", tags=["Dashboard"])


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):

    students = db.query(Student).all()

    if not students:
        return {
            "total_students": 0,
            "average_performance": 0,
            "highest_percentage": 0,
            "lowest_percentage": 0,
            "pass_count": 0,
            "fail_count": 0,
            "pass_percentage": 0,
            "grade_distribution": {},
            "top_students": []
        }

    percentages = [s.percentage for s in students]
    passed = [s for s in students if s.result == "Pass"]
    failed = [s for s in students if s.result == "Fail"]

    grade_distribution = {}

    for s in students:
        grade_distribution[s.grade] = (
            grade_distribution.get(s.grade, 0) + 1
        )

    top_students = sorted(
        students,
        key=lambda s: s.percentage,
        reverse=True
    )[:10]

    return {
        "total_students": len(students),
        "average_performance": round(
            sum(percentages) / len(percentages), 2
        ),
        "highest_percentage": max(percentages),
        "lowest_percentage": min(percentages),
        "pass_count": len(passed),
        "fail_count": len(failed),
        "pass_percentage": round(
            len(passed) / len(students) * 100, 2
        ),
        "grade_distribution": grade_distribution,
        "top_students": [
            {
                "name": s.name,
                "regno": s.regno,
                "percentage": s.percentage,
                "grade": s.grade
            }
            for s in top_students
        ]
    }


@router.get("/analytics/branches")
def branch_analytics(db: Session = Depends(get_db)):

    rows = db.query(
        Student.branch,
        func.count(Student.id),
        func.avg(Student.percentage)
    ).group_by(Student.branch).all()

    return [
        {
            "branch": branch or "Unspecified",
            "students": count,
            "average_percentage": round(avg or 0, 2)
        }
        for branch, count, avg in rows
    ]
