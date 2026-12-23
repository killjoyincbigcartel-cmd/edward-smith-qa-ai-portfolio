import os
import re
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from dotenv import load_dotenv
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

db = SQLAlchemy()


def utc_now():
    return datetime.now(timezone.utc)


def database_url():
    url = os.environ.get("DATABASE_URL", "sqlite:///task_manager.db")
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return url


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False, unique=True, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    def public_dict(self):
        return {"id": self.id, "name": self.name, "email": self.email}


class Task(db.Model):
    __tablename__ = "tasks"

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False, default="")
    completed = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    def public_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "completed": self.completed,
            "created_at": iso_utc(self.created_at),
            "updated_at": iso_utc(self.updated_at),
        }


def iso_utc(value):
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def error_response(code, message, status):
    return jsonify({"code": code, "message": message}), status


def json_body():
    value = request.get_json(silent=True)
    return value if isinstance(value, dict) else {}


def auth_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        scheme, _, token = header.partition(" ")
        if scheme.lower() != "bearer" or not token.strip():
            return error_response("AUTH_REQUIRED", "A valid bearer token is required.", 401)

        try:
            payload = jwt.decode(
                token.strip(),
                current_app_secret(),
                algorithms=["HS256"],
            )
            user_id = int(payload["sub"])
        except (jwt.PyJWTError, KeyError, TypeError, ValueError):
            return error_response("INVALID_TOKEN", "Your session is invalid or has expired.", 401)

        user = db.session.get(User, user_id)
        if user is None:
            return error_response("INVALID_TOKEN", "Your session is invalid or has expired.", 401)

        g.current_user = user
        return view(*args, **kwargs)

    return wrapped


