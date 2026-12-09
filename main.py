import os
import sys
import json
import urllib.request


_SINGLE_INSTANCE_MUTEX_HANDLE = None


def _post_local_control_json(endpoint_path, payload_dict, timeout_sec=2.5):
    payload = json.dumps(payload_dict, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        f"http://127.0.0.1:45123{endpoint_path}",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
        return getattr(resp, "status", 0)


def _try_fast_cli_external_open_relay():
    """ضمان تشغيل نسخة واحدة فقط من NEXUS وتحويل أي فتح متكرر أو ملف خارجي فوراً للنسخة النشطة"""
    global _SINGLE_INSTANCE_MUTEX_HANDLE
    if __name__ != "__main__":
        return []

    candidates = []
    for raw_arg in sys.argv[1:]:
        arg = str(raw_arg or "").strip().strip('"')
        if not arg or arg.startswith("-"):
            continue
        try:
            if os.path.isfile(arg):
                candidates.append(os.path.abspath(arg))
        except Exception:
            continue

    already_exists = False
    if sys.platform == "win32":
        try:
            import ctypes
            kernel32 = ctypes.windll.kernel32
            mutex = kernel32.CreateMutexW(None, False, "Local\\NEXUS_LifeOS_SingleInstance_v1")
            if mutex:
                _SINGLE_INSTANCE_MUTEX_HANDLE = mutex
                if kernel32.GetLastError() == 183:  # ERROR_ALREADY_EXISTS
                    already_exists = True
            ctypes.windll.user32.AllowSetForegroundWindow(-1)
        except Exception:
            pass

    if already_exists or candidates:
        import time as _relay_time
        attempts = 10 if already_exists else 1
        for attempt in range(attempts):
            if candidates:
                try:
                    status = _post_local_control_json(
                        "/api/open-external-file",
                        {"paths": candidates},
                        timeout_sec=2.5,
                    )
                    if 200 <= status < 300:
                        sys.exit(0)
                except SystemExit:
                    raise
                except Exception:
                    pass
            if already_exists:
                try:
                    status = _post_local_control_json("/api/system/activate", {}, timeout_sec=1.5)
                    if 200 <= status < 300:
                        sys.exit(0)
                except SystemExit:
                    raise
                except Exception:
                    pass
            if attempt + 1 < attempts:
                _relay_time.sleep(0.35)
        if already_exists:
            sys.exit(0)

    return candidates


_INITIAL_EXTERNAL_OPEN_FILES_PY = _try_fast_cli_external_open_relay()

import re
import time
import zlib
import zipfile
import struct
import shutil
import base64
import hashlib
import threading
import datetime
import mimetypes
import subprocess
import webbrowser
import urllib.parse
import urllib.request
import unicodedata
import io
import atexit
import inspect
import ctypes
import tempfile
import bottle
from bottle import Bottle, request, response, static_file, HTTPError
import webview


# ==================== طبقة نظام سطح المكتب لويندوز (Windows Desktop OS Shell) ====================
_DESKTOP_SHELL_LOCK = threading.RLock()
_DESKTOP_SHELL_CURRENT_LAYER = "desktop"
_DESKTOP_SHELL_WATCHDOG_STARTED = False
_DESKTOP_SHELL_WINDOW_TITLE = "NEXUS - نظام إدارة الحياة الشامل"
_WIN_STARTUP_REG_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
_WIN_STARTUP_VALUE_NAME = "NEXUS_LifeOS"
_WIN_WALLPAPER_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".gif", ".jfif"}


def _enable_windows_dpi_awareness():
    if sys.platform != "win32":
        return
    try:
        user32 = ctypes.windll.user32
        # DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
        if hasattr(user32, "SetProcessDpiAwarenessContext"):
            user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
            return
    except Exception:
        pass
    try:
        ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass


_APPLIED_WINDOW_ICON_HWNDS = set()


def _resolve_nexus_icon_ico_path():
    """تحديد مسار ملف أيقونة NEXUS الرسمية متعددة المقاسات (nexus-icon.ico)"""
    candidates = []
    for root in (
        globals().get("DIST_DIR"),
        globals().get("BUNDLE_DIR"),
        globals().get("BASE_DIR"),
    ):
        if not root:
            continue
        candidates.append(os.path.join(root, "nexus-icon.ico"))
        candidates.append(os.path.join(root, "dist", "nexus-icon.ico"))
        candidates.append(os.path.join(root, "public", "nexus-icon.ico"))
    for path_candidate in candidates:
        try:
            if path_candidate and os.path.isfile(path_candidate):
                return path_candidate
        except Exception:
            continue
    return ""


def _apply_windows_window_icon_py(hwnd=None):
    """تطبيق أيقونة NEXUS الرسمية على نافذة ويندوز وشريط المهام عبر WM_SETICON"""
    if sys.platform != "win32":
        return False
    try:
        target_hwnd = hwnd or _find_nexus_hwnd()
        if not target_hwnd or target_hwnd in _APPLIED_WINDOW_ICON_HWNDS:
            return bool(target_hwnd)
        ico_path = _resolve_nexus_icon_ico_path()
        if not ico_path:
            return False
        user32 = ctypes.windll.user32
        IMAGE_ICON = 1
        LR_LOADFROMFILE = 0x0010
        LR_DEFAULTSIZE = 0x0040
        WM_SETICON = 0x0080
        ICON_SMALL = 0
        ICON_BIG = 1
        hicon_big = user32.LoadImageW(None, ico_path, IMAGE_ICON, 256, 256, LR_LOADFROMFILE)
        if not hicon_big:
            hicon_big = user32.LoadImageW(None, ico_path, IMAGE_ICON, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE)
        hicon_small = user32.LoadImageW(None, ico_path, IMAGE_ICON, 32, 32, LR_LOADFROMFILE) or hicon_big
        if hicon_big:
            user32.SendMessageW(target_hwnd, WM_SETICON, ICON_BIG, hicon_big)
        if hicon_small:
            user32.SendMessageW(target_hwnd, WM_SETICON, ICON_SMALL, hicon_small)
        if hicon_big or hicon_small:
            _APPLIED_WINDOW_ICON_HWNDS.add(target_hwnd)
            return True
    except Exception:
        pass
    return False


def _register_windows_aumid_py():
    """تسجيل هوية التطبيق (AppUserModelID) وأيقونته الرسمية ليظهر باسم NEXUS في شريط وسائط ويندوز 11 بدلاً من Unknown app"""
    if sys.platform != "win32":
        return
    aumid = "NEXUS.DesktopOS"
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(aumid)
    except Exception:
        pass
    try:
        import winreg
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"Software\Classes\AppUserModelId\{aumid}") as key:
            winreg.SetValueEx(key, "DisplayName", 0, winreg.REG_SZ, "NEXUS")
            icon_candidate = _resolve_nexus_icon_ico_path() or os.path.join(BASE_DIR, "NEXUS.exe")
            if icon_candidate and os.path.isfile(icon_candidate):
                winreg.SetValueEx(key, "IconUri", 0, winreg.REG_SZ, icon_candidate)
    except Exception:
        pass


def _get_windows_taskbar_info():
    """قراءة حالة الإخفاء التلقائي وموضع وسُمك شريط مهام ويندوز"""
    info = {"autoHide": False, "edge": 3, "thickness": 48}
    if sys.platform != "win32":
        return info
    try:
        import ctypes.wintypes

        class _RECT(ctypes.Structure):
            _fields_ = [
                ("left", ctypes.c_long),
                ("top", ctypes.c_long),
                ("right", ctypes.c_long),
                ("bottom", ctypes.c_long),
            ]

        class _APPBARDATA(ctypes.Structure):
            _fields_ = [
                ("cbSize", ctypes.wintypes.DWORD),
                ("hWnd", ctypes.wintypes.HWND),
                ("uCallbackMessage", ctypes.wintypes.UINT),
                ("uEdge", ctypes.wintypes.UINT),
                ("rc", _RECT),
                ("lParam", ctypes.wintypes.LPARAM),
            ]

        user32 = ctypes.windll.user32
        shell32 = ctypes.windll.shell32
        tray = user32.FindWindowW("Shell_TrayWnd", None)

        abd = _APPBARDATA()
        abd.cbSize = ctypes.sizeof(_APPBARDATA)
        if tray:
            abd.hWnd = tray
        state = shell32.SHAppBarMessage(4, ctypes.byref(abd))  # ABM_GETSTATE
        info["autoHide"] = bool(state & 0x1)

        pos_abd = _APPBARDATA()
        pos_abd.cbSize = ctypes.sizeof(_APPBARDATA)
        if tray:
            pos_abd.hWnd = tray
        if shell32.SHAppBarMessage(5, ctypes.byref(pos_abd)):  # ABM_GETTASKBARPOS
            edge = int(pos_abd.uEdge)
            info["edge"] = edge
            if edge in (1, 3):
                t = int(pos_abd.rc.bottom - pos_abd.rc.top)
            else:
                t = int(pos_abd.rc.right - pos_abd.rc.left)
            if t >= 24:
                info["thickness"] = t
    except Exception:
        pass
    return info


def _get_windows_work_area():
    """قراءة مساحة عمل سطح المكتب الكاملة فوق شريط المهام الثابت، مع هامش 8px عند الإخفاء التلقائي لظهور شريط المهام عند التمرير"""
    if sys.platform == "win32":
        try:
            class _RECT(ctypes.Structure):
                _fields_ = [
                    ("left", ctypes.c_long),
                    ("top", ctypes.c_long),
                    ("right", ctypes.c_long),
                    ("bottom", ctypes.c_long),
                ]

            user32 = ctypes.windll.user32
            rect = _RECT()
            # SPI_GETWORKAREA = 0x0030
            ok = user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(rect), 0)
            if ok:
                tb = _get_windows_taskbar_info()
                sw = int(user32.GetSystemMetrics(0))
                sh = int(user32.GetSystemMetrics(1))
                # ترك 2px فقط عند حافة شريط المهام المخفي تلقائياً حتى لا يُصنّف التطبيق كملء شاشة ويظهر شريط المهام فوراً بدون فراغ ملحوظ
                hover_gap = 2
                is_edge_to_edge = (
                    rect.left <= 0
                    and rect.top <= 0
                    and rect.right >= sw
                    and rect.bottom >= sh
                )
                if tb["autoHide"] or is_edge_to_edge:
                    edge = tb["edge"] if tb["autoHide"] else 3
                    if edge == 3 and rect.bottom > sh - hover_gap:
                        rect.bottom = sh - hover_gap
                    elif edge == 1 and rect.top < hover_gap:
                        rect.top = hover_gap
                    elif edge == 0 and rect.left < hover_gap:
                        rect.left = hover_gap
                    elif edge == 2 and rect.right > sw - hover_gap:
                        rect.right = sw - hover_gap

                w = max(800, int(rect.right - rect.left))
                h = max(500, int(rect.bottom - rect.top))
                return {
                    "left": int(rect.left),
                    "top": int(rect.top),
                    "width": w,
                    "height": h,
                }
        except Exception:
            pass
    return {"left": 0, "top": 0, "width": 1440, "height": 860}


def _get_windows_wallpaper_path():
    """اكتشاف مسار خلفية سطح المكتب النشطة مباشرة من نظام ويندوز فقط (بدون قبول مسار من المستخدم)"""
    if sys.platform != "win32":
        return None
    candidates = []
    try:
        buf = ctypes.create_unicode_buffer(520)
        # SPI_GETDESKWALLPAPER = 0x0073
        if ctypes.windll.user32.SystemParametersInfoW(0x0073, len(buf), buf, 0):
            p = buf.value.strip()
            if p:
                candidates.append(p)
    except Exception:
        pass
    try:
        appdata = os.environ.get("APPDATA", "")
        if appdata:
            candidates.append(os.path.join(appdata, "Microsoft", "Windows", "Themes", "TranscodedWallpaper"))
    except Exception:
        pass

    for cand in candidates:
        try:
            if not cand or not os.path.isfile(cand):
                continue
            ext = os.path.splitext(cand)[1].lower()
            is_transcoded = os.path.basename(cand).lower() == "transcodedwallpaper"
            if ext in _WIN_WALLPAPER_EXTS or is_transcoded:
                if os.path.getsize(cand) > 0:
                    return cand
        except Exception:
            continue
    return None


def _detect_wallpaper_mimetype(file_path):
    ext = os.path.splitext(file_path)[1].lower()
    if ext in (".jpg", ".jpeg", ".jfif"):
        return "image/jpeg"
    if ext == ".png":
        return "image/png"
    if ext == ".webp":
        return "image/webp"
    if ext == ".bmp":
        return "image/bmp"
    if ext == ".gif":
        return "image/gif"
    try:
        with open(file_path, "rb") as f:
            sig = f.read(16)
        if sig.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image/png"
        if sig.startswith(b"RIFF") and b"WEBP" in sig:
            return "image/webp"
        if sig.startswith(b"BM"):
            return "image/bmp"
    except Exception:
        pass
    return "image/jpeg"


def _build_windows_startup_command():
    if getattr(sys, "frozen", False):
        return f'"{os.path.abspath(sys.executable)}"'
    exe = os.path.abspath(sys.executable)
    exe_dir = os.path.dirname(exe)
    pythonw = os.path.join(exe_dir, "pythonw.exe")
    launcher = pythonw if os.path.isfile(pythonw) else exe
    script_path = os.path.abspath(__file__)
    return f'"{launcher}" "{script_path}"'


def _get_startup_enabled_win():
    if sys.platform != "win32":
        return False
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, _WIN_STARTUP_REG_PATH, 0, winreg.KEY_READ) as key:
            val, _ = winreg.QueryValueEx(key, _WIN_STARTUP_VALUE_NAME)
            return bool(str(val or "").strip())
    except FileNotFoundError:
        return False
    except Exception:
        return False


def _set_startup_enabled_win(enabled):
    """تسجيل أو إلغاء تشغيل NEXUS تلقائياً مع بدء ويندوز عبر Registry المستخدم الحالي (بدون صلاحيات مدير)"""
    if sys.platform != "win32":
        return {
            "success": False,
            "registered": False,
            "message": "التشغيل التلقائي مع بدء التشغيل متاح على نظام ويندوز فقط",
        }
    try:
        import winreg
        with winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            _WIN_STARTUP_REG_PATH,
            0,
            winreg.KEY_SET_VALUE | winreg.KEY_READ,
        ) as key:
            if enabled:
                cmd = _build_windows_startup_command()
                winreg.SetValueEx(key, _WIN_STARTUP_VALUE_NAME, 0, winreg.REG_SZ, cmd)
                return {
                    "success": True,
                    "registered": True,
                    "message": "تم تفعيل التشغيل التلقائي لـ NEXUS مع بدء تشغيل ويندوز بنجاح",
                }
            else:
                try:
                    winreg.DeleteValue(key, _WIN_STARTUP_VALUE_NAME)
                except FileNotFoundError:
                    pass
                return {
                    "success": True,
                    "registered": False,
                    "message": "تم إيقاف التشغيل التلقائي مع بدء تشغيل ويندوز",
                }
    except Exception as e:
        return {
            "success": False,
            "registered": _get_startup_enabled_win(),
            "message": f"تعذر تحديث سجل بدء التشغيل: {e}",
        }


def _find_nexus_hwnd():
    if sys.platform != "win32":
        return None
    # المحاولة الأولى: الحصول المباشر على مقبض النافذة من PyWebView / WinForms
    try:
        if len(webview.windows) > 0:
            win = webview.windows[0]
            native = getattr(win, "native", None)
            if native is not None:
                handle = getattr(native, "Handle", None)
                if handle is not None:
                    if hasattr(handle, "ToInt64"):
                        val = int(handle.ToInt64())
                        if val:
                            return val
                    val = int(handle)
                    if val:
                        return val
    except Exception:
        pass
    # المحاولة الثانية: FindWindowW بالاسم
    try:
        hwnd = ctypes.windll.user32.FindWindowW(None, _DESKTOP_SHELL_WINDOW_TITLE)
        if hwnd:
            return int(hwnd)
    except Exception:
        pass
    return None


def _ensure_winforms_webview_transparency(win=None):
    """ضمان تفعيل خاصية الشفافية في WinForms و WebView2 لمنع ظهور خلفية سوداء"""
    if sys.platform != "win32":
        return
    try:
        if win is None:
            if len(webview.windows) == 0:
                return
            win = webview.windows[0]
        native = getattr(win, "native", None)
        if not native:
            return
        import clr
        clr.AddReference('System.Windows.Forms')
        clr.AddReference('System.Drawing')
        from System.Drawing import Color
        from System.Windows.Forms import ControlStyles

        def _apply():
            try:
                native.SetStyle(ControlStyles.SupportsTransparentBackColor, True)
            except Exception:
                pass
            browser = getattr(native, "browser", None)
            if browser:
                try:
                    setattr(browser, "DefaultBackgroundColor", Color.Transparent)
                except Exception:
                    pass
                wv = getattr(browser, "webview", None)
                if wv:
                    try:
                        wv.DefaultBackgroundColor = Color.Transparent
                    except Exception:
                        pass

        if hasattr(native, "InvokeRequired") and native.InvokeRequired:
            native.BeginInvoke(clr.System.Action(_apply))
        else:
            _apply()
    except Exception:
        pass


def _is_native_fullscreen_active():
    try:
        return bool(bridge_instance.is_fullscreen)
    except Exception:
        return False


def _get_windows_monitor_rect(hwnd=None):
    """الحصول على أبعاد الشاشة الكاملة (شاملة شريط المهام) للشاشة التي تحتوي النافذة"""
    if sys.platform != "win32":
        return {"left": 0, "top": 0, "width": 1920, "height": 1080}
    try:
        import ctypes.wintypes
        user32 = ctypes.windll.user32
        MONITOR_DEFAULTTONEAREST = 2

        class MONITORINFO(ctypes.Structure):
            _fields_ = [
                ("cbSize", ctypes.wintypes.DWORD),
                ("rcMonitor", ctypes.wintypes.RECT),
                ("rcWork", ctypes.wintypes.RECT),
                ("dwFlags", ctypes.wintypes.DWORD),
            ]

        if hwnd:
            hmon = user32.MonitorFromWindow(ctypes.wintypes.HWND(hwnd), MONITOR_DEFAULTTONEAREST)
            if hmon:
                mi = MONITORINFO()
                mi.cbSize = ctypes.sizeof(MONITORINFO)
                if user32.GetMonitorInfoW(hmon, ctypes.byref(mi)):
                    rc = mi.rcMonitor
                    w = int(rc.right - rc.left)
                    h = int(rc.bottom - rc.top)
                    if w > 0 and h > 0:
                        return {"left": int(rc.left), "top": int(rc.top), "width": w, "height": h}

        sw = int(user32.GetSystemMetrics(0) or 1920)
        sh = int(user32.GetSystemMetrics(1) or 1080)
        return {"left": 0, "top": 0, "width": sw, "height": sh}
    except Exception:
        return {"left": 0, "top": 0, "width": 1920, "height": 1080}


def _enforce_window_taskbar_style(hwnd, hide_from_taskbar=True):
    """فرض إخفاء نافذة NEXUS من شريط المهام وAlt+Tab عبر WS_EX_TOOLWINDOW بدون إعادة إنشاء مقبض WinForms"""
    if sys.platform != "win32" or not hwnd:
        return
    try:
        user32 = ctypes.windll.user32
        GWL_EXSTYLE = -20
        WS_EX_TOOLWINDOW = 0x00000080
        WS_EX_APPWINDOW = 0x00040000
        get_long = getattr(user32, "GetWindowLongPtrW", user32.GetWindowLongW)
        set_long = getattr(user32, "SetWindowLongPtrW", user32.SetWindowLongW)
        ex_style = int(get_long(hwnd, GWL_EXSTYLE))
        if hide_from_taskbar:
            next_ex_style = (ex_style | WS_EX_TOOLWINDOW) & ~WS_EX_APPWINDOW
        else:
            next_ex_style = (ex_style | WS_EX_APPWINDOW) & ~WS_EX_TOOLWINDOW
        if next_ex_style != ex_style:
            set_long(hwnd, GWL_EXSTYLE, next_ex_style)
    except Exception:
        pass


def _sync_winforms_bounds_ui(left, top, width, height, activate=False, z_order_bottom=False, hide_from_taskbar=True):
    """ضبط أبعاد نافذة WinForms على خيط الواجهة الرئيسي بدون لمس FormBorderStyle حتى لا يعود للظهور في شريط المهام"""
    if sys.platform != "win32":
        return
    try:
        if len(webview.windows) == 0:
            return
        native = getattr(webview.windows[0], "native", None)
        if not native:
            return
        import clr
        clr.AddReference("System.Windows.Forms")
        clr.AddReference("System.Drawing")
        from System.Drawing import Rectangle, Size

        def _apply():
            try:
                native.MaximumSize = Size(0, 0)
                native.Bounds = Rectangle(int(left), int(top), int(width), int(height))
                hwnd_val = _find_nexus_hwnd()
                if hwnd_val:
                    _enforce_window_taskbar_style(hwnd_val, hide_from_taskbar=hide_from_taskbar)
                    import ctypes.wintypes
                    user32 = ctypes.windll.user32
                    z_hwnd = ctypes.wintypes.HWND(1 if z_order_bottom else 0)
                    flags = 0x0020 | 0x0040  # SWP_FRAMECHANGED | SWP_SHOWWINDOW
                    if not activate:
                        flags |= 0x0010  # SWP_NOACTIVATE
                    user32.SetWindowPos(
                        ctypes.wintypes.HWND(hwnd_val),
                        z_hwnd,
                        int(left),
                        int(top),
                        int(width),
                        int(height),
                        flags,
                    )
                if activate:
                    native.Activate()
            except Exception:
                pass

        if hasattr(native, "InvokeRequired") and native.InvokeRequired:
            native.BeginInvoke(clr.System.Action(_apply))
        else:
            _apply()
    except Exception:
        pass


def _apply_windows_fullscreen_bounds(enable=True):
    """توسيع النافذة على كامل الشاشة فوق شريط المهام أو إعادتها لحدود سطح المهام بسلاسة"""
    if sys.platform != "win32":
        return {"ok": True, "fullscreen": bool(enable)}
    hwnd = _find_nexus_hwnd()
    if not hwnd:
        return {"ok": False, "fullscreen": bool(enable)}
    try:
        import ctypes.wintypes
        user32 = ctypes.windll.user32
        user32.SetWindowPos.argtypes = [
            ctypes.wintypes.HWND,
            ctypes.wintypes.HWND,
            ctypes.c_int,
            ctypes.c_int,
            ctypes.c_int,
            ctypes.c_int,
            ctypes.c_uint,
        ]
        user32.SetWindowPos.restype = ctypes.wintypes.BOOL
        HWND_TOP = ctypes.wintypes.HWND(0)
        SWP_FRAMECHANGED = 0x0020
        SWP_SHOWWINDOW = 0x0040
        target_hwnd = ctypes.wintypes.HWND(hwnd)

        cfg = load_watched_config()
        hide_from_taskbar = bool(cfg.get("desktop_shell_mode", True)) and bool(
            cfg.get("desktop_hide_from_taskbar", True)
        )

        if enable:
            mon = _get_windows_monitor_rect(hwnd)
            _enforce_window_taskbar_style(hwnd, hide_from_taskbar=hide_from_taskbar)
            _sync_winforms_bounds_ui(
                int(mon["left"]),
                int(mon["top"]),
                int(mon["width"]),
                int(mon["height"]),
                activate=True,
                z_order_bottom=False,
                hide_from_taskbar=hide_from_taskbar,
            )
            user32.SetWindowPos(
                target_hwnd,
                HWND_TOP,
                int(mon["left"]),
                int(mon["top"]),
                int(mon["width"]),
                int(mon["height"]),
                SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            )
            try:
                user32.SetForegroundWindow(target_hwnd)
            except Exception:
                pass
            return {"ok": True, "fullscreen": True, "bounds": mon}

        if bool(cfg.get("desktop_shell_mode", True)):
            _apply_windows_desktop_shell(cfg=cfg, restore_if_minimized=True)
        return {"ok": True, "fullscreen": False}
    except Exception as e:
        return {"ok": False, "fullscreen": bool(enable), "error": str(e)}


def _apply_windows_desktop_shell(layer=None, cfg=None, restore_if_minimized=False):
    """
    تطبيق خصائص نظام سطح المكتب على نافذة ويندوز:
    - محاذاة دقيقة فوق شريط المهام (SPI_GETWORKAREA) بدون تغطية Taskbar
    - إخفاء من شريط المهام و Alt+Tab عبر WS_EX_TOOLWINDOW حتى لا يظهر كتطبيق تقليدي
    - تثبيت في طبقة سطح المكتب (HWND_BOTTOM) في الواجهة الرئيسية والارتفاع للواجهة (HWND_TOP) عند فتح الوحدات
    """
    global _DESKTOP_SHELL_CURRENT_LAYER
    with _DESKTOP_SHELL_LOCK:
        if cfg is None:
            cfg = load_watched_config()
        if layer in ("desktop", "foreground"):
            _DESKTOP_SHELL_CURRENT_LAYER = layer
        target_layer = _DESKTOP_SHELL_CURRENT_LAYER

        if sys.platform != "win32":
            return {"ok": True, "layer": target_layer, "workArea": _get_windows_work_area()}

        # لا نعيد تقليص النافذة لمساحة العمل فوق شريط المهام أثناء تفعيل وضع ملء الشاشة الكامل
        if _is_native_fullscreen_active():
            return {"ok": True, "layer": target_layer, "workArea": _get_windows_work_area(), "fullscreen": True}

        hwnd = _find_nexus_hwnd()
        wa = _get_windows_work_area()
        if not hwnd:
            return {"ok": False, "layer": target_layer, "workArea": wa}

        try:
            import ctypes.wintypes
            user32 = ctypes.windll.user32
            user32.SetWindowPos.argtypes = [
                ctypes.wintypes.HWND,
                ctypes.wintypes.HWND,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_int,
                ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.wintypes.BOOL
            GWL_EXSTYLE = -20
            WS_EX_TOOLWINDOW = 0x00000080
            WS_EX_APPWINDOW = 0x00040000
            HWND_TOP = ctypes.wintypes.HWND(0)
            HWND_BOTTOM = ctypes.wintypes.HWND(1)
            HWND_NOTOPMOST = ctypes.wintypes.HWND(-2)
            SWP_NOSIZE = 0x0001
            SWP_NOMOVE = 0x0002
            SWP_NOACTIVATE = 0x0010
            SWP_FRAMECHANGED = 0x0020
            SWP_SHOWWINDOW = 0x0040
            SW_SHOWNOACTIVATE = 4

            shell_enabled = bool(cfg.get("desktop_shell_mode", True))
            hide_from_taskbar = shell_enabled and bool(cfg.get("desktop_hide_from_taskbar", True))
            stay_above_taskbar = shell_enabled and bool(cfg.get("desktop_stay_above_taskbar", True))

            if restore_if_minimized and shell_enabled:
                try:
                    if user32.IsIconic(hwnd):
                        user32.ShowWindow(hwnd, SW_SHOWNOACTIVATE)
                except Exception:
                    pass

            get_long = getattr(user32, "GetWindowLongPtrW", user32.GetWindowLongW)
            set_long = getattr(user32, "SetWindowLongPtrW", user32.SetWindowLongW)
            ex_style = int(get_long(hwnd, GWL_EXSTYLE))
            next_ex_style = ex_style
            if hide_from_taskbar:
                next_ex_style = (next_ex_style | WS_EX_TOOLWINDOW) & ~WS_EX_APPWINDOW
            else:
                next_ex_style = (next_ex_style | WS_EX_APPWINDOW) & ~WS_EX_TOOLWINDOW

            if next_ex_style != ex_style:
                set_long(hwnd, GWL_EXSTYLE, next_ex_style)

            is_desktop_layer = bool(shell_enabled and target_layer == "desktop")
            z_insert = HWND_BOTTOM if is_desktop_layer else HWND_TOP
            flags = SWP_FRAMECHANGED | SWP_SHOWWINDOW
            if is_desktop_layer:
                flags |= SWP_NOACTIVATE

            target_hwnd = ctypes.wintypes.HWND(hwnd)
            if stay_above_taskbar:
                _sync_winforms_bounds_ui(
                    int(wa["left"]),
                    int(wa["top"]),
                    int(wa["width"]),
                    int(wa["height"]),
                    activate=False,
                    z_order_bottom=is_desktop_layer,
                    hide_from_taskbar=hide_from_taskbar,
                )
                user32.SetWindowPos(
                    target_hwnd,
                    z_insert,
                    int(wa["left"]),
                    int(wa["top"]),
                    int(wa["width"]),
                    int(wa["height"]),
                    flags,
                )
            else:
                user32.SetWindowPos(target_hwnd, z_insert, 0, 0, 0, 0, flags | SWP_NOMOVE | SWP_NOSIZE)

            if shell_enabled and bool(cfg.get("desktop_transparent", True)):
                _ensure_winforms_webview_transparency()

            return {
                "ok": True,
                "layer": target_layer,
                "workArea": wa,
                "monitorRect": _get_windows_monitor_rect(hwnd),
            }
        except Exception as e:
            return {"ok": False, "layer": target_layer, "workArea": wa, "error": str(e)}


def _start_desktop_shell_watchdog():
    """مراقب خفيف جداً يعيد ضبط حدود مساحة العمل فوق شريط المهام أو بعد اختصار Win+D بدون سرقة التركيز"""
    global _DESKTOP_SHELL_WATCHDOG_STARTED
    if sys.platform != "win32" or _DESKTOP_SHELL_WATCHDOG_STARTED:
        return
    _DESKTOP_SHELL_WATCHDOG_STARTED = True

    def _loop():
        last_wa = None
        while True:
            time.sleep(3.5)
            try:
                if len(webview.windows) == 0:
                    continue
                if _is_native_fullscreen_active():
                    continue
                cfg = load_watched_config()
                if not cfg.get("desktop_shell_mode", True):
                    continue
                wa = _get_windows_work_area()
                hwnd = _find_nexus_hwnd()
                if not hwnd:
                    continue
                is_iconic = False
                try:
                    is_iconic = bool(ctypes.windll.user32.IsIconic(hwnd))
                except Exception:
                    pass
                if is_iconic or (last_wa is not None and wa != last_wa):
                    _apply_windows_desktop_shell(cfg=cfg, restore_if_minimized=True)
                last_wa = wa
            except Exception:
                pass

    threading.Thread(target=_loop, daemon=True, name="nexus-desktop-shell-watchdog").start()


def _build_desktop_shell_status_payload(requires_restart=False, message=None):
    cfg = load_watched_config()
    is_win = sys.platform == "win32"
    startup_reg = _get_startup_enabled_win() if is_win else bool(cfg.get("launch_on_startup", False))
    wallpaper_path = _get_windows_wallpaper_path() if is_win else None
    try:
        opacity = float(cfg.get("desktop_widget_opacity", 0.34))
    except Exception:
        opacity = 0.34
    opacity = max(0.14, min(0.78, round(opacity, 2)))

    tb_info = _get_windows_taskbar_info() if is_win else {"autoHide": False, "edge": 3, "thickness": 48}
    payload = {
        "config": {
            "enabled": bool(cfg.get("desktop_shell_mode", True)),
            "transparentWidgets": bool(cfg.get("desktop_transparent", True)),
            "stayAboveTaskbar": bool(cfg.get("desktop_stay_above_taskbar", True)),
            "hideFromTaskbar": bool(cfg.get("desktop_hide_from_taskbar", True)),
            "syncWindowsWallpaper": bool(cfg.get("desktop_sync_wallpaper", True)),
            "launchOnStartup": bool(startup_reg),
            "widgetOpacity": opacity,
        },
        "platform": sys.platform,
        "isNativeDesktop": True,
        "isWindows": is_win,
        "startupSupported": is_win,
        "startupRegistered": bool(startup_reg),
        "wallpaperAvailable": bool(wallpaper_path),
        "currentLayer": _DESKTOP_SHELL_CURRENT_LAYER,
        "workArea": _get_windows_work_area(),
        "monitorRect": _get_windows_monitor_rect(_find_nexus_hwnd()),
        "taskbarAutoHide": bool(tb_info["autoHide"]),
        "taskbarThickness": int(tb_info["thickness"]),
        "requiresRestart": bool(requires_restart),
    }
    if message:
        payload["message"] = str(message)
    return payload


def _update_desktop_shell_config_py(patch):
    if not isinstance(patch, dict):
        patch = {}
    cfg = load_watched_config()
    prev_enabled = bool(cfg.get("desktop_shell_mode", True))
    prev_transparent = bool(cfg.get("desktop_transparent", True))

    def _pick_bool(camel, snake, current):
        if camel in patch and isinstance(patch[camel], bool):
            return patch[camel]
        if snake in patch and isinstance(patch[snake], bool):
            return patch[snake]
        return current

    cfg["desktop_shell_mode"] = _pick_bool("enabled", "desktop_shell_mode", prev_enabled)
    cfg["desktop_transparent"] = _pick_bool("transparentWidgets", "desktop_transparent", prev_transparent)
    cfg["desktop_stay_above_taskbar"] = _pick_bool(
        "stayAboveTaskbar",
        "desktop_stay_above_taskbar",
        bool(cfg.get("desktop_stay_above_taskbar", True)),
    )
    cfg["desktop_hide_from_taskbar"] = _pick_bool(
        "hideFromTaskbar",
        "desktop_hide_from_taskbar",
        bool(cfg.get("desktop_hide_from_taskbar", True)),
    )
    cfg["desktop_sync_wallpaper"] = _pick_bool(
        "syncWindowsWallpaper",
        "desktop_sync_wallpaper",
        bool(cfg.get("desktop_sync_wallpaper", True)),
    )

    raw_op = patch.get("widgetOpacity", patch.get("desktop_widget_opacity", None))
    if raw_op is not None:
        try:
            op_val = float(raw_op)
            if op_val == op_val:
                cfg["desktop_widget_opacity"] = max(0.14, min(0.78, round(op_val, 2)))
        except Exception:
            pass

    startup_msg = None
    if "launchOnStartup" in patch or "launch_on_startup" in patch:
        want_startup = _pick_bool(
            "launchOnStartup",
            "launch_on_startup",
            bool(cfg.get("launch_on_startup", False)),
        )
        cfg["launch_on_startup"] = want_startup
        if sys.platform == "win32":
            res = _set_startup_enabled_win(want_startup)
            startup_msg = res.get("message")
            cfg["launch_on_startup"] = bool(res.get("registered", want_startup))

    cfg["frameless"] = bool(cfg["desktop_shell_mode"])
    save_watched_config(cfg)

    if sys.platform == "win32":
        _apply_windows_desktop_shell(cfg=cfg)

    requires_restart = (
        bool(cfg["desktop_shell_mode"]) != prev_enabled
        or bool(cfg["desktop_transparent"]) != prev_transparent
    )
    msg = startup_msg or (
        "تم حفظ إعدادات نظام سطح المكتب — أعد تشغيل NEXUS لتطبيق تغيير الشفافية/الإطار الكامل"
        if requires_restart
        else "تم تحديث وتطبيق إعدادات نظام سطح المكتب فوراً"
    )
    return _build_desktop_shell_status_payload(requires_restart=requires_restart, message=msg)


def _hidden_subprocess_kwargs():
    """Prevent flashing CMD/conhost windows when spawning child processes on Windows."""
    if sys.platform != "win32":
        return {}
    kwargs = {
        "creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
    }
    try:
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 0
        kwargs["startupinfo"] = si
    except Exception:
        pass
    return kwargs

# السماح ببيانات وملفات PDF حتى 50 ميجابايت
bottle.BaseRequest.MEMFILE_MAX = 50 * 1024 * 1024
STARTUP_TIME = time.time()
DB_IO_LOCK = threading.RLock()
_STATE_MEM_CACHE = {"vault_dir": None, "state": None}
_LOAD_STATE_JSON_CACHE = {"key": None, "json": None}
_WALLPAPER_MEM_CACHE = {"key": None, "bytes": None, "mime": "image/jpeg"}
_BOOT_INDEX_CACHE = {"path": None, "mtime": None, "html": None}
_LAST_MIRROR_TS = 0.0
_BG_SYNC_STARTED = False
_FLUSH_LOCK = threading.Lock()
_PENDING_FLUSH_PAYLOAD = None
_FLUSH_TIMER = None


def _invalidate_boot_caches():
    _LOAD_STATE_JSON_CACHE["key"] = None
    _LOAD_STATE_JSON_CACHE["json"] = None


def _atomic_write_json(target_path, data, compact=False):
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    tmp_path = f"{target_path}.{threading.get_ident()}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        if compact:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, target_path)

# ضمان تشغيل ملفات MKV و MP4 وملفات PDF.js Worker (.mjs) داخل المشغل المدمج بدون مشاكل MIME على ويندوز
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/wasm', '.wasm')
mimetypes.add_type('video/mp4', '.mkv')
mimetypes.add_type('video/mp4', '.mp4')
mimetypes.add_type('video/mp4', '.m4v')
mimetypes.add_type('video/webm', '.webm')
mimetypes.add_type('text/vtt', '.vtt')
mimetypes.add_type('text/plain', '.srt')

if getattr(sys, 'frozen', False):
    BASE_DIR = os.path.dirname(sys.executable)
    BUNDLE_DIR = getattr(sys, '_MEIPASS', BASE_DIR)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    BUNDLE_DIR = BASE_DIR

external_dist = os.path.join(BASE_DIR, "dist")
DIST_DIR = external_dist if os.path.exists(external_dist) else os.path.join(BUNDLE_DIR, "dist")

# إعداد مسار حفظ قاعدة البيانات خارج ملفات المشروع دائماً (في المسار الذي يحدده المستخدم على الكمبيوتر)
USER_HOME_DIR = os.path.expanduser("~")
USER_CONFIG_FILE = os.path.join(USER_HOME_DIR, ".nexus_life_os_config.json")
GLOBAL_BACKUP_DIR = os.path.join(USER_HOME_DIR, "Life_OS_Backup")
LEGACY_PROJECT_VAULT_DIR = os.path.join(BASE_DIR, "Life_OS")
OLD_EXE_VAULT_DIR = os.path.join(BASE_DIR, "NEXUS_Exe", "Life_OS")


def _is_inside_project_dir(target_path):
    if not target_path:
        return True
    try:
        abs_target = os.path.normcase(os.path.abspath(target_path))
        abs_base = os.path.normcase(os.path.abspath(BASE_DIR))
        return os.path.commonpath([abs_target, abs_base]) == abs_base
    except Exception:
        return False


def _get_default_computer_vault_dir():
    # إذا كان مجلد المستخدم المعتاد على الويندوز موجوداً، نستخدمه افتراضياً خارج ملفات المشروع
    win_custom_docs = "C:/Users/a88yn/Documents(1)"
    if os.path.exists(win_custom_docs):
        return "C:/Users/a88yn/Documents(1)/Life_OS"
    docs_dir = os.path.join(USER_HOME_DIR, "Documents")
    if os.path.exists(docs_dir):
        return os.path.join(docs_dir, "Life_OS").replace("\\", "/")
    return os.path.join(USER_HOME_DIR, "Life_OS_Data").replace("\\", "/")


DEFAULT_VAULT_DIR = _get_default_computer_vault_dir()
VAULT_DIR = DEFAULT_VAULT_DIR
STATE_FILE = os.path.join(VAULT_DIR, "nexus_data.json")
DB_FILE = os.path.join(VAULT_DIR, "database.json")
CONFIG_FILE = os.path.join(VAULT_DIR, "watched_folders.json")

GLOBAL_STATE_FILE = os.path.join(GLOBAL_BACKUP_DIR, "nexus_data.json")
GLOBAL_DB_FILE = os.path.join(GLOBAL_BACKUP_DIR, "database.json")
GLOBAL_CONFIG_FILE = os.path.join(GLOBAL_BACKUP_DIR, "watched_folders.json")

IMAGE_EXTS = {
    '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.svg', '.ico',
    '.jfif', '.jpe', '.apng', '.tif', '.tiff', '.heic', '.heif', '.dng', '.raw', '.cr2', '.nef'
}
VIDEO_EXTS = {
    '.mp4', '.webm', '.mkv', '.mov', '.avi', '.m4v', '.ogv', '.wmv', '.flv',
    '.ts', '.mts', '.m2ts', '.3gp', '.3g2', '.mpg', '.mpeg', '.vob', '.rmvb', '.rm',
    '.divx', '.f4v', '.asf', '.mxf'
}
TRANSCODE_VIDEO_EXTS = {
    '.avi', '.wmv', '.flv', '.ts', '.mts', '.m2ts', '.3gp', '.3g2',
    '.mpg', '.mpeg', '.vob', '.rmvb', '.rm', '.divx', '.f4v', '.asf', '.mxf'
}
BOOK_EXTS = {'.pdf', '.txt', '.md'}
AUDIO_EXTS = {
    '.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wma', '.aiff', '.aif', '.mka'
}

MIME_MAP_PY = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.jpe': 'image/jpeg',
    '.jfif': 'image/jpeg',
    '.png': 'image/png',
    '.apng': 'image/apng',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.bmp': 'image/bmp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.tif': 'image/tiff',
    '.tiff': 'image/tiff',
    '.heic': 'image/heic',
    '.heif': 'image/heif',
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mkv': 'video/x-matroska',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.ogv': 'video/ogg',
    '.flv': 'video/x-flv',
    '.f4v': 'video/x-flv',
    '.wmv': 'video/x-ms-wmv',
    '.asf': 'video/x-ms-asf',
    '.ts': 'video/mp2t',
    '.mts': 'video/mp2t',
    '.m2ts': 'video/mp2t',
    '.mpg': 'video/mpeg',
    '.mpeg': 'video/mpeg',
    '.vob': 'video/dvd',
    '.3gp': 'video/3gpp',
    '.3g2': 'video/3gpp2',
    '.rmvb': 'application/vnd.rn-realmedia-vbr',
    '.rm': 'application/vnd.rn-realmedia',
    '.divx': 'video/divx',
    '.mxf': 'application/mxf',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.srt': 'text/plain; charset=utf-8',
    '.vtt': 'text/vtt; charset=utf-8',
    '.ass': 'text/plain; charset=utf-8',
    '.ssa': 'text/plain; charset=utf-8',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.flac': 'audio/flac',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.oga': 'audio/ogg',
    '.opus': 'audio/opus',
    '.wma': 'audio/x-ms-wma',
    '.aiff': 'audio/aiff',
    '.aif': 'audio/aiff',
    '.mka': 'audio/x-matroska',
}

