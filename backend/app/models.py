
from sqlalchemy import Column, Integer, String, Float
from app.database import Base


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    regno = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    branch = Column(String, nullable=True)
    semester = Column(Integer, nullable=True, index=True)

    subject1 = Column(Float, default=0)
    subject2 = Column(Float, default=0)
    subject3 = Column(Float, default=0)
    subject4 = Column(Float, default=0)
    subject5 = Column(Float, default=0)

    total = Column(Float, default=0)
    average = Column(Float, default=0)
    percentage = Column(Float, default=0)
    grade = Column(String, default="N/A")
    result = Column(String, default="N/A")