def current_app_secret():
    from flask import current_app
    return current_app.config["JWT_SECRET"]


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_mapping(
        SQLALCHEMY_DATABASE_URI=database_url(),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True, "pool_recycle": 300},
        JWT_SECRET=os.environ.get("JWT_SECRET") or (
            None if os.environ.get("RENDER") else "local-development-only-change-me"
        ),
        JWT_EXP_MINUTES=int(os.environ.get("JWT_EXP_MINUTES", "60")),
        CORS_ORIGINS=os.environ.get("CORS_ORIGINS", "http://localhost:5173"),
        APP_ENV=os.environ.get("APP_ENV", "development"),
    )

    if test_config:
        app.config.update(test_config)

    if app.config["APP_ENV"] == "production" and not app.config["JWT_SECRET"]:
        raise RuntimeError("JWT_SECRET must be set in production.")

    db.init_app(app)

    origins = app.config["CORS_ORIGINS"]
    if isinstance(origins, str):
        origins = [item.strip() for item in origins.split(",") if item.strip()]
    CORS(
        app,
        resources={r"/*": {"origins": origins}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    @app.get("/health")
    def health():
        try:
            db.session.execute(text("SELECT 1"))
        except Exception:
            db.session.rollback()
            return jsonify({"status": "unavailable"}), 503
        return jsonify({"status": "ok"}), 200

    @app.post("/auth/register")
    def register():
        data = json_body()
        name = data.get("name")
        email = data.get("email")
        password = data.get("password")

        if not isinstance(name, str) or not name.strip():
            return error_response("INVALID_INPUT", "Name is required.", 400)
        if len(name.strip()) > 120:
            return error_response("INVALID_INPUT", "Name must be 120 characters or fewer.", 400)
        if not isinstance(email, str) or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email.strip()):
            return error_response("INVALID_INPUT", "A valid email address is required.", 400)
        if not isinstance(password, str) or len(password) < 8:
            return error_response("INVALID_INPUT", "Password must be at least 8 characters.", 400)

        normalized_email = email.strip().lower()
        if User.query.filter_by(email=normalized_email).first():
            return error_response("EMAIL_ALREADY_EXISTS", "An account with this email already exists.", 409)

        user = User(
            name=name.strip(),
            email=normalized_email,
            password_hash=generate_password_hash(password),
        )
        db.session.add(user)
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            return error_response("EMAIL_ALREADY_EXISTS", "An account with this email already exists.", 409)

        return jsonify({"message": "Account created.", "user": user.public_dict()}), 201

    @app.post("/auth/login")
    def login():
        data = json_body()
        email = data.get("email")
        password = data.get("password")
        if not isinstance(email, str) or not isinstance(password, str):
            return error_response("INVALID_CREDENTIALS", "Email or password is incorrect.", 401)

        user = User.query.filter_by(email=email.strip().lower()).first()
        if user is None or not check_password_hash(user.password_hash, password):
            return error_response("INVALID_CREDENTIALS", "Email or password is incorrect.", 401)

        now = utc_now()
        token = jwt.encode(
            {
                "sub": str(user.id),
                "iat": now,
                "exp": now + timedelta(minutes=app.config["JWT_EXP_MINUTES"]),
            },
            app.config["JWT_SECRET"],
            algorithm="HS256",
        )
        return jsonify({"access_token": token, "user": user.public_dict()}), 200

    @app.get("/auth/me")
    @auth_required
    def profile():
        return jsonify({"user": g.current_user.public_dict()}), 200

    @app.get("/tasks")
    @auth_required
    def list_tasks():
        tasks = (
            Task.query.filter_by(owner_id=g.current_user.id)
            .order_by(Task.created_at.desc(), Task.id.desc())
            .all()
        )
        items = [task.public_dict() for task in tasks]
        return jsonify({"items": items, "page": 1, "pages": 1, "total": len(items)}), 200

    @app.post("/tasks")
    @auth_required
    def create_task():
        data = json_body()
        title = data.get("title")
        description = data.get("description", "")

        if not isinstance(title, str) or not title.strip():
            return error_response("INVALID_INPUT", "The title field is required.", 400)
        if len(title.strip()) > 200:
            return error_response("INVALID_INPUT", "Title must be 200 characters or fewer.", 400)
        if not isinstance(description, str):
            return error_response("INVALID_INPUT", "Description must be text.", 400)

        task = Task(
            owner_id=g.current_user.id,
            title=title.strip(),
            description=description.strip(),
        )
        db.session.add(task)
        db.session.commit()
        return jsonify({"task": task.public_dict()}), 201

    @app.get("/tasks/<int:task_id>")
    @auth_required
    def get_task(task_id):
        task = Task.query.filter_by(id=task_id, owner_id=g.current_user.id).first()
        if task is None:
            return error_response("NOT_FOUND", "Task not found.", 404)
        return jsonify({"task": task.public_dict()}), 200

    @app.put("/tasks/<int:task_id>")
    @auth_required
    def update_task(task_id):
        task = Task.query.filter_by(id=task_id, owner_id=g.current_user.id).first()
        if task is None:
            return error_response("NOT_FOUND", "Task not found.", 404)

        data = json_body()
        title = data.get("title", task.title)
        description = data.get("description", task.description)

        if not isinstance(title, str) or not title.strip():
            return error_response("INVALID_INPUT", "The title field is required.", 400)
        if len(title.strip()) > 200:
            return error_response("INVALID_INPUT", "Title must be 200 characters or fewer.", 400)
        if not isinstance(description, str):
            return error_response("INVALID_INPUT", "Description must be text.", 400)

        task.title = title.strip()
        task.description = description.strip()
        task.updated_at = utc_now()
        db.session.commit()
        return jsonify({"task": task.public_dict()}), 200

    @app.patch("/tasks/<int:task_id>")
    @auth_required
    def patch_task(task_id):
        task = Task.query.filter_by(id=task_id, owner_id=g.current_user.id).first()
        if task is None:
            return error_response("NOT_FOUND", "Task not found.", 404)

        data = json_body()
        completed = data.get("completed")
        if not isinstance(completed, bool):
            return error_response("INVALID_INPUT", "Completed must be true or false.", 400)

        task.completed = completed
        task.updated_at = utc_now()
        db.session.commit()
        return jsonify({"task": task.public_dict()}), 200

    @app.delete("/tasks/<int:task_id>")
    @auth_required
    def delete_task(task_id):
        task = Task.query.filter_by(id=task_id, owner_id=g.current_user.id).first()
        if task is None:
            return error_response("NOT_FOUND", "Task not found.", 404)
        db.session.delete(task)
        db.session.commit()
        return "", 204

    @app.errorhandler(404)
    def handle_not_found(_error):
        return error_response("NOT_FOUND", "The requested resource was not found.", 404)

    @app.errorhandler(405)
    def handle_method_not_allowed(_error):
        return error_response("METHOD_NOT_ALLOWED", "This method is not allowed for the requested resource.", 405)

    with app.app_context():
        db.create_all()

    return app