TEMP_MEDIA_REGISTRY_PY = {}
CONVERTED_IMAGE_CACHE_PY = {}
IMAGE_THUMB_CACHE_PY = {}
VIDEO_FRAME_CACHE_PY = {}
VIDEO_FRAME_FAILED_PY = set()
MEDIA_DIMS_CACHE_PY = {}
AUDIO_COVER_CACHE_PY = {}
THUMB_MEM_LOCK = threading.Lock()
ACTIVE_THUMB_LOCK = threading.Lock()
ACTIVE_THUMB_REQUESTS = 0
FFMPEG_SEMAPHORE_PY = threading.Semaphore(5)

# ==================== إدارة المسار الخارجي المخصص على الكمبيوتر والاسترجاع التلقائي ====================

def _update_vault_globals(target_dir):
    global VAULT_DIR, STATE_FILE, DB_FILE, CONFIG_FILE
    clean_dir = (target_dir or DEFAULT_VAULT_DIR).strip().strip('"').strip("'").replace("\\", "/")
    if _is_inside_project_dir(clean_dir):
        clean_dir = DEFAULT_VAULT_DIR
    VAULT_DIR = clean_dir
    STATE_FILE = os.path.join(VAULT_DIR, "nexus_data.json")
    DB_FILE = os.path.join(VAULT_DIR, "database.json")
    CONFIG_FILE = os.path.join(VAULT_DIR, "watched_folders.json")


def _norm_fs_path_py(raw_path):
    s = str(raw_path or "").strip().strip('"').strip("'").replace("\\", "/")
    while "//" in s and not s.startswith("//"):
        s = s.replace("//", "/")
    if len(s) > 1 and not (len(s) == 3 and s[1] == ":"):
        s = s.rstrip("/")
    return s


def _comp_fs_path_py(raw_path):
    norm = _norm_fs_path_py(raw_path)
    if sys.platform == "win32" or (len(norm) >= 2 and norm[1] == ":"):
        return norm.lower()
    return norm


def _is_path_inside_root_py(file_path, root_dir):
    cf = _comp_fs_path_py(file_path)
    cr = _comp_fs_path_py(root_dir)
    if not cf or not cr:
        return False
    if cf == cr:
        return True
    prefix = cr if cr.endswith("/") else f"{cr}/"
    return cf.startswith(prefix)


def _is_path_inside_any_root_py(file_path, roots):
    for r in roots or []:
        if _is_path_inside_root_py(file_path, r):
            return True
    return False


def _dedupe_folders_py(folders):
    out = []
    seen = set()
    for raw in folders or []:
        norm = _norm_fs_path_py(raw)
        comp = _comp_fs_path_py(norm)
        if norm and comp and comp not in seen:
            seen.add(comp)
            out.append(norm)
    return out


def _stable_file_id_py(prefix, norm_path):
    digest = hashlib.md5(norm_path.encode("utf-8", errors="replace")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def load_watched_config():
    # الأولوية لملف إعدادات المستخدم الثابت على الكمبيوتر خارج ملفات المشروع
    candidate_paths = [USER_CONFIG_FILE, GLOBAL_CONFIG_FILE, CONFIG_FILE]
    for path in candidate_paths:
        if path and os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, dict):
                        raw_vault = str(data.get("vault_dir", "")).strip().replace("\\", "/")
                        if not raw_vault or _is_inside_project_dir(raw_vault):
                            raw_vault = DEFAULT_VAULT_DIR
                        raw_op = data.get("desktop_widget_opacity", 0.34)
                        try:
                            safe_op = max(0.14, min(0.78, round(float(raw_op), 2)))
                        except Exception:
                            safe_op = 0.34
                        shell_enabled = bool(data.get("desktop_shell_mode", True))
                        return {
                            "vault_dir": raw_vault,
                            "media_folders": _dedupe_folders_py(data.get("media_folders", [])),
                            "books_folders": _dedupe_folders_py(data.get("books_folders", [])),
                            "tv_folders": _dedupe_folders_py(data.get("tv_folders", [])),
                            "music_folders": _dedupe_folders_py(data.get("music_folders", [])),
                            "notes_sync_folder": _norm_fs_path_py(data.get("notes_sync_folder", "")) or None,
                            "start_fullscreen": bool(data.get("start_fullscreen", False)),
                            "frameless": bool(data.get("frameless", shell_enabled)),
                            "desktop_shell_mode": shell_enabled,
                            "desktop_transparent": bool(data.get("desktop_transparent", True)),
                            "desktop_stay_above_taskbar": bool(data.get("desktop_stay_above_taskbar", True)),
                            "desktop_hide_from_taskbar": bool(data.get("desktop_hide_from_taskbar", True)),
                            "desktop_sync_wallpaper": bool(data.get("desktop_sync_wallpaper", True)),
                            "desktop_widget_opacity": safe_op,
                            "launch_on_startup": bool(data.get("launch_on_startup", False)),
                        }
            except Exception:
                pass
    return {
        "vault_dir": DEFAULT_VAULT_DIR,
        "media_folders": [],
        "books_folders": [],
        "tv_folders": [],
        "music_folders": [],
        "notes_sync_folder": None,
        "start_fullscreen": False,
        "frameless": True,
        "desktop_shell_mode": True,
        "desktop_transparent": True,
        "desktop_stay_above_taskbar": True,
        "desktop_hide_from_taskbar": True,
        "desktop_sync_wallpaper": True,
        "desktop_widget_opacity": 0.34,
        "launch_on_startup": False,
    }


def init_vault():
    os.makedirs(GLOBAL_BACKUP_DIR, exist_ok=True)
    cfg = load_watched_config()
    custom_vault = cfg.get("vault_dir") or DEFAULT_VAULT_DIR
    if _is_inside_project_dir(custom_vault):
        custom_vault = DEFAULT_VAULT_DIR

    _update_vault_globals(custom_vault)
    try:
        os.makedirs(VAULT_DIR, exist_ok=True)
    except Exception:
        _update_vault_globals(DEFAULT_VAULT_DIR)
        os.makedirs(VAULT_DIR, exist_ok=True)

    # ترحيل تلقائي لمرة واحدة إذا كانت هناك بيانات سابقة داخل مجلد المشروع القديم إلى مسار الكمبيوتر الخارجي
    for filename, global_f in [
        ("nexus_data.json", GLOBAL_STATE_FILE),
        ("database.json", GLOBAL_DB_FILE),
        ("watched_folders.json", GLOBAL_CONFIG_FILE)
    ]:
        target_f = os.path.join(VAULT_DIR, filename)
        legacy_f = os.path.join(LEGACY_PROJECT_VAULT_DIR, filename)
        old_exe_f = os.path.join(OLD_EXE_VAULT_DIR, filename)
        if not os.path.exists(target_f):
            if os.path.exists(global_f):
                try:
                    shutil.copy2(global_f, target_f)
                except Exception:
                    pass
            elif os.path.exists(legacy_f):
                try:
                    shutil.copy2(legacy_f, target_f)
                except Exception:
                    pass
            elif os.path.exists(old_exe_f):
                try:
                    shutil.copy2(old_exe_f, target_f)
                except Exception:
                    pass

    # إزالة مجلد Life_OS من داخل ملفات المشروع إن وجد حتى لا يتم الحفظ داخله أبداً
    if os.path.exists(LEGACY_PROJECT_VAULT_DIR) and os.path.abspath(LEGACY_PROJECT_VAULT_DIR) != os.path.abspath(VAULT_DIR):
        try:
            shutil.rmtree(LEGACY_PROJECT_VAULT_DIR, ignore_errors=True)
        except Exception:
            pass


def _mirror_to_global(force=False):
    """حفظ نسخة مطابقة من الإعدادات والنسخة الاحتياطية في مجلد المستخدم على الكمبيوتر (بتردد متوازن لمنع اللاق)"""
    global _LAST_MIRROR_TS
    now = time.time()
    if (not force) and (now - _LAST_MIRROR_TS < 60.0):
        return
    _LAST_MIRROR_TS = now
    try:
        os.makedirs(GLOBAL_BACKUP_DIR, exist_ok=True)
        if os.path.exists(STATE_FILE) and os.path.abspath(STATE_FILE) != os.path.abspath(GLOBAL_STATE_FILE):
            shutil.copy2(STATE_FILE, GLOBAL_STATE_FILE)
        if os.path.exists(DB_FILE) and os.path.abspath(DB_FILE) != os.path.abspath(GLOBAL_DB_FILE):
            shutil.copy2(DB_FILE, GLOBAL_DB_FILE)
        if os.path.exists(CONFIG_FILE) and os.path.abspath(CONFIG_FILE) != os.path.abspath(GLOBAL_CONFIG_FILE):
            shutil.copy2(CONFIG_FILE, GLOBAL_CONFIG_FILE)
    except Exception as e:
        print("Mirror backup warning:", e)


