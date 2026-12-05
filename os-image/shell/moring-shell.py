#!/usr/bin/env python3
import datetime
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

from gi.repository import Gdk, GLib, Gtk, Gtk4LayerShell, WebKit

CONFIG_DIR = Path.home() / ".config" / "moring"
STATE_FILE = CONFIG_DIR / "silk-state.json"

DEFAULT_STATE = {
    "layout": "float",
    "mode": "dark",
    "accent": "#8b5cf6",
    "wallpaper": "nebula",
    "perf": "feather",
    "widgets": {"clock": True, "stats": True, "notes": False},
}

WALL_CSS = {
    "nebula": "linear-gradient(135deg, #0b0820 0%, #1c1042 45%, #2a1144 75%, #0c1733 100%)",
    "ocean": "linear-gradient(145deg, #040b18 0%, #0a2240 55%, #0f172a 100%)",
    "emerald": "linear-gradient(135deg, #051412 0%, #0b2b26 55%, #071920 100%)",
    "sunset": "linear-gradient(135deg, #160812 0%, #311026 55%, #261218 100%)",
    "carbon": "linear-gradient(180deg, #0b0b12 0%, #161622 100%)",
}


def load_css(provider, text):
    if hasattr(provider, "load_from_string"):
        provider.load_from_string(text)
    else:
        provider.load_from_data(text.encode("utf-8"))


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

    wifi = "Wired"
    try:
        out = subprocess.check_output(
            ["nmcli", "-t", "-f", "ACTIVE,SSID", "dev", "wifi"], text=True, timeout=1
        )
        for ln in out.splitlines():
            if ln.startswith("yes:"):
                wifi = ln.split(":", 1)[1] or "Wi-Fi"
                break
    except Exception:
        pass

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
        self.panel_mode = None
        self.updating = False
        self.desk_css = Gtk.CssProvider()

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
        Gtk.StyleContext.add_provider_for_display(
            Gdk.Display.get_default(), self.desk_css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
        )

        self.create_native_desktop()
        self.create_layer_webview("bar", Gtk4LayerShell.Layer.TOP)
        self.create_layer_webview("dock", Gtk4LayerShell.Layer.TOP)
        self.create_panel_window()

        self.apply_desktop_css()
        self.apply_layout_geometry()

        self.windows["desktop"].present()
        self.windows["bar"].present()
        self.windows["dock"].present()
        self.windows["overlay"].set_visible(False)

        GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, signal.SIGUSR1, self.on_sigusr1)
        GLib.timeout_add(1000, self.tick_clock)
        GLib.timeout_add(2500, self.push_stats)
        GLib.timeout_add(1500, self.watch_dev_files)

    def create_native_desktop(self):
        win = Gtk.ApplicationWindow(application=self)
        win.set_decorated(False)
        win.add_css_class("silk-desktop")
        Gtk4LayerShell.init_for_window(win)
        Gtk4LayerShell.set_layer(win, Gtk4LayerShell.Layer.BOTTOM)
        Gtk4LayerShell.set_namespace(win, "moring-desktop")
        Gtk4LayerShell.set_exclusive_zone(win, -1)
        Gtk4LayerShell.set_keyboard_mode(win, Gtk4LayerShell.KeyboardMode.NONE)
        self.set_anchors(win, True, True, True, True)

        root_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL)
        root_box.set_hexpand(True)
        root_box.set_vexpand(True)

        spacer = Gtk.Box()
        spacer.set_hexpand(True)
        root_box.append(spacer)

        self.widget_col = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        self.widget_col.set_margin_top(54)
        self.widget_col.set_margin_end(28)
        self.widget_col.set_valign(Gtk.Align.START)

        self.clock_card = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=4)
        self.clock_card.add_css_class("silk-card")
        self.lbl_time = Gtk.Label(label="--:--", xalign=0)
        self.lbl_time.add_css_class("silk-time")
        self.lbl_date = Gtk.Label(label="", xalign=0)
        self.lbl_date.add_css_class("silk-date")
        self.lbl_tag = Gtk.Label(label="moring.in OS  |  Silk", xalign=0)
        self.lbl_tag.add_css_class("silk-tag")
        self.clock_card.append(self.lbl_time)
        self.clock_card.append(self.lbl_date)
        self.clock_card.append(self.lbl_tag)

        self.stats_card = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=6)
        self.stats_card.add_css_class("silk-card")
        self.lbl_ram = Gtk.Label(label="Memory: -- MB", xalign=0)
        self.lbl_ram.add_css_class("silk-stat")
        self.lbl_cpu = Gtk.Label(label="CPU: --%", xalign=0)
        self.lbl_cpu.add_css_class("silk-stat")
        self.stats_card.append(self.lbl_ram)
        self.stats_card.append(self.lbl_cpu)

        self.widget_col.append(self.clock_card)
        self.widget_col.append(self.stats_card)
        root_box.append(self.widget_col)

        win.set_child(root_box)
        self.windows["desktop"] = win

    def apply_desktop_css(self):
        wall = WALL_CSS.get(self.state.get("wallpaper", "nebula"), WALL_CSS["nebula"])
        accent = self.state.get("accent", "#8b5cf6")
        light = self.state.get("mode") == "light"
        card_bg = "rgba(246, 246, 252, 0.90)" if light else "rgba(18, 17, 30, 0.88)"
        fg = "#151424" if light else "#f5f5f7"
        muted = "#5a5875" if light else "#a6a4c0"
        css = f"""
        window.silk-desktop {{ background-image: {wall}; }}
        .silk-card {{
            background-color: {card_bg};
            border: 1px solid {accent};
            border-radius: 16px;
            padding: 16px 20px;
            min-width: 230px;
        }}
        .silk-time {{ color: {fg}; font-size: 34px; font-weight: 700; }}
        .silk-date {{ color: {muted}; font-size: 13px; }}
        .silk-tag {{ color: {accent}; font-size: 11px; font-weight: 700; margin-top: 6px; }}
        .silk-stat {{ color: {fg}; font-size: 12px; font-weight: 600; }}
        """
        load_css(self.desk_css, css)
        w = self.state.get("widgets", {})
        self.clock_card.set_visible(bool(w.get("clock", True)))
        self.stats_card.set_visible(bool(w.get("stats", True)))

    def make_webview(self, name):
        ucm = WebKit.UserContentManager()
        ucm.register_script_message_handler("moring")
        ucm.connect("script-message-received::moring", self.on_js_message)

        webview = WebKit.WebView(user_content_manager=ucm)
        settings = webview.get_settings()
        settings.set_allow_file_access_from_file_urls(True)
        settings.set_allow_universal_access_from_file_urls(True)

        rgba = Gdk.RGBA()
        rgba.parse("#11101d")
        webview.set_background_color(rgba)
        webview.connect("context-menu", lambda *args: True)

        url = f"file://{self.ui_dir / 'index.html'}?surface={name}"
        webview.load_uri(url)
        webview.connect("load-changed", lambda wv, ev, n=name: self.on_loaded(n, ev))
        self.surfaces[name] = webview
        return webview

    def create_layer_webview(self, name, layer):
        win = Gtk.ApplicationWindow(application=self)
        win.set_decorated(False)
        Gtk4LayerShell.init_for_window(win)
        Gtk4LayerShell.set_layer(win, layer)
        Gtk4LayerShell.set_namespace(win, f"moring-{name}")
        Gtk4LayerShell.set_keyboard_mode(win, Gtk4LayerShell.KeyboardMode.NONE)
        win.set_child(self.make_webview(name))
        self.windows[name] = win

    def create_panel_window(self):
        # Normal Wayland window -> NEVER traps keyboard or covers password popups
        win = Gtk.ApplicationWindow(application=self)
        win.set_title("moring.in Silk Studio")
        win.set_default_size(800, 540)
        win.set_child(self.make_webview("overlay"))
        win.connect("close-request", self.on_panel_close)
        self.windows["overlay"] = win

    def on_panel_close(self, win):
        win.set_visible(False)
        self.panel_mode = None
        return True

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
            dock.set_size_request(490, 62)
            dock.set_default_size(490, 62)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

        elif layout == "classic":
            bar.set_visible(False)
            Gtk4LayerShell.set_exclusive_zone(bar, 0)

            self.set_anchors(dock, bottom=True, left=True, right=True)
            dock.set_size_request(-1, 52)
            dock.set_default_size(-1, 52)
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
            dock.set_size_request(62, 430)
            dock.set_default_size(62, 430)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

        elif layout == "focus":
            bar.set_visible(False)
            Gtk4LayerShell.set_exclusive_zone(bar, 0)

            self.set_anchors(dock, left=True)
            Gtk4LayerShell.set_margin(dock, Gtk4LayerShell.Edge.LEFT, 10)
            dock.set_size_request(62, 430)
            dock.set_default_size(62, 430)
            Gtk4LayerShell.auto_exclusive_zone_enable(dock)
            dock.set_visible(True)

    def tick_clock(self):
        now = datetime.datetime.now()
        self.lbl_time.set_text(now.strftime("%I:%M %p").lstrip("0"))
        self.lbl_date.set_text(now.strftime("%A, %d %B"))
        return True

    def push_state_to(self, name):
        payload = json.dumps(self.state)
        eval_js(self.surfaces[name], f"window.onSilkState && window.onSilkState({payload});")

    def push_state_all(self):
        self.apply_desktop_css()
        for name in self.surfaces:
            self.push_state_to(name)

    def push_stats(self):
        st = read_system_stats()
        self.lbl_ram.set_text(f"Memory: {st['ramUsed']} / {st['ramTotal']} MB ({st['ramPct']}%)")
        self.lbl_cpu.set_text(f"CPU Load: {st['cpu']}%  |  {st['wifi']}")
        payload = json.dumps(st)
        for name in ("bar", "overlay"):
            if name in self.surfaces:
                eval_js(self.surfaces[name], f"window.onSilkStats && window.onSilkStats({payload});")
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

    def show_panel(self, mode):
        ov = self.windows["overlay"]
        if ov.get_visible() and self.panel_mode == mode:
            ov.set_visible(False)
            self.panel_mode = None
            return
        self.panel_mode = mode
        if mode == "launcher":
            ov.set_title("moring.in Apps")
            ov.set_default_size(620, 420)
        else:
            ov.set_title("moring.in Silk Studio")
            ov.set_default_size(800, 540)
        ov.set_visible(True)
        ov.present()
        eval_js(self.surfaces["overlay"], f"window.onOverlayMode && window.onOverlayMode({json.dumps(mode)});")

    def hide_panel(self):
        self.windows["overlay"].set_visible(False)
        self.panel_mode = None

    def on_sigusr1(self):
        self.show_panel("launcher")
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
            self.hide_panel()
        elif action == "overlay":
            mode = msg.get("mode")
            if mode == "close":
                self.hide_panel()
            else:
                self.show_panel(mode)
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