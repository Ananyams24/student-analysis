
try:
    from pydantic import BaseModel, Field, ConfigDict  # pyright: ignore[reportMissingImports]
except ImportError:
    # Pydantic v1 compatibility
    from pydantic import BaseModel, Field  # pyright: ignore[reportMissingImports]

    class ConfigDict(dict):
        pass


class StudentCreate(BaseModel):
    regno: str = Field(min_length=1)
    name: str = Field(min_length=1)
    branch: str = ""
    semester: int | None = Field(default=None, ge=1, le=8)

    subject1: float = Field(ge=0, le=100)
    subject2: float = Field(ge=0, le=100)
    subject3: float = Field(ge=0, le=100)
    subject4: float = Field(ge=0, le=100)
    subject5: float = Field(ge=0, le=100)


class StudentResponse(BaseModel):
    id: int
    regno: str
    name: str
    branch: str
    semester: int | None = None
    subject1: float
    subject2: float
    subject3: float
    subject4: float
    subject5: float
    total: float
    average: float
    percentage: float
    grade: str
    result: str

    model_config = ConfigDict(from_attributes=True)