def save_watched_config(cfg):
    clean_vault = str(cfg.get("vault_dir") or VAULT_DIR or DEFAULT_VAULT_DIR).strip().replace("\\", "/")
    if _is_inside_project_dir(clean_vault):
        clean_vault = DEFAULT_VAULT_DIR
    cfg["vault_dir"] = clean_vault
    _update_vault_globals(clean_vault)
    os.makedirs(VAULT_DIR, exist_ok=True)
    try:
        with open(USER_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
        _invalidate_boot_caches()
        _mirror_to_global()
    except Exception as e:
        print("Error saving watched config:", e)


def register_watched_folder(category, folder_path):
    norm = _norm_fs_path_py(folder_path)
    if not norm or not os.path.isdir(norm):
        return
    cfg = load_watched_config()
    key = f"{category}_folders"
    folders = cfg.get(key, [])
    comp = _comp_fs_path_py(norm)
    if not any(_comp_fs_path_py(f) == comp for f in folders):
        folders.append(norm)
    cfg[key] = _dedupe_folders_py(folders)
    save_watched_config(cfg)


def _read_db_from_directory(folder_path):
    """فحص وقراءة قاعدة البيانات من أي مجلد يحدده المستخدم على الكمبيوتر"""
    if not folder_path or not os.path.exists(folder_path):
        return None
    db_candidate = os.path.join(folder_path, "database.json")
    state_candidate = os.path.join(folder_path, "nexus_data.json")

    if os.path.exists(db_candidate):
        try:
            with open(db_candidate, "r", encoding="utf-8") as f:
                raw = f.read().strip()
                if raw:
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict):
                        return parsed
        except Exception:
            pass

    if os.path.exists(state_candidate):
        try:
            with open(state_candidate, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    if isinstance(data.get("database"), dict):
                        return data["database"]
                    for v in data.get("local_storage", {}).values():
                        if isinstance(v, str) and v.strip().startswith("{"):
                            return json.loads(v)
        except Exception:
            pass
    return None


def load_persistent_state(use_cache=True):
    """قراءة بيانات قاعدة البيانات من المسار المخصص على الكمبيوتر (مع ذاكرة مؤقتة فورية لمنع إعادة قراءة الميجابايت)"""
    with DB_IO_LOCK:
        init_vault()
        if (
            use_cache
            and _STATE_MEM_CACHE["vault_dir"] == VAULT_DIR
            and isinstance(_STATE_MEM_CACHE["state"], dict)
        ):
            return _STATE_MEM_CACHE["state"]

        db_obj = _read_db_from_directory(VAULT_DIR)
        local_storage_obj = {}

        if db_obj is None and os.path.exists(STATE_FILE):
            try:
                with open(STATE_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, dict):
                        local_storage_obj = data.get("local_storage", {})
                        if isinstance(data.get("database"), dict):
                            db_obj = data["database"]
            except Exception as e:
                print("Error loading state file:", e)

        if db_obj is None:
            db_obj = _read_db_from_directory(GLOBAL_BACKUP_DIR)

        if isinstance(db_obj, dict):
            db_obj["vaultPath"] = VAULT_DIR.replace("\\", "/")
            db_obj["vaultLabel"] = os.path.basename(VAULT_DIR.rstrip("/\\")) or "Life_OS"

        res = {"local_storage": local_storage_obj, "database": db_obj}
        _STATE_MEM_CACHE["vault_dir"] = VAULT_DIR
        _STATE_MEM_CACHE["state"] = res
        return res


def _count_dict_items(d):
    if not isinstance(d, dict):
        return 0
    total = 0
    for v in d.values():
        if isinstance(v, list):
            total += len(v)
    return total


def _write_state_snapshot_to_disk(payload, cfg, force_mirror=False):
    with DB_IO_LOCK:
        try:
            os.makedirs(VAULT_DIR, exist_ok=True)
            db_part = payload.get("database")
            is_large = _count_dict_items(db_part) > 200
            if db_part is not None:
                _atomic_write_json(DB_FILE, db_part, compact=is_large)
            _atomic_write_json(STATE_FILE, payload, compact=is_large)
            _atomic_write_json(USER_CONFIG_FILE, cfg)
            _atomic_write_json(CONFIG_FILE, cfg)
            _mirror_to_global(force=force_mirror)
        except Exception as e:
            print("Error writing persistent state:", e)


def _flush_pending_disk_writes(force_mirror=False):
    global _PENDING_FLUSH_PAYLOAD, _FLUSH_TIMER
    with _FLUSH_LOCK:
        if _FLUSH_TIMER is not None:
            try:
                _FLUSH_TIMER.cancel()
            except Exception:
                pass
            _FLUSH_TIMER = None
        pending = _PENDING_FLUSH_PAYLOAD
        _PENDING_FLUSH_PAYLOAD = None
    if pending is not None:
        _write_state_snapshot_to_disk(pending[0], pending[1], force_mirror=force_mirror)


atexit.register(lambda: _flush_pending_disk_writes(force_mirror=True))


def _schedule_disk_flush(payload, cfg, delay_sec=0.35):
    global _PENDING_FLUSH_PAYLOAD, _FLUSH_TIMER
    with _FLUSH_LOCK:
        _PENDING_FLUSH_PAYLOAD = (payload, cfg)
        if _FLUSH_TIMER is not None:
            try:
                _FLUSH_TIMER.cancel()
            except Exception:
                pass
        t = threading.Timer(delay_sec, _flush_pending_disk_writes)
        t.daemon = True
        _FLUSH_TIMER = t
        t.start()


def save_persistent_state(local_storage_dict=None, db_obj=None, force_overwrite=False, defer_disk=False):
    """حفظ سريع وغير حاجب في المسار المحدد على الكمبيوتر (database.json و nexus_data.json) خارج ملفات المشروع"""
    with DB_IO_LOCK:
        init_vault()
        current = load_persistent_state(use_cache=True)

        is_early_boot = (not force_overwrite) and ((time.time() - STARTUP_TIME) < 3.5)

        if local_storage_dict is not None and isinstance(local_storage_dict, dict):
            if is_early_boot and len(current["local_storage"]) > 0 and len(local_storage_dict) == 0:
                pass
            else:
                merged_ls = dict(current["local_storage"])
                for k, v in local_storage_dict.items():
                    if v is None:
                        merged_ls.pop(k, None)
                    else:
                        merged_ls[k] = v
                        try:
                            parsed = json.loads(v)
                            if isinstance(parsed, dict) and len(parsed) >= 3 and db_obj is None:
                                db_obj = parsed
                        except Exception:
                            pass
                current["local_storage"] = merged_ls

        if db_obj is not None:
            if isinstance(db_obj, str):
                try:
                    db_obj = json.loads(db_obj)
                except Exception:
                    db_obj = None
            if isinstance(db_obj, dict):
                old_count = _count_dict_items(current.get("database"))
                new_count = _count_dict_items(db_obj)
                if not (is_early_boot and old_count > new_count and new_count == 0):
                    db_obj["vaultPath"] = VAULT_DIR.replace("\\", "/")
                    db_obj["vaultLabel"] = os.path.basename(VAULT_DIR.rstrip("/\\")) or "Life_OS"
                    current["database"] = db_obj

        _STATE_MEM_CACHE["vault_dir"] = VAULT_DIR
        _STATE_MEM_CACHE["state"] = current
        _invalidate_boot_caches()

        cfg = load_watched_config()
        cfg["vault_dir"] = VAULT_DIR.replace("\\", "/")

        payload = {
            "updated_at": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "watched_folders": cfg,
            "local_storage": current["local_storage"],
            "database": current["database"]
        }

        if defer_disk:
            _schedule_disk_flush(payload, cfg, delay_sec=0.4)
        else:
            _write_state_snapshot_to_disk(payload, cfg, force_mirror=False)


def _apply_audio_progress_fast_py(data_or_str):
    """تحديث فوري وخفيف جداً (~350 بايت) لآخر قصيدة وموضع التوقف بدون إرسال آلاف الصور"""
    try:
        if isinstance(data_or_str, str):
            payload = json.loads(data_or_str)
        elif isinstance(data_or_str, dict):
            payload = data_or_str
        else:
            return False
        session = payload.get("lastAudioSession")
        if not isinstance(session, dict):
            return False
        with DB_IO_LOCK:
            current = load_persistent_state(use_cache=True)
            db_obj = current.get("database")
            if not isinstance(db_obj, dict):
                return False
            db_obj["lastAudioSession"] = session
            last_id = payload.get("lastAudioTrackId")
            if isinstance(last_id, str) and last_id:
                db_obj["lastAudioTrackId"] = last_id
            elif session.get("kind") == "music" and session.get("id"):
                db_obj["lastAudioTrackId"] = session.get("id")
            safe_sec = max(0, int(float(session.get("resumeTime") or 0)))
            raw_dur = session.get("durationSec")
            safe_dur = int(float(raw_dur)) if isinstance(raw_dur, (int, float)) and raw_dur > 0 else None
            norm_path = str(session.get("originalPath") or "").strip().lower()
            sid = session.get("id")
            if session.get("kind") == "music" and isinstance(db_obj.get("audioTracks"), list):
                for tr in db_obj["audioTracks"]:
                    if isinstance(tr, dict) and (
                        tr.get("id") == sid
                        or (norm_path and str(tr.get("originalPath") or "").strip().lower() == norm_path)
                    ):
                        tr["resumeTime"] = safe_sec
                        if safe_dur:
                            tr["durationSec"] = safe_dur
                        break
            elif session.get("kind") == "video" and isinstance(db_obj.get("playedVideoHistory"), list):
                for pv in db_obj["playedVideoHistory"]:
                    if isinstance(pv, dict) and (
                        pv.get("id") == sid
                        or (norm_path and str(pv.get("originalPath") or "").strip().lower() == norm_path)
                    ):
                        pv["resumeTime"] = safe_sec
                        if safe_dur:
                            pv["durationSec"] = safe_dur
                        break
            save_persistent_state(db_obj=db_obj, force_overwrite=True, defer_disk=True)
            return True
    except Exception as e:
        print("Audio progress fast patch warning:", e)
        return False


def _bump_active_thumb_requests(delta):
    global ACTIVE_THUMB_REQUESTS
    with ACTIVE_THUMB_LOCK:
        ACTIVE_THUMB_REQUESTS = max(0, ACTIVE_THUMB_REQUESTS + delta)


def _warm_album_thumbnails_bg(pause_when_busy=True):
    """فهرسة دائمة لمصغرات الصور والفيديوهات وأبعادها الحقيقية وحفظها في القرص وقاعدة البيانات مرة واحدة للأبد"""
    try:
        from concurrent.futures import ThreadPoolExecutor

        state = load_persistent_state(use_cache=True)
        db_obj = state.get("database") or {}
        items = db_obj.get("mediaItems") or []
        if not isinstance(items, list) or not items:
            return {"warmed": 0, "dimsUpdated": 0}

        # Interleave newest & oldest so both ends become instant right away
        left = 0
        right = len(items) - 1
        ordered = []
        while left <= right:
            ordered.append(items[right])
            if left != right:
                ordered.append(items[left])
            left += 1
            right -= 1

        updates_by_id = {}
        updates_lock = threading.Lock()
        warmed_count = [0]

        def _process_one(it):
            if not isinstance(it, dict):
                return
            raw_orig = it.get("originalPath") or ""
            orig_path = _resolve_local_media_py(raw_orig) or raw_orig
            item_id = it.get("id") or ""
            if not orig_path or not item_id or not os.path.isfile(orig_path):
                return
            if pause_when_busy:
                while ACTIVE_THUMB_REQUESTS > 0:
                    time.sleep(0.15)
            mtype = it.get("mediaType")
            ext = os.path.splitext(orig_path)[1].lower()
            needs_ratio = not (
                isinstance(it.get("aspectRatio"), (int, float))
                and it.get("aspectRatio") > 0
                and isinstance(it.get("width"), (int, float))
                and it.get("width") > 0
                and isinstance(it.get("height"), (int, float))
                and it.get("height") > 0
            )
            dims = None
            try:
                if mtype == "video":
                    _extract_video_frame_jpeg_py(orig_path, 1, 420, skip_ram_cache=True)
                    if needs_ratio:
                        mt = int(os.path.getmtime(orig_path))
                        vf_hash = hashlib.md5(f"{orig_path}|1|420|{mt}".encode("utf-8", errors="replace")).hexdigest()
                        vf_disk = os.path.join(_get_thumb_cache_dir_py(), f"vf_{vf_hash}.jpg")
                        if os.path.isfile(vf_disk):
                            dims = _read_image_dims_fast_py(vf_disk)
                        if not dims:
                            info = _probe_media_py(orig_path)
                            if info.get("width", 0) > 0 and info.get("height", 0) > 0:
                                dims = (int(info["width"]), int(info["height"]))
                elif ext not in (".gif", ".svg"):
                    _extract_image_thumb_jpeg_py(orig_path, 420, skip_ram_cache=True)
                    if needs_ratio:
                        dims = _read_image_dims_fast_py(orig_path)
                elif needs_ratio:
                    dims = _read_image_dims_fast_py(orig_path)
            except Exception:
                dims = None

            if dims and dims[0] > 0 and dims[1] > 0:
                w_val, h_val = int(dims[0]), int(dims[1])
                ratio_val = round(w_val / h_val, 4)
                with updates_lock:
                    updates_by_id[item_id] = (w_val, h_val, ratio_val)
            with updates_lock:
                warmed_count[0] += 1

        max_workers = 2 if pause_when_busy else 4
        batch_size = 48
        for start in range(0, len(ordered), batch_size):
            if pause_when_busy:
                while ACTIVE_THUMB_REQUESTS > 0:
                    time.sleep(0.2)
            chunk = ordered[start:start + batch_size]
            with ThreadPoolExecutor(max_workers=max_workers) as pool:
                list(pool.map(_process_one, chunk))
            if pause_when_busy:
                time.sleep(0.01)

        if updates_by_id:
            with DB_IO_LOCK:
                latest_state = load_persistent_state(use_cache=True)
                latest_db = latest_state.get("database")
                if isinstance(latest_db, dict) and isinstance(latest_db.get("mediaItems"), list):
                    patched = 0
                    for m in latest_db["mediaItems"]:
                        if not isinstance(m, dict):
                            continue
                        upd = updates_by_id.get(m.get("id"))
                        if not upd:
                            continue
                        w_val, h_val, ratio_val = upd
                        m["width"] = w_val
                        m["height"] = h_val
                        m["aspectRatio"] = ratio_val
                        m["resolution"] = f"{w_val}×{h_val}"
                        patched += 1
                    if patched > 0:
                        ls_cur = latest_state.get("local_storage")
                        save_persistent_state(local_storage_dict=ls_cur, db_obj=latest_db, force_overwrite=True)
                        _LOAD_STATE_JSON_CACHE["key"] = None
                        _LOAD_STATE_JSON_CACHE["json"] = None
        return {"warmed": warmed_count[0], "dimsUpdated": len(updates_by_id)}
    except Exception:
        return {"warmed": 0, "dimsUpdated": 0}


def _schedule_background_sync(delay_sec=6.0):
    """تشغيل مزامنة المجلدات وتهيئة المصغرات في خيط خلفي صامت بعد إقلاع الواجهة حتى لا يتأخر فتح التطبيق أبداً"""
    global _BG_SYNC_STARTED
    if _BG_SYNC_STARTED:
        return
    _BG_SYNC_STARTED = True

    def _worker():
        try:
            time.sleep(delay_sec)
            auto_sync_database()
        except Exception as e:
            print("Background sync warning:", e)
        _warm_album_thumbnails_bg()

    t = threading.Thread(target=_worker, daemon=True)
    t.start()



def make_stream_url(full_path):
    norm = full_path.replace("\\", "/")
    return f"/api/local-file?path={urllib.parse.quote(norm, safe='')}"


def parse_se_ep(filename, idx):
    m = re.search(r'S(\d{1,2})\s*E(\d{1,3})', filename, re.I)
    if m:
        return int(m.group(1)), int(m.group(2))
    m2 = re.search(r'(?:Episode|Ep|الحلقة|حلقة|\bE|^|\s|-|_)(\d{1,3})(?:\b|_|\.)', filename, re.I)
    if m2:
        return 1, int(m2.group(1))
    return 1, idx + 1


# ==================== دوال المسح المباشر من القرص ====================

def _extract_jpeg_exif_orientation_py(buf, n):
    """قراءة علامة اتجاه EXIF (0x0112) من ترويسة JPEG بدون فك ضغط البكسلات"""
    offset = 2
    while offset + 4 < n:
        if buf[offset] != 0xFF:
            offset += 1
            continue
        while offset < n and buf[offset] == 0xFF:
            offset += 1
        if offset >= n:
            break
        marker = buf[offset]
        offset += 1
        if marker in (0xD9, 0xDA):
            break
        if 0xD0 <= marker <= 0xD8:
            continue
        if offset + 2 > n:
            break
        seg_len = struct.unpack(">H", buf[offset:offset + 2])[0]
        if seg_len < 2:
            break
        if marker == 0xE1 and offset + 16 <= n and buf[offset + 2:offset + 8] == b"Exif\x00\x00":
            tiff = offset + 8
            if tiff + 8 <= n:
                endian = "<" if buf[tiff:tiff + 2] == b"II" else ">" if buf[tiff:tiff + 2] == b"MM" else None
                if endian:
                    ifd_rel = struct.unpack(endian + "I", buf[tiff + 4:tiff + 8])[0]
                    ifd = tiff + ifd_rel
                    if ifd + 2 <= n:
                        count = struct.unpack(endian + "H", buf[ifd:ifd + 2])[0]
                        for idx in range(min(count, 64)):
                            ent = ifd + 2 + idx * 12
                            if ent + 12 > n:
                                break
                            tag = struct.unpack(endian + "H", buf[ent:ent + 2])[0]
                            if tag == 0x0112:
                                val = struct.unpack(endian + "H", buf[ent + 8:ent + 10])[0]
                                if 1 <= val <= 8:
                                    return val
                                break
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            break
        offset += seg_len
    return 1


def _read_image_dims_fast_py(file_path):
    try:
        with open(file_path, "rb") as f:
            buf = f.read(65536)
        n = len(buf)
        if n < 24:
            return None
        # PNG
        if buf[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", buf[16:24])
            return (w, h) if w > 0 and h > 0 else None
        # GIF
        if buf[:3] == b"GIF":
            w, h = struct.unpack("<HH", buf[6:10])
            return (w, h) if w > 0 and h > 0 else None
        # BMP
        if buf[:2] == b"BM" and n >= 26:
            w, h = struct.unpack("<ii", buf[18:26])
            w, h = abs(w), abs(h)
            return (w, h) if w > 0 and h > 0 else None
        # WebP
        if buf[:4] == b"RIFF" and buf[8:12] == b"WEBP" and n >= 30:
            chunk = buf[12:16]
            if chunk == b"VP8X":
                w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
                h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
                return (w, h) if w > 0 and h > 0 else None
            if chunk == b"VP8 ":
                w = struct.unpack("<H", buf[26:28])[0] & 0x3FFF
                h = struct.unpack("<H", buf[28:30])[0] & 0x3FFF
                return (w, h) if w > 0 and h > 0 else None
            if chunk == b"VP8L":
                b0, b1, b2, b3 = buf[21], buf[22], buf[23], buf[24]
                w = 1 + (b0 | ((b1 & 0x3F) << 8))
                h = 1 + (((b1 & 0xC0) >> 6) | (b2 << 2) | ((b3 & 0x0F) << 10))
                return (w, h) if w > 0 and h > 0 else None
        # JPEG (with automatic EXIF orientation swap for portrait 5/6/7/8)
        if buf[:2] == b"\xff\xd8":
            orient = _extract_jpeg_exif_orientation_py(buf, n)
            offset = 2
            while offset + 9 < n:
                if buf[offset] != 0xFF:
                    offset += 1
                    continue
                while offset < n and buf[offset] == 0xFF:
                    offset += 1
                if offset >= n:
                    break
                marker = buf[offset]
                offset += 1
                if marker in (0xD9, 0xDA):
                    break
                if 0xD0 <= marker <= 0xD8:
                    continue
                if offset + 2 > n:
                    break
                seg_len = struct.unpack(">H", buf[offset:offset + 2])[0]
                if seg_len < 2:
                    break
                if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                    if offset + 7 <= n:
                        h, w = struct.unpack(">HH", buf[offset + 3:offset + 7])
                        if w > 0 and h > 0:
                            return (h, w) if orient in (5, 6, 7, 8) else (w, h)
                    break
                offset += seg_len
    except Exception:
        pass
    # Fallback via Pillow for HEIC/TIFF/large-header EXIF images
    try:
        from PIL import Image
        with Image.open(file_path) as im:
            w, h = im.size
            if w > 0 and h > 0:
                orient = 1
                try:
                    exif = im.getexif()
                    if exif:
                        orient = int(exif.get(274, 1) or 1)
                except Exception:
                    orient = 1
                return (h, w) if orient in (5, 6, 7, 8) else (w, h)
    except Exception:
        pass
    return None


def _build_known_media_map_py(db_dict):
    known = {}
    if not isinstance(db_dict, dict):
        return known
    for it in (db_dict.get("mediaItems") or []):
        if not isinstance(it, dict):
            continue
        c = _comp_fs_path_py(it.get("originalPath"))
        if c and c not in known:
            known[c] = it
    return known


def _scan_media_dir(root_dir, known_by_comp=None):
    norm_root = _norm_fs_path_py(root_dir)
    if not norm_root or not os.path.isdir(norm_root):
        return [], ""
    folder_name = os.path.basename(norm_root.rstrip("/\\")) or norm_root
    items = []
    known_map = known_by_comp or {}
    for root, _, files in os.walk(norm_root):
        place = os.path.basename(root) or folder_name
        for file in sorted(files):
            ext = os.path.splitext(file)[1].lower()
            if ext not in IMAGE_EXTS and ext not in VIDEO_EXTS:
                continue
            full_path = os.path.join(root, file)
            if not os.path.isfile(full_path):
                continue
            norm_path = _norm_fs_path_py(full_path)
            is_vid = ext in VIDEO_EXTS
            stat = os.stat(full_path)
            dt = datetime.datetime.fromtimestamp(stat.st_mtime)
            iso_date = dt.strftime("%Y-%m-%d")
            year = dt.strftime("%Y")
            size_mb = f"{stat.st_size / (1024 * 1024):.2f} MB"
            dims = None
            if not is_vid:
                cached_item = known_map.get(_comp_fs_path_py(norm_path))
                if (
                    cached_item
                    and str(cached_item.get("fileSize") or "").strip().lower() == size_mb.lower()
                    and isinstance(cached_item.get("width"), (int, float))
                    and isinstance(cached_item.get("height"), (int, float))
                    and cached_item.get("width", 0) > 0
                    and cached_item.get("height", 0) > 0
                ):
                    dims = (int(cached_item["width"]), int(cached_item["height"]))
                else:
                    dims = _read_image_dims_fast_py(full_path)
            item_obj = {
                "id": _stable_file_id_py("native", norm_path),
                "title": os.path.splitext(file)[0],
                "mediaType": "video" if is_vid else "image",
                "dataUrl": make_stream_url(norm_path),
                "originalPath": norm_path,
                "fileSize": size_mb,
                "dateTaken": iso_date,
                "year": year,
                "place": place,
                "virtualAlbums": [],
                "resolution": f"{dims[0]}×{dims[1]}" if dims else ("فيديو أصلي (دائم)" if is_vid else "صورة أصلية (دائمة)"),
                "tags": [place, year, "فيديو" if is_vid else "صورة"],
                "notes": f"مرتبط مباشرة من القرص ({norm_path}) ويعمل دائماً.",
                "palette": ["#6366F1", "#8B5CF6", "#10B981", "#F59E0B", "#F43F5E", "#1E293B"],
                "folder": place
            }
            if dims:
                item_obj["width"] = dims[0]
                item_obj["height"] = dims[1]
                item_obj["aspectRatio"] = round(dims[0] / dims[1], 4)
            if is_vid:
                item_obj["thumbnailUrl"] = f"/api/video-frame?path={urllib.parse.quote(norm_path, safe='')}&time=1&w=420"
            items.append(item_obj)
    return items, folder_name


def _scan_audio_dir(root_dir):
    norm_root = _norm_fs_path_py(root_dir)
    if not norm_root or not os.path.isdir(norm_root):
        return [], ""
    folder_name = os.path.basename(norm_root.rstrip("/\\")) or norm_root
    tracks = []
    for root, _, files in os.walk(norm_root):
        sub_folder = os.path.basename(root) or folder_name
        for file in sorted(files):
            ext = os.path.splitext(file)[1].lower()
            is_audio = ext in AUDIO_EXTS
            is_video = (not is_audio) and (ext in VIDEO_EXTS)
            if not is_audio and not is_video:
                continue
            full_path = os.path.join(root, file)
            if not os.path.isfile(full_path):
                continue
            norm_path = _norm_fs_path_py(full_path)
            stat = os.stat(full_path)
            dt = datetime.datetime.fromtimestamp(stat.st_mtime)
            tracks.append({
                "id": _stable_file_id_py("native-audio", norm_path),
                "title": os.path.splitext(file)[0],
                "artist": sub_folder,
                "album": sub_folder,
                "folder": sub_folder,
                "fileName": file,
                "format": ext.lstrip(".").upper() or ("VIDEO" if is_video else "AUDIO"),
                "fileSize": f"{stat.st_size / (1024 * 1024):.2f} MB",
                "objectUrl": make_stream_url(norm_path),
                "originalPath": norm_path,
                "coverUrl": (
                    f"/api/video-frame?path={urllib.parse.quote(norm_path, safe='')}&time=1&w=420"
                    if is_video
                    else f"/api/audio-cover?path={urllib.parse.quote(norm_path, safe='')}"
                ),
                "favorite": False,
                "dateAdded": dt.strftime("%Y-%m-%d"),
                "mediaKind": "video" if is_video else "audio",
            })
    return tracks, folder_name


def _scan_books_dir(root_dir):
    norm_root = _norm_fs_path_py(root_dir)
    if not norm_root or not os.path.isdir(norm_root):
        return [], ""
    folder_name = os.path.basename(norm_root.rstrip("/\\")) or norm_root
    colors = [
        "from-amber-600 to-orange-900",
        "from-indigo-600 to-slate-900",
        "from-emerald-600 to-teal-900",
        "from-purple-600 to-indigo-950",
        "from-rose-600 to-zinc-900"
    ]
    books = []
    for root, _, files in os.walk(norm_root):
        for file in sorted(files):
            ext = os.path.splitext(file)[1].lower()
            if ext not in BOOK_EXTS:
                continue
            full_path = os.path.join(root, file)
            if not os.path.isfile(full_path):
                continue
            norm_path = _norm_fs_path_py(full_path)
            stat = os.stat(full_path)
            fmt = "txt" if ext == ".txt" else ("md" if ext == ".md" else "pdf")
            books.append({
                "id": _stable_file_id_py("native-bk", norm_path),
                "title": os.path.splitext(file)[0],
                "author": os.path.basename(root) or folder_name,
                "format": fmt,
                "progress": 0,
                "totalPages": 1,
                "currentPage": 1,
                "status": "Vault",
                "coverColor": colors[len(books) % len(colors)],
                "content": "",
                "originalPath": norm_path,
                "fileSize": f"{stat.st_size / (1024 * 1024):.2f} MB",
                "fileObjectUrl": make_stream_url(norm_path),
                "mimeType": "application/pdf" if fmt == "pdf" else "text/plain",
                "aiExtracted": False,
                "pageTheme": "white"
            })
    return books, folder_name


def _scan_tv_dir(root_dir):
    norm_root = _norm_fs_path_py(root_dir)
    if not norm_root or not os.path.isdir(norm_root):
        return [], ""
    folder_name = os.path.basename(norm_root.rstrip("/\\")) or norm_root
    episodes = []
    counter = 0
    for root, _, files in os.walk(norm_root):
        show_name = os.path.basename(root) or folder_name
        for file in sorted(files):
            ext = os.path.splitext(file)[1].lower()
            if ext not in VIDEO_EXTS:
                continue
            full_path = os.path.join(root, file)
            if not os.path.isfile(full_path):
                continue
            norm_path = _norm_fs_path_py(full_path)
            stat = os.stat(full_path)
            season, ep = parse_se_ep(file, counter)
            counter += 1
            episodes.append({
                "id": _stable_file_id_py("native-tv", norm_path),
                "title": os.path.splitext(file)[0],
                "showName": show_name,
                "seasonNumber": season,
                "episodeNumber": ep,
                "fileName": file,
                "originalPath": norm_path,
                "fileSize": f"{stat.st_size / (1024 * 1024):.1f} MB",
                "objectUrl": make_stream_url(norm_path),
                "watched": False
            })
    return episodes, folder_name


# ==================== المزامنة والمطابقة الفعلية مع القرص ====================

def _find_target_list_key(db_dict, candidate_keys, required_item_field, default_key):
    for k, v in db_dict.items():
        if isinstance(v, list) and len(v) > 0 and isinstance(v[0], dict):
            if required_item_field in v[0]:
                return k
    for k in candidate_keys:
        if k in db_dict and isinstance(db_dict[k], list):
            return k
    db_dict[default_key] = []
    return default_key


def _looks_like_real_fs_path_py(raw_path):
    p = _norm_fs_path_py(raw_path)
    if not p:
        return False
    if p.startswith("/") or p.startswith("//"):
        return True
    if len(p) >= 3 and p[1] == ":" and (p[2] == "/" or p[2] == "\\"):
        return True
    return False


def _merge_item_metadata_py(kind, existing_item, scanned_item):
    merged = dict(scanned_item)
    if kind == "media":
        merged["favorite"] = bool(existing_item.get("favorite", False))
        if isinstance(existing_item.get("virtualAlbums"), list) and len(existing_item["virtualAlbums"]) > 0:
            merged["virtualAlbums"] = existing_item["virtualAlbums"]
        if isinstance(existing_item.get("tags"), list) and len(existing_item["tags"]) > 0:
            merged["tags"] = existing_item["tags"]
        existing_notes = str(existing_item.get("notes") or "")
        if existing_notes and not existing_notes.startswith("مرتبط مباشرة من القرص ("):
            merged["notes"] = existing_notes
        if existing_item.get("width") and not merged.get("width"):
            merged["width"] = existing_item["width"]
        if existing_item.get("height") and not merged.get("height"):
            merged["height"] = existing_item["height"]
        if existing_item.get("aspectRatio") and not merged.get("aspectRatio"):
            merged["aspectRatio"] = existing_item["aspectRatio"]
        if existing_item.get("thumbnailUrl") and not merged.get("thumbnailUrl"):
            merged["thumbnailUrl"] = existing_item["thumbnailUrl"]
    elif kind == "books":
        merged["currentPage"] = existing_item.get("currentPage", scanned_item.get("currentPage", 1))
        merged["totalPages"] = existing_item.get("totalPages") or scanned_item.get("totalPages", 1)
        merged["progress"] = existing_item.get("progress", scanned_item.get("progress", 0))
        if existing_item.get("status"):
            merged["status"] = existing_item["status"]
        if existing_item.get("pageTheme"):
            merged["pageTheme"] = existing_item["pageTheme"]
        if existing_item.get("pages"):
            merged["pages"] = existing_item["pages"]
        if existing_item.get("coverColor"):
            merged["coverColor"] = existing_item["coverColor"]
    elif kind == "tv":
        merged["watched"] = bool(existing_item.get("watched", False))
        if existing_item.get("resumeTime"):
            merged["resumeTime"] = existing_item["resumeTime"]
        if existing_item.get("subtitleUrl"):
            merged["subtitleUrl"] = existing_item["subtitleUrl"]
    elif kind == "music":
        merged["favorite"] = bool(existing_item.get("favorite", False))
        if existing_item.get("resumeTime"):
            merged["resumeTime"] = existing_item["resumeTime"]
        if existing_item.get("playCount"):
            merged["playCount"] = existing_item["playCount"]
        if existing_item.get("durationSec"):
            merged["durationSec"] = existing_item["durationSec"]
        if existing_item.get("customOrder") is not None:
            merged["customOrder"] = existing_item["customOrder"]
    return merged


def _reconcile_collection_py(kind, existing_list, scanned_items, watched_folders, removed_folders, url_field):
    existing_items = [x for x in (existing_list or []) if isinstance(x, dict)]
    scanned = [x for x in (scanned_items or []) if isinstance(x, dict)]

    watched_clean = _dedupe_folders_py(watched_folders)
    removed_clean = _dedupe_folders_py(removed_folders)

    scanned_by_comp = {}
    scanned_by_sig = {}
    scanned_by_base = {}
    for s_item in scanned:
        sp = _norm_fs_path_py(s_item.get("originalPath"))
        if not sp:
            continue
        comp = _comp_fs_path_py(sp)
        if comp not in scanned_by_comp:
            scanned_by_comp[comp] = s_item
        base_lower = os.path.basename(sp).lower()
        size_label = str(s_item.get("fileSize") or "").strip().lower()
        sig = f"{base_lower}::{size_label}"
        scanned_by_sig.setdefault(sig, []).append(s_item)
        scanned_by_base.setdefault(base_lower, []).append(s_item)

    consumed_comps = set()
    next_items = []
    removed_count = 0
    moved_count = 0
    added_count = 0
    changed = False

    for ex in existing_items:
        orig_raw = ex.get("originalPath")
        has_real = _looks_like_real_fs_path_py(orig_raw)
        if not has_real:
            # عنصر مخصص/يدوي بدون مسار قرصي حقيقي (مثل كتاب ملخص داخلي) — نحتفظ به دائماً
            next_items.append(ex)
            continue

        norm_ex = _norm_fs_path_py(orig_raw)
        comp_ex = _comp_fs_path_py(norm_ex)

        # إذا أزيل المجلد الحاضن لهذا الملف ولم يعد مغطى بمجلد مراقب آخر
        if removed_clean and _is_path_inside_any_root_py(norm_ex, removed_clean) and not _is_path_inside_any_root_py(norm_ex, watched_clean):
            removed_count += 1
            changed = True
            continue

        # 1) تطابق مباشر مع ملف موجود ضمن المجلدات الممسوحة
        matched_scanned = scanned_by_comp.get(comp_ex)
        if matched_scanned and comp_ex not in consumed_comps:
            consumed_comps.add(comp_ex)
            merged = _merge_item_metadata_py(kind, ex, matched_scanned)
            if (
                ex.get("id") != merged.get("id")
                or ex.get(url_field) != merged.get(url_field)
                or ex.get("originalPath") != merged.get("originalPath")
                or ex.get("width") != merged.get("width")
                or ex.get("height") != merged.get("height")
                or ex.get("aspectRatio") != merged.get("aspectRatio")
            ):
                changed = True
            next_items.append(merged)
            continue

        # 2) الملف موجود على القرص خارج المجلدات المراقبة (أضيف كملف مفرق)
        if not _is_path_inside_any_root_py(norm_ex, watched_clean) and os.path.isfile(norm_ex):
            fixed = dict(ex)
            fixed["originalPath"] = norm_ex
            fixed[url_field] = make_stream_url(norm_ex)
            if fixed.get(url_field) != ex.get(url_field) or fixed.get("originalPath") != ex.get("originalPath"):
                changed = True
            next_items.append(fixed)
            continue

        # 3) الملف لم يعد في مساره القديم: نبحث عنه إذا نُقل إلى مجلد فرعي آخر ضمن الممسوحات لنقل تفضيلاته وتقدمه
        base_lower = os.path.basename(norm_ex).lower()
        size_label = str(ex.get("fileSize") or "").strip().lower()
        move_candidate = None
        for cand in scanned_by_sig.get(f"{base_lower}::{size_label}", []):
            cc = _comp_fs_path_py(_norm_fs_path_py(cand.get("originalPath")))
            if cc not in consumed_comps:
                move_candidate = cand
                break
        if move_candidate is None:
            unconsumed_same_name = [
                cand for cand in scanned_by_base.get(base_lower, [])
                if _comp_fs_path_py(_norm_fs_path_py(cand.get("originalPath"))) not in consumed_comps
            ]
            if len(unconsumed_same_name) == 1:
                move_candidate = unconsumed_same_name[0]

        if move_candidate is not None:
            cc = _comp_fs_path_py(_norm_fs_path_py(move_candidate.get("originalPath")))
            consumed_comps.add(cc)
            next_items.append(_merge_item_metadata_py(kind, ex, move_candidate))
            moved_count += 1
            changed = True
            continue

        # 4) الملف محذوف أو مفقود فعلياً من القرص — نحذفه من القائمة
        removed_count += 1
        changed = True

    # إضافة الملفات الجديدة المكتشفة في المجلدات المراقبة
    for s_item in scanned:
        sp = _norm_fs_path_py(s_item.get("originalPath"))
        if not sp:
            continue
        comp = _comp_fs_path_py(sp)
        if comp in consumed_comps:
            continue
        consumed_comps.add(comp)
        next_items.append(s_item)
        added_count += 1
        changed = True

    stats = {
        "added": added_count,
        "removed": removed_count,
        "moved": moved_count,
        "total": len(next_items),
        "changed": changed,
    }
    return next_items, stats


LEGACY_DEMO_IDS = {
    "media-1", "media-2", "media-3", "media-4", "media-5", "media-6",
    "bk-1", "bk-2", "bk-3", "bk-4", "bk-5", "bk-6",
    "ep-1", "ep-2", "ep-3",
    "note-1", "note-2",
    "goal-1", "goal-2",
    "st-1", "st-2", "st-3", "st-4", "st-5", "st-6"
}


POLLUTED_STREMIO_TITLES = {
    "Sr. Ávila", "Edera", "Game of Thrones", "Sr.", "L'Eclisse", "Happening"
}


def _is_polluted_stremio_item_py(item):
    if not isinstance(item, dict):
        return True
    item_id = str(item.get("id") or "")
    title = str(item.get("title") or "").strip()
    if item_id in LEGACY_DEMO_IDS:
        return True
    if item_id.startswith("st-sync-") or item.get("isRecentWatched") is True:
        return False
    streams = item.get("streams") if isinstance(item.get("streams"), list) else []
    has_bunny = any(
        isinstance(s, dict) and (
            "BigBuckBunny.mp4" in str(s.get("url") or "")
            or "gtv-videos-bucket/sample" in str(s.get("url") or "")
        )
        for s in streams
    )
    if item_id.startswith("st-live-") and (not item.get("inWatchlist") or has_bunny):
        return True
    if title in POLLUTED_STREMIO_TITLES and not item_id.startswith("st-custom-"):
        return True
    if has_bunny and not item_id.startswith("st-custom-"):
        return True
    return False


def _purge_legacy_demo_items(db_dict):
    """مسح أي بيانات افتراضية قديمة من قاعدة البيانات المحفوظة والإبقاء فقط على ملفات الجهاز"""
    if not isinstance(db_dict, dict):
        return False
    changed = False
    for key in ["mediaItems", "mediaGallery", "media", "gallery", "books", "bookItems", "library", "tvEpisodes", "localTvEpisodes", "episodes", "notes", "annualGoals", "stremioCatalog"]:
        if isinstance(db_dict.get(key), list):
            orig_len = len(db_dict[key])
            if key == "stremioCatalog":
                cleaned = [
                    item for item in db_dict[key]
                    if isinstance(item, dict) and not _is_polluted_stremio_item_py(item)
                ]
            else:
                cleaned = [
                    item for item in db_dict[key]
                    if isinstance(item, dict)
                    and item.get("id") not in LEGACY_DEMO_IDS
                    and not str(item.get("dataUrl", "")).startswith("data:image/svg+xml")
                ]
            if len(cleaned) != orig_len:
                db_dict[key] = cleaned
                changed = True
    return changed


def _reconcile_dict_with_watched_folders(
    db_dict,
    cfg,
    all_media,
    all_books,
    all_eps,
    all_audio=None,
    removed_media=None,
    removed_books=None,
    removed_tv=None,
    removed_music=None,
    categories=None,
):
    if not isinstance(db_dict, dict):
        return False, {}
    target_cats = set(categories) if categories else {"media", "books", "tv", "music"}
    changed = _purge_legacy_demo_items(db_dict)

    empty_stats = {"added": 0, "removed": 0, "moved": 0, "total": 0, "changed": False}
    media_stats = dict(empty_stats)
    books_stats = dict(empty_stats)
    tv_stats = dict(empty_stats)
    audio_stats = dict(empty_stats)

    if "media" in target_cats:
        mk = _find_target_list_key(db_dict, ["mediaItems", "mediaGallery", "media", "gallery", "galleryItems", "albumItems"], "mediaType", "mediaItems")
        next_media, media_stats = _reconcile_collection_py(
            "media",
            db_dict.get(mk, []),
            all_media,
            cfg.get("media_folders", []),
            removed_media or [],
            "dataUrl",
        )
        db_dict[mk] = next_media
        if mk != "mediaItems":
            db_dict["mediaItems"] = next_media
        if media_stats["changed"]:
            changed = True
    else:
        media_stats["total"] = len(db_dict.get("mediaItems") or [])

    if "books" in target_cats:
        bk = _find_target_list_key(db_dict, ["books", "bookItems", "library", "booksList"], "fileObjectUrl", "books")
        next_books, books_stats = _reconcile_collection_py(
            "books",
            db_dict.get(bk, []),
            all_books,
            cfg.get("books_folders", []),
            removed_books or [],
            "fileObjectUrl",
        )
        db_dict[bk] = next_books
        if bk != "books":
            db_dict["books"] = next_books
        if books_stats["changed"]:
            changed = True
    else:
        books_stats["total"] = len(db_dict.get("books") or [])

    if "tv" in target_cats:
        tk = _find_target_list_key(db_dict, ["tvEpisodes", "localTvEpisodes", "episodes", "tv", "localTv"], "episodeNumber", "tvEpisodes")
        next_tv, tv_stats = _reconcile_collection_py(
            "tv",
            db_dict.get(tk, []),
            all_eps,
            cfg.get("tv_folders", []),
            removed_tv or [],
            "objectUrl",
        )
        db_dict[tk] = next_tv
        if tk != "tvEpisodes":
            db_dict["tvEpisodes"] = next_tv
        if tv_stats["changed"]:
            changed = True
    else:
        tv_stats["total"] = len(db_dict.get("tvEpisodes") or [])

    if "music" in target_cats:
        next_audio, audio_stats = _reconcile_collection_py(
            "music",
            db_dict.get("audioTracks", []),
            all_audio or [],
            cfg.get("music_folders", []),
            removed_music or [],
            "objectUrl",
        )
        db_dict["audioTracks"] = next_audio
        if audio_stats["changed"]:
            changed = True
    else:
        audio_stats["total"] = len(db_dict.get("audioTracks") or [])

    return changed, {
        "media": media_stats,
        "books": books_stats,
        "tv": tv_stats,
        "music": audio_stats,
    }


def _scan_watched_collections_py(cfg, categories=None, known_media_by_comp=None):
    target_cats = set(categories) if categories else {"media", "books", "tv", "music"}
    all_media, all_books, all_eps, all_audio = [], [], [], []
    seen_m, seen_b, seen_t, seen_a = set(), set(), set(), set()

    if "media" in target_cats:
        for folder in cfg.get("media_folders", []):
            items, _ = _scan_media_dir(folder, known_by_comp=known_media_by_comp)
            for it in items:
                c = _comp_fs_path_py(it.get("originalPath"))
                if c and c not in seen_m:
                    seen_m.add(c)
                    all_media.append(it)

    if "books" in target_cats:
        for folder in cfg.get("books_folders", []):
            items, _ = _scan_books_dir(folder)
            for it in items:
                c = _comp_fs_path_py(it.get("originalPath"))
                if c and c not in seen_b:
                    seen_b.add(c)
                    all_books.append(it)

    if "tv" in target_cats:
        for folder in cfg.get("tv_folders", []):
            items, _ = _scan_tv_dir(folder)
            for it in items:
                c = _comp_fs_path_py(it.get("originalPath"))
                if c and c not in seen_t:
                    seen_t.add(c)
                    all_eps.append(it)

    if "music" in target_cats:
        for folder in cfg.get("music_folders", []):
            items, _ = _scan_audio_dir(folder)
            for it in items:
                c = _comp_fs_path_py(it.get("originalPath"))
                if c and c not in seen_a:
                    seen_a.add(c)
                    all_audio.append(it)

    return all_media, all_books, all_eps, all_audio


def _scan_all_watched_collections(cfg):
    return _scan_watched_collections_py(cfg)


def auto_sync_database():
    """فحص المجلدات المحفوظة ومطابقتها مع القرص (حذف المفقود والاحتفاظ بالموجود) وتحديث database.json و nexus_data.json"""
    init_vault()
    state = load_persistent_state()
    cfg = load_watched_config()
    all_media, all_books, all_eps, all_audio = _scan_all_watched_collections(cfg)

    changed = False
    if not isinstance(state.get("database"), dict):
        if all_media or all_books or all_eps or all_audio:
            state["database"] = {
                "mediaItems": [],
                "books": [],
                "tvEpisodes": [],
                "audioTracks": []
            }
            changed = True

    if isinstance(state.get("database"), dict):
        did_change, _ = _reconcile_dict_with_watched_folders(
            state["database"], cfg, all_media, all_books, all_eps, all_audio
        )
        if did_change:
            changed = True

    ls = state.get("local_storage", {})
    for k, v in list(ls.items()):
        if isinstance(v, str) and v.strip().startswith("{"):
            try:
                parsed = json.loads(v)
                did_change_ls, _ = _reconcile_dict_with_watched_folders(
                    parsed, cfg, all_media, all_books, all_eps, all_audio
                )
                if did_change_ls:
                    ls[k] = json.dumps(parsed, ensure_ascii=False)
                    state["database"] = parsed
                    changed = True
            except Exception:
                pass

    if changed:
        save_persistent_state(local_storage_dict=ls, db_obj=state.get("database"), force_overwrite=True)

    return state


def _apply_custom_vault_directory(target_dir, mode="auto", db_json_or_dict=None):
    """
    ربط مسار مجلد مخصص على الكمبيوتر خارج ملفات المشروع:
    - في وضع 'load' أو 'auto' (إذا كان المجلد يحتوي على database.json أو nexus_data.json): يأخذ البيانات من المجلد ويحملها للتطبيق.
    - في وضع 'save' أو إذا كان المجلد الجديد فارغاً: يحفظ قاعدة البيانات الحالية داخل المجلد المحدد.
    """
    if not target_dir or not str(target_dir).strip():
        return {"success": False, "vaultPath": VAULT_DIR, "message": "لم يتم تحديد مسار صالح"}

    raw_dir = str(target_dir).strip().strip('"').strip("'").replace("\\", "/")

    # إذا اختار المستخدم مجلداً رئيسياً يحتوي بداخله على مجلد فرعي Life_OS فيه قاعدة بيانات جاهزة، نتعرف عليه تلقائياً
    direct_db = _read_db_from_directory(raw_dir)
    sub_life_os = os.path.join(raw_dir, "Life_OS").replace("\\", "/")
    if direct_db is None and os.path.exists(sub_life_os) and _read_db_from_directory(sub_life_os) is not None:
        raw_dir = sub_life_os

    if _is_inside_project_dir(raw_dir):
        return {
            "success": False,
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "message": "لا يمكن حفظ قاعدة البيانات داخل ملفات المشروع. يرجى اختيار مسار آخر داخل الكمبيوتر (مثل المستندات أو القرص D:/ أو C:/)."
        }

    try:
        os.makedirs(raw_dir, exist_ok=True)
    except Exception as e:
        return {
            "success": False,
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "message": f"تعذر إنشاء أو الوصول إلى المسار المحدد ({raw_dir}): {e}"
        }

    existing_db = _read_db_from_directory(raw_dir)
    has_existing_data = isinstance(existing_db, dict) and (_count_dict_items(existing_db) > 0 or len(existing_db) > 0)

    cfg = load_watched_config()
    # إذا كان المجلد الجديد يحتوي على watched_folders.json خاص به، نقرأ المجلدات المربوطة منه أيضاً
    target_cfg_file = os.path.join(raw_dir, "watched_folders.json")
    if os.path.exists(target_cfg_file):
        try:
            with open(target_cfg_file, "r", encoding="utf-8") as f:
                loaded_cfg = json.load(f)
                if isinstance(loaded_cfg, dict):
                    for k in ["media_folders", "books_folders", "tv_folders"]:
                        if isinstance(loaded_cfg.get(k), list) and len(loaded_cfg[k]) > 0:
                            cfg[k] = loaded_cfg[k]
        except Exception:
            pass

    cfg["vault_dir"] = raw_dir
    save_watched_config(cfg)

    should_load = (mode == "load") or (mode == "auto" and has_existing_data)

    if should_load and existing_db is not None:
        state = auto_sync_database()
        final_db = state.get("database") or existing_db
        if isinstance(final_db, dict):
            final_db["vaultPath"] = raw_dir
            final_db["vaultLabel"] = os.path.basename(raw_dir.rstrip("/\\")) or "Life_OS"
        save_persistent_state(db_obj=final_db, force_overwrite=True)
        return {
            "success": True,
            "action": "loaded",
            "vaultPath": raw_dir,
            "rootLabel": raw_dir,
            "database": final_db,
            "message": f"تم ربط المسار وتحميل بيانات قاعدة البيانات من ({raw_dir}) بنجاح!"
        }
    else:
        parsed_input_db = None
        if isinstance(db_json_or_dict, str) and db_json_or_dict.strip().startswith("{"):
            try:
                parsed_input_db = json.loads(db_json_or_dict)
            except Exception:
                parsed_input_db = None
        elif isinstance(db_json_or_dict, dict):
            parsed_input_db = db_json_or_dict

        if isinstance(parsed_input_db, dict):
            parsed_input_db["vaultPath"] = raw_dir
            parsed_input_db["vaultLabel"] = os.path.basename(raw_dir.rstrip("/\\")) or "Life_OS"

        save_persistent_state(db_obj=parsed_input_db, force_overwrite=True)
        state = auto_sync_database()
        final_db = state.get("database") or parsed_input_db
        return {
            "success": True,
            "action": "saved",
            "vaultPath": raw_dir,
            "rootLabel": raw_dir,
            "database": final_db,
            "message": f"تم اعتماد المسار وحفظ بيانات قاعدة البيانات داخل ({raw_dir}) بنجاح!"
        }


# ==================== جسر الاتصال مع الواجهة (PyWebview Bridge) ====================

class NexusBridge:
    def __init__(self):
        self.is_fullscreen = True

    def load_db(self):
        state = load_persistent_state(use_cache=True)
        if state.get("database") is not None:
            _schedule_background_sync(delay_sec=6.0)
            return json.dumps(state["database"], ensure_ascii=False, separators=(",", ":"))
        # فقط عند عدم وجود قاعدة بيانات محفوظة نهائياً نمسح المجلدات لأول مرة
        state = auto_sync_database()
        if state.get("database") is not None:
            return json.dumps(state["database"], ensure_ascii=False, separators=(",", ":"))
        for v in state.get("local_storage", {}).values():
            if isinstance(v, str) and v.strip().startswith("{"):
                return v
        return ""

    def save_db(self, json_str):
        if not json_str:
            return
        save_persistent_state(db_obj=json_str, defer_disk=True)

    def save_audio_progress(self, json_str):
        if not json_str:
            return
        _apply_audio_progress_fast_py(json_str)

    def save_manga_page(self, project_id, file_name, base64_data):
        try:
            import base64
            init_vault()
            safe_proj = re.sub(r"[^a-zA-Z0-9_-]", "_", str(project_id or "manga_default"))[:64] or "manga_default"
            raw_name = os.path.basename(str(file_name or "page.png"))
            stem, ext = os.path.splitext(raw_name)
            ext = ext.lower() if ext.lower() in {
                ".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp", ".tif", ".tiff", ".heic", ".heif"
            } else ".png"
            safe_stem = re.sub(r"[^a-zA-Z0-9_\u0600-\u06FF-]", "_", stem)[:64] or "page"
            pages_root = os.path.realpath(os.path.join(VAULT_DIR, "Manga", safe_proj, "pages"))
            os.makedirs(pages_root, exist_ok=True)
            stored_name = f"{int(time.time() * 1000)}_{safe_stem}{ext}"
            target_path = os.path.realpath(os.path.join(pages_root, stored_name))
            if not target_path.startswith(pages_root + os.sep):
                return {"success": False, "message": "مسار غير مسموح"}
            raw_bytes = base64.b64decode(str(base64_data or ""))
            if not raw_bytes:
                return {"success": False, "message": "ملف الصورة فارغ"}
            with open(target_path, "wb") as f:
                f.write(raw_bytes)
            norm_path = target_path.replace("\\", "/")
            return {
                "success": True,
                "imageUrl": f"/api/local-file?path={urllib.parse.quote(norm_path, safe='')}",
                "originalPath": norm_path,
                "fileName": stored_name,
            }
        except Exception as e:
            return {"success": False, "message": str(e)}

    def get_vault_config(self):
        init_vault()
        return {
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "watchedFolders": load_watched_config()
        }

    def set_vault_path(self, custom_path, mode="auto", db_json=None):
        return _apply_custom_vault_directory(custom_path, mode=mode or "auto", db_json_or_dict=db_json)

    def pick_vault_folder(self, mode="auto", db_json=None):
        if len(webview.windows) == 0:
            return {"success": False, "vaultPath": VAULT_DIR, "message": "النافذة غير جاهزة"}
        picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
        if not picked or len(picked) == 0:
            return {"success": False, "vaultPath": VAULT_DIR, "message": "تم إلغاء اختيار المجلد"}
        return _apply_custom_vault_directory(picked[0], mode=mode or "auto", db_json_or_dict=db_json)

    # ===== التحكم الكامل بنافذة النظام، تحريكها للأعلى، وملء الشاشة بدون الشريط العلوي =====
    def _apply_fullscreen_state(self, want, persist=True):
        if len(webview.windows) == 0:
            self.is_fullscreen = False
            return {"fullscreen": False}
        win = webview.windows[0]
        target = bool(want)
        changed = target != bool(self.is_fullscreen)
        self.is_fullscreen = target
        cfg = load_watched_config()
        shell_mode = bool(cfg.get("desktop_shell_mode", True))

        if sys.platform == "win32" and shell_mode:
            # في وضع نظام سطح المكتب (بدون إطار) نوسّع النافذة مباشرةً على كامل الشاشة فوق شريط المهام
            _apply_windows_fullscreen_bounds(target)
        elif changed:
            try:
                win.toggle_fullscreen()
            except Exception:
                pass
            if sys.platform == "win32" and target:
                _apply_windows_fullscreen_bounds(True)

        if persist:
            cfg["start_fullscreen"] = self.is_fullscreen
            save_watched_config(cfg)
        return {"fullscreen": self.is_fullscreen}

    def toggle_fullscreen(self):
        return self._apply_fullscreen_state(not self.is_fullscreen, persist=True)

    def set_fullscreen(self, enable=True, persist=True):
        return self._apply_fullscreen_state(bool(enable), persist=bool(persist))

    def get_window_state(self):
        if len(webview.windows) > 0:
            win = webview.windows[0]
            return {
                "fullscreen": self.is_fullscreen,
                "x": getattr(win, "x", 0),
                "y": getattr(win, "y", 0),
                "width": getattr(win, "width", 1600),
                "height": getattr(win, "height", 960),
            }
        return {"fullscreen": self.is_fullscreen, "x": 0, "y": 0, "width": 1600, "height": 960}

    def move_window(self, x, y):
        if len(webview.windows) > 0:
            win = webview.windows[0]
            try:
                if self.is_fullscreen:
                    win.toggle_fullscreen()
                    self.is_fullscreen = False
                win.move(int(x), int(y))
                return {"ok": True, "x": int(x), "y": int(y)}
            except Exception as e:
                return {"ok": False, "error": str(e)}
        return {"ok": False}

    def move_window_by(self, dx, dy):
        if len(webview.windows) > 0:
            win = webview.windows[0]
            try:
                cur_x = int(getattr(win, "x", 0) or 0)
                cur_y = int(getattr(win, "y", 0) or 0)
                new_x = max(-200, cur_x + int(dx))
                new_y = max(0, cur_y + int(dy))
                win.move(new_x, new_y)
                return {"ok": True, "x": new_x, "y": new_y}
            except Exception as e:
                return {"ok": False, "error": str(e)}
        return {"ok": False}

    def snap_window_top(self):
        """رفع النافذة لأعلى الشاشة (0, 0) وتوسيطها أو تكبيرها فوراً"""
        if len(webview.windows) > 0:
            win = webview.windows[0]
            try:
                if self.is_fullscreen:
                    win.toggle_fullscreen()
                    self.is_fullscreen = False
                win.restore()
                win.move(0, 0)
                return {"ok": True, "x": 0, "y": 0}
            except Exception as e:
                return {"ok": False, "error": str(e)}
        return {"ok": False}

    def minimize_window(self):
        if len(webview.windows) > 0:
            webview.windows[0].minimize()
            return True
        return False

    def maximize_window(self):
        if len(webview.windows) > 0:
            win = webview.windows[0]
            try:
                win.move(0, 0)
                win.maximize()
            except Exception:
                pass
            return True
        return False

    def restore_window(self):
        if len(webview.windows) > 0:
            win = webview.windows[0]
            try:
                win.restore()
                win.move(0, 0)
            except Exception:
                pass
            return True
        return False

    def close_window(self):
        if len(webview.windows) > 0:
            webview.windows[0].destroy()
            return True
        return False

    def get_desktop_shell_status(self):
        return _build_desktop_shell_status_payload()

    def update_desktop_shell_config(self, cfg_or_json):
        patch = cfg_or_json
        if isinstance(cfg_or_json, str):
            try:
                patch = json.loads(cfg_or_json)
            except Exception:
                patch = {}
        return _update_desktop_shell_config_py(patch)

    def set_desktop_layer(self, layer="desktop"):
        safe_layer = "foreground" if str(layer) == "foreground" else "desktop"
        res = _apply_windows_desktop_shell(layer=safe_layer)
        return {"ok": bool(res.get("ok")), "layer": safe_layer, "workArea": res.get("workArea")}

    def set_startup_enabled(self, enabled=True):
        return _update_desktop_shell_config_py({"launchOnStartup": bool(enabled)})

    def reapply_desktop_bounds(self):
        res = _apply_windows_desktop_shell(restore_if_minimized=True)
        return {"ok": bool(res.get("ok")), "workArea": res.get("workArea")}

    def get_video_subtitles(self, video_path):
        return _discover_and_extract_subtitles(video_path)

    def pick_subtitle_file(self):
        if len(webview.windows) == 0:
            return None
        picked = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG, allow_multiple=False)
        if not picked or len(picked) == 0:
            return None
        sub_path = picked[0]
        if not os.path.exists(sub_path):
            return None
        try:
            with open(sub_path, "rb") as f:
                raw = f.read()
            try:
                content = raw.decode("utf-8")
            except Exception:
                content = raw.decode("windows-1256", errors="ignore")
            return {
                "id": f"custom-sub-{int(time.time())}",
                "label": f"ملف ترجمة خارجي — {os.path.basename(sub_path)}",
                "lang": "ar",
                "source": "companion",
                "content": content,
            }
        except Exception:
            return None

    def sync_vault_files(self, desired_folder_name, db_json):
        return self.pick_vault_folder(mode="auto", db_json=db_json)

    def scan_media_folder(self):
        if len(webview.windows) == 0:
            return {"items": [], "folderName": ""}
        picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
        if not picked or len(picked) == 0:
            return {"items": [], "folderName": ""}
        root_dir = picked[0]
        register_watched_folder("media", root_dir)
        items, folder_name = _scan_media_dir(root_dir)
        return {"items": items, "folderName": folder_name}

    def pick_media_files(self):
        if len(webview.windows) == 0:
            return []
        picked = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG, allow_multiple=True)
        if not picked:
            return []
        items = []
        for full_path in picked:
            ext = os.path.splitext(full_path)[1].lower()
            if ext not in IMAGE_EXTS and ext not in VIDEO_EXTS:
                continue
            norm_path = _norm_fs_path_py(full_path)
            _remember_external_opened_path_py(norm_path)
            file = os.path.basename(full_path)
            is_vid = ext in VIDEO_EXTS
            stat = os.stat(full_path)
            dt = datetime.datetime.fromtimestamp(stat.st_mtime)
            items.append({
                "id": _stable_file_id_py("native-file", norm_path),
                "title": os.path.splitext(file)[0],
                "mediaType": "video" if is_vid else "image",
                "dataUrl": make_stream_url(norm_path),
                "originalPath": norm_path,
                "fileSize": f"{stat.st_size / (1024 * 1024):.2f} MB",
                "dateTaken": dt.strftime("%Y-%m-%d"),
                "year": dt.strftime("%Y"),
                "place": "ملفات مختارة",
                "virtualAlbums": [],
                "resolution": "عرض مباشر دائم",
                "tags": [dt.strftime("%Y")],
                "notes": norm_path,
                "palette": ["#6366F1", "#8B5CF6", "#10B981", "#F59E0B", "#F43F5E", "#1E293B"],
                "folder": "ملفات متفرقة"
            })
        return items

    def pick_note_image(self):
        if len(webview.windows) == 0:
            return None
        picked = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG, allow_multiple=False)
        if not picked or len(picked) == 0:
            return None
        norm_path = picked[0].replace("\\", "/")
        _remember_external_opened_path_py(norm_path)
        name = os.path.splitext(os.path.basename(norm_path))[0]
        return {
            "objectUrl": make_stream_url(norm_path),
            "originalPath": norm_path,
            "fileName": name
        }

    def scan_books_folder(self):
        if len(webview.windows) == 0:
            return {"books": [], "folderName": ""}
        picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
        if not picked or len(picked) == 0:
            return {"books": [], "folderName": ""}
        root_dir = picked[0]
        register_watched_folder("books", root_dir)
        books, folder_name = _scan_books_dir(root_dir)
        return {"books": books, "folderName": folder_name}

    def pick_single_book(self):
        if len(webview.windows) == 0:
            return None
        picked = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG, allow_multiple=False)
        if not picked or len(picked) == 0:
            return None
        norm_path = _norm_fs_path_py(picked[0])
        file = os.path.basename(norm_path)
        ext = os.path.splitext(file)[1].lower()
        stat = os.stat(norm_path)
        fmt = "txt" if ext == ".txt" else ("md" if ext == ".md" else "pdf")
        return {
            "id": _stable_file_id_py("native-bk", norm_path),
            "title": os.path.splitext(file)[0],
            "author": "مكتبتي",
            "format": fmt,
            "progress": 0,
            "totalPages": 1,
            "currentPage": 1,
            "status": "Reading",
            "coverColor": "from-amber-600 to-orange-900",
            "content": "",
            "originalPath": norm_path,
            "fileSize": f"{stat.st_size / (1024 * 1024):.2f} MB",
            "fileObjectUrl": make_stream_url(norm_path),
            "mimeType": "application/pdf" if fmt == "pdf" else "text/plain",
            "aiExtracted": False,
            "pageTheme": "white"
        }

    def read_book_for_ocr(self, full_path):
        if not full_path or not os.path.exists(full_path):
            return {}
        ext = os.path.splitext(full_path)[1].lower()
        if ext == ".pdf" or ext in IMAGE_EXTS:
            mime, _ = mimetypes.guess_type(full_path)
            with open(full_path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("utf-8")
            return {"fileDataBase64": b64, "mimeType": mime or "application/pdf"}
        else:
            with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                return {"rawText": f.read()}

    def scan_tv_folder(self):
        if len(webview.windows) == 0:
            return {"episodes": [], "folderName": ""}
        picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
        if not picked or len(picked) == 0:
            return {"episodes": [], "folderName": ""}
        root_dir = picked[0]
        register_watched_folder("tv", root_dir)
        episodes, folder_name = _scan_tv_dir(root_dir)
        return {"episodes": episodes, "folderName": folder_name}

    def pick_tv_files(self):
        if len(webview.windows) == 0:
            return []
        picked = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG, allow_multiple=True)
        if not picked:
            return []
        episodes = []
        for idx, full_path in enumerate(picked):
            ext = os.path.splitext(full_path)[1].lower()
            if ext not in VIDEO_EXTS:
                continue
            norm_path = _norm_fs_path_py(full_path)
            _remember_external_opened_path_py(norm_path)
            file = os.path.basename(norm_path)
            parent_dir = os.path.basename(os.path.dirname(norm_path)) or "مسلسلاتي"
            stat = os.stat(norm_path)
            season, ep = parse_se_ep(file, idx)
            episodes.append({
                "id": _stable_file_id_py("native-tv", norm_path),
                "title": os.path.splitext(file)[0],
                "showName": parent_dir,
                "seasonNumber": season,
                "episodeNumber": ep,
                "fileName": file,
                "originalPath": norm_path,
                "fileSize": f"{stat.st_size / (1024 * 1024):.1f} MB",
                "objectUrl": make_stream_url(norm_path),
                "watched": False
            })
        return episodes

    def get_watched_folders(self):
        init_vault()
        return {
            "success": True,
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "watched": load_watched_config(),
        }

    def update_watched_folder(self, category, action, folder_path="", old_folder_path="", db_json=None):
        return _update_watched_folder_py(
            category=category,
            action=action,
            folder_path=folder_path,
            old_folder_path=old_folder_path,
            db_json=db_json,
            allow_native_dialog=True,
        )

    def rescan_watched_folders(self, category="all", db_json=None):
        return _rescan_watched_folders_py(category=category, db_json=db_json)

    def launch_external(self, target):
        try:
            if sys.platform == "win32":
                os.startfile(target)
            else:
                webbrowser.open(target)
        except Exception as e:
            print("Launch error:", e)

    def pick_folder(self):
        if len(webview.windows) > 0:
            res = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
            if res and len(res) > 0:
                return res[0].replace("\\", "/")
        return ""

    def pick_file(self):
        if len(webview.windows) > 0:
            res = webview.windows[0].create_file_dialog(webview.OPEN_DIALOG)
            if res and len(res) > 0:
                picked_path = res[0]
                _remember_external_opened_path_py(picked_path)
                return picked_path.replace("\\", "/")
        return ""

    def open_vault_folder(self, custom_path=None):
        init_vault()
        target = (custom_path or VAULT_DIR).strip().replace("/", os.sep)
        if not os.path.exists(target):
            target = VAULT_DIR.replace("/", os.sep)
        if sys.platform == "win32":
            os.startfile(target)

    def reveal_in_explorer(self, target_path, is_directory=False):
        return _reveal_in_explorer_py(target_path, is_directory=bool(is_directory))

    def get_snapshot_settings(self):
        return {
            "success": True,
            "defaultDir": _get_default_documents_dir_py().replace("\\", "/"),
        }

    def save_video_snapshot(self, payload_json=None):
        data = {}
        if isinstance(payload_json, dict):
            data = payload_json
        elif isinstance(payload_json, str) and payload_json.strip():
            try:
                data = json.loads(payload_json)
            except Exception:
                data = {}
        return _save_video_snapshot_py(
            image_data_url=str(data.get("imageDataUrl") or ""),
            original_path=str(data.get("originalPath") or ""),
            title=str(data.get("title") or "NEXUS_Video"),
            time_sec=float(data.get("timeSec") or 0.0),
            target_dir=str(data.get("targetDir") or ""),
        )

    def import_notion_payload(self, mode="files", zip_base64="", files_json=None, folder_path="", current_notes_json=None):
        return _import_notion_payload_py(
            mode=mode,
            zip_base64=zip_base64,
            files_list=files_json,
            folder_path=folder_path,
            current_notes=current_notes_json,
            allow_native_dialog=True,
        )

    def sync_notes_folder(self, action="sync_now", folder_path="", notes_json=None):
        return _sync_notes_folder_py(
            action=action,
            folder_path=folder_path,
            client_notes=notes_json,
            allow_native_dialog=True,
        )


