
def calculate_performance(data):
    """
    Calculate student marks, percentage, grade and result.
    Supports Pydantic objects and dictionaries.
    """

    def get_value(key):
        if isinstance(data, dict):
            return float(data[key])
        return float(getattr(data, key))

    marks = [
        get_value("subject1"),
        get_value("subject2"),
        get_value("subject3"),
        get_value("subject4"),
        get_value("subject5")
    ]

    if any(mark < 0 or mark > 100 for mark in marks):
        raise ValueError("Marks must be between 0 and 100")

    total = sum(marks)
    average = total / 5
    percentage = (total / 500) * 100

    # Pass condition
    if min(marks) < 35:
        result = "Fail"
        grade = "F"

    else:
        result = "Pass"

        if percentage >= 90:
            grade = "A+"
        elif percentage >= 80:
            grade = "A"
        elif percentage >= 70:
            grade = "B"
        elif percentage >= 60:
            grade = "C"
        elif percentage >= 50:
            grade = "D"
        else:
            grade = "E"

    return {
        "total": round(total, 2),
        "average": round(average, 2),
        "percentage": round(percentage, 2),
        "grade": grade,
        "result": result
    }
