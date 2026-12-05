#!/usr/bin/env python3
import json
import os
import signal
import subprocess
import threading
import time
from pathlib import Path

import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
gi.require_version("WebKit", "6.0")
gi.require_version("Gtk4LayerShell", "1.0")

from gi.repository import Gdk, Gio, GLib, Gtk, Gtk4LayerShell, WebKit

CONFIG_DIR = Path.home() / ".config" / "moring"
STATE_FILE = CONFIG_DIR / "silk-state.json"

DEFAULT_STATE = {
    "layout": "float",
    "mode": "dark",
    "accent": "#8b5cf6",
    "wallpaper": "nebula",
    "perf": "glass",
    "widgets": {"clock": True, "stats": True, "notes": True},
}


def find_ui_dir():
    for candidate in [
        Path("/mnt/moring-dev/shell-ui"),
        Path.home() / "moring-dev" / "shell-ui",
        Path("/usr/share/moring/shell-ui"),
    ]:
        if (candidate / "index.html").is_file():
            return candidate
    return Path("/usr/share/moring/shell-ui")


def eval_js(webview, script):
    try:
        webview.evaluate_javascript(script, -1, None, None, None, None, None)
    except TypeError:
        try:
            webview.evaluate_javascript(script, -1, None, None, None)
        except Exception:
            pass


