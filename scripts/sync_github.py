#!/usr/bin/env python3
"""
أداة مزامنة ورفع سريعة لمشروع NEXUS إلى GitHub باستخدام Dulwich (بدون الحاجة لتثبيت git.exe).
- تقرأ رمز الوصول من متغير البيئة GITHUB_TOKEN أو المخزن المشفّر محلياً عبر Windows DPAPI في %LOCALAPPDATA%\\NEXUS\\gh_token.dpapi.
- تحترم ملف .gitignore بالكامل ولا تحفظ أي توكن داخل مستودع الكود أو .git/config.
"""
import argparse
import ctypes
import ctypes.wintypes
import datetime
import os
import pathlib
import sys

from dulwich import porcelain, repo
from dulwich.ignore import IgnoreFilterManager


REPO_DIR = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_REMOTE = "https://github.com/emma88yn/life-os.git"
DPAPI_TOKEN_PATH = (
    pathlib.Path(os.environ.get("LOCALAPPDATA", str(pathlib.Path.home())))
    / "NEXUS"
    / "gh_token.dpapi"
)


class _DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", ctypes.wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_byte))]


def _dpapi_protect(plaintext: str) -> bytes:
    raw = plaintext.encode("utf-8")
    buf = (ctypes.c_byte * len(raw)).from_buffer_copy(raw)
    in_blob = _DATA_BLOB(len(raw), buf)
    out_blob = _DATA_BLOB()
    if not ctypes.windll.crypt32.CryptProtectData(
        ctypes.byref(in_blob), "NEXUS_GITHUB_TOKEN", None, None, None, 0, ctypes.byref(out_blob)
    ):
        raise OSError("CryptProtectData failed")
    try:
        return bytes(ctypes.string_at(out_blob.pbData, out_blob.cbData))
    finally:
        ctypes.windll.kernel32.LocalFree(out_blob.pbData)


def _dpapi_unprotect(cipher: bytes) -> str:
    buf = (ctypes.c_byte * len(cipher)).from_buffer_copy(cipher)
    in_blob = _DATA_BLOB(len(cipher), buf)
    out_blob = _DATA_BLOB()
    if not ctypes.windll.crypt32.CryptUnprotectData(
        ctypes.byref(in_blob), None, None, None, None, 0, ctypes.byref(out_blob)
    ):
        raise OSError("CryptUnprotectData failed")
    try:
        return bytes(ctypes.string_at(out_blob.pbData, out_blob.cbData)).decode("utf-8")
    finally:
        ctypes.windll.kernel32.LocalFree(out_blob.pbData)


def resolve_token(cli_token: str | None) -> str:
    for candidate in (cli_token, os.environ.get("GITHUB_TOKEN"), os.environ.get("GH_TOKEN")):
        if candidate and candidate.strip():
            return candidate.strip()
    if sys.platform == "win32" and DPAPI_TOKEN_PATH.is_file():
        try:
            tok = _dpapi_unprotect(DPAPI_TOKEN_PATH.read_bytes()).strip()
            if tok:
                return tok
        except Exception:
            pass
    return ""


def main() -> int:
    parser = argparse.ArgumentParser(description="Fast NEXUS GitHub sync via Dulwich")
    parser.add_argument("message", nargs="?", default="", help="Commit message")
    parser.add_argument("--token", default="", help="GitHub Personal Access Token")
    parser.add_argument(
        "--save-token",
        action="store_true",
        help="Save token encrypted for current Windows user only (never inside repo)",
    )
    args = parser.parse_args()

    token = resolve_token(args.token)
    if args.save_token and token and sys.platform == "win32":
        DPAPI_TOKEN_PATH.parent.mkdir(parents=True, exist_ok=True)
        DPAPI_TOKEN_PATH.write_bytes(_dpapi_protect(token))
        print(f"Saved encrypted DPAPI token to {DPAPI_TOKEN_PATH}")

    if not token:
        print("ERROR: No GitHub token supplied. Set GITHUB_TOKEN or pass --token.", file=sys.stderr)
        return 1

    r = repo.Repo(str(REPO_DIR))
    try:
        st = porcelain.status(r)
        ignore_mgr = IgnoreFilterManager.from_repo(r)

        def _norm(p) -> str:
            return (p.decode("utf-8", "replace") if isinstance(p, bytes) else str(p)).replace("\\", "/")

        to_stage: list[str] = []
        for p in st.unstaged:
            to_stage.append(_norm(p))
        for p in st.untracked:
            np = _norm(p)
            if not ignore_mgr.is_ignored(np):
                to_stage.append(np)

        # Remove duplicates while preserving order
        to_stage = list(dict.fromkeys(to_stage))

        if to_stage:
            porcelain.add(r, paths=to_stage)
            msg = (
                args.message.strip()
                or f"NEXUS update ({datetime.datetime.now().strftime('%Y-%m-%d %H:%M')})"
            )
            cfg = r.get_config()
            try:
                name = cfg.get((b"user",), b"name").decode("utf-8")
            except KeyError:
                name = "emma88yn"
            try:
                email = cfg.get((b"user",), b"email").decode("utf-8")
            except KeyError:
                email = "emma88yn@users.noreply.github.com"
            ident = f"{name} <{email}>".encode("utf-8")
            cid = porcelain.commit(r, message=msg, author=ident, committer=ident)
            print(f"Committed {len(to_stage)} files -> {cid.decode('ascii', 'replace')}")
        else:
            print("Working tree clean; pushing current HEAD...")

        res = porcelain.push(
            r,
            remote_location=DEFAULT_REMOTE,
            refspecs=b"refs/heads/main:refs/heads/main",
            username="x-access-token",
            password=token,
        )
        print("Push complete:", {
            k.decode("utf-8", "replace"): (v.decode("ascii", "replace") if isinstance(v, bytes) else v)
            for k, v in (res.refs or {}).items()
        })
        return 0
    finally:
        r.close()


if __name__ == "__main__":
    raise SystemExit(main())
