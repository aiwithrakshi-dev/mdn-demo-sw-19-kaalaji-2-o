#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Exercise simulator call guards on the previously owned fictional privacy fixture.

This harness refuses to mutate any senior that is not explicitly listed in the
member-privacy audit receipt and still labelled as a fictional audit fixture with
all global consent scopes disabled. It sends no real call, SMS, email, or push.
"""
from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path
import sys
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get("KAALAJI_AUDIT_URL", "http://localhost:3000").rstrip("/")
API = BASE if BASE.endswith("/api/v1") else BASE + "/api/v1"
PASSWORD = os.environ.get("KAALAJI_AUDIT_PASSWORD", "Demo@12345")
REPORT = ROOT / "docs/CALL_LIFECYCLE_HTTP_RESULTS.json"
ALL_FALSE = {
    "calls": False,
    "recordings": False,
    "mood": False,
    "medicines": False,
    "messages": False,
    "healthNotes": False,
}
ALL_TRUE = {key: True for key in ALL_FALSE}
CHECKS: list[dict[str, Any]] = []


def check(name: str, passed: bool) -> None:
    CHECKS.append({"name": name, "passed": bool(passed)})
    print(("PASS " if passed else "FAIL ") + name, flush=True)


def call(session: requests.Session, method: str, path: str, body: dict[str, Any] | None = None):
    return session.request(method, API + path, json=body, timeout=30)


def no_checkin(session: requests.Session, call_id: str) -> bool:
    response = call(session, "GET", "/state")
    if response.status_code != 200:
        return False
    return all(row.get("callId") != call_id for row in response.json().get("checkins", []))


def set_consent(session: requests.Session, senior_id: str, consent: dict[str, bool]) -> int:
    response = call(
        session,
        "PATCH",
        f"/seniors/{senior_id}",
        {
            "consent": consent,
            "reason": "Fictional call-lifecycle audit only",
            "evidence": "fictional-call-lifecycle-owned-fixture",
        },
    )
    return response.status_code


def set_pause(session: requests.Session, senior_id: str, until: dt.datetime | None) -> int:
    response = call(
        session,
        "PATCH",
        f"/seniors/{senior_id}",
        {"pausedUntil": until.isoformat() if until else None},
    )
    return response.status_code


def main() -> int:
    source = json.loads((ROOT / "docs/MEMBER_PRIVACY_RESULTS.json").read_text())
    owned = source.get("owned", {})
    senior_id = owned.get("seniorId")
    if not senior_id:
        print("Refusing to run: no owned senior ID in the member privacy receipt.", flush=True)
        return 2

    session = requests.Session()
    fixture_verified = False
    error_name: str | None = None
    try:
        login = call(
            session,
            "POST",
            "/auth/login",
            {"email": "coordinator@kaalaji.demo", "password": PASSWORD},
        )
        if login.status_code != 200:
            raise RuntimeError("fictional coordinator login failed")
        step_up = call(session, "POST", "/auth/step-up", {"password": PASSWORD})
        if step_up.status_code != 200:
            raise RuntimeError("step-up verification failed")

        state_response = call(session, "GET", "/state")
        if state_response.status_code != 200:
            raise RuntimeError("coordinator state unavailable")
        senior = next(
            (row for row in state_response.json().get("seniors", []) if row.get("id") == senior_id),
            None,
        )
        if (
            not senior
            or not str(senior.get("name", "")).startswith("Fictional member privacy audit ")
            or any((senior.get("consent") or {}).values())
            or senior.get("pausedUntil")
        ):
            print("Refusing to mutate: fixture is missing, not self-labelled, consented, or paused.", flush=True)
            return 2
        fixture_verified = True
        check("Receipt identifies an owned fictional fixture with consent disabled", True)

        check("Temporary explicit test consent is recorded", set_consent(session, senior_id, ALL_TRUE) == 200)
        active_call = call(session, "POST", f"/simulator/{senior_id}/start", {"language": "en"})
        started = active_call.status_code == 201
        check("Call can start after explicit test consent", started)
        if not started:
            raise RuntimeError("active consented call did not start")
        paused_call_id = active_call.json()["callId"]

        future_pause = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=30)
        check("Pause is persisted on the owned fixture", set_pause(session, senior_id, future_pause) == 200)
        blocked_start = call(session, "POST", f"/simulator/{senior_id}/start", {"language": "en"})
        check("Call start is blocked during an active pause", blocked_start.status_code == 409)
        blocked_finish = call(
            session,
            "POST",
            f"/simulator/{senior_id}/finish",
            {"callId": paused_call_id},
        )
        check("Call finalization is blocked during an active pause", blocked_finish.status_code == 409)
        check("Paused call does not create a check-in", no_checkin(session, paused_call_id))

        check("Pause is cleared on the owned fixture", set_pause(session, senior_id, None) == 200)
        second_call = call(session, "POST", f"/simulator/{senior_id}/start", {"language": "en"})
        check("Second call starts while consent is current", second_call.status_code == 201)
        if second_call.status_code != 201:
            raise RuntimeError("second consented call did not start")
        withdrawn_call_id = second_call.json()["callId"]
        withdrawn = dict(ALL_TRUE)
        withdrawn["calls"] = False
        check("Call consent withdrawal is persisted", set_consent(session, senior_id, withdrawn) == 200)
        blocked_withdrawn_finish = call(
            session,
            "POST",
            f"/simulator/{senior_id}/finish",
            {"callId": withdrawn_call_id},
        )
        check("Call finalization is blocked after call consent withdrawal", blocked_withdrawn_finish.status_code == 409)
        check("Withdrawn call does not create a check-in", no_checkin(session, withdrawn_call_id))
    except Exception as error:  # Evidence records exception type only; never print API bodies.
        error_name = type(error).__name__
        check("HTTP audit completed without an unexpected exception", False)
    finally:
        if fixture_verified:
            pause_status = set_pause(session, senior_id, None)
            consent_status = set_consent(session, senior_id, ALL_FALSE)
            state_response = call(session, "GET", "/state")
            final_senior = None
            if state_response.status_code == 200:
                final_senior = next(
                    (row for row in state_response.json().get("seniors", []) if row.get("id") == senior_id),
                    None,
                )
            cleanup_ok = (
                pause_status == 200
                and consent_status == 200
                and final_senior is not None
                and not any((final_senior.get("consent") or {}).values())
                and final_senior.get("pausedUntil") is None
            )
            check("Owned fixture restored to all-consent-disabled and unpaused state", cleanup_ok)
        else:
            check("No fixture cleanup required because mutation guard did not pass", True)

    passed = sum(bool(row["passed"]) for row in CHECKS)
    failed = len(CHECKS) - passed
    result = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "scope": "Owned fictional fixture HTTP call start/finalization pause and consent guards; no real calls/messages; not a concurrency or full acceptance test",
        "ownedSeniorId": senior_id,
        "passed": passed,
        "failed": failed,
        "errorType": error_name,
        "checks": CHECKS,
    }
    REPORT.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({"passed": passed, "failed": failed}), flush=True)
    return int(bool(failed))


if __name__ == "__main__":
    sys.exit(main())