# ==================== محرك اكتشاف واستخراج الترجمات المدمجة والمصاحبة (MKV / MP4 / SRT / ASS) ====================

def _resolve_local_video_path(raw_input):
    if not raw_input:
        return None
    cleaned = urllib.parse.unquote(str(raw_input).strip())
    if cleaned.startswith("/api/local-file"):
        parsed = urllib.parse.urlparse(cleaned)
        qs = urllib.parse.parse_qs(parsed.query)
        if "path" in qs and len(qs["path"]) > 0:
            cleaned = qs["path"][0]
    cleaned = cleaned.split("#")[0]
    if os.path.exists(cleaned) and os.path.isfile(cleaned):
        return os.path.abspath(cleaned)
    return None


def _format_srt_timestamp_py(sec):
    safe = max(0.0, float(sec))
    h = int(safe // 3600)
    m = int((safe % 3600) // 60)
    s = int(safe % 60)
    ms = int(round((safe - int(safe)) * 1000))
    return f"{h:02d}:{m:02d}:{s:02d},{min(999, ms):03d}"


def _read_vint_py(buf, offset):
    if offset >= len(buf):
        return None
    first = buf[offset]
    if first == 0:
        return None
    length = 1
    mask = 0x80
    while length <= 8 and (first & mask) == 0:
        length += 1
        mask >>= 1
    if length > 8 or offset + length > len(buf):
        return None
    raw = first
    value = first & (mask - 1)
    all_ones = (value == mask - 1)
    for i in range(1, length):
        b = buf[offset + i]
        raw = (raw << 8) | b
        value = (value << 8) | b
        if b != 0xFF:
            all_ones = False
    return raw, value, length, all_ones


def _read_uint_py(buf, offset, size):
    val = 0
    end = min(len(buf), offset + size)
    for i in range(offset, end):
        val = (val << 8) | buf[i]
    return val


def _extract_mkv_embedded_subtitles_py(resolved_path):
    """محلل Matroska (.mkv / .webm) مدمج بلغة بايثون لاستخراج الترجمات المدمجة حتى بدون ffmpeg مع دعم فك ضغط zlib"""
    tracks_out = []
    try:
        file_size = os.path.getsize(resolved_path)
        with open(resolved_path, "rb") as f:
            header_buf = f.read(min(file_size, 4 * 1024 * 1024))
            if len(header_buf) < 4 or header_buf[:4] != b"\x1a\x45\xdf\xa3":
                return []

            if b"\x16\x54\xae\x6b" not in header_buf and file_size > len(header_buf):
                f.seek(0)
                header_buf = f.read(min(file_size, 16 * 1024 * 1024))

            timecode_scale_ns = 1000000
            mkv_sub_tracks = {}

            i = 0
            limit = len(header_buf) - 8
            while i < limit:
                if header_buf[i:i+3] == b"\x2a\xd7\xb1":
                    v = _read_vint_py(header_buf, i + 3)
                    if v and 1 <= v[1] <= 8:
                        val = _read_uint_py(header_buf, i + 3 + v[2], v[1])
                        if val > 0:
                            timecode_scale_ns = val
                if header_buf[i:i+4] == b"\x16\x54\xae\x6b":
                    sz = _read_vint_py(header_buf, i + 4)
                    if sz:
                        t_pos = i + 4 + sz[2]
                        t_end = min(len(header_buf), t_pos + sz[1])
                        while t_pos < t_end:
                            entry_id = _read_vint_py(header_buf, t_pos)
                            if not entry_id:
                                break
                            t_pos += entry_id[2]
                            entry_size = _read_vint_py(header_buf, t_pos)
                            if not entry_size:
                                break
                            t_pos += entry_size[2]
                            if entry_id[0] == 0xAE:
                                pos = t_pos
                                end = min(t_end, t_pos + entry_size[1])
                                track_num = 0
                                track_type = 0
                                codec_id = ""
                                lang = ""
                                name = ""
                                while pos < end:
                                    id_v = _read_vint_py(header_buf, pos)
                                    if not id_v:
                                        break
                                    pos += id_v[2]
                                    sz_v = _read_vint_py(header_buf, pos)
                                    if not sz_v:
                                        break
                                    pos += sz_v[2]
                                    d_start = pos
                                    d_end = min(end, d_start + sz_v[1])
                                    if id_v[0] == 0xD7:
                                        track_num = _read_uint_py(header_buf, d_start, sz_v[1])
                                    elif id_v[0] == 0x83:
                                        track_type = _read_uint_py(header_buf, d_start, sz_v[1])
                                    elif id_v[0] == 0x86:
                                        codec_id = header_buf[d_start:d_end].decode("utf-8", errors="ignore").strip("\x00").strip()
                                    elif id_v[0] in (0x22B59C, 0x22B59D):
                                        lang = header_buf[d_start:d_end].decode("utf-8", errors="ignore").strip("\x00").strip()
                                    elif id_v[0] == 0x536E:
                                        name = header_buf[d_start:d_end].decode("utf-8", errors="ignore").strip("\x00").strip()
                                    pos = d_end
                                is_sub = (
                                    track_type == 0x11
                                    or codec_id.startswith("S_TEXT/")
                                    or codec_id.startswith("S_UTF8")
                                    or codec_id.startswith("S_ASS")
                                    or codec_id.startswith("S_SSA")
                                    or "WEBVTT" in codec_id
                                )
                                if track_num > 0 and is_sub and "VOBSUB" not in codec_id and "PGS" not in codec_id:
                                    mkv_sub_tracks[track_num] = {
                                        "trackNumber": track_num,
                                        "codecId": codec_id or "S_TEXT/UTF8",
                                        "lang": lang or "und",
                                        "name": name or "",
                                        "cues": []
                                    }
                            t_pos += entry_size[1]
                        break
                i += 1

            if not mkv_sub_tracks:
                return []

            time_scale_sec = timecode_scale_ns / 1e9

            def clean_payload(raw_bytes, codec):
                payload = raw_bytes
                if len(payload) >= 2 and payload[0] == 0x78 and payload[1] in (0x01, 0x5E, 0x9C, 0xDA):
                    try:
                        payload = zlib.decompress(payload)
                    except Exception:
                        try:
                            payload = zlib.decompress(payload, -15)
                        except Exception:
                            pass
                try:
                    txt = payload.decode("utf-8")
                except Exception:
                    txt = payload.decode("windows-1256", errors="ignore")
                txt = txt.replace("\x00", "").strip()
                if not txt:
                    return ""
                if "ASS" in codec or "SSA" in codec or re.match(r"^\d+,\d+,", txt):
                    parts = txt.split(",", 8)
                    if len(parts) >= 9:
                        txt = parts[8]
                    if re.search(r"\\p[1-9]", txt):
                        return ""
                    txt = re.sub(r"\{[^}]*\}", "", txt).replace("\\N", "\n").replace("\\n", "\n").replace("\\h", " ").strip()
                else:
                    txt = re.sub(r"\{[^}]*\}", "", txt).strip()
                return txt

            chunk_sz = 16 * 1024 * 1024
            overlap = 64 * 1024
            file_offset = 0
            scan_start_time = time.time()

            while file_offset < file_size:
                total_cues = sum(len(t["cues"]) for t in mkv_sub_tracks.values())
                elapsed = time.time() - scan_start_time
                if elapsed > 3.8 and total_cues > 40:
                    break
                if elapsed > 6.0:
                    break

                f.seek(file_offset)
                chunk = f.read(min(chunk_sz, file_size - file_offset))
                if len(chunk) <= 12:
                    break
                pos = 0
                c_len = len(chunk)
                while pos < c_len - 12:
                    idx = chunk.find(b"\x1f\x43\xb6\x75", pos)
                    if idx == -1 or idx >= c_len - 12:
                        break
                    pos = idx
                    c_size = _read_vint_py(chunk, pos + 4)
                    if not c_size:
                        pos += 1
                        continue
                    c_pos = pos + 4 + c_size[2]
                    c_end = c_len if c_size[3] else min(c_len, c_pos + c_size[1])
                    cluster_tc = 0
                    while c_pos < c_end - 4:
                        if chunk[c_pos:c_pos+4] == b"\x1f\x43\xb6\x75":
                            break
                        el_id = _read_vint_py(chunk, c_pos)
                        if not el_id:
                            break
                        c_pos += el_id[2]
                        el_sz = _read_vint_py(chunk, c_pos)
                        if not el_sz:
                            break
                        c_pos += el_sz[2]
                        el_start = c_pos
                        el_end = c_end if el_sz[3] else min(c_len, el_start + el_sz[1])
                        if el_id[0] == 0xE7:
                            cluster_tc = _read_uint_py(chunk, el_start, el_sz[1])
                        elif el_id[0] == 0xA3:
                            tr_v = _read_vint_py(chunk, el_start)
                            if tr_v and tr_v[1] in mkv_sub_tracks:
                                tr = mkv_sub_tracks[tr_v[1]]
                                hdr_len = tr_v[2] + 3
                                if el_start + hdr_len < el_end:
                                    rel = (chunk[el_start + tr_v[2]] << 8) | chunk[el_start + tr_v[2] + 1]
                                    signed_rel = rel - 0x10000 if rel >= 0x8000 else rel
                                    text = clean_payload(chunk[el_start + hdr_len:el_end], tr["codecId"])
                                    if text:
                                        start_s = (cluster_tc + signed_rel) * time_scale_sec
                                        tr["cues"].append((start_s, start_s + 3.5, text))
                        elif el_id[0] == 0xA0:
                            bg_pos = el_start
                            matched_tr = None
                            b_start_s = 0.0
                            b_dur_u = 0
                            b_text = ""
                            while bg_pos < el_end - 2:
                                s_id = _read_vint_py(chunk, bg_pos)
                                if not s_id:
                                    break
                                bg_pos += s_id[2]
                                s_sz = _read_vint_py(chunk, bg_pos)
                                if not s_sz:
                                    break
                                bg_pos += s_sz[2]
                                s_start = bg_pos
                                s_end = min(el_end, s_start + s_sz[1])
                                if s_id[0] == 0xA1:
                                    tr_v = _read_vint_py(chunk, s_start)
                                    if not tr_v or tr_v[1] not in mkv_sub_tracks:
                                        break
                                    matched_tr = mkv_sub_tracks[tr_v[1]]
                                    hdr_len = tr_v[2] + 3
                                    if s_start + hdr_len <= s_end:
                                        rel = (chunk[s_start + tr_v[2]] << 8) | chunk[s_start + tr_v[2] + 1]
                                        signed_rel = rel - 0x10000 if rel >= 0x8000 else rel
                                        b_start_s = (cluster_tc + signed_rel) * time_scale_sec
                                        b_text = clean_payload(chunk[s_start + hdr_len:s_end], matched_tr["codecId"])
                                elif s_id[0] == 0x9B:
                                    b_dur_u = _read_uint_py(chunk, s_start, s_sz[1])
                                bg_pos = s_end
                            if matched_tr and b_text:
                                dur_s = b_dur_u * time_scale_sec if b_dur_u > 0 else 3.2
                                matched_tr["cues"].append((b_start_s, b_start_s + dur_s, b_text))
                        if el_end <= c_pos:
                            break
                        c_pos = el_end
                    pos = max(pos + 4, c_pos)
                if file_offset + len(chunk) >= file_size:
                    break
                file_offset += len(chunk) - overlap

            for tr_num, tr in mkv_sub_tracks.items():
                if tr["cues"]:
                    tr["cues"].sort(key=lambda x: x[0])
                    srt_blocks = []
                    for idx_c, (st, en, tx) in enumerate(tr["cues"], 1):
                        srt_blocks.append(f"{idx_c}\n{_format_srt_timestamp_py(st)} --> {_format_srt_timestamp_py(max(st + 0.8, en))}\n{tx}")
                    srt_text = "\n\n".join(srt_blocks)
                    has_ar = bool(re.search(r"[\u0600-\u06FF]", srt_text))
                    lang_label = "العربية" if (has_ar or re.search(r"ar|ara", tr["lang"], re.I)) else ("English" if re.search(r"en|eng", tr["lang"], re.I) else tr["lang"])
                    tracks_out.append({
                        "id": f"mkv-ebml-{tr_num}",
                        "label": f"{(tr['name'] + ' • ') if tr['name'] else ''}ترجمة مدمجة {lang_label} ({len(tr['cues'])} جملة)",
                        "lang": "ar" if has_ar else tr["lang"],
                        "source": "embedded",
                        "content": srt_text
                    })
    except Exception as e:
        print("MKV subtitle parse note:", e)
    return tracks_out


def _extract_mp4_embedded_subtitles_py(resolved_path):
    """محلل MP4 / MOV (tx3g / wvtt / sbtl) مدمج بلغة بايثون لاستخراج الترجمات المدمجة بسرعة فائقة"""
    tracks_out = []
    try:
        file_size = os.path.getsize(resolved_path)
        with open(resolved_path, "rb") as f:
            head = f.read(12)
            if len(head) < 12 or head[4:8] != b"ftyp":
                return []

            moov_buf = None
            top_off = 0
            while top_off + 8 <= file_size:
                f.seek(top_off)
                hdr = f.read(16)
                if len(hdr) < 8:
                    break
                atom_sz = struct.unpack(">I", hdr[:4])[0]
                atom_tp = hdr[4:8]
                hdr_sz = 8
                if atom_sz == 1 and len(hdr) >= 16:
                    atom_sz = struct.unpack(">Q", hdr[8:16])[0]
                    hdr_sz = 16
                elif atom_sz == 0:
                    atom_sz = file_size - top_off
                if atom_sz < hdr_sz:
                    break
                if atom_tp == b"moov" and (atom_sz - hdr_sz) <= 48 * 1024 * 1024:
                    f.seek(top_off + hdr_sz)
                    moov_buf = f.read(atom_sz - hdr_sz)
                    break
                top_off += atom_sz

            if not moov_buf:
                return []

            def iter_atoms(buf, start=0, end=None):
                if end is None:
                    end = len(buf)
                res = []
                p = start
                while p + 8 <= end:
                    sz = struct.unpack(">I", buf[p:p+4])[0]
                    tp = buf[p+4:p+8].decode("ascii", errors="ignore")
                    h = 8
                    if sz == 1 and p + 16 <= end:
                        sz = struct.unpack(">Q", buf[p+8:p+16])[0]
                        h = 16
                    elif sz == 0:
                        sz = end - p
                    if sz < h or p + sz > end:
                        break
                    res.append((tp, p + h, p + sz))
                    p += sz
                return res

            mp4_sub_idx = 0
            for tp, tr_s, tr_e in iter_atoms(moov_buf):
                if tp != "trak":
                    continue
                for m_tp, md_s, md_e in iter_atoms(moov_buf, tr_s, tr_e):
                    if m_tp != "mdia":
                        continue
                    timescale = 1000
                    lang_code = "und"
                    handler_type = ""
                    stbl_bounds = None
                    for c_tp, c_s, c_e in iter_atoms(moov_buf, md_s, md_e):
                        if c_tp == "mdhd" and (c_e - c_s) >= 20:
                            ver = moov_buf[c_s]
                            ts_off = c_s + 20 if ver == 1 else c_s + 12
                            if ts_off + 6 <= c_e:
                                timescale = struct.unpack(">I", moov_buf[ts_off:ts_off+4])[0] or 1000
                                l_bits = struct.unpack(">H", moov_buf[ts_off+4:ts_off+6])[0]
                                c1 = ((l_bits >> 10) & 0x1F) + 0x60
                                c2 = ((l_bits >> 5) & 0x1F) + 0x60
                                c3 = (l_bits & 0x1F) + 0x60
                                if c1 >= 0x61 and c2 >= 0x61 and c3 >= 0x61:
                                    lang_code = chr(c1) + chr(c2) + chr(c3)
                        elif c_tp == "hdlr" and (c_e - c_s) >= 12:
                            handler_type = moov_buf[c_s+8:c_s+12].decode("ascii", errors="ignore")
                        elif c_tp == "minf":
                            for mi_tp, mi_s, mi_e in iter_atoms(moov_buf, c_s, c_e):
                                if mi_tp == "stbl":
                                    stbl_bounds = (mi_s, mi_e)

                    if not stbl_bounds or handler_type not in ("sbtl", "text", "subp", "clcp"):
                        continue

                    stts_entries = []
                    stsc_entries = []
                    sample_sizes = []
                    default_sample_sz = 0
                    sample_count = 0
                    chunk_offsets = []

                    for st_tp, s_s, s_e in iter_atoms(moov_buf, stbl_bounds[0], stbl_bounds[1]):
                        if st_tp == "stts" and (s_e - s_s) >= 8:
                            cnt = struct.unpack(">I", moov_buf[s_s+4:s_s+8])[0]
                            p = s_s + 8
                            for _ in range(cnt):
                                if p + 8 > s_e:
                                    break
                                c_v, d_v = struct.unpack(">II", moov_buf[p:p+8])
                                stts_entries.append((c_v, d_v))
                                p += 8
                        elif st_tp == "stsc" and (s_e - s_s) >= 8:
                            cnt = struct.unpack(">I", moov_buf[s_s+4:s_s+8])[0]
                            p = s_s + 8
                            for _ in range(cnt):
                                if p + 12 > s_e:
                                    break
                                fc, spc, _ = struct.unpack(">III", moov_buf[p:p+12])
                                stsc_entries.append((fc, spc))
                                p += 12
                        elif st_tp == "stsz" and (s_e - s_s) >= 12:
                            default_sample_sz, sample_count = struct.unpack(">II", moov_buf[s_s+4:s_s+12])
                            if default_sample_sz == 0:
                                p = s_s + 12
                                for _ in range(sample_count):
                                    if p + 4 > s_e:
                                        break
                                    sample_sizes.append(struct.unpack(">I", moov_buf[p:p+4])[0])
                                    p += 4
                        elif st_tp == "stco" and (s_e - s_s) >= 8:
                            cnt = struct.unpack(">I", moov_buf[s_s+4:s_s+8])[0]
                            p = s_s + 8
                            for _ in range(cnt):
                                if p + 4 > s_e:
                                    break
                                chunk_offsets.append(struct.unpack(">I", moov_buf[p:p+4])[0])
                                p += 4
                        elif st_tp == "co64" and (s_e - s_s) >= 8:
                            cnt = struct.unpack(">I", moov_buf[s_s+4:s_s+8])[0]
                            p = s_s + 8
                            for _ in range(cnt):
                                if p + 8 > s_e:
                                    break
                                chunk_offsets.append(struct.unpack(">Q", moov_buf[p:p+8])[0])
                                p += 8

                    total_samples = sample_count or len(sample_sizes)
                    if total_samples == 0 or not chunk_offsets:
                        continue

                    durations = []
                    for c_v, d_v in stts_entries:
                        for _ in range(c_v):
                            if len(durations) >= total_samples:
                                break
                            durations.append(d_v)

                    cues = []
                    cur_sample = 0
                    cur_ticks = 0
                    for c_idx, ch_off in enumerate(chunk_offsets):
                        if cur_sample >= total_samples:
                            break
                        chunk_num = c_idx + 1
                        spc = 1
                        for fc, s_per_c in stsc_entries:
                            if fc <= chunk_num:
                                spc = s_per_c
                            else:
                                break
                        byte_cursor = ch_off
                        for _ in range(spc):
                            if cur_sample >= total_samples:
                                break
                            sz = default_sample_sz if default_sample_sz > 0 else (sample_sizes[cur_sample] if cur_sample < len(sample_sizes) else 0)
                            dur = durations[cur_sample] if cur_sample < len(durations) else timescale * 2
                            st_sec = cur_ticks / timescale
                            en_sec = (cur_ticks + dur) / timescale
                            if 2 < sz <= 65536 and byte_cursor + sz <= file_size:
                                f.seek(byte_cursor)
                                s_buf = f.read(sz)
                                txt = ""
                                if len(s_buf) >= 2:
                                    pref_len = struct.unpack(">H", s_buf[:2])[0]
                                    if 0 < pref_len <= len(s_buf) - 2:
                                        txt = s_buf[2:2+pref_len].decode("utf-8", errors="ignore").strip()
                                    elif len(s_buf) >= 8 and s_buf[4:8] == b"vttc":
                                        for b_tp, b_s, b_e in iter_atoms(s_buf):
                                            if b_tp == "vttc":
                                                for sb_tp, sb_s, sb_e in iter_atoms(s_buf, b_s, b_e):
                                                    if sb_tp == "payl":
                                                        txt = s_buf[sb_s:sb_e].decode("utf-8", errors="ignore").strip()
                                if txt:
                                    cues.append((st_sec, max(st_sec + 0.8, en_sec), txt))
                            byte_cursor += sz
                            cur_ticks += dur
                            cur_sample += 1

                    if cues:
                        mp4_sub_idx += 1
                        srt_blocks = [
                            f"{idx_c}\n{_format_srt_timestamp_py(st)} --> {_format_srt_timestamp_py(en)}\n{tx}"
                            for idx_c, (st, en, tx) in enumerate(cues, 1)
                        ]
                        srt_text = "\n\n".join(srt_blocks)
                        has_ar = bool(re.search(r"[\u0600-\u06FF]", srt_text))
                        tracks_out.append({
                            "id": f"mp4-embedded-{mp4_sub_idx}",
                            "label": f"ترجمة مدمجة MP4 ({'العربية' if has_ar else lang_code} • {len(cues)} جملة)",
                            "lang": "ar" if has_ar else lang_code,
                            "source": "embedded",
                            "content": srt_text
                        })
    except Exception as e:
        print("MP4 subtitle parse note:", e)
    return tracks_out


def _discover_and_extract_subtitles(raw_video_path):
    resolved_path = _resolve_local_video_path(raw_video_path)
    if not resolved_path or not os.path.exists(resolved_path):
        return {"tracks": []}

    # كاش سريع على القرص حسب المسار وتاريخ التعديل والحجم لتفعيل الترجمة المدمجة فوراً في الفتح المتكرر
    sub_cache_path = ""
    try:
        st = os.stat(resolved_path)
        cache_key = hashlib.md5(f"{resolved_path}|{int(st.st_mtime)}|{st.st_size}".encode("utf-8", errors="ignore")).hexdigest()
        sub_cache_path = os.path.join(_get_thumb_cache_dir_py(), f"subs_v2_{cache_key}.json")
        if os.path.isfile(sub_cache_path):
            with open(sub_cache_path, "r", encoding="utf-8") as cf:
                cached_data = json.load(cf)
                if isinstance(cached_data, dict) and isinstance(cached_data.get("tracks"), list):
                    return {"tracks": cached_data["tracks"]}
    except Exception:
        sub_cache_path = ""

    tracks = []
    vid_dir = os.path.dirname(resolved_path)
    base_name = os.path.splitext(os.path.basename(resolved_path))[0].lower()

    dirs_to_scan = [
        vid_dir,
        os.path.join(vid_dir, "Subs"),
        os.path.join(vid_dir, "Subtitles"),
        os.path.join(vid_dir, "subs"),
        os.path.join(vid_dir, "ترجمة")
    ]
    ep_match = re.search(r"s(\d{1,2})[\s._-]*e(\d{1,3})", base_name, re.I) or re.search(r"(?:ep|episode|e|حلقة)[\s._-]*(\d{1,3})", base_name, re.I)

    for scan_dir in dirs_to_scan:
        if not os.path.exists(scan_dir):
            continue
        try:
            files = os.listdir(scan_dir)
            video_count = sum(1 for x in files if os.path.splitext(x)[1].lower() in VIDEO_EXTS)
            for f in files:
                f_ext = os.path.splitext(f)[1].lower()
                if f_ext not in {".srt", ".vtt", ".ass", ".ssa", ".sub"}:
                    continue
                f_base = os.path.splitext(f)[0].lower()
                is_exact = (
                    f_base == base_name
                    or f_base.startswith(base_name + ".")
                    or f_base.startswith(base_name + "_")
                    or f_base.startswith(base_name + " ")
                    or base_name.startswith(f_base)
                )
                is_same_ep = False
                if not is_exact and ep_match:
                    f_ep = re.search(r"s(\d{1,2})[\s._-]*e(\d{1,3})", f_base, re.I) or re.search(r"(?:ep|episode|e|حلقة)[\s._-]*(\d{1,3})", f_base, re.I)
                    if f_ep and f_ep.group(0).lower() == ep_match.group(0).lower():
                        is_same_ep = True
                if is_exact or is_same_ep or video_count == 1:
                    sub_full = os.path.join(scan_dir, f)
                    with open(sub_full, "rb") as sf:
                        raw_bytes = sf.read()
                    try:
                        text = raw_bytes.decode("utf-8")
                    except Exception:
                        text = raw_bytes.decode("windows-1256", errors="ignore")
                    text = text.lstrip("\ufeff")
                    lang_suffix = re.sub(r"^[._-\s]+", "", f_base.replace(base_name, "")) or "افتراضية"
                    is_ar_comp = bool(re.search(r"[\u0600-\u06FF]", text[:800])) or bool(re.search(r"ar|ara|عرب", lang_suffix, re.I))
                    tracks.append({
                        "id": f"comp-{f}",
                        "label": f"ترجمة مصاحبة ({lang_suffix}) — {f}",
                        "lang": "ar" if is_ar_comp else lang_suffix,
                        "source": "companion",
                        "content": text
                    })
        except Exception:
            pass

    # استخراج جميع مسارات الترجمة النصية المدمجة في تمريرة ffmpeg واحدة إلى ملفات مؤقتة (أسرع وأكثر استقراراً على ويندوز)
    ffmpeg_bin = shutil.which("ffmpeg")
    if ffmpeg_bin:
        probed_subs = []
        try:
            probe_proc = subprocess.Popen(
                [ffmpeg_bin, "-nostdin", "-hide_banner", "-i", resolved_path],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                **_hidden_subprocess_kwargs(),
            )
            try:
                _, probe_err = probe_proc.communicate(timeout=4.5)
            except subprocess.TimeoutExpired:
                probe_proc.kill()
                _, probe_err = probe_proc.communicate()
            err_lines = (probe_err or b"").decode("utf-8", errors="ignore").splitlines()
            sub_idx = 0
            for idx_line, line in enumerate(err_lines):
                m = re.search(r"Stream #\d+:\d+(?:\(([^)]+)\))?: Subtitle:\s*([a-zA-Z0-9_+-]+)(.*)", line, re.I)
                if not m:
                    continue
                lang_tag = (m.group(1) or "und").strip().lower()
                codec_name = (m.group(2) or "").strip().lower()
                rest_line = m.group(3) or ""
                is_bitmap = bool(re.search(r"pgs|dvd_subtitle|vobsub|hdmv_pgs|dvb_subtitle|xsub", codec_name, re.I))
                is_default = "(default)" in rest_line.lower()
                is_forced = "(forced)" in rest_line.lower()
                stream_title = ""
                for look_i in range(idx_line + 1, min(len(err_lines), idx_line + 6)):
                    if re.match(r"^\s*Stream #", err_lines[look_i], re.I):
                        break
                    tm = re.match(r"^\s*title\s*:\s*(.+)$", err_lines[look_i], re.I)
                    if tm:
                        stream_title = tm.group(1).strip()
                        break
                if not is_bitmap:
                    probed_subs.append({
                        "sub_index": sub_idx,
                        "lang": lang_tag,
                        "title": stream_title,
                        "is_default": is_default,
                        "is_forced": is_forced,
                    })
                sub_idx += 1
            probed_subs = probed_subs[:8]
        except Exception:
            probed_subs = []

        if probed_subs:
            import tempfile
            tmp_sub_dir = tempfile.mkdtemp(prefix="nexus_subs_")
            out_entries = []
            try:
                ff_args = [ffmpeg_bin, "-nostdin", "-hide_banner", "-loglevel", "error", "-i", resolved_path]
                for st_info in probed_subs:
                    out_file = os.path.join(tmp_sub_dir, f"track_{st_info['sub_index']}.srt")
                    out_entries.append((st_info, out_file))
                    ff_args.extend(["-map", f"0:s:{st_info['sub_index']}", "-vn", "-an", "-dn", "-c:s", "srt", "-f", "srt", out_file])
                proc = subprocess.Popen(
                    ff_args,
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.PIPE,
                    **_hidden_subprocess_kwargs(),
                )
                try:
                    proc.communicate(timeout=25.0)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.communicate()

                for st_info, out_file in out_entries:
                    if not os.path.isfile(out_file):
                        continue
                    try:
                        with open(out_file, "r", encoding="utf-8", errors="ignore") as sf:
                            srt_text = sf.read().lstrip("\ufeff")
                        if "-->" in srt_text:
                            has_ar = bool(re.search(r"[\u0600-\u06FF]", srt_text[:4000]))
                            is_ar_tag = bool(re.match(r"^(ar|ara|arabic)", st_info["lang"], re.I)) or bool(re.search(r"عرب|arab", st_info["title"], re.I))
                            lang_code = "ar" if (has_ar or is_ar_tag) else (st_info["lang"] or f"track-{st_info['sub_index'] + 1}")
                            suffix_parts = []
                            if st_info["title"]:
                                suffix_parts.append(st_info["title"])
                            elif has_ar or is_ar_tag:
                                suffix_parts.append("العربية")
                            elif st_info["lang"] and st_info["lang"] != "und":
                                suffix_parts.append(st_info["lang"].upper())
                            if st_info["is_default"]:
                                suffix_parts.append("افتراضية")
                            suffix_str = f" • {' • '.join(suffix_parts)}" if suffix_parts else ""
                            tracks.append({
                                "id": f"embedded-ffmpeg-{st_info['sub_index']}",
                                "label": f"ترجمة مدمجة داخل الفيديو (مسار {st_info['sub_index'] + 1}{suffix_str})",
                                "lang": lang_code,
                                "source": "embedded",
                                "content": srt_text,
                                "isDefault": st_info["is_default"],
                                "isForced": st_info["is_forced"],
                            })
                    except Exception:
                        pass
            except Exception:
                pass
            finally:
                try:
                    shutil.rmtree(tmp_sub_dir, ignore_errors=True)
                except Exception:
                    pass

    # إذا لم يكن ffmpeg مثبتاً أو لم يستخرج مسارات مدمجة، نستخدم محللي MKV و MP4 المدمجين في بايثون
    if not any(t["source"] == "embedded" for t in tracks):
        tracks.extend(_extract_mkv_embedded_subtitles_py(resolved_path))
        if not any(t["source"] == "embedded" for t in tracks):
            tracks.extend(_extract_mp4_embedded_subtitles_py(resolved_path))

    tracks.sort(
        key=lambda t: (
            1 if t.get("source") == "embedded" else 0,
            1 if (t.get("lang") == "ar" or "عرب" in t.get("label", "")) else 0,
            1 if t.get("isDefault") else 0,
        ),
        reverse=True,
    )

    if tracks and sub_cache_path:
        try:
            with open(sub_cache_path, "w", encoding="utf-8") as cf:
                json.dump({"tracks": tracks}, cf, ensure_ascii=False)
        except Exception:
            pass

    return {"tracks": tracks}


# ==================== الخادم المحلي ونقاط الاتصال ====================

server = Bottle()
bridge_instance = NexusBridge()


def _build_load_state_json_cached(trigger_bg_sync=True):
    """إرجاع JSON لحالة التطبيق بسرعة فائقة من الذاكرة عند الجاهزية"""
    state = load_persistent_state(use_cache=True)
    cfg = load_watched_config()
    db_obj = state.get("database")
    if db_obj is not None:
        cache_key = (VAULT_DIR, id(db_obj), id(state))
        if _LOAD_STATE_JSON_CACHE["key"] == cache_key and _LOAD_STATE_JSON_CACHE["json"]:
            if trigger_bg_sync:
                _schedule_background_sync(delay_sec=6.0)
            return _LOAD_STATE_JSON_CACHE["json"]
        serialized = json.dumps({
            "database": db_obj,
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "watched": cfg
        }, ensure_ascii=False, separators=(",", ":"))
        _LOAD_STATE_JSON_CACHE["key"] = cache_key
        _LOAD_STATE_JSON_CACHE["json"] = serialized
        if trigger_bg_sync:
            _schedule_background_sync(delay_sec=6.0)
        return serialized
    return None


@server.get('/api/load-state')
def load_state_endpoint():
    """إرجاع البيانات المحفوظة فوراً من المسار المخصص على الكمبيوتر بدون تجميد الإقلاع"""
    response.content_type = 'application/json; charset=utf-8'
    cached_json = _build_load_state_json_cached(trigger_bg_sync=True)
    if cached_json is not None:
        return cached_json
    state = auto_sync_database()
    cfg = load_watched_config()
    if state.get("database") is not None:
        return json.dumps({
            "database": state["database"],
            "vaultPath": VAULT_DIR.replace("\\", "/"),
            "watched": cfg
        }, ensure_ascii=False, separators=(",", ":"))
    for v in state.get("local_storage", {}).values():
        if isinstance(v, str) and v.strip().startswith("{"):
            try:
                return json.dumps({
                    "database": json.loads(v),
                    "vaultPath": VAULT_DIR.replace("\\", "/"),
                    "watched": cfg
                }, ensure_ascii=False, separators=(",", ":"))
            except Exception:
                pass
    return json.dumps({
        "database": None,
        "vaultPath": VAULT_DIR.replace("\\", "/"),
        "watched": cfg
    }, ensure_ascii=False)


@server.get('/api/vault-config')
def get_vault_config_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    init_vault()
    return json.dumps({
        "vaultPath": VAULT_DIR.replace("\\", "/"),
        "watched": load_watched_config()
    }, ensure_ascii=False)


@server.post('/api/set-vault-path')
def set_vault_path_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    target_path = data.get("vaultPath") or data.get("path") or ""
    mode = data.get("mode") or "auto"
    db_data = data.get("database")
    res = _apply_custom_vault_directory(target_path, mode=mode, db_json_or_dict=db_data)
    return json.dumps(res, ensure_ascii=False)


@server.post('/api/pick-vault-folder')
def pick_vault_folder_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    mode = data.get("mode") or "auto"
    db_data = data.get("database")
    res = bridge_instance.pick_vault_folder(mode=mode, db_json=db_data)
    return json.dumps(res, ensure_ascii=False)


@server.post('/api/open-vault-folder')
def open_vault_folder_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    custom_root = data.get("rootPathLabel") or VAULT_DIR
    try:
        bridge_instance.open_vault_folder(custom_root)
        return json.dumps({
            "success": True,
            "folderPath": VAULT_DIR.replace("\\", "/"),
            "message": f"تم فتح مجلد قاعدة البيانات ({VAULT_DIR})"
        }, ensure_ascii=False)
    except Exception as e:
        return json.dumps({
            "success": False,
            "folderPath": VAULT_DIR.replace("\\", "/"),
            "message": str(e)
        }, ensure_ascii=False)


def _get_default_documents_dir_py():
    if sys.platform == "win32":
        try:
            import ctypes
            buf = ctypes.create_unicode_buffer(260)
            # CSIDL_PERSONAL (5) = real Windows Documents folder (respects user/OneDrive redirection)
            res = ctypes.windll.shell32.SHGetFolderPathW(None, 5, None, 0, buf)
            if res == 0 and buf.value and os.path.isdir(buf.value):
                return os.path.abspath(buf.value)
        except Exception:
            pass
    return os.path.abspath(os.path.join(os.path.expanduser("~"), "Documents"))


def _build_video_snapshot_filename_py(raw_title="NEXUS_Video", time_sec=0.0):
    base = re.sub(r'\.[a-zA-Z0-9]{2,5}$', '', str(raw_title or 'NEXUS_Video'))
    base = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', ' ', base)
    base = re.sub(r'\s+', '_', base).strip('_')[:48] or 'NEXUS_Video'
    safe_sec = max(0, int(float(time_sec or 0.0)))
    hrs = safe_sec // 3600
    mins = (safe_sec % 3600) // 60
    secs = safe_sec % 60
    tc = f"{hrs:02d}h{mins:02d}m{secs:02d}s" if hrs > 0 else f"{mins:02d}m{secs:02d}s"
    stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    return f"NEXUS_{base}_{tc}_{stamp}.png"


def _reveal_in_explorer_py(raw_path, is_directory=False):
    raw_str = str(raw_path or "").strip()
    if not raw_str:
        return {"success": False, "message": "مسار الملف غير صالح"}
    resolved = os.path.abspath(raw_str) if is_directory else (_resolve_local_media_py(raw_str) or os.path.abspath(raw_str))
    if not resolved or not os.path.exists(resolved):
        return {"success": False, "message": "الملف أو المجلد غير موجود على القرص"}
    is_dir_actual = os.path.isdir(resolved)
    folder_path = resolved if is_dir_actual else os.path.dirname(resolved)
    try:
        if sys.platform == "win32":
            norm_target = os.path.normpath(resolved)
            if is_dir_actual:
                os.startfile(norm_target)
            else:
                opened = False
                try:
                    import ctypes
                    ole32 = ctypes.windll.ole32
                    shell32 = ctypes.windll.shell32
                    ole32.CoInitialize.argtypes = [ctypes.c_void_p]
                    ole32.CoInitialize.restype = ctypes.c_long
                    ole32.CoUninitialize.argtypes = []
                    ole32.CoUninitialize.restype = None
                    shell32.ILCreateFromPathW.argtypes = [ctypes.c_wchar_p]
                    shell32.ILCreateFromPathW.restype = ctypes.c_void_p
                    shell32.SHOpenFolderAndSelectItems.argtypes = [
                        ctypes.c_void_p,
                        ctypes.c_uint,
                        ctypes.c_void_p,
                        ctypes.c_ulong,
                    ]
                    shell32.SHOpenFolderAndSelectItems.restype = ctypes.c_long
                    shell32.ILFree.argtypes = [ctypes.c_void_p]
                    shell32.ILFree.restype = None

                    co_hr = ole32.CoInitialize(None)
                    try:
                        pidl = shell32.ILCreateFromPathW(norm_target)
                        if pidl:
                            try:
                                sel_hr = shell32.SHOpenFolderAndSelectItems(pidl, 0, None, 0)
                                opened = (sel_hr == 0)
                            finally:
                                shell32.ILFree(pidl)
                    finally:
                        if co_hr in (0, 1):
                            ole32.CoUninitialize()
                except Exception:
                    opened = False

                if not opened:
                    # Pass command line as a single string so /select, is not wrapped in quotes
                    subprocess.Popen(f'explorer.exe /select,"{norm_target}"')
        elif sys.platform == "darwin":
            subprocess.Popen(["open", resolved] if is_dir_actual else ["open", "-R", resolved])
        else:
            subprocess.Popen(["xdg-open", folder_path])
    except Exception as e:
        return {"success": False, "message": str(e)}
    return {
        "success": True,
        "filePath": resolved.replace("\\", "/"),
        "folderPath": folder_path.replace("\\", "/"),
        "message": "تم فتح المجلد في مدير الملفات" if is_dir_actual else "تم فتح موقع الملف في مدير الملفات",
    }


def _save_video_snapshot_py(image_data_url="", original_path="", title="NEXUS_Video", time_sec=0.0, target_dir=""):
    try:
        dest_dir = _get_default_documents_dir_py()
        custom = str(target_dir or "").strip()
        if custom and os.path.isabs(custom):
            dest_dir = os.path.abspath(custom)
        os.makedirs(dest_dir, exist_ok=True)

        img_bytes = None
        if isinstance(image_data_url, str) and image_data_url.startswith("data:image/"):
            comma_idx = image_data_url.find(",")
            if comma_idx != -1:
                b64 = image_data_url[comma_idx + 1:]
                if 0 < len(b64) < 40 * 1024 * 1024:
                    img_bytes = base64.b64decode(b64)

        if (not img_bytes or len(img_bytes) < 32) and original_path:
            resolved_vid = _resolve_local_media_py(original_path)
            ffmpeg_bin = shutil.which("ffmpeg")
            if resolved_vid and os.path.isfile(resolved_vid) and ffmpeg_bin:
                args = [ffmpeg_bin, "-nostdin", "-hide_banner", "-loglevel", "error"]
                safe_t = max(0.0, float(time_sec or 0.0))
                if safe_t > 0:
                    args.extend(["-ss", f"{safe_t:.2f}"])
                args.extend(["-i", resolved_vid, "-frames:v", "1", "-f", "image2", "-vcodec", "png", "pipe:1"])
                run_kw = {"stdout": subprocess.PIPE, "stderr": subprocess.DEVNULL, "timeout": 15}
                if sys.platform == "win32":
                    run_kw["creationflags"] = 0x08000000
                proc = subprocess.run(args, **run_kw)
                if proc.returncode == 0 and proc.stdout and len(proc.stdout) > 32:
                    img_bytes = proc.stdout

        if not img_bytes or len(img_bytes) < 32:
            return {"success": False, "message": "تعذر التقاط إطار الصورة من الفيديو"}

        base_name = _build_video_snapshot_filename_py(title, time_sec)
        stem, ext = os.path.splitext(base_name)
        file_name = base_name
        saved_path = os.path.join(dest_dir, file_name)
        counter = 2
        while os.path.exists(saved_path) and counter < 999:
            file_name = f"{stem}_{counter}{ext}"
            saved_path = os.path.join(dest_dir, file_name)
            counter += 1

        with open(saved_path, "wb") as f:
            f.write(img_bytes)
        folder_label = os.path.basename(dest_dir) or dest_dir
        return {
            "success": True,
            "savedPath": saved_path.replace("\\", "/"),
            "folderPath": dest_dir.replace("\\", "/"),
            "fileName": file_name,
            "message": f"تم حفظ لقطة الشاشة في {folder_label}",
        }
    except Exception as e:
        return {"success": False, "message": str(e)}


@server.post('/api/reveal-in-explorer')
def reveal_in_explorer_endpoint_py():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _reveal_in_explorer_py(data.get("path"), is_directory=bool(data.get("isDirectory")))
    if not res.get("success"):
        response.status = 404 if "غير موجود" in str(res.get("message") or "") else 400
    return json.dumps(res, ensure_ascii=False)


@server.get('/api/snapshot-settings')
def snapshot_settings_endpoint_py():
    response.content_type = 'application/json; charset=utf-8'
    return json.dumps({
        "success": True,
        "defaultDir": _get_default_documents_dir_py().replace("\\", "/"),
    }, ensure_ascii=False)


@server.post('/api/pick-folder')
def pick_folder_endpoint_py():
    response.content_type = 'application/json; charset=utf-8'
    picked = bridge_instance.pick_folder() or ""
    return json.dumps({
        "success": bool(picked),
        "folderPath": picked.replace("\\", "/"),
        "message": "تم اختيار المجلد بنجاح" if picked else "لم يتم اختيار مجلد",
    }, ensure_ascii=False)


@server.post('/api/save-video-snapshot')
def save_video_snapshot_endpoint_py():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _save_video_snapshot_py(
        image_data_url=str(data.get("imageDataUrl") or ""),
        original_path=str(data.get("originalPath") or ""),
        title=str(data.get("title") or "NEXUS_Video"),
        time_sec=float(data.get("timeSec") or 0.0),
        target_dir=str(data.get("targetDir") or ""),
    )
    if not res.get("success"):
        response.status = 400
    return json.dumps(res, ensure_ascii=False)


def _merge_client_db_for_reconcile_py(db_json_or_dict):
    init_vault()
    state = load_persistent_state()
    disk_db = state.get("database") if isinstance(state.get("database"), dict) else {}
    client_db = None
    if isinstance(db_json_or_dict, str) and db_json_or_dict.strip().startswith("{"):
        try:
            client_db = json.loads(db_json_or_dict)
        except Exception:
            client_db = None
    elif isinstance(db_json_or_dict, dict):
        client_db = db_json_or_dict

    if isinstance(client_db, dict):
        merged = dict(disk_db)
        merged.update(client_db)
        if not isinstance(merged.get("mediaItems"), list):
            merged["mediaItems"] = disk_db.get("mediaItems", [])
        if not isinstance(merged.get("books"), list):
            merged["books"] = disk_db.get("books", [])
        if not isinstance(merged.get("tvEpisodes"), list):
            merged["tvEpisodes"] = disk_db.get("tvEpisodes", [])
        return merged, state
    return dict(disk_db), state


def _update_watched_folder_py(category, action, folder_path="", old_folder_path="", db_json=None, allow_native_dialog=True):
    if category not in ("media", "books", "tv", "music"):
        return {"success": False, "message": "فئة المجلد غير صالحة"}

    cfg = load_watched_config()
    cfg_key = f"{category}_folders"
    old_norm = _norm_fs_path_py(old_folder_path)
    target_norm = _norm_fs_path_py(folder_path)

    if action in ("browse_add", "browse_replace"):
        if allow_native_dialog and len(webview.windows) > 0:
            picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
            if not picked or len(picked) == 0:
                return {"success": False, "watched": cfg, "message": "تم إلغاء اختيار المجلد"}
            target_norm = _norm_fs_path_py(picked[0])
        else:
            return {
                "success": False,
                "needsManualPath": True,
                "watched": cfg,
                "message": "اكتب أو الصق مسار المجلد مباشرة ثم اضغط إضافة/اعتماد",
            }

    removed_folders = []
    if action == "remove":
        to_remove = old_norm or target_norm
        comp_remove = _comp_fs_path_py(to_remove)
        if not comp_remove:
            return {"success": False, "watched": cfg, "message": "يرجى تحديد المجلد المراد حذفه"}
        cfg[cfg_key] = [f for f in cfg.get(cfg_key, []) if _comp_fs_path_py(f) != comp_remove]
        removed_folders.append(to_remove)
    else:
        if not target_norm or not os.path.isdir(target_norm):
            return {
                "success": False,
                "watched": cfg,
                "message": f"المجلد غير موجود على الجهاز: {target_norm or '(فارغ)'}",
            }
        if action in ("replace", "browse_replace"):
            comp_old = _comp_fs_path_py(old_norm)
            comp_new = _comp_fs_path_py(target_norm)
            if comp_old and comp_old != comp_new:
                removed_folders.append(old_norm)
            next_list = []
            replaced = False
            for existing in cfg.get(cfg_key, []):
                if _comp_fs_path_py(existing) == comp_old:
                    if not any(_comp_fs_path_py(x) == comp_new for x in next_list):
                        next_list.append(target_norm)
                    replaced = True
                elif _comp_fs_path_py(existing) != comp_new:
                    next_list.append(existing)
            if not replaced and not any(_comp_fs_path_py(x) == comp_new for x in next_list):
                next_list.append(target_norm)
            cfg[cfg_key] = _dedupe_folders_py(next_list)
        else:
            comp_new = _comp_fs_path_py(target_norm)
            folders = list(cfg.get(cfg_key, []))
            if not any(_comp_fs_path_py(f) == comp_new for f in folders):
                folders.append(target_norm)
            cfg[cfg_key] = _dedupe_folders_py(folders)

    save_watched_config(cfg)
    base_db, _ = _merge_client_db_for_reconcile_py(db_json)
    known_media = _build_known_media_map_py(base_db) if category == "media" else None
    all_media, all_books, all_eps, all_audio = _scan_watched_collections_py(
        cfg,
        categories=(category,),
        known_media_by_comp=known_media,
    )
    _, stats = _reconcile_dict_with_watched_folders(
        base_db,
        cfg,
        all_media,
        all_books,
        all_eps,
        all_audio,
        removed_media=removed_folders if category == "media" else [],
        removed_books=removed_folders if category == "books" else [],
        removed_tv=removed_folders if category == "tv" else [],
        removed_music=removed_folders if category == "music" else [],
        categories=(category,),
    )
    save_persistent_state(db_obj=base_db, force_overwrite=True)

    cat_stats = stats[category]
    if action == "remove":
        msg = f"تمت إزالة المجلد وتنظيف {cat_stats['removed']} عنصر مرتبط به (المتبقي الآن: {cat_stats['total']})"
    elif action in ("replace", "browse_replace"):
        msg = f"تم تغيير المجلد ومزامنة الملفات الحالية ({cat_stats['total']} متاح • حُذف {cat_stats['removed']} غير موجود)"
    else:
        msg = f"تمت إضافة المجلد ومزامنة الملفات ({cat_stats['total']} متاح الآن)"

    payload = {
        "success": True,
        "watched": cfg,
        "vaultPath": VAULT_DIR.replace("\\", "/"),
        "stats": cat_stats,
        "allStats": stats,
        "message": msg,
    }
    key_map = {
        "media": "mediaItems",
        "books": "books",
        "tv": "tvEpisodes",
        "music": "audioTracks",
    }
    target_field = key_map[category]
    payload[target_field] = base_db.get(target_field, [])
    return payload


def _rescan_watched_folders_py(category="all", db_json=None):
    init_vault()
    cfg = load_watched_config()
    base_db, _ = _merge_client_db_for_reconcile_py(db_json)
    target_cats = (category,) if category in ("media", "books", "tv", "music") else ("media", "books", "tv", "music")
    known_media = _build_known_media_map_py(base_db) if "media" in target_cats else None
    all_media, all_books, all_eps, all_audio = _scan_watched_collections_py(
        cfg,
        categories=target_cats,
        known_media_by_comp=known_media,
    )
    did_change, stats = _reconcile_dict_with_watched_folders(
        base_db,
        cfg,
        all_media,
        all_books,
        all_eps,
        all_audio,
        categories=target_cats,
    )
    if did_change:
        save_persistent_state(db_obj=base_db, force_overwrite=True)

    if category in ("media", "books", "tv", "music"):
        st = stats[category]
    else:
        st = {
            "added": stats["media"]["added"] + stats["books"]["added"] + stats["tv"]["added"] + stats["music"]["added"],
            "removed": stats["media"]["removed"] + stats["books"]["removed"] + stats["tv"]["removed"] + stats["music"]["removed"],
            "moved": stats["media"]["moved"] + stats["books"]["moved"] + stats["tv"]["moved"] + stats["music"]["moved"],
            "total": stats["media"]["total"] + stats["books"]["total"] + stats["tv"]["total"] + stats["music"]["total"],
        }

    payload = {
        "success": True,
        "watched": cfg,
        "vaultPath": VAULT_DIR.replace("\\", "/"),
        "stats": stats,
        "message": f"تمت المزامنة مع القرص: {st['total']} ملف موجود حالياً (أُضيف {st['added']} • نُقل {st['moved']} • حُذف {st['removed']} غير موجود)",
    }
    if "media" in target_cats:
        payload["mediaItems"] = base_db.get("mediaItems", [])
    if "books" in target_cats:
        payload["books"] = base_db.get("books", [])
    if "tv" in target_cats:
        payload["tvEpisodes"] = base_db.get("tvEpisodes", [])
    if "music" in target_cats:
        payload["audioTracks"] = base_db.get("audioTracks", [])
    return payload


@server.get('/api/watched-folders')
def get_watched_folders_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    init_vault()
    return json.dumps({
        "success": True,
        "vaultPath": VAULT_DIR.replace("\\", "/"),
        "watched": load_watched_config()
    }, ensure_ascii=False)


@server.post('/api/watched-folders/update')
def update_watched_folders_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _update_watched_folder_py(
        category=data.get("category", ""),
        action=data.get("action", "add"),
        folder_path=data.get("folderPath", ""),
        old_folder_path=data.get("oldFolderPath", ""),
        db_json=data.get("database"),
        allow_native_dialog=True,
    )
    return json.dumps(res, ensure_ascii=False)


@server.post('/api/watched-folders/rescan')
def rescan_watched_folders_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _rescan_watched_folders_py(
        category=data.get("category", "all"),
        db_json=data.get("database"),
    )
    return json.dumps(res, ensure_ascii=False)


NOTION_TEXT_EXTS_PY = {'.md', '.markdown', '.csv', '.html', '.htm'}
NOTION_IMG_EXTS_PY = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.avif'}


def _strip_notion_id_py(raw_name):
    cleaned = re.sub(r'\.(md|markdown|html|htm|csv)$', '', str(raw_name or ''), flags=re.I)
    cleaned = re.sub(r'[_\s-]+[0-9a-f]{32}(?=$|[/\\])', '', cleaned, flags=re.I)
    cleaned = re.sub(r'\s+[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', '', cleaned, flags=re.I).strip()
    return cleaned or re.sub(r'\.(md|markdown|html|htm|csv)$', '', str(raw_name or ''), flags=re.I).strip()


def _parse_notion_md_py(content, file_name="page.md", parent_id=None, updated_at=None):
    stamp = int(time.time() * 1000)
    lines = str(content or "").replace("\ufeff", "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    cursor = 0
    title = _strip_notion_id_py(file_name)
    icon = None
    props = []
    tags = []

    if lines and lines[0].strip() == "---":
        end_idx = -1
        for i in range(1, min(len(lines), 40)):
            if lines[i].strip() == "---":
                end_idx = i
                break
        if end_idx != -1:
            for i in range(1, end_idx):
                m = re.match(r'^([^:]+):\s*(.*)$', lines[i])
                if m:
                    k, v = m.group(1).strip(), m.group(2).strip()
                    if k.lower() == "icon" and v:
                        icon = v
                    elif k.lower() in ("tag", "tags"):
                        for tg in re.split(r'[,،]', v.strip("[]")):
                            t_clean = tg.strip().lstrip("#")
                            if t_clean and t_clean not in tags:
                                tags.append(t_clean)
                    elif k.lower() == "title" and v:
                        title = v.strip('"\'')
                    else:
                        props.append({"id": f"prop-{stamp}-{len(props)}", "name": k, "type": "text", "value": v})
            cursor = end_idx + 1

    while cursor < len(lines) and not lines[cursor].strip():
        cursor += 1
    if cursor < len(lines) and lines[cursor].startswith("# "):
        h1 = lines[cursor][2:].strip()
        if h1:
            title = h1
        cursor += 1

    blocks = []
    i = cursor
    while i < len(lines):
        raw = lines[i]
        tr = raw.strip()
        if not tr:
            i += 1
            continue
        if tr.startswith("```"):
            lang = tr[3:].strip() or "text"
            code_lines = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            if i < len(lines):
                i += 1
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "code", "codeLang": lang, "content": "\n".join(code_lines)})
            continue
        if tr.startswith("### "):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "h3", "content": tr[4:].strip()})
        elif tr.startswith("## "):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "h2", "content": tr[3:].strip()})
        elif tr.startswith("# "):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "h1", "content": tr[2:].strip()})
        elif re.match(r'^[-*]\s*\[(x|X| )\]\s+', tr):
            checked = bool(re.match(r'^[-*]\s*\[[xX]\]', tr))
            txt = re.sub(r'^[-*]\s*\[[xX ]\]\s+', '', tr)
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "todo", "checked": checked, "content": txt})
        elif re.match(r'^[-*•]\s+', tr):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "bullet", "content": re.sub(r'^[-*•]\s+', '', tr)})
        elif re.match(r'^\d+[.)]\s+', tr):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "numbered", "content": re.sub(r'^\d+[.)]\s+', '', tr)})
        elif tr.startswith("> "):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "quote", "content": tr[2:].strip()})
        elif tr in ("---", "***", "___"):
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "divider", "content": ""})
        else:
            blocks.append({"id": f"b-{stamp}-{len(blocks)}", "type": "p", "content": raw})
        i += 1

    if not blocks:
        blocks.append({"id": f"b-{stamp}-0", "type": "p", "content": ""})

    return {
        "id": f"note-notion-{stamp}-{hashlib.md5((file_name + str(stamp)).encode()).hexdigest()[:5]}",
        "title": title or "صفحة مستوردة",
        "subtitle": (blocks[0].get("content") or "")[:80],
        "icon": icon,
        "parentId": parent_id,
        "category": "Notion",
        "tags": tags or ["Notion"],
        "properties": props if props else None,
        "pinned": False,
        "updatedAt": updated_at or datetime.datetime.utcnow().isoformat() + "Z",
        "linkedIds": [],
        "externalSource": "notion",
        "externalId": file_name,
        "blocks": blocks,
    }


