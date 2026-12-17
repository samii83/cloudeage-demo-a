import ast


def validate_python(code: str) -> dict[str, str | bool]:
    try:
        ast.parse(code)
    except SyntaxError as exc:
        location = f"line {exc.lineno}, column {exc.offset}" if exc.lineno else "unknown location"
        return {
            "valid": False,
            "message": f"Syntax error at {location}: {exc.msg}",
        }
    return {
        "valid": True,
        "message": "Python syntax is valid. Generated code was not executed.",
    }
