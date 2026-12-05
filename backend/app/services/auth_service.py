import uuid

from sqlalchemy.orm import Session

from app.core.security import (
    create_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repo import UserRepository


class AuthError(Exception):
    pass


class EmailAlreadyUsed(AuthError):
    pass


class InvalidCredentials(AuthError):
    pass


class AuthService:
    def __init__(self, db: Session):
        self.users = UserRepository(db)

    def register(self, email: str, password: str) -> User:
        if self.users.get_by_email(email):
            raise EmailAlreadyUsed
        return self.users.create(email, hash_password(password))

    def authenticate(self, email: str, password: str) -> User:
        user = self.users.get_by_email(email)
        if not user or not user.is_active or not verify_password(password, user.password_hash):
            raise InvalidCredentials
        return user

    def user_from_refresh(self, refresh_token: str) -> User:
        user_id = decode_token(refresh_token, "refresh")
        user = self.users.get_by_id(user_id) if user_id else None
        if not user or not user.is_active:
            raise InvalidCredentials
        return user

    @staticmethod
    def tokens_for(user_id: uuid.UUID) -> tuple[str, str]:
        return create_token(user_id, "access"), create_token(user_id, "refresh")