def _export_note_md_py(note):
    lines = []
    if note.get("icon") or note.get("properties"):
        lines.append("---")
        if note.get("icon"):
            lines.append(f"icon: {note.get('icon')}")
        if note.get("tags"):
            lines.append(f"tags: [{', '.join(note.get('tags') or [])}]")
        for p in note.get("properties") or []:
            if p.get("name"):
                lines.append(f"{p['name']}: {p.get('value', '')}")
        lines.append("---")
        lines.append("")
    if note.get("title"):
        lines.append(f"# {note['title']}")
        lines.append("")
    for b in note.get("blocks") or []:
        t = b.get("type", "p")
        c = b.get("content", "")
        if t == "h1":
            lines.append(f"# {c}")
        elif t == "h2":
            lines.append(f"## {c}")
        elif t == "h3":
            lines.append(f"### {c}")
        elif t == "todo":
            lines.append(f"- [{'x' if b.get('checked') else ' '}] {c}")
        elif t == "bullet":
            lines.append(f"- {c}")
        elif t == "numbered":
            lines.append(f"1. {c}")
        elif t == "quote":
            lines.append(f"> {c}")
        elif t == "code":
            lines.append(f"```{b.get('codeLang') or ''}\n{c}\n```")
        elif t == "divider":
            lines.append("---")
        elif c:
            lines.append(c)
    return "\n".join(lines).strip()


def _merge_notes_py(local_notes, incoming_notes):
    merged = [dict(n) for n in (local_notes or [])]
    id_idx = {n.get("id"): idx for idx, n in enumerate(merged) if n.get("id")}
    ext_idx = {str(n.get("externalId")).lower(): idx for idx, n in enumerate(merged) if n.get("externalId")}
    title_idx = {f"{n.get('parentId') or ''}::{(n.get('title') or '').strip().lower()}": idx for idx, n in enumerate(merged) if (n.get("title") or "").strip()}
    added = 0
    updated = 0
    unchanged = 0
    for inc in (incoming_notes or []):
        tkey = f"{inc.get('parentId') or ''}::{(inc.get('title') or '').strip().lower()}"
        eidx = id_idx.get(inc.get("id"))
        if eidx is None and inc.get("externalId"):
            eidx = ext_idx.get(str(inc.get("externalId")).lower())
        if eidx is None and (inc.get("title") or "").strip():
            eidx = title_idx.get(tkey)
        if eidx is None:
            merged.append(inc)
            idx = len(merged) - 1
            if inc.get("id"):
                id_idx[inc["id"]] = idx
            if inc.get("externalId"):
                ext_idx[str(inc["externalId"]).lower()] = idx
            if (inc.get("title") or "").strip():
                title_idx[tkey] = idx
            added += 1
        else:
            existing = merged[eidx]
            if str(inc.get("updatedAt") or "") > str(existing.get("updatedAt") or ""):
                kept_id = existing.get("id")
                merged[eidx] = dict(inc)
                if kept_id:
                    merged[eidx]["id"] = kept_id
                updated += 1
            else:
                unchanged += 1
    return merged, added, updated, unchanged


def _import_notion_payload_py(mode="files", zip_base64="", files_list=None, folder_path="", current_notes=None, allow_native_dialog=True):
    init_vault()
    state = load_persistent_state()
    disk_db = state.get("database") if isinstance(state.get("database"), dict) else {}
    base_notes = current_notes if isinstance(current_notes, list) else disk_db.get("notes", [])
    if isinstance(base_notes, str):
        try:
            base_notes = json.loads(base_notes)
        except Exception:
            base_notes = []

    virtual_docs = []
    if mode == "browse_folder":
        if allow_native_dialog and len(webview.windows) > 0:
            picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
            if not picked or len(picked) == 0:
                return {"success": False, "message": "تم إلغاء اختيار المجلد"}
            folder_path = _norm_fs_path_py(picked[0])
        else:
            return {"success": False, "needsManualPath": True, "message": "اكتب مسار المجلد ثم اضغط استيراد"}

    if mode == "zip" and zip_base64:
        import io
        b64 = re.sub(r'^data:[^;]+;base64,', '', str(zip_base64))
        raw_bytes = base64.b64decode(b64)
        with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zf:
            for name in zf.namelist():
                if name.endswith("/") or name.startswith("__MACOSX/"):
                    continue
                ext = os.path.splitext(name)[1].lower()
                if ext in NOTION_TEXT_EXTS_PY:
                    txt = zf.read(name).decode("utf-8", errors="replace")
                    virtual_docs.append((name, txt, None))
    elif mode in ("folder", "browse_folder") and folder_path and os.path.isdir(folder_path):
        for root, _, fnames in os.walk(folder_path):
            for fname in fnames:
                ext = os.path.splitext(fname)[1].lower()
                if ext in NOTION_TEXT_EXTS_PY:
                    full = os.path.join(root, fname)
                    rel = os.path.relpath(full, folder_path).replace("\\", "/")
                    with open(full, "r", encoding="utf-8", errors="replace") as f:
                        mtime = datetime.datetime.utcfromtimestamp(os.path.getmtime(full)).isoformat() + "Z"
                        virtual_docs.append((rel, f.read(), mtime))
    elif isinstance(files_list, list):
        for item in files_list:
            virtual_docs.append((item.get("relativePath") or item.get("name") or "page.md", item.get("content") or "", None))

    if not virtual_docs:
        return {"success": False, "message": "لم يتم العثور على ملفات صالحة للاستيراد"}

    imported = [_parse_notion_md_py(txt, rel, None, mtime) for (rel, txt, mtime) in virtual_docs]
    merged, added, updated, unchanged = _merge_notes_py(base_notes, imported)
    disk_db["notes"] = merged
    save_persistent_state(db_obj=disk_db, force_overwrite=True)
    return {
        "success": True,
        "importedCount": len(imported),
        "notes": merged,
        "importedNotes": imported,
        "stats": {"added": added, "updated": updated, "unchanged": unchanged},
        "message": f"تم استيراد {len(imported)} صفحة من نوشن بنجاح",
    }


def _sync_notes_folder_py(action="sync_now", folder_path="", client_notes=None, allow_native_dialog=True):
    init_vault()
    cfg = load_watched_config()
    if action == "status":
        return {"success": True, "syncFolder": cfg.get("notes_sync_folder") or "", "vaultPath": VAULT_DIR.replace("\\", "/")}
    if action == "disconnect":
        cfg["notes_sync_folder"] = None
        save_watched_config(cfg)
        return {"success": True, "syncFolder": "", "message": "تم فصل مجلد مزامنة الملاحظات"}

    target = _norm_fs_path_py(folder_path or cfg.get("notes_sync_folder") or "")
    if action == "browse_folder":
        if allow_native_dialog and len(webview.windows) > 0:
            picked = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
            if not picked or len(picked) == 0:
                return {"success": False, "syncFolder": cfg.get("notes_sync_folder") or "", "message": "تم إلغاء اختيار المجلد"}
            target = _norm_fs_path_py(picked[0])
        else:
            return {"success": False, "needsManualPath": True, "syncFolder": cfg.get("notes_sync_folder") or "", "message": "أدخل مسار مجلد المزامنة"}

    if not target:
        return {"success": False, "syncFolder": cfg.get("notes_sync_folder") or "", "message": "يرجى تحديد مجلد المزامنة"}
    os.makedirs(target, exist_ok=True)
    if action in ("set_folder", "browse_folder"):
        cfg["notes_sync_folder"] = target
        save_watched_config(cfg)

    state = load_persistent_state()
    disk_db = state.get("database") if isinstance(state.get("database"), dict) else {}
    local_notes = client_notes if isinstance(client_notes, list) else disk_db.get("notes", [])
    remote_candidates = []
    snap_path = os.path.join(target, ".nexus-notes.json")
    if os.path.exists(snap_path):
        try:
            with open(snap_path, "r", encoding="utf-8") as f:
                snap = json.load(f)
                remote_candidates.extend(snap.get("notes") if isinstance(snap, dict) else (snap if isinstance(snap, list) else []))
        except Exception:
            pass
    for root, _, fnames in os.walk(target):
        for fname in fnames:
            if fname.lower().endswith(".md") and not fname.startswith("."):
                full = os.path.join(root, fname)
                with open(full, "r", encoding="utf-8", errors="replace") as f:
                    mtime = datetime.datetime.utcfromtimestamp(os.path.getmtime(full)).isoformat() + "Z"
                    remote_candidates.append(_parse_notion_md_py(f.read(), fname, None, mtime))

    merged, added, updated, unchanged = _merge_notes_py(local_notes, remote_candidates)
    for note in merged:
        safe = re.sub(r'[\\/:*?"<>|]', '_', str(note.get("title") or note.get("id") or "note").strip()) or "ملاحظة"
        md_file = os.path.join(target, f"{safe}.md")
        body = _export_note_md_py(note) + "\n"
        existing_body = open(md_file, "r", encoding="utf-8").read() if os.path.exists(md_file) else None
        if existing_body != body:
            with open(md_file, "w", encoding="utf-8") as f:
                f.write(body)
    _atomic_write_json(snap_path, {"updatedAt": datetime.datetime.utcnow().isoformat() + "Z", "notes": merged})
    disk_db["notes"] = merged
    save_persistent_state(db_obj=disk_db, force_overwrite=True)
    return {
        "success": True,
        "syncFolder": target,
        "notes": merged,
        "stats": {"added": added, "updated": updated, "unchanged": unchanged, "total": len(merged)},
        "message": f"تمت المزامنة ثنائية الاتجاه ({len(merged)} ملاحظة • أُضيف {added} • حُدّث {updated})",
    }


@server.post('/api/notes/import-notion')
def import_notion_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _import_notion_payload_py(
        mode=data.get("mode", "files"),
        zip_base64=data.get("zipBase64", ""),
        files_list=data.get("files"),
        folder_path=data.get("folderPath", ""),
        current_notes=data.get("currentNotes"),
        allow_native_dialog=True,
    )
    return json.dumps(res, ensure_ascii=False)


@server.get('/api/notes/sync-folder')
def get_notes_sync_folder_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    return json.dumps(_sync_notes_folder_py(action="status"), ensure_ascii=False)


@server.post('/api/notes/sync-folder')
def post_notes_sync_folder_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    res = _sync_notes_folder_py(
        action=data.get("action", "sync_now"),
        folder_path=data.get("folderPath", ""),
        client_notes=data.get("notes"),
        allow_native_dialog=True,
    )
    return json.dumps(res, ensure_ascii=False)


@server.post('/api/sync-storage')
def sync_storage_endpoint():
    """استقبال أي تعديل في الواجهة وحفظه بسلاسة في المسار المحدد على الكمبيوتر"""
    response.content_type = 'application/json'
    data = request.json or {}
    ls_data = data.get("localStorage")
    db_data = data.get("database")
    save_persistent_state(local_storage_dict=ls_data, db_obj=db_data, defer_disk=True)
    return json.dumps({"ok": True, "vaultPath": VAULT_DIR.replace("\\", "/")})


@server.post('/api/audio-progress')
def audio_progress_endpoint():
    """تحديث فوري وخفيف لآخر قصيدة وموضع التوقف دون إعادة كتابة كامل قاعدة البيانات"""
    response.content_type = 'application/json'
    raw = request.json
    if raw is None:
        try:
            raw = json.loads(request.body.read().decode("utf-8", errors="replace"))
        except Exception:
            raw = {}
    ok = _apply_audio_progress_fast_py(raw or {})
    return json.dumps({"ok": bool(ok)})


@server.post('/api/window-control')
def window_control_endpoint():
    """التحكم بمكان وحجم النافذة (رفع لأعلى الشاشة / تحريك / تكبير / ملء الشاشة)"""
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    action = data.get("action", "")
    if action == "snap_top":
        return json.dumps(bridge_instance.snap_window_top())
    elif action == "move":
        return json.dumps(bridge_instance.move_window(data.get("x", 0), data.get("y", 0)))
    elif action == "move_by":
        return json.dumps(bridge_instance.move_window_by(data.get("dx", 0), data.get("dy", 0)))
    elif action == "maximize":
        bridge_instance.maximize_window()
        return json.dumps({"ok": True})
    elif action == "restore":
        bridge_instance.restore_window()
        return json.dumps({"ok": True})
    elif action == "minimize":
        bridge_instance.minimize_window()
        return json.dumps({"ok": True})
    elif action == "toggle_fullscreen":
        return json.dumps(bridge_instance.toggle_fullscreen())
    elif action == "set_fullscreen":
        return json.dumps(
            bridge_instance.set_fullscreen(
                bool(data.get("enable", True)),
                bool(data.get("persist", True)),
            )
        )
    elif action == "reapply_desktop_bounds":
        return json.dumps(bridge_instance.reapply_desktop_bounds())
    return json.dumps({"ok": False})


@server.get('/api/desktop-shell/status')
def desktop_shell_status_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    return json.dumps(_build_desktop_shell_status_payload(), ensure_ascii=False)


@server.post('/api/desktop-shell/config')
def desktop_shell_config_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    raw = request.json
    if raw is None:
        try:
            raw = json.loads(request.body.read().decode("utf-8", errors="replace"))
        except Exception:
            raw = {}
    return json.dumps(_update_desktop_shell_config_py(raw or {}), ensure_ascii=False)


@server.post('/api/desktop-shell/layer')
def desktop_shell_layer_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    raw = request.json or {}
    layer = "foreground" if str(raw.get("layer", "desktop")) == "foreground" else "desktop"
    res = _apply_windows_desktop_shell(layer=layer)
    return json.dumps(
        {"ok": bool(res.get("ok")), "layer": layer, "workArea": res.get("workArea")},
        ensure_ascii=False,
    )


@server.post('/api/desktop-shell/startup')
def desktop_shell_startup_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    raw = request.json or {}
    want = bool(raw.get("enabled", False))
    return json.dumps(_update_desktop_shell_config_py({"launchOnStartup": want}), ensure_ascii=False)


def _get_cached_windows_wallpaper():
    wp_path = _get_windows_wallpaper_path()
    if not wp_path or not os.path.isfile(wp_path):
        return None, None
    try:
        st = os.stat(wp_path)
        cache_key = (wp_path, getattr(st, "st_mtime_ns", int(st.st_mtime)), st.st_size)
        if _WALLPAPER_MEM_CACHE["key"] == cache_key and _WALLPAPER_MEM_CACHE["bytes"]:
            return _WALLPAPER_MEM_CACHE["bytes"], _WALLPAPER_MEM_CACHE["mime"]
        mime = _detect_wallpaper_mimetype(wp_path)
        with open(wp_path, "rb") as f:
            data = f.read()
        _WALLPAPER_MEM_CACHE["key"] = cache_key
        _WALLPAPER_MEM_CACHE["bytes"] = data
        _WALLPAPER_MEM_CACHE["mime"] = mime
        return data, mime
    except Exception:
        return None, None


@server.get('/api/system-wallpaper')
def system_wallpaper_endpoint():
    """بث خلفية سطح مكتب ويندوز النشطة مباشرة للواجهة (قراءة حصرية من واجهة النظام بدون معاملات مسار)"""
    data, mime = _get_cached_windows_wallpaper()
    if not data:
        response.status = 204
        return ""
    response.content_type = mime or "image/jpeg"
    response.set_header("Cache-Control", "private, max-age=10")
    return data


def _get_utf8_query_param(name, default=""):
    """قراءة معاملات الرابط بترميز UTF-8 الصحيح دون تحويل علامة + إلى مسافة في مسارات الملفات"""
    try:
        qs = request.environ.get("QUERY_STRING", "")
        if qs:
            prefix = f"{name}="
            for part in qs.split("&"):
                if part.startswith(prefix):
                    return urllib.parse.unquote(part[len(prefix):], encoding="utf-8", errors="replace")
    except Exception:
        pass
    try:
        return request.query.getunicode(name, default)
    except Exception:
        return request.query.get(name, default)


@server.get('/api/video-subtitles')
def video_subtitles_endpoint():
    """اكتشاف واستخراج الترجمات المدمجة والمصاحبة للفيديو تلقائياً"""
    response.content_type = 'application/json; charset=utf-8'
    raw_path = _get_utf8_query_param('path', '')
    res = _discover_and_extract_subtitles(raw_path)
    return json.dumps(res, ensure_ascii=False)


