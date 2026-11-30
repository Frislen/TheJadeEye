from pathlib import Path
from datetime import datetime
import sqlite3

from auth import hash_password

DB_PATH = Path(__file__).parent / "jade_eye.db"


def get_db() -> sqlite3.Connection:
    """Подключение к БД с доступом к колонкам по имени и включёнными FK."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, name),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    comment TEXT,
    date TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);
"""


def init_db() -> None:
    conn = get_db()
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()


def seed_data() -> None:
    """Наполняет БД тестовыми данными, если она пустая."""
    conn = get_db()
    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
        conn.close()
        return

    now = datetime.utcnow().isoformat()

    # --- Пользователь 1: основной тестовый ---
    conn.execute(
        "INSERT INTO users (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)",
        ("test@jade.ru", hash_password("password123"), "Тестовый Пользователь", now),
    )
    user1_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    # --- Пользователь 2: для проверки изоляции данных ---
    conn.execute(
        "INSERT INTO users (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)",
        ("demo@jade.ru", hash_password("password123"), "Демо Пользователь", now),
    )
    user2_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    # --- Категории user1 ---
    cats1 = {}
    for name in ["Продукты", "Транспорт", "Развлечения", "Здоровье"]:
        conn.execute(
            "INSERT INTO categories (user_id, name, created_at) VALUES (?, ?, ?)",
            (user1_id, name, now),
        )
        cats1[name] = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    # --- Категории user2 ---
    cats2 = {}
    for name in ["Продукты", "Жильё"]:
        conn.execute(
            "INSERT INTO categories (user_id, name, created_at) VALUES (?, ?, ?)",
            (user2_id, name, now),
        )
        cats2[name] = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    # --- 18 осмысленных расходов user1 (больше обязательных 15) ---
    expenses1 = [
        ("Продукты",    1250.50, "Пятёрочка, недельная закупка",       "2026-11-01"),
        ("Продукты",     380.00, "Молочка и хлеб",                      "2026-11-03"),
        ("Продукты",    2140.30, "Ашан, закупка на две недели",         "2026-11-08"),
        ("Транспорт",     65.00, "Метро, поездка в центр",              "2026-11-02"),
        ("Транспорт",    350.00, "Такси до вокзала",                    "2026-11-05"),
        ("Транспорт",   1200.00, "Проездной на месяц",                  "2026-11-06"),
        ("Развлечения",  800.00, "Кино на выходных",                    "2026-11-04"),
        ("Развлечения", 1500.00, "Концерт любимой группы",              "2026-11-09"),
        ("Развлечения",  450.00, "Книга в Читай-городе",                "2026-11-12"),
        ("Здоровье",    2300.00, "Приём у стоматолога",                 "2026-11-07"),
        ("Здоровье",     580.00, "Витамины из аптеки",                  "2026-11-10"),
        ("Продукты",     165.00, "Кофе с собой",                        "2026-11-11"),
        ("Транспорт",    250.00, "Заправка, полбака",                   "2026-11-13"),
        ("Развлечения", 2200.00, "Подписка на онлайн-курс",             "2026-11-14"),
        ("Продукты",     720.40, "ВкусВилл, фрукты и овощи",            "2026-11-15"),
        ("Здоровье",    1500.00, "Массаж спины",                        "2026-11-16"),
        ("Транспорт",    180.00, "Каршеринг до работы",                 "2026-11-17"),
        ("Продукты",     890.00, "Магнит, продукты на ужин",            "2026-11-18"),
    ]
    for cat, amount, comment, date in expenses1:
        conn.execute(
            "INSERT INTO expenses (user_id, category_id, amount, comment, date) "
            "VALUES (?, ?, ?, ?, ?)",
            (user1_id, cats1[cat], amount, comment, date),
        )

    # --- 3 расхода user2 (чтобы проверить, что юзеры не видят чужого) ---
    expenses2 = [
        ("Продукты",   500.00, "Перекус",              "2026-11-04"),
        ("Жильё",    35000.00, "Аренда за ноябрь",     "2026-11-01"),
        ("Продукты",  1200.00, "Лента, закупка",       "2026-11-09"),
    ]
    for cat, amount, comment, date in expenses2:
        conn.execute(
            "INSERT INTO expenses (user_id, category_id, amount, comment, date) "
            "VALUES (?, ?, ?, ?, ?)",
            (user2_id, cats2[cat], amount, comment, date),
        )

    conn.commit()
    conn.close()
    print(f"База наполнена: {len(expenses1)} расходов у user1, {len(expenses2)} у user2")


if __name__ == "__main__":
    init_db()
    seed_data()
    print(f"Готово. Файл БД: {DB_PATH}")