class DomainException(Exception):
    """Базовое исключение доменного слоя."""

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