def _resolve_local_media_py(raw_path):
    if not raw_path or not isinstance(raw_path, str):
        return None
    cleaned = raw_path.strip()
    if "/api/local-file" in cleaned:
        try:
            parsed = urllib.parse.urlparse(cleaned)
            qs = urllib.parse.parse_qs(parsed.query)
            if qs.get("path") and qs["path"][0]:
                cleaned = qs["path"][0].strip()
        except Exception:
            pass
    if cleaned.startswith("temp://"):
        mapped = TEMP_MEDIA_REGISTRY_PY.get(cleaned)
        if mapped and os.path.isfile(mapped):
            return mapped
        return None
    if cleaned.startswith("file://"):
        cleaned = urllib.parse.unquote(re.sub(r"^file:///?", "", cleaned))
        if sys.platform != "win32" and not cleaned.startswith("/"):
            cleaned = "/" + cleaned
    candidates = [cleaned]
    if "%" in cleaned:
        try:
            unq = urllib.parse.unquote(cleaned)
            if unq != cleaned:
                candidates.append(unq)
        except Exception:
            pass
    for cand in list(candidates):
        for form in ("NFC", "NFD"):
            try:
                norm_u = unicodedata.normalize(form, cand)
                if norm_u not in candidates:
                    candidates.append(norm_u)
            except Exception:
                pass
        if "\\" in cand or "/" in cand:
            os_cand = os.path.normpath(cand)
            if os_cand not in candidates:
                candidates.append(os_cand)
    for cand in candidates:
        try:
            if cand and os.path.isfile(cand):
                return os.path.abspath(cand)
        except Exception:
            continue
    return None


def _sniff_image_mime_py(file_path, ext_mime):
    """اكتشاف الصيغة الحقيقية للصورة من التوقيع الثنائي حتى لو كان الامتداد خاطئاً (مثلاً WebP أو HEIC بامتداد JPG)"""
    try:
        with open(file_path, "rb") as f:
            header = f.read(16)
        if header.startswith(b"\xff\xd8\xff"):
            return "image/jpeg"
        if header.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image/png"
        if header.startswith(b"GIF87a") or header.startswith(b"GIF89a"):
            return "image/gif"
        if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
            return "image/webp"
        if header.startswith(b"BM"):
            return "image/bmp"
        if len(header) >= 12 and header[4:8] == b"ftyp":
            brand = header[8:12].lower()
            if brand in (b"avif", b"avis"):
                return "image/avif"
            if brand in (b"heic", b"heix", b"hevc", b"hevx", b"mif1", b"msf1", b"heif"):
                return "image/heic"
    except Exception:
        pass
    return ext_mime


def _convert_image_to_jpeg_bytes_py(resolved):
    cached = CONVERTED_IMAGE_CACHE_PY.get(resolved)
    if cached:
        return cached
    # 1. Try ffmpeg first
    try:
        proc = subprocess.run(
            ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-i", resolved,
             "-frames:v", "1", "-f", "image2", "-vcodec", "mjpeg", "-q:v", "3", "pipe:1"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=15,
            **_hidden_subprocess_kwargs()
        )
        if proc.returncode == 0 and proc.stdout:
            if len(CONVERTED_IMAGE_CACHE_PY) >= 60:
                CONVERTED_IMAGE_CACHE_PY.pop(next(iter(CONVERTED_IMAGE_CACHE_PY)), None)
            CONVERTED_IMAGE_CACHE_PY[resolved] = proc.stdout
            return proc.stdout
    except Exception:
        pass
    # 2. Fallback to Pillow (PIL) if installed on Windows
    try:
        from PIL import Image, ImageOps
        with Image.open(resolved) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGB")
            buf = io.BytesIO()
            im.save(buf, format="JPEG", quality=90)
            out_bytes = buf.getvalue()
            if out_bytes:
                if len(CONVERTED_IMAGE_CACHE_PY) >= 60:
                    CONVERTED_IMAGE_CACHE_PY.pop(next(iter(CONVERTED_IMAGE_CACHE_PY)), None)
                CONVERTED_IMAGE_CACHE_PY[resolved] = out_bytes
                return out_bytes
    except Exception:
        pass
    return None


def _probe_media_py(file_path):
    info = {"duration": 0.0, "width": 0, "height": 0, "hasAudio": True}
    try:
        proc = subprocess.run(
            ["ffmpeg", "-nostdin", "-hide_banner", "-i", file_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            timeout=4.5,
            **_hidden_subprocess_kwargs()
        )
        stderr_txt = (proc.stderr or b"").decode("utf-8", errors="ignore")
        m_dur = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", stderr_txt)
        if m_dur:
            info["duration"] = int(m_dur.group(1)) * 3600 + int(m_dur.group(2)) * 60 + float(m_dur.group(3))
        m_res = re.search(r"Video:[^\n]*,\s*(\d{2,5})x(\d{2,5})", stderr_txt)
        if m_res:
            vw = int(m_res.group(1))
            vh = int(m_res.group(2))
            m_rot = re.search(r"(?:rotate\s*:\s*(-?\d+)|displaymatrix:\s*rotation\s+of\s+(-?\d+(?:\.\d+)?)\s*degrees)", stderr_txt, re.I)
            rot_deg = 0
            if m_rot:
                try:
                    rot_deg = abs(int(round(float(m_rot.group(1) or m_rot.group(2) or 0)))) % 360
                except Exception:
                    rot_deg = 0
            if rot_deg in (90, 270):
                vw, vh = vh, vw
            info["width"] = vw
            info["height"] = vh
        info["hasAudio"] = bool(re.search(r"Stream\s+#\d+:\d+[^\n]*Audio:", stderr_txt, re.I))
    except Exception:
        pass
    return info


def _sniff_audio_mime_py(file_path, ext_mime):
    """اكتشاف الحاوية الحقيقية لملف الصوت (لأن ملفات يوتيوب قد تُحفظ بامتداد mp3 بينما بداخلها MP4/M4A أو WebM/Opus)"""
    try:
        with open(file_path, "rb") as f:
            hdr = f.read(32)
        if len(hdr) >= 12 and hdr[4:8] == b"ftyp":
            return "audio/mp4"
        if hdr.startswith(b"\x1a\x45\xdf\xa3"):
            return "audio/webm"
        if hdr.startswith(b"OggS"):
            return "audio/ogg"
        if hdr.startswith(b"fLaC"):
            return "audio/flac"
        if len(hdr) >= 12 and hdr[:4] == b"RIFF" and hdr[8:12] == b"WAVE":
            return "audio/wav"
        if hdr.startswith(b"ID3") or (len(hdr) >= 2 and hdr[0] == 0xFF and (hdr[1] & 0xE0) == 0xE0):
            return "audio/mpeg"
    except Exception:
        pass
    return ext_mime


def _is_trusted_local_origin_py(origin_header):
    if not origin_header:
        return True
    try:
        parsed = urllib.parse.urlparse(origin_header.strip())
        if parsed.scheme not in ('http', 'https'):
            return False
        host = (parsed.hostname or '').lower()
        if host in ('127.0.0.1', 'localhost', '::1'):
            return True
        req_host = (request.headers.get('X-Forwarded-Host') or request.headers.get('Host') or '').split(',')[0].strip().lower()
        req_hostname = req_host.split(':')[0] if req_host else ''
        return bool(req_hostname and host == req_hostname)
    except Exception:
        return False


def _enforce_local_cors_py():
    origin = (request.headers.get('Origin') or '').strip()
    if origin:
        if not _is_trusted_local_origin_py(origin):
            return False
        response.set_header('Access-Control-Allow-Origin', origin)
        response.set_header('Vary', 'Origin')
    return True


def _is_allowed_local_read_path_py(resolved_path):
    if not resolved_path:
        return False
    allowed_roots = _get_allowed_photo_roots_py(allow_public_assets=True)
    return _is_path_inside_any_root_py(resolved_path, allowed_roots)


@server.post('/api/manga/upload-page')
def api_manga_upload_page_py():
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    response.content_type = 'application/json; charset=utf-8'
    try:
        init_vault()
        raw_project_id = _get_utf8_query_param('projectId', 'manga_default') or 'manga_default'
        safe_proj = re.sub(r"[^a-zA-Z0-9_-]", "_", str(raw_project_id))[:64] or "manga_default"
        raw_name = os.path.basename(str(_get_utf8_query_param('fileName', f"page_{int(time.time() * 1000)}.png") or "page.png"))
        stem, ext = os.path.splitext(raw_name)
        ext = ext.lower() if ext.lower() in {
            ".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp", ".tif", ".tiff", ".heic", ".heif"
        } else ".png"
        safe_stem = re.sub(r"[^a-zA-Z0-9_\u0600-\u06FF-]", "_", stem)[:64] or "page"
        body_bytes = request.body.read()
        if not body_bytes:
            response.status = 400
            return json.dumps({"success": False, "message": "ملف الصورة فارغ"}, ensure_ascii=False)
        if len(body_bytes) > 50 * 1024 * 1024:
            response.status = 413
            return json.dumps({"success": False, "message": "حجم الصورة يتجاوز الحد المسموح (50MB)"}, ensure_ascii=False)
        pages_root = os.path.realpath(os.path.join(VAULT_DIR, "Manga", safe_proj, "pages"))
        os.makedirs(pages_root, exist_ok=True)
        stored_name = f"{int(time.time() * 1000)}_{safe_stem}{ext}"
        target_path = os.path.realpath(os.path.join(pages_root, stored_name))
        if not target_path.startswith(pages_root + os.sep):
            response.status = 400
            return json.dumps({"success": False, "message": "مسار غير مسموح"}, ensure_ascii=False)
        tmp_path = target_path + ".tmp"
        with open(tmp_path, "wb") as f:
            f.write(body_bytes)
        os.replace(tmp_path, target_path)
        norm_path = target_path.replace("\\", "/")
        return json.dumps({
            "success": True,
            "imageUrl": f"/api/local-file?path={urllib.parse.quote(norm_path, safe='')}",
            "originalPath": norm_path,
            "fileName": stored_name,
        }, ensure_ascii=False)
    except Exception as e:
        response.status = 500
        return json.dumps({"success": False, "message": str(e)}, ensure_ascii=False)


@server.get('/api/local-file')
def serve_local_file():
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved or not os.path.isfile(resolved):
        return HTTPError(404, "File not found")
    if not _is_allowed_local_read_path_py(resolved):
        return HTTPError(403, "Access denied outside linked folders")

    ext = os.path.splitext(resolved)[1].lower()
    mime = 'video/mp4' if ext == '.mkv' else (MIME_MAP_PY.get(ext) or mimetypes.guess_type(resolved)[0] or 'application/octet-stream')
    if ext in IMAGE_EXTS:
        mime = _sniff_image_mime_py(resolved, mime)
        if mime in ('image/heic', 'image/heif', 'image/tiff'):
            converted = _convert_image_to_jpeg_bytes_py(resolved)
            if converted:
                response.content_type = 'image/jpeg'
                response.set_header('Content-Length', str(len(converted)))
                response.set_header('Cache-Control', 'public, max-age=3600')
                return converted
    elif ext in AUDIO_EXTS:
        mime = _sniff_audio_mime_py(resolved, mime)

    file_size = os.path.getsize(resolved)
    range_header = request.headers.get('Range')
    response.content_type = mime
    response.set_header('Accept-Ranges', 'bytes')
    response.set_header('Cache-Control', 'public, max-age=3600')
    response.set_header('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length')

    if range_header and range_header.startswith('bytes='):
        try:
            first_spec = range_header[6:].split(',')[0].strip()
            parts = first_spec.split('-')
            if not parts[0] and len(parts) > 1 and parts[1]:
                suffix = int(parts[1])
                if suffix <= 0 or file_size <= 0:
                    response.status = 416
                    response.set_header('Content-Range', f'bytes */{file_size}')
                    return b''
                start = max(0, file_size - suffix)
                end = file_size - 1
            else:
                start = int(parts[0]) if parts[0] else 0
                end = min(int(parts[1]), file_size - 1) if len(parts) > 1 and parts[1] else file_size - 1
            if start < 0 or start >= file_size or start > end:
                response.status = 416
                response.set_header('Content-Range', f'bytes */{file_size}')
                return b''
            chunk_len = end - start + 1
            response.status = 206
            response.set_header('Content-Range', f'bytes {start}-{end}/{file_size}')
            response.set_header('Content-Length', str(chunk_len))

            def _stream_range():
                with open(resolved, 'rb') as f:
                    f.seek(start)
                    remaining = chunk_len
                    while remaining > 0:
                        data = f.read(min(65536, remaining))
                        if not data:
                            break
                        remaining -= len(data)
                        yield data
            return _stream_range()
        except Exception:
            pass

    response.set_header('Content-Length', str(file_size))
    def _stream_full():
        with open(resolved, 'rb') as f:
            while True:
                data = f.read(65536)
                if not data:
                    break
                yield data
    return _stream_full()


# ==================== Photo Inspector, Real-File Date Editor & Image Save API (Desktop Parity) ====================
EDITABLE_PHOTO_EXTS_PY = {
    '.jpg', '.jpeg', '.jpe', '.jfif', '.png', '.webp', '.bmp', '.gif', '.avif', '.tif', '.tiff', '.heic', '.heif'
}


_ALLOWED_DB_ROOTS_CACHE_PY = {"sig": None, "roots": []}
_ALLOWED_DB_ROOTS_LOCK_PY = threading.Lock()


def _extract_db_allowed_roots_cached_py(db_path):
    if not db_path or not os.path.isfile(db_path):
        return []
    try:
        st = os.stat(db_path)
        sig = (db_path, int(st.st_mtime_ns), int(st.st_size))
    except Exception:
        return []
    with _ALLOWED_DB_ROOTS_LOCK_PY:
        if _ALLOWED_DB_ROOTS_CACHE_PY["sig"] == sig:
            return list(_ALLOWED_DB_ROOTS_CACHE_PY["roots"])
    found = []
    seen = set()

    def _add_dir(p):
        if not p or not isinstance(p, str):
            return
        norm = _norm_fs_path_py(p)
        comp = _comp_fs_path_py(norm)
        if norm and comp and comp not in seen:
            seen.add(comp)
            found.append(norm)

    def _add_parent(file_p):
        if not file_p or not isinstance(file_p, str):
            return
        cleaned = file_p.strip()
        if not cleaned or cleaned.startswith(("http://", "https://", "data:", "blob:", "/api/")):
            return
        parent = os.path.dirname(cleaned)
        if parent:
            _add_dir(parent)

    try:
        with open(db_path, 'r', encoding='utf-8') as f:
            db_obj = json.load(f)
        if isinstance(db_obj, dict):
            vc = db_obj.get('vaultConfig') or {}
            if isinstance(vc, dict):
                _add_dir(vc.get('linkedTvDirectory'))
                if isinstance(vc.get('linkedMediaDirectories'), list):
                    for d in vc['linkedMediaDirectories']:
                        _add_dir(d)
                _add_dir(vc.get('linkedBooksDirectory'))
                rl = str(vc.get('rootPathLabel') or '')
                if rl and not rl.startswith('Local:'):
                    _add_dir(rl)
            dc = db_obj.get('designConfig') or {}
            if isinstance(dc, dict):
                _add_dir(dc.get('videoSnapshotDir'))
                cw = str(dc.get('customWallpaper') or '')
                if cw:
                    resolved_cw = _resolve_local_media_py(cw)
                    if resolved_cw:
                        _add_parent(resolved_cw)
            for list_key in ('mediaItems', 'books', 'tvEpisodes', 'audioTracks', 'playedVideoHistory'):
                items = db_obj.get(list_key)
                if isinstance(items, list):
                    for item in items:
                        if not isinstance(item, dict):
                            continue
                        _add_parent(item.get('originalPath') or item.get('filePath'))
    except Exception:
        pass

    with _ALLOWED_DB_ROOTS_LOCK_PY:
        _ALLOWED_DB_ROOTS_CACHE_PY["sig"] = sig
        _ALLOWED_DB_ROOTS_CACHE_PY["roots"] = found
    return list(found)


def _get_allowed_photo_roots_py(allow_public_assets=False):
    roots = []
    for base_vault in (VAULT_DIR, DEFAULT_VAULT_DIR, GLOBAL_BACKUP_DIR):
        if base_vault:
            roots.append(base_vault)
    try:
        cfg = load_watched_config()
        if cfg.get('vault_dir'):
            roots.append(cfg['vault_dir'])
        for key in ('media_folders', 'books_folders', 'tv_folders', 'music_folders'):
            roots.extend(cfg.get(key) or [])
        if cfg.get('notes_sync_folder'):
            roots.append(cfg['notes_sync_folder'])
    except Exception:
        pass
    try:
        roots.extend(_extract_db_allowed_roots_cached_py(DB_FILE))
    except Exception:
        pass
    roots.append(os.path.join(tempfile.gettempdir(), 'nexus_media_uploads'))
    try:
        with _EXTERNAL_OPEN_LOCK:
            roots.extend(_EXTERNAL_OPENED_ROOTS_PY)
    except Exception:
        pass
    if allow_public_assets:
        for pub_root in (
            os.path.join(BASE_DIR, 'public'),
            os.path.join(BUNDLE_DIR, 'public'),
            DIST_DIR,
        ):
            if pub_root:
                roots.append(os.path.abspath(pub_root))
    return [r for r in roots if r]


def _format_exif_dt_py(ts_sec):
    dt = datetime.datetime.fromtimestamp(ts_sec)
    return dt.strftime('%Y:%m:%d %H:%M:%S')


def _parse_jpeg_exif_py(file_path):
    out = {}
    try:
        with open(file_path, 'rb') as f:
            buf = f.read(131072)
        n = len(buf)
        if n < 16 or buf[0] != 0xFF or buf[1] != 0xD8:
            return out
        pos = 2
        while pos + 4 <= n:
            if buf[pos] != 0xFF:
                break
            marker = buf[pos + 1]
            if marker in (0xDA, 0xD9):
                break
            seg_len = struct.unpack('>H', buf[pos + 2:pos + 4])[0]
            if seg_len < 2 or pos + 2 + seg_len > n:
                break
            if marker == 0xE1 and seg_len >= 16 and buf[pos + 4:pos + 10] == b'Exif\x00\x00':
                tiff_start = pos + 10
                tiff_end = pos + 2 + seg_len
                order = buf[tiff_start:tiff_start + 2]
                if order == b'II':
                    endian = '<'
                elif order == b'MM':
                    endian = '>'
                else:
                    break

                def u16(off):
                    return struct.unpack(endian + 'H', buf[off:off + 2])[0]

                def u32(off):
                    return struct.unpack(endian + 'I', buf[off:off + 4])[0]

                def read_ascii(off, cnt):
                    if off < tiff_start or off + cnt > tiff_end:
                        return ''
                    return buf[off:off + cnt].decode('utf-8', errors='ignore').rstrip('\x00').strip()

                def read_rat(off):
                    if off < tiff_start or off + 8 > tiff_end:
                        return None
                    num, den = u32(off), u32(off + 4)
                    return (num / den) if den else None

                def parse_ifd(rel_off, is_sub):
                    ifd_pos = tiff_start + rel_off
                    if ifd_pos < tiff_start or ifd_pos + 2 > tiff_end:
                        return
                    entries = u16(ifd_pos)
                    for i in range(entries):
                        ep = ifd_pos + 2 + i * 12
                        if ep + 12 > tiff_end:
                            break
                        tag = u16(ep)
                        typ = u16(ep + 2)
                        cnt = u32(ep + 4)
                        vp = ep + 8
                        tsize = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8}.get(typ, 0)
                        bcount = cnt * tsize
                        dpos = vp if bcount <= 4 else (tiff_start + u32(vp))
                        if not is_sub:
                            if tag == 0x010F and typ == 2:
                                s = read_ascii(dpos, cnt)
                                if s:
                                    out['cameraMake'] = s
                            elif tag == 0x0110 and typ == 2:
                                s = read_ascii(dpos, cnt)
                                if s:
                                    out['cameraModel'] = s
                            elif tag == 0x0132 and typ == 2 and 'exifDateTaken' not in out:
                                s = read_ascii(dpos, cnt)
                                if s:
                                    out['exifDateTaken'] = s
                            elif tag == 0x8769:
                                parse_ifd(u32(vp), True)
                        else:
                            if tag in (0x9003, 0x9004) and typ == 2:
                                s = read_ascii(dpos, cnt)
                                if s and (tag == 0x9003 or 'exifDateTaken' not in out):
                                    out['exifDateTaken'] = s
                            elif tag == 0x829A and typ == 5:
                                r = read_rat(dpos)
                                if r and r > 0:
                                    out['exposureTime'] = f"{round(r, 1)}s" if r >= 1 else f"1/{max(1, round(1 / r))}s"
                            elif tag == 0x829D and typ == 5:
                                r = read_rat(dpos)
                                if r and r > 0:
                                    out['aperture'] = f"f/{round(r, 1)}"
                            elif tag == 0x8827 and typ in (3, 4):
                                iv = u16(vp) if typ == 3 else u32(vp)
                                if iv > 0:
                                    out['iso'] = iv
                            elif tag == 0x920A and typ == 5:
                                r = read_rat(dpos)
                                if r and r > 0:
                                    out['focalLength'] = f"{round(r, 1)}mm"

                parse_ifd(u32(tiff_start + 4), False)
                break
            pos += 2 + seg_len
    except Exception:
        pass
    return out


def _patch_jpeg_exif_dates_py(file_path, ts_sec):
    try:
        ext = os.path.splitext(file_path)[1].lower()
        if ext not in ('.jpg', '.jpeg', '.jpe', '.jfif'):
            return False
        with open(file_path, 'rb') as f:
            buf = bytearray(f.read())
        n = len(buf)
        if n < 24 or buf[0] != 0xFF or buf[1] != 0xD8:
            return False
        date_bytes = _format_exif_dt_py(ts_sec).encode('ascii')
        if len(date_bytes) != 19:
            return False
        pos = 2
        modified = False
        while pos + 4 <= n:
            if buf[pos] != 0xFF:
                break
            marker = buf[pos + 1]
            if marker in (0xDA, 0xD9):
                break
            seg_len = struct.unpack('>H', buf[pos + 2:pos + 4])[0]
            if seg_len < 2 or pos + 2 + seg_len > n:
                break
            if marker == 0xE1 and seg_len >= 16 and bytes(buf[pos + 4:pos + 10]) == b'Exif\x00\x00':
                tiff_start = pos + 10
                tiff_end = pos + 2 + seg_len
                order = bytes(buf[tiff_start:tiff_start + 2])
                endian = '<' if order == b'II' else ('>' if order == b'MM' else '')
                if not endian:
                    break

                def u16(off):
                    return struct.unpack(endian + 'H', buf[off:off + 2])[0]

                def u32(off):
                    return struct.unpack(endian + 'I', buf[off:off + 4])[0]

                def patch_ifd(rel_off, is_sub):
                    nonlocal modified
                    ifd_pos = tiff_start + rel_off
                    if ifd_pos < tiff_start or ifd_pos + 2 > tiff_end:
                        return
                    entries = u16(ifd_pos)
                    for i in range(entries):
                        ep = ifd_pos + 2 + i * 12
                        if ep + 12 > tiff_end:
                            break
                        tag = u16(ep)
                        typ = u16(ep + 2)
                        cnt = u32(ep + 4)
                        vp = ep + 8
                        if not is_sub and tag == 0x8769:
                            patch_ifd(u32(vp), True)
                        elif tag in (0x0132, 0x9003, 0x9004) and typ == 2 and cnt >= 19:
                            dpos = tiff_start + u32(vp)
                            if dpos >= tiff_start and dpos + 19 <= tiff_end:
                                buf[dpos:dpos + 19] = date_bytes
                                modified = True

                patch_ifd(u32(tiff_start + 4), False)
                break
            pos += 2 + seg_len
        if modified:
            with open(file_path, 'wb') as f:
                f.write(buf)
        return modified
    except Exception:
        return False


def _apply_all_file_timestamps_py(file_path, target_sec, created_sec=None, accessed_sec=None):
    c_sec = target_sec if created_sec is None else created_sec
    a_sec = target_sec if accessed_sec is None else accessed_sec
    os.utime(file_path, (a_sec, target_sec))
    if sys.platform == 'win32':
        try:
            import ctypes
            from ctypes import wintypes

            EPOCH_DIFF_100NS = 116444736000000000

            def _to_filetime(sec):
                val = int(sec * 10000000) + EPOCH_DIFF_100NS
                return wintypes.FILETIME(val & 0xFFFFFFFF, (val >> 32) & 0xFFFFFFFF)

            GENERIC_WRITE = 0x40000000
            FILE_SHARE_ALL = 0x07
            OPEN_EXISTING = 3
            FILE_ATTRIBUTE_NORMAL = 0x80
            handle = ctypes.windll.kernel32.CreateFileW(
                str(file_path), GENERIC_WRITE, FILE_SHARE_ALL, None, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, None
            )
            if handle and handle != -1 and handle != wintypes.HANDLE(-1).value:
                try:
                    c_ft = _to_filetime(c_sec)
                    a_ft = _to_filetime(a_sec)
                    w_ft = _to_filetime(target_sec)
                    ctypes.windll.kernel32.SetFileTime(handle, ctypes.byref(c_ft), ctypes.byref(a_ft), ctypes.byref(w_ft))
                finally:
                    ctypes.windll.kernel32.CloseHandle(handle)
        except Exception:
            pass


@server.get('/api/photo-info')
def api_photo_info_py():
    response.content_type = 'application/json; charset=utf-8'
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved or not os.path.isfile(resolved):
        response.status = 404
        return json.dumps({"success": False, "message": "ملف الصورة غير موجود على القرص"}, ensure_ascii=False)
    ext = os.path.splitext(resolved)[1].lower()
    if ext not in IMAGE_EXTS:
        response.status = 403
        return json.dumps({"success": False, "message": "الملف المحدد ليس صورة مدعومة"}, ensure_ascii=False)
    if not _is_path_inside_any_root_py(resolved, _get_allowed_photo_roots_py(allow_public_assets=True)):
        response.status = 403
        return json.dumps({"success": False, "message": "الوصول مقصور على مجلدات الوسائط المرتبطة"}, ensure_ascii=False)

    st = os.stat(resolved)
    dims = _read_image_dims_fast_py(resolved)
    exif = _parse_jpeg_exif_py(resolved)
    size_bytes = st.st_size
    size_label = f"{size_bytes / (1024 * 1024):.2f} MB" if size_bytes >= 1024 * 1024 else f"{max(1, round(size_bytes / 1024))} KB"
    created_ms = int(round((getattr(st, 'st_birthtime', None) or st.st_ctime or st.st_mtime) * 1000))
    payload = {
        "success": True,
        "fileName": os.path.basename(resolved),
        "folderName": os.path.basename(os.path.dirname(resolved)),
        "directory": os.path.dirname(resolved),
        "fullPath": resolved,
        "extension": ext.lstrip('.').upper(),
        "mimeType": MIME_MAP_PY.get(ext) or 'image/jpeg',
        "sizeBytes": size_bytes,
        "sizeLabel": size_label,
        "width": dims[0] if dims else 0,
        "height": dims[1] if dims else 0,
        "createdMs": created_ms,
        "modifiedMs": int(round(st.st_mtime * 1000)),
        "accessedMs": int(round(st.st_atime * 1000)),
        "canEditDiskFile": (ext in EDITABLE_PHOTO_EXTS_PY) and _is_path_inside_any_root_py(resolved, _get_allowed_photo_roots_py(allow_public_assets=False)),
        **exif,
    }
    return json.dumps(payload, ensure_ascii=False)


@server.post('/api/photo-update-date')
def api_photo_update_date_py():
    response.content_type = 'application/json; charset=utf-8'
    try:
        body = request.json or {}
        raw_path = str(body.get('path') or '').strip()
        ts_ms = float(body.get('timestampMs', -1))
        if not raw_path or not (0 <= ts_ms <= 4102444800000):
            response.status = 400
            return json.dumps({"success": False, "message": "بيانات المسار أو التاريخ غير صالحة"}, ensure_ascii=False)
        resolved = _resolve_local_media_py(raw_path)
        if not resolved or not os.path.isfile(resolved):
            response.status = 404
            return json.dumps({"success": False, "message": "ملف الصورة غير موجود على القرص"}, ensure_ascii=False)
        ext = os.path.splitext(resolved)[1].lower()
        if ext not in EDITABLE_PHOTO_EXTS_PY or not _is_path_inside_any_root_py(resolved, _get_allowed_photo_roots_py(allow_public_assets=False)):
            response.status = 403
            return json.dumps({"success": False, "message": "غير مسموح بتعديل ملفات خارج مجلدات الوسائط المرتبطة"}, ensure_ascii=False)

        ts_sec = ts_ms / 1000.0
        exif_updated = _patch_jpeg_exif_dates_py(resolved, ts_sec)
        _apply_all_file_timestamps_py(resolved, ts_sec)
        st = os.stat(resolved)
        dt = datetime.datetime.fromtimestamp(ts_sec)
        return json.dumps({
            "success": True,
            "fullPath": resolved,
            "dateTaken": dt.strftime('%Y-%m-%d'),
            "exifUpdated": exif_updated,
            "exifDateTaken": _format_exif_dt_py(ts_sec) if exif_updated else None,
            "createdMs": int(round((getattr(st, 'st_birthtime', None) or ts_sec) * 1000)),
            "modifiedMs": int(round(st.st_mtime * 1000)),
            "accessedMs": int(round(st.st_atime * 1000)),
        }, ensure_ascii=False)
    except Exception:
        response.status = 500
        return json.dumps({"success": False, "message": "تعذر تحديث تاريخ ملف الصورة"}, ensure_ascii=False)


@server.post('/api/photo-save-edit')
def api_photo_save_edit_py():
    response.content_type = 'application/json; charset=utf-8'
    try:
        body = request.json or {}
        raw_path = str(body.get('path') or '').strip()
        img_b64 = str(body.get('imageBase64') or '')
        mode = 'copy' if body.get('mode') == 'copy' else 'overwrite'
        date_mode = 'today' if body.get('dateMode') == 'today' else 'preserve_original'

        resolved = _resolve_local_media_py(raw_path)
        if not resolved or not os.path.isfile(resolved):
            response.status = 404
            return json.dumps({"success": False, "message": "ملف الصورة الأصلية غير موجود"}, ensure_ascii=False)
        orig_ext = os.path.splitext(resolved)[1].lower()
        allowed_roots = _get_allowed_photo_roots_py(allow_public_assets=False)
        if orig_ext not in EDITABLE_PHOTO_EXTS_PY or not _is_path_inside_any_root_py(resolved, allowed_roots):
            response.status = 403
            return json.dumps({"success": False, "message": "غير مسموح بحفظ تعديلات خارج مجلدات الوسائط المرتبطة"}, ensure_ascii=False)

        m = re.match(r'^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$', img_b64, re.IGNORECASE)
        if not m:
            response.status = 400
            return json.dumps({"success": False, "message": "تنسيق الصورة المرسلة غير مدعوم"}, ensure_ascii=False)
        subtype = m.group(1).lower()
        raw_bytes = base64.b64decode(re.sub(r'\s+', '', m.group(2)))
        if len(raw_bytes) == 0 or len(raw_bytes) > 35 * 1024 * 1024:
            response.status = 413
            return json.dumps({"success": False, "message": "حجم الصورة المعدلة يتجاوز الحد المسموح"}, ensure_ascii=False)

        orig_st = os.stat(resolved)
        orig_created_sec = getattr(orig_st, 'st_birthtime', None) or orig_st.st_ctime or orig_st.st_mtime
        orig_modified_sec = orig_st.st_mtime
        orig_accessed_sec = orig_st.st_atime

        parent_dir = os.path.dirname(resolved)
        out_ext = orig_ext if mode == 'overwrite' else ('.png' if subtype == 'png' else ('.webp' if subtype == 'webp' else '.jpg'))
        target_path = resolved
        if mode == 'copy':
            stem = os.path.splitext(os.path.basename(resolved))[0]
            candidate = os.path.join(parent_dir, f"{stem}_edited{out_ext}")
            idx = 2
            while os.path.exists(candidate) and idx < 9999:
                candidate = os.path.join(parent_dir, f"{stem}_edited_{idx}{out_ext}")
                idx += 1
            target_path = os.path.abspath(candidate)
            if not _is_path_inside_any_root_py(target_path, allowed_roots):
                response.status = 403
                return json.dumps({"success": False, "message": "مسار الحفظ الجديد غير مسموح به"}, ensure_ascii=False)

        tmp_path = os.path.join(parent_dir, f".nexus_tmp_{int(time.time() * 1000)}{out_ext}")
        with open(tmp_path, 'wb') as f:
            f.write(raw_bytes)
        os.replace(tmp_path, target_path)

        now_sec = time.time()
        if date_mode == 'preserve_original':
            _apply_all_file_timestamps_py(target_path, orig_modified_sec, created_sec=orig_created_sec, accessed_sec=orig_accessed_sec)
        else:
            _apply_all_file_timestamps_py(target_path, now_sec)

        saved_st = os.stat(target_path)
        dims = _read_image_dims_fast_py(target_path)
        size_bytes = saved_st.st_size
        size_label = f"{size_bytes / (1024 * 1024):.2f} MB" if size_bytes >= 1024 * 1024 else f"{max(1, round(size_bytes / 1024))} KB"
        dt = datetime.datetime.fromtimestamp(saved_st.st_mtime)
        return json.dumps({
            "success": True,
            "mode": mode,
            "dateMode": date_mode,
            "savedPath": target_path,
            "fileName": os.path.basename(target_path),
            "folderName": os.path.basename(parent_dir),
            "url": f"/api/local-file?path={urllib.parse.quote(target_path)}&v={int(time.time() * 1000)}",
            "fileSize": size_label,
            "sizeBytes": size_bytes,
            "width": dims[0] if dims else 0,
            "height": dims[1] if dims else 0,
            "dateTaken": dt.strftime('%Y-%m-%d'),
            "createdMs": int(round((getattr(saved_st, 'st_birthtime', None) or saved_st.st_mtime) * 1000)),
            "modifiedMs": int(round(saved_st.st_mtime * 1000)),
        }, ensure_ascii=False)
    except Exception:
        response.status = 500
        return json.dumps({"success": False, "message": "تعذر حفظ تعديلات الصورة"}, ensure_ascii=False)


@server.get('/api/media-probe')
def media_probe_py():
    response.content_type = 'application/json; charset=utf-8'
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved:
        return json.dumps({"duration": 0, "durationSec": 0, "width": 0, "height": 0})
    info = _probe_media_py(resolved)
    return json.dumps({**info, "durationSec": info.get("duration", 0)})


_ACTIVE_STREAM_LOCK = threading.Lock()
_ACTIVE_STREAM_PROCS = set()


def _register_stream_proc(proc):
    with _ACTIVE_STREAM_LOCK:
        _ACTIVE_STREAM_PROCS.add(proc)


def _unregister_stream_proc(proc):
    with _ACTIVE_STREAM_LOCK:
        _ACTIVE_STREAM_PROCS.discard(proc)


def _kill_all_stream_procs():
    with _ACTIVE_STREAM_LOCK:
        procs = list(_ACTIVE_STREAM_PROCS)
        _ACTIVE_STREAM_PROCS.clear()
    for p in procs:
        try:
            if p.poll() is None:
                p.kill()
        except Exception:
            pass


atexit.register(_kill_all_stream_procs)


@server.post('/api/stop-media-streams')
def stop_media_streams_py():
    response.content_type = 'application/json; charset=utf-8'
    _kill_all_stream_procs()
    return json.dumps({"ok": True})


EDITABLE_VIDEO_EXTS_PY = {
    '.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.wmv', '.flv', '.ts', '.mts', '.m2ts', '.3gp', '.mpg', '.mpeg', '.ogv'
}


def _move_file_to_recycle_bin_py(resolved_path):
    """نقل ملف محلي إلى سلة المهملات الأصلية للنظام (Win32 SHFileOperationW على ويندوز أو Freedesktop/macOS Trash)."""
    last_err = None
    for attempt in range(4):
        try:
            if sys.platform == 'win32':
                from ctypes import Structure, byref, c_uint, c_void_p, c_wchar_p, windll
                from ctypes.wintypes import BOOL, HWND, UINT, WORD

                class SHFILEOPSTRUCTW(Structure):
                    _fields_ = [
                        ("hwnd", HWND),
                        ("wFunc", UINT),
                        ("pFrom", c_wchar_p),
                        ("pTo", c_wchar_p),
                        ("fFlags", WORD),
                        ("fAnyOperationsAborted", BOOL),
                        ("hNameMappings", c_void_p),
                        ("lpszProgressTitle", c_wchar_p),
                    ]

                FO_DELETE = 3
                FOF_SILENT = 0x0004
                FOF_NOCONFIRMATION = 0x0010
                FOF_ALLOWUNDO = 0x0040
                FOF_NOERRORUI = 0x0400

                op = SHFILEOPSTRUCTW()
                op.hwnd = None
                op.wFunc = FO_DELETE
                op.pFrom = os.path.abspath(resolved_path) + "\0\0"
                op.pTo = None
                op.fFlags = FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT | FOF_NOERRORUI
                res_code = windll.shell32.SHFileOperationW(byref(op))
                if res_code == 0 and not os.path.exists(resolved_path):
                    return True
                raise OSError(f"SHFileOperationW failed with code {res_code}")
            elif sys.platform == 'darwin':
                trash_dir = os.path.join(os.path.expanduser('~'), '.Trash')
                os.makedirs(trash_dir, exist_ok=True)
                stem, ext = os.path.splitext(os.path.basename(resolved_path))
                dest = os.path.join(trash_dir, f"{stem}{ext}")
                idx = 2
                while os.path.exists(dest) and idx < 9999:
                    dest = os.path.join(trash_dir, f"{stem}_{idx}{ext}")
                    idx += 1
                shutil.move(resolved_path, dest)
                return True
            else:
                xdg_data = os.environ.get('XDG_DATA_HOME') or os.path.join(os.path.expanduser('~'), '.local', 'share')
                files_dir = os.path.join(xdg_data, 'Trash', 'files')
                info_dir = os.path.join(xdg_data, 'Trash', 'info')
                os.makedirs(files_dir, exist_ok=True)
                os.makedirs(info_dir, exist_ok=True)
                stem, ext = os.path.splitext(os.path.basename(resolved_path))
                trash_name = f"{stem}{ext}"
                dest_file = os.path.join(files_dir, trash_name)
                idx = 2
                while os.path.exists(dest_file) and idx < 9999:
                    trash_name = f"{stem}_{idx}{ext}"
                    dest_file = os.path.join(files_dir, trash_name)
                    idx += 1
                info_path = os.path.join(info_dir, f"{trash_name}.trashinfo")
                del_dt = datetime.datetime.now().strftime('%Y-%m-%dT%H:%M:%S')
                with open(info_path, 'w', encoding='utf-8') as f:
                    f.write(f"[Trash Info]\nPath={urllib.parse.quote(resolved_path)}\nDeletionDate={del_dt}\n")
                shutil.move(resolved_path, dest_file)
                return True
        except Exception as e:
            last_err = e
            time.sleep(0.18 * (attempt + 1))
    raise last_err or OSError("Failed to move file to Recycle Bin")


