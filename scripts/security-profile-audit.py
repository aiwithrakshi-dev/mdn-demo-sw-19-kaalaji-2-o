#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Finite HTTP security/race audit for the fictional Kaalaji demo.

This script intentionally creates only uniquely labelled fictional audit records
and never resets, deletes, or restores existing fixtures. It does not print
emails, passwords, reset/invite tokens, or response bodies containing them.
"""

from __future__ import annotations

import concurrent.futures
import datetime as dt
import json
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Any

import requests


HTTP_TIMEOUT = float(os.environ.get("KAALAJI_AUDIT_TIMEOUT", "30"))
SERVER_ROOT = os.environ.get("KAALAJI_AUDIT_URL", "http://localhost:3000").rstrip("/")
API_ROOT = SERVER_ROOT if SERVER_ROOT.endswith("/api/v1") else SERVER_ROOT + "/api/v1"
REPORT_PATH = Path(
    os.environ.get(
        "KAALAJI_AUDIT_REPORT",
        str(Path(__file__).resolve().parent / "http-audit-report.json"),
    )
)
AUDIT_PASSWORD = os.environ.get("KAALAJI_AUDIT_PASSWORD", "Demo@12345")
SENIOR_ID = "senior-lakshmi"
SLUG = "lakshmi"

# These are fictional seeded demo accounts. They are used only for scoped HTTP
# assertions and are never printed or copied into the report.
ACCOUNT_EMAILS = {
    "family_admin": "priya@raofamily.demo",
    "family_member": "arjun@raofamily.demo",
    "other_family": "vikram@sharmafamily.demo",
    "coordinator": "coordinator@kaalaji.demo",
    "vendor": "vendor@hassannurses.demo",
    "platform_admin": "admin@kaalaji.demo",
}

RESULTS: list[dict[str, Any]] = []
CREATED: dict[str, Any] = {}


class AuditFailure(RuntimeError):
    """Expected setup failure that should be reported without sensitive data."""


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")


def safe_error(body: Any) -> str:
    """Return a short non-sensitive error description for console/report use."""
    if not isinstance(body, dict):
        return "response body redacted"
    value = body.get("error")
    if isinstance(value, dict):
        value = value.get("message") or value.get("code")
    if not isinstance(value, str) or not value:
        return "response keys=" + ",".join(sorted(str(key) for key in body)[:12])
    lowered = value.lower()
    if any(word in lowered for word in ("token", "link", "password", "email", "@")):
        return "response error redacted"
    return value[:180]


def response_detail(status: int, body: Any, expected: str | None = None) -> str:
    expected_text = f" expected={expected};" if expected else ";"
    if status == 0:
        return f"request failed{expected_text} {safe_error(body)}"
    return f"HTTP {status}{expected_text} {safe_error(body)}"


def check(name: str, passed: bool, detail: str = "") -> None:
    row: dict[str, Any] = {"name": name, "passed": bool(passed)}
    if detail:
        row["detail"] = detail[:400]
    RESULTS.append(row)
    suffix = f" — {detail}" if detail else ""
    print(f"{'PASS' if passed else 'FAIL'} {name}{suffix}", flush=True)


def request_json(
    session: requests.Session,
    method: str,
    url: str,
    body: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    """Make one request and return only parsed JSON or a redacted error marker."""
    try:
        response = session.request(
            method,
            url,
            json=body,
            timeout=HTTP_TIMEOUT,
        )
    except requests.RequestException as error:
        return 0, {"error": f"transport {type(error).__name__}"}
    try:
        parsed = response.json()
    except ValueError:
        parsed = {"error": "non-JSON response", "contentType": response.headers.get("content-type", "")}
    return response.status_code, parsed


def api_call(
    session: requests.Session,
    method: str,
    path: str,
    body: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    return request_json(session, method, API_ROOT + path, body)


def fresh_session() -> requests.Session:
    return requests.Session()


def login(email: str, label: str) -> requests.Session:
    session = fresh_session()
    status, body = api_call(
        session,
        "POST",
        "/auth/login",
        {"email": email, "password": AUDIT_PASSWORD},
    )
    passed = status == 200 and isinstance(body, dict) and isinstance(body.get("user"), dict)
    check(f"Login seeded {label} account", passed, "" if passed else response_detail(status, body, "HTTP 200 with user"))
    if not passed:
        raise AuditFailure(f"seeded {label} login unavailable ({status})")
    return session


def parse_demo_token(body: Any) -> str | None:
    if not isinstance(body, dict):
        return None
    link = body.get("demoLink")
    if not isinstance(link, str):
        return None
    candidate = link.rstrip("/").rsplit("/", 1)[-1]
    # UUID+UUID is currently used by the server; keep this source-contract
    # check deliberately loose so a future opaque token remains acceptable.
    return candidate if len(candidate) >= 20 else None


def run_concurrent(
    method: str,
    path: str,
    bodies: list[dict[str, Any]],
) -> list[tuple[int, Any]]:
    def one(body: dict[str, Any]) -> tuple[int, Any]:
        return api_call(fresh_session(), method, path, body)

    with concurrent.futures.ThreadPoolExecutor(max_workers=len(bodies)) as pool:
        futures = [pool.submit(one, body) for body in bodies]
        return [future.result() for future in futures]


def first_choice(step: Any) -> str:
    if isinstance(step, dict):
        choices = step.get("choices")
        if isinstance(choices, list):
            for choice in choices:
                if isinstance(choice, str) and choice.strip():
                    return choice
        if isinstance(choices, dict):
            for choice in choices.values():
                if isinstance(choice, str) and choice.strip():
                    return choice
        if step.get("key") == "greeting":
            return "Hello"
    return "Thank you"


def assert_admin_state(admin: requests.Session) -> None:
    status, state = api_call(admin, "GET", "/state")
    clinical_keys = [
        "families",
        "seniors",
        "medicines",
        "doses",
        "checkins",
        "alerts",
        "needs",
        "bookings",
        "reports",
        "messages",
        "activity",
        "notifications",
    ]
    no_clinical = status == 200 and isinstance(state, dict) and all(
        not state.get(key) for key in clinical_keys
    )
    check(
        "Platform admin state has no clinical collections",
        no_clinical,
        "" if no_clinical else response_detail(status, state, "HTTP 200 and empty clinical collections"),
    )


def run_finish_race(family_admin: requests.Session) -> None:
    before_status, before_state = api_call(family_admin, "GET", "/state")
    before_ok = before_status == 200 and isinstance(before_state, dict)
    check(
        "Pre-race family state is available for API-derived counts",
        before_ok,
        "" if before_ok else response_detail(before_status, before_state, "HTTP 200"),
    )
    if not before_ok:
        raise AuditFailure("family state unavailable before simulator race")

    catalog_status, catalog = api_call(
        fresh_session(),
        "GET",
        f"/simulator/{SLUG}",
    )
    medicines = []
    if catalog_status == 200 and isinstance(catalog, dict):
        medicines = [
            med
            for med in catalog.get("medicines", [])
            if isinstance(med, dict) and isinstance(med.get("id"), str)
        ]
    catalog_ok = catalog_status == 200 and bool(medicines)
    check(
        "Read the source-defined simulator medicine catalog",
        catalog_ok,
        "" if catalog_ok else response_detail(catalog_status, catalog, "HTTP 200 with medicines"),
    )
    if not catalog_ok:
        raise AuditFailure("simulator medicine catalog unavailable")

    start_status, start = api_call(
        fresh_session(),
        "POST",
        f"/simulator/{SLUG}/start",
        {"language": "en"},
    )
    started = (
        start_status == 201
        and isinstance(start, dict)
        and isinstance(start.get("callId"), str)
        and isinstance(start.get("script"), list)
    )
    check(
        "Start a new fictional simulator call",
        started,
        "" if started else response_detail(start_status, start, "HTTP 201 with callId/script"),
    )
    if not started:
        raise AuditFailure("simulator call could not be started")

    call_id = str(start["callId"])
    script = start["script"]
    reply_results: list[tuple[int, Any]] = []
    for step in script:
        reply_results.append(
            api_call(
                fresh_session(),
                "POST",
                f"/simulator/{SLUG}/reply",
                {"callId": call_id, "text": first_choice(step)},
            )
        )
    replies_ok = bool(reply_results) and all(status == 200 for status, _ in reply_results)
    check(
        "Complete the new simulator call without privacy mutations",
        replies_ok,
        "" if replies_ok else "reply statuses=" + ",".join(str(status) for status, _ in reply_results),
    )
    if not replies_ok:
        raise AuditFailure("simulator replies did not complete")

    finish_results = run_concurrent(
        "POST",
        f"/simulator/{SLUG}/finish",
        [{"callId": call_id}, {"callId": call_id}],
    )
    finish_statuses = [status for status, _ in finish_results]
    finish_ids = [body.get("checkinId") for status, body in finish_results if isinstance(body, dict) and status == 200]
    one_id = len(finish_ids) == 2 and all(isinstance(value, str) for value in finish_ids) and len(set(finish_ids)) == 1
    both_ok = finish_statuses == [200, 200]
    check(
        "Concurrent finishers return one checkin id",
        both_ok and one_id,
        "finish statuses=" + ",".join(map(str, finish_statuses)) + "; returned ids=" + str(len(finish_ids)) + "; unique ids=" + str(len(set(finish_ids))),
    )
    if finish_ids:
        CREATED["finishCheckinId"] = finish_ids[0]
    CREATED["simulatorCallId"] = call_id

    after_status, after_state = api_call(family_admin, "GET", "/state")
    checkin_rows = []
    dose_rows = []
    if after_status == 200 and isinstance(after_state, dict):
        checkin_rows = [
            row for row in after_state.get("checkins", [])
            if isinstance(row, dict) and row.get("callId") == call_id
        ]
        dose_rows = [
            row for row in after_state.get("doses", [])
            if isinstance(row, dict) and str(row.get("id", "")).startswith(call_id + "-")
        ]
    dose_ids = [row.get("id") for row in dose_rows]
    expected_dose_ids = {f"{call_id}-{med['id']}"[:64] for med in medicines}
    exact_dose_set = set(dose_ids) == expected_dose_ids
    api_counts_ok = (
        after_status == 200
        and len(checkin_rows) == 1
        and len(dose_ids) == len(set(dose_ids))
        and exact_dose_set
    )
    check(
        "API-derived checkin and dose counts contain no duplicates",
        api_counts_ok,
        f"HTTP {after_status}; checkins_for_call={len(checkin_rows)}; doses_for_call={len(dose_rows)}; expected_doses={len(expected_dose_ids)}; unique_doses={len(set(dose_ids))}",
    )
    CREATED["apiCheckinsForCall"] = len(checkin_rows)
    CREATED["apiDosesForCall"] = len(dose_rows)


def run_reset_race() -> None:
    audit_email = f"audit-reset-{uuid.uuid4().hex}@kaalaji.demo"
    signup_status, signup = api_call(
        fresh_session(),
        "POST",
        "/auth/signup",
        {
            "name": "Fictional HTTP reset audit",
            "email": audit_email,
            "password": "AuditSignup!2026",
        },
    )
    signup_ok = signup_status == 201 and isinstance(signup, dict) and isinstance(signup.get("user"), dict)
    check(
        "Create a uniquely named fictional reset audit user",
        signup_ok,
        "" if signup_ok else response_detail(signup_status, signup, "HTTP 201"),
    )
    if not signup_ok:
        raise AuditFailure("could not create reset audit user")

    forgot_status, forgot = api_call(
        fresh_session(),
        "POST",
        "/auth/forgot-password",
        {"email": audit_email},
    )
    token = parse_demo_token(forgot)
    link_ok = forgot_status == 200 and token is not None
    check(
        "Request a fictional audit user's demo reset link",
        link_ok,
        "" if link_ok else response_detail(forgot_status, forgot, "HTTP 200 with opaque demo link"),
    )
    if not link_ok or token is None:
        raise AuditFailure("reset token was not returned by the demo contract")

    results = run_concurrent(
        "POST",
        "/auth/reset-password",
        [
            {"token": token, "password": "AuditResetA!2026"},
            {"token": token, "password": "AuditResetB!2026"},
        ],
    )
    statuses = [status for status, _ in results]
    one_success = statuses.count(200) == 1 and statuses.count(400) == 1
    check(
        "Concurrent password reset claim is single-use",
        one_success,
        "reset statuses=" + ",".join(map(str, statuses)) + "; expected exactly one HTTP 200 and one HTTP 400",
    )
    CREATED["resetConcurrentStatuses"] = statuses


def run_invite_race(family_admin: requests.Session) -> None:
    audit_email = f"audit-invite-{uuid.uuid4().hex}@raofamily.demo"
    invite_status, invite = api_call(
        family_admin,
        "POST",
        "/auth/invite",
        {"email": audit_email, "role": "family_member"},
    )
    token = parse_demo_token(invite)
    invite_ok = invite_status == 201 and token is not None
    check(
        "Create a fictional family invite for the concurrency audit",
        invite_ok,
        "" if invite_ok else response_detail(invite_status, invite, "HTTP 201 with opaque demo link"),
    )
    if not invite_ok or token is None:
        raise AuditFailure("invite endpoint was not feasible for the seeded family admin")

    results = run_concurrent(
        "POST",
        "/auth/invite",
        [
            {"token": token, "name": "Fictional invite audit one", "password": "AuditInviteA!2026"},
            {"token": token, "name": "Fictional invite audit two", "password": "AuditInviteB!2026"},
        ],
    )
    statuses = [status for status, _ in results]
    one_success = statuses.count(201) == 1 and statuses.count(400) == 1
    check(
        "Concurrent invite acceptance is single-use",
        one_success,
        "invite statuses=" + ",".join(map(str, statuses)) + "; expected exactly one HTTP 201 and one HTTP 400",
    )
    CREATED["inviteConcurrentStatuses"] = statuses


def profile_payload(profile: Any) -> dict[str, Any] | None:
    if not isinstance(profile, dict):
        return None
    fields = ("phone", "address", "emergency", "doctor", "healthNotes")
    if not all(field in profile for field in fields):
        return None
    # The values remain in memory for equality checks only; they are never put in
    # a report or console detail.
    return {field: profile.get(field) for field in fields}


def run_profile_contract(
    family_admin: requests.Session,
    family_member: requests.Session,
    other_family: requests.Session,
    coordinator: requests.Session,
    vendor: requests.Session,
    platform_admin: requests.Session,
) -> None:
    profile_path = f"/care/seniors/{SENIOR_ID}/profile"

    coordinator_status, coordinator_body = api_call(coordinator, "GET", profile_path)
    initial_profile = profile_payload(coordinator_body.get("profile") if isinstance(coordinator_body, dict) else None)
    coordinator_read = coordinator_status == 200 and initial_profile is not None
    check(
        "Assigned coordinator can read the encrypted care profile contract",
        coordinator_read,
        "" if coordinator_read else response_detail(coordinator_status, coordinator_body, "HTTP 200 with profile fields"),
    )
    if not coordinator_read or initial_profile is None:
        raise AuditFailure("assigned coordinator profile read unavailable")

    member_get_status, member_get = api_call(family_member, "GET", profile_path)
    check(
        "Family member profile GET is consent-gated without changing privacy globals",
        member_get_status == 403,
        response_detail(member_get_status, member_get, "HTTP 403"),
    )
    member_patch_status, member_patch = api_call(
        family_member,
        "PATCH",
        profile_path,
        {"doctor": initial_profile["doctor"]},
    )
    check(
        "Family member profile PATCH is read-only",
        member_patch_status == 403,
        response_detail(member_patch_status, member_patch, "HTTP 403"),
    )

    family_get_status, family_get = api_call(family_admin, "GET", profile_path)
    check(
        "Family admin GET follows the current health-notes consent gate",
        family_get_status == 403,
        response_detail(family_get_status, family_get, "HTTP 403"),
    )

    unchanged_body = dict(initial_profile)
    no_step_status, no_step_body = api_call(
        family_admin,
        "PATCH",
        profile_path,
        unchanged_body,
    )
    check(
        "Family admin PATCH requires DB-backed step-up",
        no_step_status == 428,
        response_detail(no_step_status, no_step_body, "HTTP 428"),
    )

    step_status, step_body = api_call(
        family_admin,
        "POST",
        "/auth/step-up",
        {"password": AUDIT_PASSWORD},
    )
    step_ok = step_status == 200 and isinstance(step_body, dict) and bool(step_body.get("ok"))
    check(
        "Family admin can complete the password step-up exchange",
        step_ok,
        "" if step_ok else response_detail(step_status, step_body, "HTTP 200 with ok"),
    )
    if not step_ok:
        raise AuditFailure("family admin step-up exchange unavailable")

    save_status, save_body = api_call(
        family_admin,
        "PATCH",
        profile_path,
        unchanged_body,
    )
    saved_fields = save_body.get("savedFields") if isinstance(save_body, dict) else None
    save_ok = save_status == 200 and isinstance(saved_fields, list) and set(saved_fields) == set(unchanged_body)
    check(
        "Family admin can save existing encrypted profile values unchanged after step-up",
        save_ok,
        "" if save_ok else response_detail(save_status, save_body, "HTTP 200 with all savedFields"),
    )

    coordinator_after_status, coordinator_after = api_call(coordinator, "GET", profile_path)
    after_profile = profile_payload(coordinator_after.get("profile") if isinstance(coordinator_after, dict) else None)
    values_unchanged = coordinator_after_status == 200 and after_profile == initial_profile
    check(
        "Coordinator read-back confirms doctor/contact/health values remain unchanged",
        values_unchanged,
        "" if values_unchanged else response_detail(coordinator_after_status, coordinator_after, "HTTP 200 with unchanged fields"),
    )

    cross_status, cross_body = api_call(other_family, "GET", profile_path)
    check(
        "Cross-family care profile GET is denied",
        cross_status == 404,
        response_detail(cross_status, cross_body, "HTTP 404"),
    )

    for label, session in (("platform admin", platform_admin), ("vendor", vendor)):
        get_status, get_body = api_call(session, "GET", profile_path)
        check(
            f"{label.capitalize()} care profile GET is denied",
            get_status == 403,
            response_detail(get_status, get_body, "HTTP 403"),
        )
        patch_status, patch_body = api_call(session, "PATCH", profile_path, {"doctor": None})
        check(
            f"{label.capitalize()} care profile PATCH is denied",
            patch_status == 403,
            response_detail(patch_status, patch_body, "HTTP 403"),
        )


def main() -> int:
    try:
        health_status, health_body = request_json(fresh_session(), "GET", SERVER_ROOT + "/api/health")
        health_ok = health_status == 200 and isinstance(health_body, dict) and health_body.get("status") == "ok"
        check(
            "Local HTTP server is reachable",
            health_ok,
            "" if health_ok else response_detail(health_status, health_body, "HTTP 200 status=ok"),
        )
        if not health_ok:
            raise AuditFailure("localhost:3000 health check failed")

        sessions = {
            label: login(email, label)
            for label, email in ACCOUNT_EMAILS.items()
        }
        assert_admin_state(sessions["platform_admin"])
        run_finish_race(sessions["family_admin"])
        run_reset_race()
        run_invite_race(sessions["family_admin"])
        run_profile_contract(
            sessions["family_admin"],
            sessions["family_member"],
            sessions["other_family"],
            sessions["coordinator"],
            sessions["vendor"],
            sessions["platform_admin"],
        )
    except AuditFailure as error:
        check("Audit prerequisites and flow completed", False, str(error))
    except Exception as error:  # Defensive: always emit a machine-readable report.
        check("Audit runner completed without an unhandled exception", False, f"{type(error).__name__}: {error}")

    passed = sum(1 for row in RESULTS if row["passed"])
    failed = sum(1 for row in RESULTS if not row["passed"])
    report = {
        "generatedAt": now_iso(),
        "target": SERVER_ROOT,
        "scope": "Finite fictional HTTP security audit: concurrent simulator finish, single-use reset/invite claims, encrypted care-profile role/step-up contract, and admin-state clinical redaction.",
        "passed": passed,
        "failed": failed,
        "checks": RESULTS,
        "created": CREATED,
        "limitations": [
            "HTTP evidence does not prove database at-rest encryption; no SQL ciphertext check is claimed here.",
            "Checkin and dose duplicate assertions are derived from the authenticated state API, not direct SQL counts.",
            "The script does not alter privacy/consent globals. With the seeded healthNotes=false fixture, family-member and family-admin GETs are expected to be denied while the assigned coordinator read-back verifies unchanged values.",
            "The run creates uniquely named fictional signup/reset and invite records, one simulator call/checkin/dose set, and profile activity audit rows; it performs no reset, delete, or fixture restoration.",
            "The script is intended to run after the parent applies and restarts the security/profile integration. Running before that may produce clear route or race failures.",
        ],
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"passed": passed, "failed": failed, "report": str(REPORT_PATH)}), flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
