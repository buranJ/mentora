"""Ported from upstream 11fb72f9d / 447c74dbd: SQL runs may mount only a code
block's uploaded database, never another file under the course."""

import pytest
from fastapi import HTTPException

from src.routers.code_execution import (
    _SQLITE_HEADER,
    _require_playground_db_path,
    _wrap_sql_in_python,
)

BLOCK_DB = "orgs/org_1/courses/course_1/activities/activity_1/dynamic/blocks/codePlayground/block_1/sqlite_db_x.sqlite3"


def test_code_block_database_is_accepted():
    _require_playground_db_path(BLOCK_DB)


@pytest.mark.parametrize("path", [
    # another learner's submission
    "orgs/org_1/courses/course_1/activities/activity_1/assignments/a/tasks/t/subs/user_2/answer.sqlite3",
    # the model answer
    "orgs/org_1/courses/course_1/activities/activity_1/assignments/a/solution/key.db",
    # right folder, wrong extension
    "orgs/org_1/courses/course_1/activities/activity_1/dynamic/blocks/codePlayground/block_1/notes.txt",
    # too shallow
    "orgs/org_1/courses/course_1/thumb.db",
    # empty segment
    "orgs/org_1/courses/course_1/activities//dynamic/blocks/codePlayground/block_1/db.sqlite3",
])
def test_other_course_files_are_rejected(path):
    with pytest.raises(HTTPException) as exc:
        _require_playground_db_path(path)
    assert exc.value.status_code == 400


def test_wrapper_cannot_be_shadowed_by_user_files():
    script = _wrap_sql_in_python("select 1")
    lines = script.splitlines()
    # sys.path is cleaned before sqlite3/base64 are imported, so a
    # user-supplied sqlite3.py next to the script cannot replace the stdlib.
    assert lines[0] == "import sys"
    assert lines[1].startswith("sys.path[:] = ")
    assert lines[2] == "import sqlite3, base64"


def test_sqlite_header_constant():
    assert _SQLITE_HEADER == b"SQLite format 3\x00"
