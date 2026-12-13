"""Profile building, against a real in-memory SQLite database."""

import os
import subprocess
import sys

_SERVICE_DIR = os.path.join(os.path.dirname(__file__), "..")

_SCRIPT = """
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import fraud_detection_service as svc
from models import Base

engine = create_engine("sqlite://")
Base.metadata.create_all(engine)
db = sessionmaker(bind=engine)()


def analyze(n, amount):
    svc.analyze_transaction(
        {"transaction_id": f"t{n}", "user_id": "u1", "transaction_amount": amount}, db
    )


for n in range(4):
    analyze(n, 100.0)
assert svc.get_user_behavior_profile("u1", db) is None

analyze(4, 100.0)
profile = svc.get_user_behavior_profile("u1", db)
assert profile.total_transactions == 5
assert profile.avg_transaction_amount == 100.0

analyze(5, 50000.0)
profile = svc.get_user_behavior_profile("u1", db)
assert profile.max_transaction_amount == 100.0
"""


def test_profile_is_built_after_enough_accepted_transactions():
    # A separate interpreter, because other test modules stub out SQLAlchemy
    result = subprocess.run(
        [sys.executable, "-c", _SCRIPT],
        cwd=_SERVICE_DIR,
        capture_output=True,
        text=True,
        timeout=200,
    )
    assert result.returncode == 0, result.stderr
