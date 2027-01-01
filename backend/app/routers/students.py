from fastapi import APIRouter, Depends , HTTPException # type: ignore[import-not-found]


from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Student
from app.schemas import StudentCreate, StudentResponse
from app.analytics import calculate_performance

router = APIRouter(prefix="/api/students", tags=["Students"])


@router.post("/", response_model=StudentResponse)
def create_student(data: StudentCreate, db: Session = Depends(get_db)):

    if db.query(Student).filter(Student.regno == data.regno).first():
        raise HTTPException(409, "Registration number already exists")

    performance = calculate_performance(data)

    student = Student(
        **data.model_dump(),
        **performance
    )

    db.add(student)
    db.commit()
    db.refresh(student)

    return student


@router.get("/", response_model=list[StudentResponse])
def get_students(db: Session = Depends(get_db)):
    return db.query(Student).order_by(Student.id.desc()).all()


@router.get("/{student_id}", response_model=StudentResponse)
def get_student(student_id: int, db: Session = Depends(get_db)):

    student = db.query(Student).filter(
        Student.id == student_id
    ).first()

    if not student:
        raise HTTPException(404, "Student not found")

    return student


@router.put("/{student_id}", response_model=StudentResponse)
def update_student(
    student_id: int,
    data: StudentCreate,
    db: Session = Depends(get_db)
):

    student = db.query(Student).filter(
        Student.id == student_id
    ).first()

    if not student:
        raise HTTPException(404, "Student not found")

    duplicate = db.query(Student).filter(
        Student.regno == data.regno,
        Student.id != student_id
    ).first()

    if duplicate:
        raise HTTPException(409, "Registration number already exists")

    for key, value in data.model_dump().items():
        setattr(student, key, value)

    for key, value in calculate_performance(data).items():
        setattr(student, key, value)

    db.commit()
    db.refresh(student)

    return student


@router.delete("/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db)):

    student = db.query(Student).filter(
        Student.id == student_id
    ).first()

    if not student:
        raise HTTPException(404, "Student not found")

    db.delete(student)
    db.commit()

    return {"message": "Student deleted successfully"}
