from datetime import datetime
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field, field_validator

from auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_token,
)
from database import get_db, init_db, seed_data

# Инициализация БД и наполнение при старте приложения
init_db()
seed_data()

app = FastAPI(title="The Jade Eye API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== Pydantic-схемы =====

class RegisterIn(BaseModel):
    email: EmailStr
    name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=6, max_length=128)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)

class ExpenseIn(BaseModel):
    category_id: int
    amount: float = Field(gt=0, le=10_000_000)
    comment: Optional[str] = Field(default=None, max_length=500)
    date: Optional[str] = None

    @field_validator("amount")
    @classmethod
    def check_two_decimals(cls, v: float) -> float:
        if round(v, 2) != v:
            raise ValueError("Допускается не более двух знаков после точки")
        return v

# ===== Аутентификация =====

bearer_scheme = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    if not credentials:
        raise HTTPException(status_code=401, detail="Требуется авторизация")
    user_id = decode_token(credentials.credentials)
    if not user_id:
        raise HTTPException(status_code=401, detail="Неверный или просроченный токен")

    conn = get_db()
    user = conn.execute(
        "SELECT id, email, name FROM users WHERE id = ?", (user_id,)
    ).fetchone()
    conn.close()
    if not user:
        raise HTTPException(status_code=401, detail="Пользователь не найден")
    return dict(user)

# ===== Учётные записи =====

@app.post("/api/register", status_code=201)
def register(data: RegisterIn):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM users WHERE email = ?", (data.email,)
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=400, detail="Пользователь с таким email уже существует")

    now = datetime.utcnow().isoformat()
    conn.execute(
        "INSERT INTO users (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)",
        (data.email, hash_password(data.password), data.name, now),
    )
    user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.commit()
    conn.close()

    token = create_access_token(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user_id, "email": data.email, "name": data.name},
    }

@app.post("/api/login")
def login(data: LoginIn):
    conn = get_db()
    user = conn.execute(
        "SELECT id, email, name, password_hash FROM users WHERE email = ?",
        (data.email,),
    ).fetchone()
    conn.close()

    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    token = create_access_token(user["id"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user["id"], "email": user["email"], "name": user["name"]},
    }

@app.get("/api/me")
def me(user: dict = Depends(get_current_user)):
    return user

# ===== Категории =====

@app.get("/api/categories")
def list_categories(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, created_at FROM categories WHERE user_id = ? ORDER BY name",
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/api/categories/{cat_id}")
def get_category(cat_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    row = conn.execute(
        "SELECT id, name, created_at FROM categories WHERE id = ? AND user_id = ?",
        (cat_id, user["id"]),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Категория не найдена")
    return dict(row)

@app.post("/api/categories", status_code=201)
def create_category(data: CategoryIn, user: dict = Depends(get_current_user)):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?)",
        (user["id"], data.name),
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=400, detail="Такая категория уже существует")

    now = datetime.utcnow().isoformat()
    conn.execute(
        "INSERT INTO categories (user_id, name, created_at) VALUES (?, ?, ?)",
        (user["id"], data.name, now),
    )
    cat_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.commit()
    conn.close()
    return {"id": cat_id, "name": data.name, "created_at": now}

@app.put("/api/categories/{cat_id}")
def update_category(cat_id: int, data: CategoryIn, user: dict = Depends(get_current_user)):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM categories WHERE id = ? AND user_id = ?", (cat_id, user["id"])
    ).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Категория не найдена")
    
    conn.execute(
        "UPDATE categories SET name = ? WHERE id = ?", (data.name, cat_id)
    )
    conn.commit()
    conn.close()
    return {"id": cat_id, "name": data.name}

@app.delete("/api/categories/{cat_id}", status_code=204)
def delete_category(cat_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM categories WHERE id = ? AND user_id = ?",
        (cat_id, user["id"]),
    ).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Категория не найдена")
    conn.execute("DELETE FROM categories WHERE id = ?", (cat_id,))
    conn.commit()
    conn.close()
    return None

# ===== Расходы =====

@app.get("/api/expenses")
def list_expenses(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        """
        SELECT e.id, e.amount, e.comment, e.date, e.category_id,
               c.name AS category_name
        FROM expenses e
        JOIN categories c ON c.id = e.category_id
        WHERE e.user_id = ?
        ORDER BY e.date DESC, e.id DESC
        """,
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/api/expenses/{exp_id}")
def get_expense(exp_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    row = conn.execute(
        """
        SELECT e.id, e.amount, e.comment, e.date, e.category_id,
               c.name AS category_name
        FROM expenses e
        JOIN categories c ON c.id = e.category_id
        WHERE e.id = ? AND e.user_id = ?
        """,
        (exp_id, user["id"]),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Расход не найден")
    return dict(row)

@app.post("/api/expenses", status_code=201)
def create_expense(data: ExpenseIn, user: dict = Depends(get_current_user)):
    conn = get_db()
    cat = conn.execute(
        "SELECT id FROM categories WHERE id = ? AND user_id = ?",
        (data.category_id, user["id"]),
    ).fetchone()
    if not cat:
        conn.close()
        raise HTTPException(status_code=400, detail="Категория не найдена или не ваша")

    expense_date = data.date or datetime.utcnow().date().isoformat()
    conn.execute(
        "INSERT INTO expenses (user_id, category_id, amount, comment, date) "
        "VALUES (?, ?, ?, ?, ?)",
        (user["id"], data.category_id, data.amount, data.comment, expense_date),
    )
    exp_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.commit()
    conn.close()
    return {
        "id": exp_id,
        "category_id": data.category_id,
        "amount": data.amount,
        "comment": data.comment,
        "date": expense_date,
    }

@app.put("/api/expenses/{exp_id}")
def update_expense(exp_id: int, data: ExpenseIn, user: dict = Depends(get_current_user)):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM expenses WHERE id = ? AND user_id = ?", (exp_id, user["id"])
    ).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Расход не найден")
    
    cat = conn.execute(
        "SELECT id FROM categories WHERE id = ? AND user_id = ?", (data.category_id, user["id"])
    ).fetchone()
    if not cat:
        conn.close()
        raise HTTPException(status_code=400, detail="Категория не найдена")

    expense_date = data.date or datetime.utcnow().date().isoformat()
    conn.execute(
        "UPDATE expenses SET category_id = ?, amount = ?, comment = ?, date = ? WHERE id = ?",
        (data.category_id, data.amount, data.comment, expense_date, exp_id),
    )
    conn.commit()
    conn.close()
    return {"id": exp_id, "category_id": data.category_id, "amount": data.amount, "comment": data.comment, "date": expense_date}

@app.delete("/api/expenses/{exp_id}", status_code=204)
def delete_expense(exp_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM expenses WHERE id = ? AND user_id = ?",
        (exp_id, user["id"]),
    ).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Расход не найден")
    conn.execute("DELETE FROM expenses WHERE id = ?", (exp_id,))
    conn.commit()
    conn.close()
    return None