def read_system_stats():
    ram_used, ram_total, ram_pct = 0, 1, 0
    try:
        info = {}
        with open("/proc/meminfo") as f:
            for line in f:
                k, v = line.split(":", 1)
                info[k.strip()] = int(v.strip().split()[0])
        ram_total = max(1, info.get("MemTotal", 1) // 1024)
        avail = info.get("MemAvailable", info.get("MemFree", 0)) // 1024
        ram_used = max(0, ram_total - avail)
        ram_pct = int((ram_used / ram_total) * 100)
    except Exception:
        pass

    cpu_pct = 0
    try:
        load = os.getloadavg()[0]
        cores = os.cpu_count() or 1
        cpu_pct = min(100, int((load / cores) * 100))
    except Exception:
        pass

    wifi = "Online"
    try:
        out = subprocess.check_output(
            ["nmcli", "-t", "-f", "ACTIVE,SSID", "dev", "wifi"], text=True, timeout=1
        )
        for ln in out.splitlines():
            if ln.startswith("yes:"):
                wifi = ln.split(":", 1)[1] or "Wi-Fi"
                break
        else:
            wifi = "Wired"
    except Exception:
        wifi = "Net"

    return {
        "cpu": cpu_pct,
        "ramUsed": ram_used,
        "ramTotal": ram_total,
        "ramPct": ram_pct,
        "wifi": wifi,
        "devMode": str(find_ui_dir()) != "/usr/share/moring/shell-ui",
    }


class SilkShellApp(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="in.moring.SilkShell")
        self.state = self.load_state()
        self.ui_dir = find_ui_dir()
        self.last_mtime = self.scan_mtime()
        self.surfaces = {}
        self.windows = {}
        self.overlay_mode = None
        self.updating = False

    def load_state(self):
        try:
            if STATE_FILE.is_file():
                data = json.loads(STATE_FILE.read_text())
                merged = dict(DEFAULT_STATE)
                merged.update(data)
                return merged
        except Exception:
            pass
        return dict(DEFAULT_STATE)

    def save_state(self):
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        STATE_FILE.write_text(json.dumps(self.state, indent=2))

    def scan_mtime(self):
        latest = 0.0
        for name in ("index.html", "style.css", "app.js"):
            p = self.ui_dir / name
            if p.is_file():
                latest = max(latest, p.stat().st_mtime)
        return latest

    def do_activate(self):
        css = Gtk.CssProvider()
        css.load_from_data(b"window, window.background { background: transparent; background-color: transparent; }")
        Gtk.StyleContext.add_provider_for_display(
            Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
        )

        self.create_surface("desktop", Gtk4LayerShell.Layer.BOTTOM)
        self.create_surface("bar", Gtk4LayerShell.Layer.TOP)
        self.create_surface("dock", Gtk4LayerShell.Layer.TOP)
        self.create_surface("overlay", Gtk4LayerShell.Layer.OVERLAY)

        self.apply_layout_geometry()
        self.windows["desktop"].present()
        self.windows["bar"].present()
        self.windows["dock"].present()
        self.windows["overlay"].set_visible(False)

        GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, signal.SIGUSR1, self.on_sigusr1)
        GLib.timeout_add(2000, self.push_stats)
        GLib.timeout_add(1000, self.watch_dev_files)

    def create_surface(self, name, layer):
        win = Gtk.ApplicationWindow(application=self)
        win.set_decorated(False)
        Gtk4LayerShell.init_for_window(win)
        Gtk4LayerShell.set_layer(win, layer)
        Gtk4LayerShell.set_namespace(win, f"moring-{name}")

        ucm = WebKit.UserContentManager()
        ucm.register_script_message_handler("moring")
        ucm.connect("script-message-received::moring", self.on_js_message)

        webview = WebKit.WebView(user_content_manager=ucm)
        settings = webview.get_settings()
        settings.set_allow_file_access_from_file_urls(True)
        settings.set_allow_universal_access_from_file_urls(True)

        rgba = Gdk.RGBA()
        rgba.parse("#090814" if name == "desktop" else "rgba(0,0,0,0)")
        webview.set_background_color(rgba)
        webview.connect("context-menu", lambda *args: True)

        url = f"file://{self.ui_dir / 'index.html'}?surface={name}"
        webview.load_uri(url)
        webview.connect("load-changed", lambda wv, ev, n=name: self.on_loaded(n, ev))

        win.set_child(webview)
        self.windows[name] = win
        self.surfaces[name] = webview

    def on_loaded(self, name, load_event):
        if load_event == WebKit.LoadEvent.FINISHED:
            self.push_state_to(name)
            self.push_stats()

    def set_anchors(self, win, top=False, bottom=False, left=False, right=False):
        Gtk4LayerShell.set_anchor(win, Gtk4LayerShell.Edge.TOP, top)
        Gtk4LayerShell.set_anchor(win, Gtk4LayerShell.Edge.BOTTOM, bottom)
        Gtk4LayerShell.set_anchor(win, Gtk4LayerShell.Edge.LEFT, left)
        Gtk4LayerShell.set_anchor(win, Gtk4LayerShell.Edge.RIGHT, right)

    def reset_margins(self, win):
        for edge in (
            Gtk4LayerShell.Edge.TOP,
            Gtk4LayerShell.Edge.BOTTOM,
            Gtk4LayerShell.Edge.LEFT,
            Gtk4LayerShell.Edge.RIGHT,
        ):
            Gtk4LayerShell.set_margin(win, edge, 0)

    def apply_layout_geometry(self):
        layout = self.state.get("layout", "float")

        # Desktop full canvas
        desk = self.windows["desktop"]
        self.set_anchors(desk, True, True, True, True)
        Gtk4LayerShell.set_exclusive_zone(desk, -1)
        Gtk4LayerShell.set_keyboard_mode(desk, Gtk4LayerShell.KeyboardMode.ON_DEMAND)

        # Overlay full canvas
        ov = self.windows["overlay"]
        self.set_anchors(ov, True, True, True, True)
        Gtk4LayerShell.set_exclusive_zone(ov, -1)

        # Top Bar + Dock geometry per layout
        bar = self.windows["bar"]
        dock = self.windows["dock"]
        self.reset_margins(bar)
        self.reset_margins(dock)

        if layout == "float":
            self.set_anchors(bar, top=True, left=True, right=True)
            bar.set_size_request(-1, 36)
            bar.set_default_size(-1, 36)
            Gtk4LayerShell.auto_exclusive_zone_enable(bar)
            bar.set_visible(True)

            self.set_anchors(dock, bottom=True)
            Gtk4LayerShell.set_margin(dock, Gtk4LayerShell.Edge.BOTTOM, 10)
            dock.set_size_request(520, 68)
            dock.set_default_size(520, 68)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

        elif layout == "classic":
            bar.set_visible(False)
            Gtk4LayerShell.set_exclusive_zone(bar, 0)

            self.set_anchors(dock, bottom=True, left=True, right=True)
            dock.set_size_request(-1, 56)
            dock.set_default_size(-1, 56)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

        elif layout == "side":
            self.set_anchors(bar, top=True, left=True, right=True)
            bar.set_size_request(-1, 36)
            bar.set_default_size(-1, 36)
            Gtk4LayerShell.auto_exclusive_zone_enable(bar)
            bar.set_visible(True)

            self.set_anchors(dock, left=True)
            Gtk4LayerShell.set_margin(dock, Gtk4LayerShell.Edge.LEFT, 10)
            dock.set_size_request(68, 460)
            dock.set_default_size(68, 460)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

        elif layout == "focus":
            bar.set_visible(False)
            Gtk4LayerShell.set_exclusive_zone(bar, 0)

            self.set_anchors(dock, left=True)
            Gtk4LayerShell.set_margin(dock, Gtk4LayerShell.Edge.LEFT, 12)
            dock.set_size_request(66, 460)
            dock.set_default_size(66, 460)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

    def push_state_to(self, name):
        payload = json.dumps(self.state)
        eval_js(self.surfaces[name], f"window.onSilkState && window.onSilkState({payload});")

    def push_state_all(self):
        for name in self.surfaces:
            self.push_state_to(name)

    def push_stats(self):
        stats = json.dumps(read_system_stats())
        for name in ("bar", "desktop", "overlay"):
            if name in self.surfaces:
                eval_js(self.surfaces[name], f"window.onSilkStats && window.onSilkStats({stats});")
        return True

    def watch_dev_files(self):
        new_dir = find_ui_dir()
        if new_dir != self.ui_dir:
            self.ui_dir = new_dir
            self.reload_all_surfaces()
            return True
        mtime = self.scan_mtime()
        if mtime > self.last_mtime:
            self.last_mtime = mtime
            self.reload_all_surfaces()
        return True

    def reload_all_surfaces(self):
        for name, wv in self.surfaces.items():
            wv.load_uri(f"file://{self.ui_dir / 'index.html'}?surface={name}&t={int(time.time())}")

    def show_overlay(self, mode):
        ov = self.windows["overlay"]
        if ov.get_visible() and self.overlay_mode == mode:
            self.hide_overlay()
            return
        self.overlay_mode = mode
        Gtk4LayerShell.set_keyboard_mode(ov, Gtk4LayerShell.KeyboardMode.EXCLUSIVE)
        ov.set_visible(True)
        ov.present()
        eval_js(self.surfaces["overlay"], f"window.onOverlayMode && window.onOverlayMode({json.dumps(mode)});")

    def hide_overlay(self):
        ov = self.windows["overlay"]
        self.overlay_mode = None
        Gtk4LayerShell.set_keyboard_mode(ov, Gtk4LayerShell.KeyboardMode.NONE)
        ov.set_visible(False)

    def on_sigusr1(self):
        self.show_overlay("launcher")
        return True

    def run_bg_log(self, cmd, label):
        if self.updating:
            return
        self.updating = True

        def emit(line):
            GLib.idle_add(
                eval_js,
                self.surfaces["overlay"],
                f"window.onSilkLog && window.onSilkLog({json.dumps(line)});",
            )

        def worker():
            emit(f"Starting: {label}...")
            try:
                proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
                for line in proc.stdout:
                    emit(line.rstrip())
                code = proc.wait()
                if code == 0:
                    emit("__DONE_OK__")
                else:
                    emit(f"Finished with code {code}")
            except Exception as exc:
                emit(f"Error: {exc}")
            finally:
                self.updating = False

        threading.Thread(target=worker, daemon=True).start()

    def on_js_message(self, manager, js_value):
        try:
            raw = js_value.to_string() if hasattr(js_value, "to_string") else js_value.get_js_value().to_string()
            msg = json.loads(raw)
        except Exception:
            return

        action = msg.get("action")
        if action == "launch":
            cmd = msg.get("cmd", [])
            if cmd:
                subprocess.Popen(cmd, start_new_session=True)
            self.hide_overlay()
        elif action == "overlay":
            mode = msg.get("mode")
            if mode == "close":
                self.hide_overlay()
            else:
                self.show_overlay(mode)
        elif action == "setState":
            patch = msg.get("state", {})
            layout_changed = "layout" in patch and patch["layout"] != self.state.get("layout")
            self.state.update(patch)
            self.save_state()
            if layout_changed:
                self.apply_layout_geometry()
            self.push_state_all()
        elif action == "resolution":
            res = msg.get("value", "1600x900")
            subprocess.Popen(
                ["bash", "-c", f"OUT=$(wlr-randr | awk 'NR==1{{print $1}}'); wlr-randr --output \"$OUT\" --mode {res} || wlr-randr --output \"$OUT\" --custom-mode {res}"],
                start_new_session=True,
            )
        elif action == "bottles":
            self.run_bg_log(
                ["bash", "-c", "flatpak info com.usebottles.bottles >/dev/null 2>&1 || (flatpak remote-add --if-not-exists --user flathub https://dl.flathub.org/repo/flathub.flatpakrepo && flatpak install -y --user flathub com.usebottles.bottles); flatpak run com.usebottles.bottles &"],
                "Windows App Runner (Bottles)",
            )
        elif action == "updateOS":
            self.run_bg_log(["pkexec", "bootc", "upgrade"], "moring.in OS Delta Update")
        elif action == "reload":
            self.reload_all_surfaces()
        elif action == "power":
            kind = msg.get("kind")
            if kind == "reboot":
                subprocess.Popen(["systemctl", "reboot"])
            elif kind == "poweroff":
                subprocess.Popen(["systemctl", "poweroff"])


if __name__ == "__main__":
    app = SilkShellApp()
    app.run(None)