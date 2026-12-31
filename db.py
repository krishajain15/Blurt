import json
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

DB = Path(__file__).with_name("blurt.db")
router = APIRouter(prefix="/api/findings")

Type = Literal["API key", "Password", "Card number", "Email", "Phone number",
               "Unreleased project", "Secret", "Company secret", "Client", "Date"]


class Finding(BaseModel):
    model_config = ConfigDict(extra="forbid")  # rejects anything extra, such as prompt text
    team: Literal["Engineering", "Sales", "Support", "Marketing"]
    tool: Literal["Company Assistant", "ChatGPT", "Gemini", "Claude"]
    types: list[Type]
    level: Literal["Critical", "Medium", "Low"]
    action: Literal["Sent anyway", "Hushed", "Hushed, then sent", "Partly hushed, then sent"]
    why: Literal["Not said", "Better at code", "Better at writing", "Faster", "Approved tool can’t do it"]
    move: str = Field(max_length=80)


class Status(BaseModel):
    status: Literal["Open", "In progress", "Resolved"]


def run(sql, args=()):
    with closing(sqlite3.connect(DB)) as con, con:
        con.execute("CREATE TABLE IF NOT EXISTS findings (id INTEGER PRIMARY KEY, data TEXT)")
        cursor = con.execute(sql, args)
        return cursor.fetchall(), cursor.lastrowid


@router.get("")
def read_all():
    rows, _ = run("SELECT id, data FROM findings ORDER BY id")
    return [{"id": i, **json.loads(data)} for i, data in rows]


@router.post("")
def create(finding: Finding):
    data = {**finding.model_dump(), "status": "Open",
            "time": datetime.now().strftime("%d %b, %H:%M")}
    _, new_id = run("INSERT INTO findings (data) VALUES (?)", (json.dumps(data),))
    return {"id": new_id, **data}


@router.patch("/{finding_id}")
def set_status(finding_id: int, change: Status):
    rows, _ = run("SELECT data FROM findings WHERE id = ?", (finding_id,))
    if not rows:
        raise HTTPException(404, "No such finding")
    data = {**json.loads(rows[0][0]), "status": change.status}
    run("UPDATE findings SET data = ? WHERE id = ?", (json.dumps(data), finding_id))
    return {"id": finding_id, **data}


class Word(BaseModel):
    word: str = Field(min_length=3, max_length=40)


def words(sql, args=()):
    run("CREATE TABLE IF NOT EXISTS words (word TEXT PRIMARY KEY)")
    return run(sql, args)[0]


@router.get("/rules")
def read_words():
    return [row[0] for row in words("SELECT word FROM words")]


@router.post("/rules")
def add_word(item: Word):
    words("INSERT OR IGNORE INTO words VALUES (?)", (item.word.strip(),))
    return {"ok": True}