@server.post('/api/media-trash')
def api_media_trash_py():
    response.content_type = 'application/json; charset=utf-8'
    try:
        body = request.json or {}
        raw_path = str(body.get('path') or '').strip()
        resolved = _resolve_local_media_py(raw_path)
        if not resolved or not os.path.isfile(resolved):
            response.status = 404
            return json.dumps({"success": False, "message": "الملف غير موجود على القرص"}, ensure_ascii=False)
        ext = os.path.splitext(resolved)[1].lower()
        allowed_roots = _get_allowed_photo_roots_py(allow_public_assets=False)
        if (ext not in EDITABLE_PHOTO_EXTS_PY and ext not in EDITABLE_VIDEO_EXTS_PY) or not _is_path_inside_any_root_py(resolved, allowed_roots):
            response.status = 403
            return json.dumps({"success": False, "message": "غير مسموح بنقل ملفات خارج مجلدات الوسائط المرتبطة إلى سلة المهملات"}, ensure_ascii=False)

        if ext in EDITABLE_VIDEO_EXTS_PY:
            _kill_all_stream_procs()
            time.sleep(0.12)

        _move_file_to_recycle_bin_py(resolved)
        return json.dumps({
            "success": True,
            "trashedPath": resolved,
            "message": "تم نقل الملف إلى سلة المهملات",
        }, ensure_ascii=False)
    except Exception:
        response.status = 500
        return json.dumps({"success": False, "message": "تعذر نقل الملف إلى سلة المهملات، تأكد من عدم استخدامه في برنامج آخر"}, ensure_ascii=False)


def _build_atempo_chain_py(speed):
    safe = max(0.25, min(4.0, float(speed)))
    if abs(safe - 1.0) < 0.005:
        return []
    stages = []
    rem = safe
    while rem > 2.0 + 1e-6:
        stages.append("atempo=2")
        rem /= 2.0
    while rem < 0.5 - 1e-6:
        stages.append("atempo=0.5")
        rem /= 0.5
    rounded = round(rem, 4)
    if abs(rounded - 1.0) >= 0.001:
        stages.append(f"atempo={rounded:g}")
    return stages


