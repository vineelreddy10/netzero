"""
Pytest conftest for netzero Frappe integration tests.

Initializes Frappe site context so tests can use frappe.get_hooks(),
frappe.call(), frappe.db.exists(), etc. without requiring bench.
"""

import os
import sys
from pathlib import Path

import pytest


def _find_bench_root() -> Path:
    """Walk up from cwd to find bench root (contains sites/, apps/)."""
    cwd = Path.cwd().resolve()
    for parent in [cwd] + list(cwd.parents):
        if (parent / "sites").is_dir() and (parent / "apps").is_dir():
            return parent
    # If we're inside apps/netzero/, try going up 3 levels
    if cwd.name == "netzero" and (cwd / ".." / ".." / ".." / "sites").resolve().is_dir():
        return (cwd / ".." / ".." / "..").resolve()
    raise RuntimeError(
        f"Cannot find bench root (sites/ + apps/). "
        f"CWD={cwd}. Set BENCH_ROOT env var or run from bench root."
    )


@pytest.fixture(scope="session", autouse=True)
def frappe_setup():
    """Initialize Frappe site context for all tests in this session."""
    import frappe

    bench_root = _find_bench_root()
    sites_path = bench_root / "sites"
    os.chdir(str(sites_path))
    sys.path.insert(0, str(bench_root / "apps" / "frappe"))
    sys.path.insert(0, str(bench_root / "apps" / "netzero"))

    site = os.environ.get("FRAPPE_SITE", "test.localhost")

    # Initialize Frappe - use try/except since flags won't exist yet
    try:
        if frappe.local.flags.get("in_test"):
            return
    except AttributeError:
        pass

    frappe.init(site=site, sites_path=str(sites_path))
    frappe.connect()
    frappe.local.flags.in_test = True

    yield

    if frappe.local.db:
        frappe.local.db.close()
        frappe.local.db = None