@server.post('/api/video-save-edit')
def api_video_save_edit_py():
    response.content_type = 'application/json; charset=utf-8'
    tmp_path = ''
    try:
        body = request.json or {}
        raw_path = str(body.get('path') or '').strip()
        mode = 'copy' if body.get('mode') == 'copy' else 'overwrite'
        date_mode = 'today' if body.get('dateMode') == 'today' else 'preserve_original'
        start_time = float(body.get('startTime') or 0.0)
        end_time = float(body.get('endTime') or 0.0)
        speed = max(0.25, min(4.0, float(body.get('speed') or 1.0)))
        crop = body.get('crop') if isinstance(body.get('crop'), dict) else None
        raw_rot = int(round(float(body.get('rotation') or 0))) % 360
        rotation = raw_rot if raw_rot in (90, 180, 270) else 0
        flip_h = bool(body.get('flipH'))
        mute_audio = bool(body.get('muteAudio'))
        precise_trim = bool(body.get('preciseTrim'))

        resolved = _resolve_local_media_py(raw_path)
        if not resolved or not os.path.isfile(resolved):
            response.status = 404
            return json.dumps({"success": False, "message": "ملف الفيديو الأصلي غير موجود"}, ensure_ascii=False)
        orig_ext = os.path.splitext(resolved)[1].lower()
        allowed_roots = _get_allowed_photo_roots_py(allow_public_assets=False)
        if orig_ext not in EDITABLE_VIDEO_EXTS_PY or not _is_path_inside_any_root_py(resolved, allowed_roots):
            response.status = 403
            return json.dumps({"success": False, "message": "غير مسموح بتعديل الفيديوهات خارج مجلدات الوسائط المرتبطة"}, ensure_ascii=False)

        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            response.status = 500
            return json.dumps({"success": False, "message": "محرك FFmpeg غير متوفر على الجهاز"}, ensure_ascii=False)

        probe = _probe_media_py(resolved)
        safe_dur = float(probe.get("duration") or 0.0) or max(0.0, end_time)
        safe_start = max(0.0, start_time)
        safe_end = min(safe_dur, end_time) if (safe_dur > 0 and end_time > safe_start) else (end_time if end_time > safe_start else safe_dur)
        if safe_end <= safe_start + 0.05:
            response.status = 400
            return json.dumps({"success": False, "message": "مدة قص الفيديو يجب أن تكون أكبر من 0.1 ثانية"}, ensure_ascii=False)

        clip_dur = max(0.1, safe_end - safe_start)
        has_trim = safe_start > 0.05 or (safe_dur > 0 and safe_end < safe_dur - 0.05)
        has_speed = abs(speed - 1.0) >= 0.01

        pixel_crop = None
        src_w = int(probe.get("width") or 0)
        src_h = int(probe.get("height") or 0)
        if crop and src_w >= 32 and src_h >= 32:
            cx = max(0.0, min(1.0, float(crop.get('x', 0.0))))
            cy = max(0.0, min(1.0, float(crop.get('y', 0.0))))
            cw = max(0.05, min(1.0 - cx, float(crop.get('width', 1.0))))
            ch = max(0.05, min(1.0 - cy, float(crop.get('height', 1.0))))
            if not (cx <= 0.002 and cy <= 0.002 and cw >= 0.996 and ch >= 0.996):
                px = max(0, (int(cx * src_w) // 2) * 2)
                py = max(0, (int(cy * src_h) // 2) * 2)
                pw = max(16, (int(cw * src_w) // 2) * 2)
                ph = max(16, (int(ch * src_h) // 2) * 2)
                if px + pw > src_w:
                    pw = max(16, ((src_w - px) // 2) * 2)
                if py + ph > src_h:
                    ph = max(16, ((src_h - py) // 2) * 2)
                if not (pw >= src_w - 2 and ph >= src_h - 2 and px <= 2 and py <= 2):
                    pixel_crop = (pw, ph, px, py)

        orig_st = os.stat(resolved)
        orig_created_sec = getattr(orig_st, 'st_birthtime', None) or orig_st.st_ctime or orig_st.st_mtime
        orig_modified_sec = orig_st.st_mtime
        orig_accessed_sec = orig_st.st_atime

        parent_dir = os.path.dirname(resolved)
        out_ext = orig_ext or '.mp4'
        target_path = resolved
        if mode == 'copy':
            stem = os.path.splitext(os.path.basename(resolved))[0]
            candidate = os.path.join(parent_dir, f"{stem}_edited{out_ext}")
            idx = 2
            while os.path.exists(candidate) and idx < 9999:
                candidate = os.path.join(parent_dir, f"{stem}_edited_{idx}{out_ext}")
                idx += 1
            target_path = os.path.abspath(candidate)
            if not _is_path_inside_any_root_py(target_path, allowed_roots):
                response.status = 403
                return json.dumps({"success": False, "message": "مسار حفظ الفيديو الجديد غير مسموح به"}, ensure_ascii=False)

        tmp_path = os.path.join(parent_dir, f".nexus_vid_tmp_{int(time.time() * 1000)}_{os.getpid()}{out_ext}")
        is_mp4_family = out_ext in ('.mp4', '.mov', '.m4v')
        is_webm = out_ext == '.webm'
        has_transform = (rotation != 0) or flip_h
        is_stream_copy = (not precise_trim) and (pixel_crop is None) and (not has_speed) and (not has_transform)

        ff_args = [ffmpeg_bin, "-y", "-nostdin", "-hide_banner", "-loglevel", "error"]
        if safe_start > 0.01:
            ff_args.extend(["-ss", f"{safe_start:.3f}"])
        if has_trim and not is_stream_copy:
            ff_args.extend(["-t", f"{clip_dur:.3f}"])
        ff_args.extend(["-i", resolved])
        if has_trim and is_stream_copy:
            ff_args.extend(["-t", f"{clip_dur:.3f}"])

        if is_stream_copy:
            ff_args.extend(["-map", "0:v:0"])
            if mute_audio:
                ff_args.extend(["-an", "-c:v", "copy"])
            else:
                ff_args.extend(["-map", "0:a?", "-c", "copy"])
            ff_args.extend(["-avoid_negative_ts", "make_zero"])
        else:
            vf_parts = []
            if pixel_crop:
                vf_parts.append(f"crop={pixel_crop[0]}:{pixel_crop[1]}:{pixel_crop[2]}:{pixel_crop[3]}")
            if rotation == 90:
                vf_parts.append("transpose=1")
            elif rotation == 180:
                vf_parts.append("transpose=2,transpose=2")
            elif rotation == 270:
                vf_parts.append("transpose=2")
            if flip_h:
                vf_parts.append("hflip")
            if has_speed:
                pts_factor = round(1.0 / speed, 6)
                vf_parts.append(f"setpts={pts_factor:g}*PTS")
            ff_args.extend(["-map", "0:v:0"])
            has_audio = bool(probe.get("hasAudio", True))
            if has_audio and not mute_audio:
                ff_args.extend(["-map", "0:a?"])
            if vf_parts:
                ff_args.extend(["-vf", ",".join(vf_parts)])
            if is_webm:
                ff_args.extend(["-c:v", "libvpx-vp9", "-crf", "15", "-b:v", "0", "-row-mt", "1"])
            else:
                ff_args.extend(["-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p"])
            if mute_audio or not has_audio:
                ff_args.extend(["-an"])
            elif has_speed:
                atempo_chain = _build_atempo_chain_py(speed)
                if atempo_chain:
                    ff_args.extend(["-af", ",".join(atempo_chain)])
                if is_webm:
                    ff_args.extend(["-c:a", "libopus", "-b:a", "192k"])
                else:
                    ff_args.extend(["-c:a", "aac", "-b:a", "320k"])
            else:
                ff_args.extend(["-c:a", "copy"])

        if is_mp4_family:
            ff_args.extend(["-movflags", "+faststart"])
        ff_args.append(tmp_path)

        proc = subprocess.run(
            ff_args,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            timeout=600,
            **_hidden_subprocess_kwargs()
        )
        if proc.returncode != 0 or not os.path.isfile(tmp_path) or os.path.getsize(tmp_path) <= 0:
            raise RuntimeError((proc.stderr or b"").decode("utf-8", errors="ignore").strip() or "FFmpeg failed")

        if mode == 'overwrite':
            _kill_all_stream_procs()
            replaced = False
            last_err = None
            for attempt in range(5):
                try:
                    os.replace(tmp_path, target_path)
                    replaced = True
                    break
                except Exception as e:
                    last_err = e
                    time.sleep(0.18 * (attempt + 1))
            if not replaced:
                raise last_err or OSError("Failed to replace original video")
        else:
            os.replace(tmp_path, target_path)
        tmp_path = ''

        if date_mode == 'preserve_original':
            _apply_all_file_timestamps_py(target_path, orig_modified_sec, created_sec=orig_created_sec, accessed_sec=orig_accessed_sec)
        else:
            _apply_all_file_timestamps_py(target_path, time.time())

        saved_st = os.stat(target_path)
        saved_probe = _probe_media_py(target_path)
        size_bytes = saved_st.st_size
        size_label = f"{size_bytes / (1024 * 1024):.2f} MB" if size_bytes >= 1024 * 1024 else f"{max(1, round(size_bytes / 1024))} KB"
        dt = datetime.datetime.fromtimestamp(saved_st.st_mtime)
        cache_bust = int(time.time() * 1000)
        return json.dumps({
            "success": True,
            "mode": mode,
            "dateMode": date_mode,
            "isStreamCopy": is_stream_copy,
            "savedPath": target_path,
            "fileName": os.path.basename(target_path),
            "folderName": os.path.basename(parent_dir),
            "url": f"/api/local-file?path={urllib.parse.quote(target_path)}&v={cache_bust}",
            "thumbnailUrl": f"/api/video-frame?path={urllib.parse.quote(target_path)}&time=1&w=420&v={cache_bust}",
            "fileSize": size_label,
            "sizeBytes": size_bytes,
            "width": saved_probe.get("width") or probe.get("width") or 0,
            "height": saved_probe.get("height") or probe.get("height") or 0,
            "durationSec": round(float(saved_probe.get("duration") or 0.0), 1),
            "dateTaken": dt.strftime('%Y-%m-%d'),
            "createdMs": int(round((getattr(saved_st, 'st_birthtime', None) or saved_st.st_mtime) * 1000)),
            "modifiedMs": int(round(saved_st.st_mtime * 1000)),
        }, ensure_ascii=False)
    except Exception:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass
        response.status = 500
        return json.dumps({"success": False, "message": "تعذر حفظ تعديلات الفيديو، تأكد من توفر FFmpeg وعدم استخدام الملف في برنامج آخر"}, ensure_ascii=False)


@server.get('/api/stream-video-transcode')
def stream_video_transcode_py():
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved:
        return HTTPError(404, "File not found")
    _kill_all_stream_procs()
    ext = os.path.splitext(resolved)[1].lower()
    req_mode = _get_utf8_query_param('mode', 'auto')
    must_transcode = (req_mode == 'transcode') or (ext in TRANSCODE_VIDEO_EXTS)
    try:
        start_sec = float(_get_utf8_query_param('start', '0') or 0)
    except Exception:
        start_sec = 0.0

    args = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error"]
    if start_sec > 0.25:
        args.extend(["-ss", f"{start_sec:.2f}"])
    args.extend(["-i", resolved, "-map", "0:v:0?", "-map", "0:a:0?"])
    if must_transcode:
        args.extend([
            "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency",
            "-crf", "23", "-pix_fmt", "yuv420p"
        ])
    else:
        args.extend(["-c:v", "copy"])
    args.extend([
        "-c:a", "aac", "-b:a", "192k", "-ac", "2",
        "-f", "mp4", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "pipe:1"
    ])

    response.content_type = 'video/mp4'
    response.set_header('Cache-Control', 'no-cache')
    proc = subprocess.Popen(
        args,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        **_hidden_subprocess_kwargs()
    )
    _register_stream_proc(proc)

    def _stream():
        try:
            while True:
                chunk = proc.stdout.read(65536)
                if not chunk:
                    break
                yield chunk
        finally:
            try:
                proc.kill()
            except Exception:
                pass
            _unregister_stream_proc(proc)

    return _stream()


@server.get('/api/stream-audio-transcode')
def stream_audio_transcode_py():
    """تحويل فوري لملفات الصوت غير المدعومة أو المعطوبة الترويسة إلى MP3 قياسي عبر ffmpeg"""
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved or not os.path.isfile(resolved):
        return HTTPError(404, "File not found")
    if not _is_allowed_local_read_path_py(resolved):
        return HTTPError(403, "Access denied outside linked folders")
    try:
        start_sec = float(_get_utf8_query_param('start', '0') or 0)
    except Exception:
        start_sec = 0.0

    args = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error"]
    if start_sec > 0.25:
        args.extend(["-ss", f"{start_sec:.2f}"])
    args.extend([
        "-i", resolved,
        "-vn", "-map", "0:a:0?",
        "-c:a", "libmp3lame", "-b:a", "192k", "-ac", "2",
        "-f", "mp3", "pipe:1"
    ])

    response.content_type = 'audio/mpeg'
    response.set_header('Cache-Control', 'no-cache')
    try:
        proc = subprocess.Popen(
            args,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            **_hidden_subprocess_kwargs()
        )
        _register_stream_proc(proc)
    except Exception:
        return HTTPError(500, "ffmpeg unavailable")

    def _stream_audio():
        try:
            while True:
                chunk = proc.stdout.read(32768)
                if not chunk:
                    break
                yield chunk
        finally:
            try:
                proc.kill()
            except Exception:
                pass
            _unregister_stream_proc(proc)

    return _stream_audio()


@server.post('/api/transcode-upload')
def transcode_upload_py():
    response.content_type = 'application/json; charset=utf-8'
    import tempfile
    tmp_dir = os.path.join(tempfile.gettempdir(), "nexus_media_uploads")
    os.makedirs(tmp_dir, exist_ok=True)
    raw_name = _get_utf8_query_param('name', 'media.bin')
    safe_ext = re.sub(r"[^a-zA-Z0-9.]", "", os.path.splitext(raw_name)[1]) or ".bin"
    temp_id = f"temp://{int(time.time() * 1000)}-{os.getpid()}{safe_ext}"
    disk_path = os.path.join(tmp_dir, temp_id.replace("temp://", ""))
    body_bytes = request.body.read()
    with open(disk_path, "wb") as f:
        f.write(body_bytes)
    TEMP_MEDIA_REGISTRY_PY[temp_id] = disk_path
    info = _probe_media_py(disk_path)
    return json.dumps({
        "tempPath": temp_id,
        "duration": info["duration"],
        "durationSec": info["duration"],
        "width": info["width"],
        "height": info["height"],
        "probe": {**info, "durationSec": info["duration"]},
    })


@server.get('/api/image-convert')
def image_convert_py():
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved:
        return HTTPError(404, "File not found")
    converted = _convert_image_to_jpeg_bytes_py(resolved)
    if converted:
        response.content_type = 'image/jpeg'
        response.set_header('Cache-Control', 'public, max-age=86400')
        return converted
    return HTTPError(415, "Unsupported image format")


def _get_thumb_cache_dir_py():
    cache_dir = os.path.join(VAULT_DIR, ".thumb_cache")
    try:
        os.makedirs(cache_dir, exist_ok=True)
        return cache_dir
    except Exception:
        import tempfile
        fallback = os.path.join(tempfile.gettempdir(), "nexus_thumb_cache")
        os.makedirs(fallback, exist_ok=True)
        return fallback


def _apply_pil_exif_orientation_py(im, orient):
    from PIL import Image
    if orient == 3:
        return im.rotate(180, expand=True)
    if orient == 6:
        return im.rotate(270, expand=True)
    if orient == 8:
        return im.rotate(90, expand=True)
    if orient == 2:
        return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if orient == 4:
        return im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    if orient == 5:
        return im.transpose(Image.Transpose.TRANSPOSE)
    if orient == 7:
        return im.transpose(Image.Transpose.TRANSVERSE)
    return im


def _extract_image_thumb_jpeg_py(resolved, max_width=420, skip_ram_cache=False):
    safe_w = max(160, min(960, int(max_width or 420)))
    try:
        st = os.stat(resolved)
        mtime_key = int(st.st_mtime)
        size_key = int(st.st_size)
    except Exception:
        mtime_key = 0
        size_key = 0

    cache_key = (resolved, safe_w, mtime_key, size_key)
    with THUMB_MEM_LOCK:
        cached = IMAGE_THUMB_CACHE_PY.get(cache_key)
    if cached:
        return cached

    disk_hash = hashlib.md5(f"{resolved}|{safe_w}|{mtime_key}|{size_key}".encode("utf-8", errors="replace")).hexdigest()
    disk_path = os.path.join(_get_thumb_cache_dir_py(), f"it_{disk_hash}.jpg")
    if os.path.isfile(disk_path):
        if skip_ram_cache:
            return b"1"
        try:
            with open(disk_path, "rb") as f:
                disk_bytes = f.read()
            if disk_bytes:
                with THUMB_MEM_LOCK:
                    if len(IMAGE_THUMB_CACHE_PY) >= 1000:
                        IMAGE_THUMB_CACHE_PY.pop(next(iter(IMAGE_THUMB_CACHE_PY)), None)
                    IMAGE_THUMB_CACHE_PY[cache_key] = disk_bytes
                return disk_bytes
        except Exception:
            pass

    out_bytes = None
    try:
        from PIL import Image
        with Image.open(resolved) as im:
            orient = 1
            try:
                exif = im.getexif()
                if exif:
                    orient = int(exif.get(274, 1) or 1)
            except Exception:
                orient = 1
            if im.format == "JPEG":
                try:
                    im.draft("RGB", (safe_w, safe_w))
                except Exception:
                    pass
            im.thumbnail((safe_w, safe_w), Image.Resampling.BILINEAR)
            if orient != 1:
                im = _apply_pil_exif_orientation_py(im, orient)
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGB")
            buf = io.BytesIO()
            im.save(buf, format="JPEG", quality=78)
            out_bytes = buf.getvalue()
    except Exception:
        out_bytes = None

    if not out_bytes:
        raw_conv = _convert_image_to_jpeg_bytes_py(resolved)
        if raw_conv:
            try:
                from PIL import Image
                with Image.open(io.BytesIO(raw_conv)) as im:
                    im.thumbnail((safe_w, safe_w), Image.Resampling.BILINEAR)
                    if im.mode not in ("RGB", "L"):
                        im = im.convert("RGB")
                    buf = io.BytesIO()
                    im.save(buf, format="JPEG", quality=78)
                    out_bytes = buf.getvalue()
            except Exception:
                out_bytes = raw_conv

    if out_bytes:
        if not skip_ram_cache:
            with THUMB_MEM_LOCK:
                if len(IMAGE_THUMB_CACHE_PY) >= 1000:
                    IMAGE_THUMB_CACHE_PY.pop(next(iter(IMAGE_THUMB_CACHE_PY)), None)
                IMAGE_THUMB_CACHE_PY[cache_key] = out_bytes
        try:
            with open(disk_path, "wb") as f:
                f.write(out_bytes)
        except Exception:
            pass
    return out_bytes


@server.get('/api/image-thumb')
def image_thumb_py():
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved or not os.path.isfile(resolved):
        return HTTPError(404, "File not found")
    if not _is_allowed_local_read_path_py(resolved):
        return HTTPError(403, "Access denied outside linked folders")
    try:
        target_w = int(_get_utf8_query_param('w', '420') or 420)
    except Exception:
        target_w = 420
    _bump_active_thumb_requests(1)
    try:
        thumb_bytes = _extract_image_thumb_jpeg_py(resolved, target_w)
    finally:
        _bump_active_thumb_requests(-1)
    if thumb_bytes:
        response.content_type = 'image/jpeg'
        response.set_header('Content-Length', str(len(thumb_bytes)))
        response.set_header('Cache-Control', 'public, max-age=31536000, immutable')
        return thumb_bytes
    return serve_local_file()


def _extract_video_frame_jpeg_py(resolved, time_sec=0.0, target_width=960, cache_disk_only_check=False, skip_ram_cache=False):
    try:
        safe_sec = round(max(0.0, float(time_sec or 0.0)), 1)
    except Exception:
        safe_sec = 0.0
    safe_w = max(160, min(1280, int(target_width or 960)))
    try:
        st_vf = os.stat(resolved)
        mtime_key = int(st_vf.st_mtime)
        size_key = int(st_vf.st_size)
    except Exception:
        mtime_key = 0
        size_key = 0
    cache_key = (resolved, safe_sec, safe_w, mtime_key, size_key)
    with THUMB_MEM_LOCK:
        cached = VIDEO_FRAME_CACHE_PY.get(cache_key)
        failed_before = (resolved, mtime_key, size_key) in VIDEO_FRAME_FAILED_PY
    if cached:
        return cached
    if failed_before:
        return None

    disk_hash = hashlib.md5(f"{resolved}|{safe_sec}|{safe_w}|{mtime_key}|{size_key}".encode("utf-8", errors="replace")).hexdigest()
    disk_path = os.path.join(_get_thumb_cache_dir_py(), f"vf_{disk_hash}.jpg")
    if os.path.isfile(disk_path):
        if skip_ram_cache:
            return b"1"
        try:
            with open(disk_path, "rb") as f:
                disk_bytes = f.read()
            if disk_bytes:
                with THUMB_MEM_LOCK:
                    if len(VIDEO_FRAME_CACHE_PY) >= 800:
                        VIDEO_FRAME_CACHE_PY.pop(next(iter(VIDEO_FRAME_CACHE_PY)), None)
                    VIDEO_FRAME_CACHE_PY[cache_key] = disk_bytes
                return disk_bytes
        except Exception:
            pass

    if cache_disk_only_check:
        return None

    def _run_ff(seek_sec):
        args = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error"]
        if seek_sec > 0:
            args.extend(["-noaccurate_seek", "-ss", str(seek_sec)])
        args.extend([
            "-i", resolved,
            "-frames:v", "1",
            "-vf", f"scale='min({safe_w},iw)':-2",
            "-f", "image2",
            "-vcodec", "mjpeg",
            "-q:v", "6" if safe_w <= 480 else "4",
            "pipe:1",
        ])
        with FFMPEG_SEMAPHORE_PY:
            proc = subprocess.run(
                args,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=4,
                **_hidden_subprocess_kwargs()
            )
        return proc.stdout if (proc.returncode == 0 and proc.stdout) else None

    try:
        out_bytes = _run_ff(safe_sec)
        if not out_bytes and safe_sec > 0:
            out_bytes = _run_ff(0)
        if out_bytes:
            if not skip_ram_cache:
                with THUMB_MEM_LOCK:
                    if len(VIDEO_FRAME_CACHE_PY) >= 800:
                        VIDEO_FRAME_CACHE_PY.pop(next(iter(VIDEO_FRAME_CACHE_PY)), None)
                    VIDEO_FRAME_CACHE_PY[cache_key] = out_bytes
            try:
                with open(disk_path, "wb") as f:
                    f.write(out_bytes)
            except Exception:
                pass
            return out_bytes
    except Exception:
        pass
    with THUMB_MEM_LOCK:
        if len(VIDEO_FRAME_FAILED_PY) < 500:
            VIDEO_FRAME_FAILED_PY.add((resolved, mtime_key, size_key))
    return None


@server.get('/api/video-frame')
def video_frame_py():
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved:
        return HTTPError(404, "File not found")
    if not _is_allowed_local_read_path_py(resolved):
        return HTTPError(403, "Access denied outside linked folders")
    try:
        time_sec = float(_get_utf8_query_param('time', '0') or 0)
    except Exception:
        time_sec = 0.0
    try:
        target_w = int(_get_utf8_query_param('w', '960') or 960)
    except Exception:
        target_w = 960
    _bump_active_thumb_requests(1)
    try:
        frame_bytes = _extract_video_frame_jpeg_py(resolved, time_sec, target_w)
    finally:
        _bump_active_thumb_requests(-1)
    if frame_bytes:
        response.content_type = 'image/jpeg'
        response.set_header('Content-Length', str(len(frame_bytes)))
        response.set_header('Cache-Control', 'public, max-age=31536000, immutable')
        return frame_bytes
    return HTTPError(415, "Unable to extract video frame")


@server.post('/api/media-dims')
def media_dims_batch_py():
    response.content_type = 'application/json; charset=utf-8'
    data = request.json or {}
    paths = (data.get("paths") or [])[:120]
    dims = {}
    video_jobs = []
    for raw_p in paths:
        if not isinstance(raw_p, str) or not raw_p:
            continue
        resolved = _resolve_local_media_py(raw_p)
        if not resolved:
            continue
        cached = MEDIA_DIMS_CACHE_PY.get(resolved)
        if cached:
            dims[raw_p] = cached
            continue
        ext = os.path.splitext(resolved)[1].lower()
        if ext in IMAGE_EXTS:
            found = _read_image_dims_fast_py(resolved)
            if found and found[0] > 0 and found[1] > 0:
                entry = {
                    "width": int(found[0]),
                    "height": int(found[1]),
                    "aspectRatio": round(found[0] / found[1], 4),
                }
                MEDIA_DIMS_CACHE_PY[resolved] = entry
                dims[raw_p] = entry
        elif ext in VIDEO_EXTS:
            video_jobs.append((raw_p, resolved))

    if video_jobs:
        from concurrent.futures import ThreadPoolExecutor
        def _probe_job(item):
            raw_p, resolved = item
            info = _probe_media_py(resolved)
            if info.get("width", 0) > 0 and info.get("height", 0) > 0:
                entry = {
                    "width": int(info["width"]),
                    "height": int(info["height"]),
                    "aspectRatio": round(info["width"] / info["height"], 4),
                }
                return raw_p, resolved, entry
            return raw_p, resolved, None

        with ThreadPoolExecutor(max_workers=min(4, len(video_jobs))) as pool:
            for raw_p, resolved, entry in pool.map(_probe_job, video_jobs):
                if entry:
                    MEDIA_DIMS_CACHE_PY[resolved] = entry
                    dims[raw_p] = entry
    return json.dumps({"dims": dims})


def _detect_embedded_image_mime_py(img_bytes):
    if not img_bytes or len(img_bytes) < 64:
        return None
    if img_bytes[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if img_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if len(img_bytes) >= 12 and img_bytes[:4] == b"RIFF" and img_bytes[8:12] == b"WEBP":
        return "image/webp"
    return None


def _extract_mp4_covr_from_buf_py(buf):
    """استخراج الغلاف المدمج من ذرة covr في ملفات MP4 / M4A (ملفات يوتيوب و iTunes)"""
    idx = 0
    while True:
        pos = buf.find(b"covr", idx)
        if pos < 4 or pos + 16 > len(buf):
            break
        box_size = struct.unpack(">I", buf[pos - 4:pos])[0]
        box_end = min(len(buf), (pos - 4) + box_size) if box_size >= 16 else min(len(buf), pos + 2 * 1024 * 1024)
        data_pos = buf.find(b"data", pos + 4, box_end)
        if data_pos >= 4 and data_pos + 12 < box_end:
            data_size = struct.unpack(">I", buf[data_pos - 4:data_pos])[0]
            payload_start = data_pos + 12
            payload_end = min(box_end, (data_pos - 4) + data_size) if data_size > 16 else box_end
            if payload_end > payload_start + 64:
                img_bytes = buf[payload_start:payload_end]
                mime = _detect_embedded_image_mime_py(img_bytes)
                if mime:
                    return (img_bytes, mime)
        idx = pos + 4
    return None


def _extract_flac_picture_block_py(block_bytes):
    """فك كتلة METADATA_BLOCK_PICTURE القياسية (FLAC / Ogg / Opus)"""
    try:
        if len(block_bytes) < 32:
            return None
        pos = 4  # picture type
        mime_len = struct.unpack(">I", block_bytes[pos:pos + 4])[0]
        pos += 4
        if pos + mime_len + 4 > len(block_bytes):
            return None
        raw_mime = block_bytes[pos:pos + mime_len].decode("ascii", errors="ignore").strip().lower()
        pos += mime_len
        desc_len = struct.unpack(">I", block_bytes[pos:pos + 4])[0]
        pos += 4 + desc_len + 16  # skip desc + width/height/depth/colors
        if pos + 4 > len(block_bytes):
            return None
        pic_len = struct.unpack(">I", block_bytes[pos:pos + 4])[0]
        pos += 4
        if pic_len > 64 and pos + pic_len <= len(block_bytes):
            img_bytes = block_bytes[pos:pos + pic_len]
            mime = _detect_embedded_image_mime_py(img_bytes) or ("image/png" if "png" in raw_mime else "image/jpeg")
            return (img_bytes, mime)
    except Exception:
        pass
    return None


def _extract_audio_cover_fast_py(file_path):
    """استخراج سريع للأغلفة المدمجة من MP3 (ID3v2.2/2.3/2.4) و M4A/MP4 (covr في البداية أو النهاية) و FLAC و OGG/Opus بدون الحاجة لـ ffmpeg"""
    try:
        file_size = os.path.getsize(file_path)
        if file_size < 32:
            return None
        head_len = min(file_size, 3 * 1024 * 1024)
        with open(file_path, "rb") as f:
            buf = f.read(head_len)

        # 1. ID3v2 (MP3 / AAC / WAV)
        if len(buf) >= 20 and buf[:3] == b"ID3":
            major_ver = buf[3]
            flags = buf[5]
            tag_size = ((buf[6] & 0x7F) << 21) | ((buf[7] & 0x7F) << 14) | ((buf[8] & 0x7F) << 7) | (buf[9] & 0x7F)
            limit = min(len(buf), 10 + tag_size)
            pos = 10
            # Skip extended header if present
            if flags & 0x40 and pos + 4 <= limit:
                if major_ver == 4:
                    ext_size = ((buf[pos] & 0x7F) << 21) | ((buf[pos + 1] & 0x7F) << 14) | ((buf[pos + 2] & 0x7F) << 7) | (buf[pos + 3] & 0x7F)
                    pos += max(6, ext_size)
                else:
                    ext_size = struct.unpack(">I", buf[pos:pos + 4])[0]
                    pos += 4 + ext_size

            if major_ver == 2:
                # ID3v2.2 uses 3-byte frame ID ('PIC') + 3-byte size
                while pos + 6 < limit:
                    frame_id = buf[pos:pos + 3].decode("ascii", errors="ignore")
                    if not re.match(r"^[A-Z0-9]{3}$", frame_id):
                        break
                    frame_size = (buf[pos + 3] << 16) | (buf[pos + 4] << 8) | buf[pos + 5]
                    if frame_size <= 0 or pos + 6 + frame_size > len(buf):
                        break
                    if frame_id == "PIC":
                        frame_data = buf[pos + 6:pos + 6 + frame_size]
                        for sig, mime in ((b"\xff\xd8\xff", "image/jpeg"), (b"\x89PNG\r\n\x1a\n", "image/png")):
                            s_idx = frame_data.find(sig)
                            if s_idx != -1 and len(frame_data) - s_idx > 64:
                                return (frame_data[s_idx:], mime)
                    pos += 6 + frame_size
            else:
                while pos + 10 < limit:
                    frame_id = buf[pos:pos + 4].decode("ascii", errors="ignore")
                    if not re.match(r"^[A-Z0-9]{4}$", frame_id):
                        break
                    if major_ver == 4:
                        frame_size = ((buf[pos + 4] & 0x7F) << 21) | ((buf[pos + 5] & 0x7F) << 14) | ((buf[pos + 6] & 0x7F) << 7) | (buf[pos + 7] & 0x7F)
                    else:
                        frame_size = struct.unpack(">I", buf[pos + 4:pos + 8])[0]
                    if frame_size <= 0 or pos + 10 + frame_size > len(buf):
                        break
                    if frame_id == "APIC":
                        frame_data = buf[pos + 10:pos + 10 + frame_size]
                        for sig, mime in ((b"\xff\xd8\xff", "image/jpeg"), (b"\x89PNG\r\n\x1a\n", "image/png"), (b"RIFF", "image/webp")):
                            s_idx = frame_data.find(sig, 0, min(len(frame_data), 256))
                            if s_idx != -1 and len(frame_data) - s_idx > 64:
                                if sig == b"RIFF" and frame_data[s_idx + 8:s_idx + 12] != b"WEBP":
                                    continue
                                return (frame_data[s_idx:], mime)
                    pos += 10 + frame_size

            # Fallback scan inside ID3 header if non-standard frame padding/unsync occurred
            id3_slice = buf[10:limit]
            for sig, mime in ((b"\xff\xd8\xff", "image/jpeg"), (b"\x89PNG\r\n\x1a\n", "image/png")):
                s_idx = id3_slice.find(sig)
                if s_idx != -1 and len(id3_slice) - s_idx > 256:
                    end_idx = len(id3_slice)
                    if mime == "image/jpeg":
                        eoi = id3_slice.find(b"\xff\xd9", s_idx + 16)
                        if eoi != -1:
                            end_idx = eoi + 2
                    elif mime == "image/png":
                        iend = id3_slice.find(b"IEND\xaeB`\x82", s_idx + 16)
                        if iend != -1:
                            end_idx = iend + 8
                    if end_idx - s_idx > 128:
                        return (id3_slice[s_idx:end_idx], mime)

        # 2. MP4 / M4A (covr atom — check head first, then tail for moov-at-end files!)
        if len(buf) >= 12 and buf[4:8] == b"ftyp":
            found = _extract_mp4_covr_from_buf_py(buf)
            if found:
                return found
            if file_size > head_len:
                tail_len = min(file_size, 3 * 1024 * 1024)
                with open(file_path, "rb") as f:
                    f.seek(max(0, file_size - tail_len))
                    tail_buf = f.read(tail_len)
                found = _extract_mp4_covr_from_buf_py(tail_buf)
                if found:
                    return found

        # 3. FLAC (METADATA_BLOCK_PICTURE = type 6)
        if buf[:4] == b"fLaC":
            pos = 4
            while pos + 4 <= len(buf):
                hdr = buf[pos]
                is_last = bool(hdr & 0x80)
                block_type = hdr & 0x7F
                block_len = (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3]
                pos += 4
                if pos + block_len > len(buf):
                    break
                if block_type == 6:
                    found = _extract_flac_picture_block_py(buf[pos:pos + block_len])
                    if found:
                        return found
                pos += block_len
                if is_last:
                    break

        # 4. Ogg / Opus (base64 METADATA_BLOCK_PICTURE)
        if buf[:4] == b"OggS":
            marker = b"METADATA_BLOCK_PICTURE="
            m_pos = buf.find(marker, 0, min(len(buf), 1024 * 1024))
            if m_pos != -1:
                b64_start = m_pos + len(marker)
                # Scan valid base64 bytes
                b64_end = b64_start
                while b64_end < len(buf) and buf[b64_end] in b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=":
                    b64_end += 1
                if b64_end - b64_start > 64:
                    try:
                        decoded = base64.b64decode(buf[b64_start:b64_end])
                        found = _extract_flac_picture_block_py(decoded)
                        if found:
                            return found
                    except Exception:
                        pass
    except Exception:
        pass
    return None


@server.get('/api/audio-cover')
def audio_cover_py():
    if not _enforce_local_cors_py():
        return HTTPError(403, "Forbidden origin")
    raw_path = _get_utf8_query_param('path', '')
    resolved = _resolve_local_media_py(raw_path)
    if not resolved:
        return HTTPError(404, "Not found")
    if not _is_allowed_local_read_path_py(resolved):
        return HTTPError(403, "Access denied outside linked folders")
    if resolved in AUDIO_COVER_CACHE_PY:
        hit = AUDIO_COVER_CACHE_PY[resolved]
        if not hit:
            return HTTPError(404, "No cover")
        response.content_type = hit[1]
        response.set_header('Content-Length', str(len(hit[0])))
        response.set_header('Cache-Control', 'public, max-age=86400')
        return hit[0]

    disk_hash = hashlib.md5(resolved.encode("utf-8", errors="replace")).hexdigest()
    disk_path = os.path.join(_get_thumb_cache_dir_py(), f"ac2_{disk_hash}.bin")
    if os.path.isfile(disk_path):
        try:
            with open(disk_path, "rb") as f:
                disk_bytes = f.read()
            detected_mime = _detect_embedded_image_mime_py(disk_bytes)
            if detected_mime:
                AUDIO_COVER_CACHE_PY[resolved] = (disk_bytes, detected_mime)
                response.content_type = detected_mime
                response.set_header('Content-Length', str(len(disk_bytes)))
                response.set_header('Cache-Control', 'public, max-age=86400')
                return disk_bytes
        except Exception:
            pass

    cover = _extract_audio_cover_fast_py(resolved)
    if not cover:
        try:
            with FFMPEG_SEMAPHORE_PY:
                proc = subprocess.run(
                    [
                        "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error",
                        "-i", resolved, "-an", "-map", "0:v:0", "-frames:v", "1",
                        "-vf", "scale='min(480,iw)':-2", "-f", "image2", "-vcodec", "mjpeg", "-q:v", "4", "pipe:1"
                    ],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=6,
                    **_hidden_subprocess_kwargs()
                )
            if proc.returncode == 0 and proc.stdout and len(proc.stdout) > 64:
                cover = (proc.stdout, "image/jpeg")
        except Exception:
            pass

    if not cover:
        parent = os.path.dirname(resolved)
        stem = os.path.splitext(os.path.basename(resolved))[0]
        # 1. Prefer matching-stem thumbnail (e.g. yt-dlp / Seal saves <track>.jpg or <track>.webp next to audio)
        stem_candidates = [
            f"{stem}.jpg", f"{stem}.jpeg", f"{stem}.png", f"{stem}.webp",
            "cover.jpg", "cover.jpeg", "cover.png", "cover.webp",
            "folder.jpg", "folder.png", "front.jpg", "album.jpg", "Cover.jpg", "Folder.jpg",
        ]
        for cname in stem_candidates:
            cand = os.path.join(parent, cname)
            if os.path.isfile(cand):
                try:
                    with open(cand, "rb") as f:
                        cb = f.read()
                    mime = _detect_embedded_image_mime_py(cb)
                    if mime:
                        cover = (cb, mime)
                        break
                except Exception:
                    pass

    if len(AUDIO_COVER_CACHE_PY) >= 300:
        AUDIO_COVER_CACHE_PY.pop(next(iter(AUDIO_COVER_CACHE_PY)), None)
    AUDIO_COVER_CACHE_PY[resolved] = cover
    if not cover:
        return HTTPError(404, "No cover")

    try:
        with open(disk_path, "wb") as f:
            f.write(cover[0])
    except Exception:
        pass

    response.content_type = cover[1]
    response.set_header('Content-Length', str(len(cover[0])))
    response.set_header('Cache-Control', 'public, max-age=86400')
    return cover[0]


def _read_index_html_template():
    index_path = os.path.join(DIST_DIR, 'index.html')
    try:
        mtime = os.path.getmtime(index_path)
        if _BOOT_INDEX_CACHE["path"] == index_path and _BOOT_INDEX_CACHE["mtime"] == mtime and _BOOT_INDEX_CACHE["html"]:
            return _BOOT_INDEX_CACHE["html"]
        with open(index_path, 'r', encoding='utf-8') as f:
            html_text = f.read()
        _BOOT_INDEX_CACHE["path"] = index_path
        _BOOT_INDEX_CACHE["mtime"] = mtime
        _BOOT_INDEX_CACHE["html"] = html_text
        return html_text
    except Exception:
        return None


def _preload_startup_caches():
    """تحميل مسبق في الذاكرة لملفات الواجهة وقاعدة البيانات أولاً ثم خلفية ويندوز بالتوازي مع تهيئة WebView2"""
    try:
        _read_index_html_template()
        _build_load_state_json_cached(trigger_bg_sync=False)
        _get_cached_windows_wallpaper()
    except Exception:
        pass


@server.route('/')
def index():
    html_text = _read_index_html_template()
    if not html_text:
        return static_file('index.html', root=DIST_DIR)
    try:
        boot_payload = _build_desktop_shell_status_payload()
        boot_json = json.dumps(boot_payload, ensure_ascii=False).replace("</", "<\\/")
        boot_script = (
            f"<script>window.__NEXUS_BOOT_SHELL__={boot_json};"
            "window.__NEXUS_PRELOAD_STATE__=fetch('/api/load-state',{cache:'no-store'})"
            ".then(function(r){return r.ok&&((r.headers.get('content-type')||'').indexOf('application/json')!==-1)?r.json():null;})"
            ".catch(function(){return null;});</script>"
        )
        if "<head>" in html_text:
            html_text = html_text.replace("<head>", f"<head>{boot_script}", 1)
        elif "</head>" in html_text:
            html_text = html_text.replace("</head>", f"{boot_script}</head>", 1)
        response.content_type = 'text/html; charset=utf-8'
        response.set_header('Cache-Control', 'no-store')
        return html_text
    except Exception:
        return static_file('index.html', root=DIST_DIR)


@server.route('/<filepath:path>')
def server_static(filepath):
    full = os.path.join(DIST_DIR, filepath)
    if os.path.exists(full) and os.path.isfile(full):
        lower = filepath.lower()
        if lower.endswith('.mjs') or lower.endswith('.js'):
            return static_file(filepath, root=DIST_DIR, mimetype='application/javascript')
        if lower.endswith('.wasm'):
            return static_file(filepath, root=DIST_DIR, mimetype='application/wasm')
        return static_file(filepath, root=DIST_DIR)
    return static_file('index.html', root=DIST_DIR)


# ==================== فتح ملفات النظام الخارجية + ربط الصيغ بويندوز (Lightweight Single-Instance IPC) ====================
_EXTERNAL_OPEN_LOCK = threading.RLock()
_PENDING_EXTERNAL_OPEN_EVENTS_PY = []
_EXTERNAL_OPENED_ROOTS_PY = []
_ASSOCIABLE_IMAGE_EXTS_PY = IMAGE_EXTS - {'.ico', '.raw', '.cr2', '.nef', '.dng'}
_FILE_ASSOC_PROGIDS_PY = {
    'image': ('NEXUS.Image', 'NEXUS Photo Viewer', 'فتح الصورة في NEXUS', _ASSOCIABLE_IMAGE_EXTS_PY),
    'video': ('NEXUS.Video', 'NEXUS Cinema Player', 'تشغيل الفيديو في NEXUS', VIDEO_EXTS),
    'audio': ('NEXUS.Audio', 'NEXUS Audio Studio', 'تشغيل الصوت في NEXUS', AUDIO_EXTS),
}


def _classify_external_media_ext_py(file_path):
    if not file_path:
        return None
    ext = os.path.splitext(str(file_path))[1].lower()
    if ext in IMAGE_EXTS:
        return 'image'
    if ext in VIDEO_EXTS:
        return 'video'
    if ext in AUDIO_EXTS:
        return 'audio'
    return None


def _remember_external_opened_path_py(resolved_path):
    if not resolved_path:
        return
    parent = os.path.abspath(os.path.dirname(resolved_path))
    with _EXTERNAL_OPEN_LOCK:
        if parent in _EXTERNAL_OPENED_ROOTS_PY:
            _EXTERNAL_OPENED_ROOTS_PY.remove(parent)
        _EXTERNAL_OPENED_ROOTS_PY.append(parent)
        if len(_EXTERNAL_OPENED_ROOTS_PY) > 40:
            del _EXTERNAL_OPENED_ROOTS_PY[0:len(_EXTERNAL_OPENED_ROOTS_PY) - 40]


def _collect_external_siblings_py(resolved_path, kind, max_items=600):
    folder = os.path.dirname(resolved_path)
    folder_label = os.path.basename(folder) or folder
    ext_set = IMAGE_EXTS if kind == 'image' else (VIDEO_EXTS if kind == 'video' else AUDIO_EXTS)
    entries = []
    try:
        with os.scandir(folder) as it:
            for entry in it:
                try:
                    if not entry.is_file():
                        continue
                    ext = os.path.splitext(entry.name)[1].lower()
                    if ext not in ext_set:
                        continue
                    full_p = os.path.abspath(entry.path)
                    st = entry.stat()
                    mtime_sec = st.st_mtime or time.time()
                    dt = datetime.datetime.fromtimestamp(mtime_sec)
                    entries.append({
                        "id": f"ext-{kind}-{hashlib.sha1(full_p.lower().encode('utf-8', errors='ignore')).hexdigest()[:12]}",
                        "title": os.path.splitext(entry.name)[0] or entry.name,
                        "filePath": full_p,
                        "url": f"/api/local-file?path={urllib.parse.quote(full_p, safe='')}",
                        "folder": folder_label,
                        "extension": ext.lstrip('.').upper(),
                        "dateAdded": dt.strftime('%Y-%m-%d'),
                        "year": dt.strftime('%Y'),
                        "sizeBytes": int(st.st_size),
                        "_sortKey": entry.name.lower(),
                    })
                except Exception:
                    continue
    except Exception:
        pass

    entries.sort(key=lambda item: item["_sortKey"])
    target_norm = os.path.normcase(os.path.abspath(resolved_path))
    active_idx = next((i for i, item in enumerate(entries) if os.path.normcase(item["filePath"]) == target_norm), -1)

    if active_idx == -1 and os.path.isfile(resolved_path):
        try:
            st = os.stat(resolved_path)
            dt = datetime.datetime.fromtimestamp(st.st_mtime or time.time())
            ext = os.path.splitext(resolved_path)[1].lower()
            entries.insert(0, {
                "id": f"ext-{kind}-{hashlib.sha1(resolved_path.lower().encode('utf-8', errors='ignore')).hexdigest()[:12]}",
                "title": os.path.splitext(os.path.basename(resolved_path))[0] or os.path.basename(resolved_path),
                "filePath": os.path.abspath(resolved_path),
                "url": f"/api/local-file?path={urllib.parse.quote(os.path.abspath(resolved_path), safe='')}",
                "folder": folder_label,
                "extension": ext.lstrip('.').upper(),
                "dateAdded": dt.strftime('%Y-%m-%d'),
                "year": dt.strftime('%Y'),
                "sizeBytes": int(st.st_size),
                "_sortKey": os.path.basename(resolved_path).lower(),
            })
            active_idx = 0
        except Exception:
            pass

    if len(entries) > max_items and active_idx >= 0:
        half = max_items // 2
        start = max(0, min(active_idx - half, len(entries) - max_items))
        entries = entries[start:start + max_items]
        active_idx = max(0, active_idx - start)

    for item in entries:
        item.pop("_sortKey", None)
    return entries, max(0, active_idx)


def _build_external_open_payload_py(raw_path):
    resolved = _resolve_local_media_py(raw_path)
    if not resolved or not os.path.isfile(resolved):
        return None
    kind = _classify_external_media_ext_py(resolved)
    if not kind:
        return None
    _remember_external_opened_path_py(resolved)
    siblings, active_idx = _collect_external_siblings_py(resolved, kind)
    folder_label = os.path.basename(os.path.dirname(resolved)) or os.path.dirname(resolved)
    ext = os.path.splitext(resolved)[1].lower().lstrip('.').upper()
    return {
        "id": f"ext-evt-{int(time.time() * 1000)}-{hashlib.sha1(resolved.encode('utf-8', errors='ignore')).hexdigest()[:8]}",
        "kind": kind,
        "filePath": resolved,
        "title": os.path.splitext(os.path.basename(resolved))[0] or os.path.basename(resolved),
        "folder": folder_label,
        "url": f"/api/local-file?path={urllib.parse.quote(resolved, safe='')}",
        "extension": ext,
        "siblings": siblings,
        "activeIndex": active_idx,
        "receivedAt": int(time.time() * 1000),
    }


def _bring_nexus_to_foreground_win():
    if sys.platform != "win32":
        return
    try:
        _apply_windows_desktop_shell(layer="foreground", restore_if_minimized=True)
        hwnd = _find_nexus_hwnd()
        if hwnd:
            ctypes.windll.user32.ShowWindow(hwnd, 9)  # SW_RESTORE if minimized
            ctypes.windll.user32.SetForegroundWindow(hwnd)
    except Exception:
        pass


def _notify_frontend_external_open_bg():
    def _runner():
        try:
            if webview.windows:
                webview.windows[0].evaluate_js(
                    "window.__nexusDispatchExternalOpen&&window.__nexusDispatchExternalOpen()"
                )
        except Exception:
            pass
    threading.Thread(target=_runner, daemon=True, name="nexus-external-open-notify").start()


def _enqueue_external_open_files_py(raw_paths, bring_to_foreground=True, notify_ui=True):
    if not raw_paths:
        return []
    queued = []
    for raw_p in raw_paths:
        payload = _build_external_open_payload_py(raw_p)
        if not payload:
            continue
        with _EXTERNAL_OPEN_LOCK:
            _PENDING_EXTERNAL_OPEN_EVENTS_PY.append(payload)
            if len(_PENDING_EXTERNAL_OPEN_EVENTS_PY) > 25:
                del _PENDING_EXTERNAL_OPEN_EVENTS_PY[0:len(_PENDING_EXTERNAL_OPEN_EVENTS_PY) - 25]
        queued.append(payload)

    if queued:
        if bring_to_foreground and any(ev.get("kind") in ("image", "video") for ev in queued):
            threading.Thread(
                target=_bring_nexus_to_foreground_win,
                daemon=True,
                name="nexus-bring-foreground",
            ).start()
        elif bring_to_foreground:
            # تشغيل ملف صوتي من مستكشف الملفات يفتح الشريط الجانبي أو يوقظ النافذة بهدوء
            def _wake_desktop():
                try:
                    _apply_windows_desktop_shell(restore_if_minimized=True)
                except Exception:
                    pass
            threading.Thread(target=_wake_desktop, daemon=True, name="nexus-wake-desktop").start()
        if notify_ui:
            _notify_frontend_external_open_bg()
    return queued


def _build_nexus_open_command_win():
    exe_cmd = _build_windows_startup_command()
    icon_exe = os.path.abspath(sys.executable) if getattr(sys, "frozen", False) else os.path.join(BASE_DIR, "NEXUS.exe")
    icon_val = f'"{icon_exe}",0' if os.path.isfile(icon_exe) else ""
    app_exe_name = os.path.basename(icon_exe) if os.path.isfile(icon_exe) else "NEXUS.exe"
    return f'{exe_cmd} "%1"', icon_val, app_exe_name


def _register_windows_file_associations_py(notify_shell=True):
    """تسجيل NEXUS رسمياً في HKCU كمُشغّل للصور والفيديو والصوتيات مع إتاحة اختياره كافتراضي في ويندوز 11"""
    if sys.platform != "win32":
        return {"registered": False, "supported": False}
    try:
        import winreg
        open_cmd, icon_val, app_exe_name = _build_nexus_open_command_win()

        for _kind, (prog_id, friendly_name, verb_label, exts) in _FILE_ASSOC_PROGIDS_PY.items():
            base_key = rf"Software\Classes\{prog_id}"
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base_key) as k:
                winreg.SetValueEx(k, "", 0, winreg.REG_SZ, friendly_name)
                winreg.SetValueEx(k, "FriendlyTypeName", 0, winreg.REG_SZ, friendly_name)
                winreg.SetValueEx(k, "AppUserModelID", 0, winreg.REG_SZ, "NEXUS.DesktopOS")
            if icon_val:
                with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{base_key}\DefaultIcon") as k:
                    winreg.SetValueEx(k, "", 0, winreg.REG_SZ, icon_val)
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{base_key}\shell\open") as k:
                winreg.SetValueEx(k, "", 0, winreg.REG_SZ, verb_label)
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{base_key}\shell\open\command") as k:
                winreg.SetValueEx(k, "", 0, winreg.REG_SZ, open_cmd)

            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\NEXUS\Capabilities\FileAssociations") as cap_fa:
                for ext in sorted(exts):
                    winreg.SetValueEx(cap_fa, ext, 0, winreg.REG_SZ, prog_id)
                    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"Software\Classes\{ext}\OpenWithProgids") as ow:
                        winreg.SetValueEx(ow, prog_id, 0, winreg.REG_NONE, b"")

        # Applications\NEXUS.exe for Windows "Open with" menu
        app_base = rf"Software\Classes\Applications\{app_exe_name}"
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, app_base) as k:
            winreg.SetValueEx(k, "FriendlyAppName", 0, winreg.REG_SZ, "NEXUS")
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{app_base}\shell\open\command") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, open_cmd)
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{app_base}\SupportedTypes") as st_key:
            for ext in sorted(_ASSOCIABLE_IMAGE_EXTS_PY | VIDEO_EXTS | AUDIO_EXTS):
                winreg.SetValueEx(st_key, ext, 0, winreg.REG_SZ, "")

        # Capabilities + RegisteredApplications (official Default Apps registration)
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\NEXUS\Capabilities") as cap:
            winreg.SetValueEx(cap, "ApplicationName", 0, winreg.REG_SZ, "NEXUS")
            winreg.SetValueEx(
                cap,
                "ApplicationDescription",
                0,
                winreg.REG_SZ,
                "NEXUS — عارض الصور، ومشغّل السينما والفيديو، واستوديو الصوتيات الموحّد",
            )
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\RegisteredApplications") as reg_apps:
            winreg.SetValueEx(reg_apps, "NEXUS", 0, winreg.REG_SZ, r"Software\NEXUS\Capabilities")

        if notify_shell:
            try:
                ctypes.windll.shell32.SHChangeNotify(0x08000000, 0x0000, None, None)
            except Exception:
                pass
    except Exception:
        return {"registered": False, "supported": True}
    return _get_windows_file_associations_status_py()


def _get_windows_file_associations_status_py():
    if sys.platform != "win32":
        return {
            "supported": False,
            "registered": False,
            "counts": {"images": 0, "videos": 0, "audio": 0, "total": 0},
            "defaultActiveCounts": {"images": 0, "videos": 0, "audio": 0, "total": 0},
        }
    registered = False
    open_cmd, _, _ = _build_nexus_open_command_win()
    default_counts = {"images": 0, "videos": 0, "audio": 0}
    try:
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\RegisteredApplications", 0, winreg.KEY_READ) as k:
                val, _ = winreg.QueryValueEx(k, "NEXUS")
                registered = bool(str(val or "").strip())
        except Exception:
            registered = False

        for bucket, exts in (
            ("images", _ASSOCIABLE_IMAGE_EXTS_PY),
            ("videos", VIDEO_EXTS),
            ("audio", AUDIO_EXTS),
        ):
            for ext in exts:
                try:
                    with winreg.OpenKey(
                        winreg.HKEY_CURRENT_USER,
                        rf"Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\{ext}\UserChoice",
                        0,
                        winreg.KEY_READ,
                    ) as uc:
                        prog_id, _ = winreg.QueryValueEx(uc, "ProgId")
                        if str(prog_id or "").startswith("NEXUS."):
                            default_counts[bucket] += 1
                except Exception:
                    continue
    except Exception:
        pass

    counts = {
        "images": len(_ASSOCIABLE_IMAGE_EXTS_PY),
        "videos": len(VIDEO_EXTS),
        "audio": len(AUDIO_EXTS),
    }
    counts["total"] = counts["images"] + counts["videos"] + counts["audio"]
    default_counts["total"] = default_counts["images"] + default_counts["videos"] + default_counts["audio"]
    return {
        "supported": True,
        "registered": registered,
        "command": open_cmd,
        "counts": counts,
        "defaultActiveCounts": default_counts,
    }


@server.post('/api/system/activate')
def api_system_activate_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    threading.Thread(
        target=_bring_nexus_to_foreground_win,
        daemon=True,
        name="nexus-activate-foreground",
    ).start()
    return json.dumps({"ok": True}, ensure_ascii=False)


@server.post('/api/open-external-file')
def api_open_external_file_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    try:
        raw = request.json
        if raw is None:
            raw = json.loads(request.body.read().decode("utf-8", errors="replace"))
    except Exception:
        raw = {}
    raw = raw or {}
    paths = []
    if isinstance(raw.get("paths"), list):
        paths.extend(str(p) for p in raw.get("paths") if p)
    if raw.get("path"):
        paths.append(str(raw.get("path")))
    if not paths:
        response.status = 400
        return json.dumps({"ok": False, "message": "لم يتم تمرير مسار ملف"}, ensure_ascii=False)
    queued = _enqueue_external_open_files_py(paths, bring_to_foreground=True, notify_ui=True)
    if not queued:
        response.status = 404
        return json.dumps({"ok": False, "message": "الملف غير مدعوم أو غير موجود"}, ensure_ascii=False)
    return json.dumps({"ok": True, "count": len(queued), "kind": queued[-1].get("kind")}, ensure_ascii=False)


@server.get('/api/external-open/pending')
def api_external_open_pending_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    response.set_header('Cache-Control', 'no-store')
    with _EXTERNAL_OPEN_LOCK:
        events = list(_PENDING_EXTERNAL_OPEN_EVENTS_PY)
        _PENDING_EXTERNAL_OPEN_EVENTS_PY.clear()
    return json.dumps({"events": events}, ensure_ascii=False)


@server.get('/api/system/file-associations')
def api_get_file_associations_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    response.set_header('Cache-Control', 'no-store')
    return json.dumps(_get_windows_file_associations_status_py(), ensure_ascii=False)


@server.post('/api/system/file-associations')
def api_register_file_associations_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    try:
        raw = request.json
        if raw is None:
            raw = json.loads(request.body.read().decode("utf-8", errors="replace"))
    except Exception:
        raw = {}
    raw = raw or {}
    open_settings = bool(raw.get("openSettings", False))
    status = _register_windows_file_associations_py(notify_shell=True)
    opened_settings = False
    if open_settings and sys.platform == "win32":
        for uri in ("ms-settings:defaultapps?registeredAppUser=NEXUS", "ms-settings:defaultapps"):
            try:
                os.startfile(uri)
                opened_settings = True
                break
            except Exception:
                continue
    msg = (
        f"تم تسجيل NEXUS لـ {status.get('counts', {}).get('total', 0)} صيغة في ويندوز — اختر NEXUS واضغط تعيين كافتراضي في صفحة الإعدادات المفتوحة"
        if opened_settings
        else f"تم تسجيل NEXUS كمُشغّل للصور والفيديو والصوتيات ({status.get('counts', {}).get('total', 0)} صيغة) في نظام ويندوز"
    )
    return json.dumps(
        {
            "success": bool(status.get("registered", False)),
            "openedSettings": opened_settings,
            "message": msg,
            **status,
        },
        ensure_ascii=False,
    )


# ==================== إدارة خط النظام الافتراضي (Thmanyah Sans لنظام ويندوز بالكامل) ====================
_THMANYAH_FONT_ENTRIES_PY = (
    ("thmanyah sans (TrueType)", "thmanyah-sans-Regular.otf"),
    ("thmanyah sans Regular (TrueType)", "thmanyah-sans-Regular.otf"),
    ("thmanyah sans Light (TrueType)", "thmanyah-sans-Light.otf"),
    ("thmanyah sans Medium (TrueType)", "thmanyah-sans-Medium.otf"),
    ("thmanyah sans Bold (TrueType)", "thmanyah-sans-Bold.otf"),
    ("thmanyah sans Black (TrueType)", "thmanyah-sans-Black.otf"),
)

_SEGOE_UI_DEFAULT_FONT_MAP_PY = {
    "Segoe UI (TrueType)": "segoeui.ttf",
    "Segoe UI Black (TrueType)": "seguibl.ttf",
    "Segoe UI Black Italic (TrueType)": "seguibli.ttf",
    "Segoe UI Bold (TrueType)": "segoeuib.ttf",
    "Segoe UI Bold Italic (TrueType)": "segoeuiz.ttf",
    "Segoe UI Italic (TrueType)": "segoeuii.ttf",
    "Segoe UI Light (TrueType)": "segoeuil.ttf",
    "Segoe UI Light Italic (TrueType)": "seguili.ttf",
    "Segoe UI Semibold (TrueType)": "seguisb.ttf",
    "Segoe UI Semibold Italic (TrueType)": "seguisbi.ttf",
    "Segoe UI Semilight (TrueType)": "segoeuisl.ttf",
    "Segoe UI Semilight Italic (TrueType)": "seguisli.ttf",
}


def _resolve_thmanyah_font_sources_py():
    search_dirs = [
        os.path.join(DIST_DIR, "fonts"),
        os.path.join(BASE_DIR, "public", "fonts"),
    ]
    local_fonts_dir = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts")
    if local_fonts_dir:
        search_dirs.append(local_fonts_dir)

    resolved = {}
    for _, fname in _THMANYAH_FONT_ENTRIES_PY:
        if fname in resolved:
            continue
        for folder in search_dirs:
            if not folder:
                continue
            cand = os.path.join(folder, fname)
            if os.path.isfile(cand):
                resolved[fname] = os.path.abspath(cand)
                break
    return resolved


def _ensure_user_thmanyah_fonts_installed_py():
    if sys.platform != "win32":
        return
    try:
        import winreg
        local_fonts_dir = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts")
        if not local_fonts_dir:
            return
        os.makedirs(local_fonts_dir, exist_ok=True)
        sources = _resolve_thmanyah_font_sources_py()
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows NT\CurrentVersion\Fonts") as k:
            for reg_name, fname in _THMANYAH_FONT_ENTRIES_PY:
                src = sources.get(fname)
                dest = os.path.join(local_fonts_dir, fname)
                if src and not os.path.isfile(dest):
                    try:
                        shutil.copy2(src, dest)
                    except Exception:
                        pass
                if os.path.isfile(dest):
                    try:
                        cur, _ = winreg.QueryValueEx(k, reg_name)
                        if str(cur or "").lower() == dest.lower():
                            continue
                    except FileNotFoundError:
                        pass
                    winreg.SetValueEx(k, reg_name, 0, winreg.REG_SZ, dest)
    except Exception:
        pass


def _get_windows_system_font_status_py():
    if sys.platform != "win32":
        return {
            "supported": False,
            "isAdmin": False,
            "userInstalled": False,
            "systemInstalled": False,
            "systemDefaultActive": False,
            "currentSubstitute": "",
            "sourceCount": 0,
        }
    sources = _resolve_thmanyah_font_sources_py()
    local_fonts_dir = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts")
    win_fonts_dir = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
    user_installed = bool(local_fonts_dir and os.path.isfile(os.path.join(local_fonts_dir, "thmanyah-sans-Regular.otf")))
    sys_installed = os.path.isfile(os.path.join(win_fonts_dir, "thmanyah-sans-Regular.otf"))
    cur_sub = ""
    try:
        import winreg
        with winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE,
            r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontSubstitutes",
            0,
            winreg.KEY_READ,
        ) as k:
            cur_sub, _ = winreg.QueryValueEx(k, "Segoe UI")
            cur_sub = str(cur_sub or "").strip()
    except Exception:
        cur_sub = ""

    is_admin = False
    try:
        is_admin = bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        is_admin = False

    return {
        "supported": True,
        "isAdmin": is_admin,
        "userInstalled": user_installed,
        "systemInstalled": sys_installed,
        "systemDefaultActive": cur_sub.lower() == "thmanyah sans",
        "currentSubstitute": cur_sub or "Segoe UI",
        "sourceCount": len(sources),
    }


def _run_elevated_powershell_script_win(ps_path):
    """تشغيل سكربت PowerShell بصلاحية مسؤول ويندوز عبر موجه UAC الرسمي وانتظار انتهائه"""
    import ctypes.wintypes

    class _SHELLEXECUTEINFOW(ctypes.Structure):
        _fields_ = [
            ("cbSize", ctypes.wintypes.DWORD),
            ("fMask", ctypes.wintypes.ULONG),
            ("hwnd", ctypes.wintypes.HWND),
            ("lpVerb", ctypes.wintypes.LPCWSTR),
            ("lpFile", ctypes.wintypes.LPCWSTR),
            ("lpParameters", ctypes.wintypes.LPCWSTR),
            ("lpDirectory", ctypes.wintypes.LPCWSTR),
            ("nShow", ctypes.c_int),
            ("hInstApp", ctypes.wintypes.HINSTANCE),
            ("lpIDList", ctypes.c_void_p),
            ("lpClass", ctypes.wintypes.LPCWSTR),
            ("hkeyClass", ctypes.wintypes.HKEY),
            ("dwHotKey", ctypes.wintypes.DWORD),
            ("hIconOrMonitor", ctypes.wintypes.HANDLE),
            ("hProcess", ctypes.wintypes.HANDLE),
        ]

    SEE_MASK_NOCLOSEPROCESS = 0x00000040
    params = f'-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{ps_path}"'
    sei = _SHELLEXECUTEINFOW()
    sei.cbSize = ctypes.sizeof(_SHELLEXECUTEINFOW)
    sei.fMask = SEE_MASK_NOCLOSEPROCESS
    sei.hwnd = _find_nexus_hwnd() or None
    sei.lpVerb = "runas"
    sei.lpFile = "powershell.exe"
    sei.lpParameters = params
    sei.nShow = 0

    ok = ctypes.windll.shell32.ShellExecuteExW(ctypes.byref(sei))
    if not ok:
        err = ctypes.GetLastError()
        if err == 1223:  # ERROR_CANCELLED
            return {"ok": False, "cancelled": True, "exitCode": 1223}
        return {"ok": False, "cancelled": False, "exitCode": err}
    exit_code = 0
    if sei.hProcess:
        try:
            ctypes.windll.kernel32.WaitForSingleObject(sei.hProcess, 45000)
            ec = ctypes.wintypes.DWORD()
            if ctypes.windll.kernel32.GetExitCodeProcess(sei.hProcess, ctypes.byref(ec)):
                exit_code = int(ec.value)
        finally:
            ctypes.windll.kernel32.CloseHandle(sei.hProcess)
    return {"ok": exit_code == 0, "cancelled": False, "exitCode": exit_code}


def _apply_windows_system_font_py(action="apply"):
    if sys.platform != "win32":
        return {"success": False, "message": "ميزة تغيير خط النظام متاحة على نظام ويندوز فقط", **_get_windows_system_font_status_py()}

    safe_action = "restore" if str(action).lower() == "restore" else "apply"
    _ensure_user_thmanyah_fonts_installed_py()
    sources = _resolve_thmanyah_font_sources_py()
    if safe_action == "apply" and not sources.get("thmanyah-sans-Regular.otf"):
        return {
            "success": False,
            "message": "تعذر العثور على ملفات خط ثمانية (Thmanyah Sans) داخل حزمة التطبيق",
            **_get_windows_system_font_status_py(),
        }

    os.makedirs(GLOBAL_BACKUP_DIR, exist_ok=True)
    ps_path = os.path.join(GLOBAL_BACKUP_DIR, f"nexus_system_font_{safe_action}.ps1")
    reg_fonts = r"HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts"
    reg_subs = r"HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontSubstitutes"

    lines = ["$ErrorActionPreference = 'Stop'"]
    if safe_action == "apply":
        lines.append(f'$winFonts = Join-Path $env:WINDIR "Fonts"')
        for reg_name, fname in _THMANYAH_FONT_ENTRIES_PY:
            src = sources.get(fname)
            if src:
                src_esc = src.replace("'", "''")
                lines.append(f"Copy-Item -LiteralPath '{src_esc}' -Destination (Join-Path $winFonts '{fname}') -Force")
                lines.append(f"Set-ItemProperty -Path '{reg_fonts}' -Name '{reg_name}' -Value '{fname}'")
        # تصفير قيم نصوص Segoe UI فقط (بدون لمس أيقونات Segoe Fluent Icons أو Emoji أو Symbol)
        for segoe_key in _SEGOE_UI_DEFAULT_FONT_MAP_PY.keys():
            lines.append(f"Set-ItemProperty -Path '{reg_fonts}' -Name '{segoe_key}' -Value ''")
        lines.append(f"Set-ItemProperty -Path '{reg_subs}' -Name 'Segoe UI' -Value 'thmanyah sans'")
    else:
        for segoe_key, default_ttf in _SEGOE_UI_DEFAULT_FONT_MAP_PY.items():
            lines.append(f"Set-ItemProperty -Path '{reg_fonts}' -Name '{segoe_key}' -Value '{default_ttf}'")
        lines.append(f"Remove-ItemProperty -Path '{reg_subs}' -Name 'Segoe UI' -ErrorAction SilentlyContinue")

    with open(ps_path, "w", encoding="utf-8-sig") as f:
        f.write("\n".join(lines) + "\n")

    res = _run_elevated_powershell_script_win(ps_path)
    status = _get_windows_system_font_status_py()
    if res.get("cancelled"):
        return {
            "success": False,
            "requiresRestart": False,
            "message": "تم إلغاء طلب صلاحية مسؤول ويندوز (UAC) — لم يتم تعديل خط النظام",
            **status,
        }
    if not res.get("ok"):
        return {
            "success": False,
            "requiresRestart": False,
            "message": f"تعذر إتمام تعديل سجل خط النظام (رمز {res.get('exitCode')})",
            **status,
        }

    msg = (
        "تم تعيين خط ثمانية (Thmanyah Sans) خطاً افتراضياً لنظام ويندوز بنجاح — أعد تشغيل الجهاز أو سجّل الخروج ليظهر في كل النوافذ والقوائم"
        if safe_action == "apply"
        else "تمت استعادة خط ويندوز الأصلي (Segoe UI) بنجاح — أعد تشغيل الجهاز أو سجّل الخروج لإكمال التبديل"
    )
    return {
        "success": True,
        "requiresRestart": True,
        "message": msg,
        **status,
    }


@server.get('/api/system/windows-font')
def api_get_windows_font_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    response.set_header('Cache-Control', 'no-store')
    return json.dumps(_get_windows_system_font_status_py(), ensure_ascii=False)


@server.post('/api/system/windows-font')
def api_set_windows_font_endpoint():
    response.content_type = 'application/json; charset=utf-8'
    try:
        raw = request.json
        if raw is None:
            raw = json.loads(request.body.read().decode("utf-8", errors="replace"))
    except Exception:
        raw = {}
    action = str((raw or {}).get("action", "apply"))
    return json.dumps(_apply_windows_system_font_py(action), ensure_ascii=False)


if __name__ == '__main__':
    _enable_windows_dpi_awareness()
    _register_windows_aumid_py()
    _ensure_user_thmanyah_fonts_installed_py()
    _register_windows_file_associations_py(notify_shell=False)
    init_vault()
    if _INITIAL_EXTERNAL_OPEN_FILES_PY:
        _enqueue_external_open_files_py(_INITIAL_EXTERNAL_OPEN_FILES_PY, bring_to_foreground=False, notify_ui=False)
    has_initial_external_media = any(
        ev.get("kind") in ("image", "video") for ev in _PENDING_EXTERNAL_OPEN_EVENTS_PY
    )
    bridge_instance.is_fullscreen = False
    boot_cfg = load_watched_config()
    shell_mode = bool(boot_cfg.get("desktop_shell_mode", True))
    want_transparent = shell_mode and bool(boot_cfg.get("desktop_transparent", True))
    wa = _get_windows_work_area()

    # تجهيز خصائص نافذة نظام سطح المكتب (فوق شريط المهام وبشفافية كاملة فوق خلفية ويندوز)
    win_kwargs = {
        "title": _DESKTOP_SHELL_WINDOW_TITLE,
        "url": server,
        "js_api": bridge_instance,
        "width": wa["width"] if shell_mode else 1440,
        "height": wa["height"] if shell_mode else 900,
        "min_size": (960, 640),
        "resizable": not shell_mode,
        "fullscreen": False,
        "frameless": shell_mode,
        "easy_drag": False,
        "background_color": "#000000" if want_transparent else "#0e1116",
        "text_select": True,
    }
    if shell_mode:
        win_kwargs["x"] = wa["left"]
        win_kwargs["y"] = wa["top"]

    # تمرير transparent و shadow فقط إذا كانت نسخة pywebview المثبتة تدعمهما
    try:
        sig_params = inspect.signature(webview.create_window).parameters
        if "transparent" in sig_params and want_transparent:
            win_kwargs["transparent"] = True
        if "shadow" in sig_params and shell_mode:
            win_kwargs["shadow"] = False
    except Exception:
        pass

    threading.Thread(target=_preload_startup_caches, daemon=True, name="nexus-startup-preloader").start()

    window = webview.create_window(**win_kwargs)

    def _on_window_closing():
        try:
            window.evaluate_js("window.__nexusShutdownMedia&&window.__nexusShutdownMedia()")
        except Exception:
            pass
        _kill_all_stream_procs()
        _flush_pending_disk_writes(force_mirror=True)

    try:
        window.events.closing += _on_window_closing
    except Exception:
        pass

    def _on_window_ready():
        _apply_windows_window_icon_py()
        if shell_mode:
            if want_transparent:
                _ensure_winforms_webview_transparency(window)
            initial_layer = "foreground" if has_initial_external_media else "desktop"
            # تطبيق طبقة سطح المكتب فوراً فوق شريط المهام مع إعادة محاولة سريعة إذا لم تجهز النافذة بعد
            res = _apply_windows_desktop_shell(layer=initial_layer, cfg=boot_cfg, restore_if_minimized=True)
            if not res.get("ok"):
                time.sleep(0.05)
                _apply_windows_desktop_shell(layer=initial_layer, cfg=boot_cfg, restore_if_minimized=True)
                _apply_windows_window_icon_py()
            _start_desktop_shell_watchdog()
        else:
            try:
                window.maximize()
            except Exception:
                pass
        _schedule_background_sync(delay_sec=6.0)

    webview.start(_on_window_ready, http_server=True, http_port=45123, private_mode=False, debug=False)
    _kill_all_stream_procs()
    _flush_pending_disk_writes(force_mirror=True)

