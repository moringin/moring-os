#!/usr/bin/env python3
import json
import os
import subprocess
from pathlib import Path

import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
gi.require_version("WebKit", "6.0")
gi.require_version("Gtk4LayerShell", "1.0")

from gi.repository import Gdk, GLib, Gtk, Gtk4LayerShell, WebKit

UI_INDEX = Path("/usr/share/moring/os-ui/index.html")
CONFIG_DIR = Path.home() / ".config" / "moring"
STATE_FILE = CONFIG_DIR / "silk-v2-state.json"


def detect_vm():
    try:
        prod = Path("/sys/class/dmi/id/product_name").read_text().lower()
        return any(k in prod for k in ("virtualbox", "vbox", "qemu", "vmware"))
    except Exception:
        return False


IS_VM = detect_vm()


def eval_js(webview, script):
    try:
        webview.evaluate_javascript(script, -1, None, None, None, None, None)
    except TypeError:
        try:
            webview.evaluate_javascript(script, -1, None, None, None)
        except Exception:
            pass


def read_real_stats():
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

    battery = "AC"
    try:
        for cap in Path("/sys/class/power_supply").glob("BAT*/capacity"):
            battery = cap.read_text().strip() + "%"
            break
    except Exception:
        pass

    return {
        "cpu": cpu_pct,
        "ramUsed": ram_used,
        "ramTotal": ram_total,
        "ramPct": ram_pct,
        "battery": battery,
    }


class MoringOSHost(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="in.moring.SilkOSHost")
        self.webview = None

    def do_activate(self):
        win = Gtk.ApplicationWindow(application=self)
        win.set_decorated(False)
        Gtk4LayerShell.init_for_window(win)
        Gtk4LayerShell.set_layer(win, Gtk4LayerShell.Layer.BOTTOM)
        Gtk4LayerShell.set_namespace(win, "moring-silk-os")
        Gtk4LayerShell.set_exclusive_zone(win, -1)
        Gtk4LayerShell.set_keyboard_mode(win, Gtk4LayerShell.KeyboardMode.ON_DEMAND)

        for edge in (
            Gtk4LayerShell.Edge.TOP,
            Gtk4LayerShell.Edge.BOTTOM,
            Gtk4LayerShell.Edge.LEFT,
            Gtk4LayerShell.Edge.RIGHT,
        ):
            Gtk4LayerShell.set_anchor(win, edge, True)

        ucm = WebKit.UserContentManager()
        try:
            ucm.register_script_message_handler("moring", None)
        except TypeError:
            ucm.register_script_message_handler("moring")
        ucm.connect("script-message-received::moring", self.on_message)

        wv = WebKit.WebView(user_content_manager=ucm)
        settings = wv.get_settings()
        settings.set_allow_file_access_from_file_urls(True)
        settings.set_allow_universal_access_from_file_urls(True)

        # Solid dark backing prevents VirtualBox repaint smear/trails
        rgba = Gdk.RGBA()
        rgba.parse("#080712")
        wv.set_background_color(rgba)
        wv.connect("context-menu", lambda *args: True)
        wv.connect("load-changed", self.on_loaded)

        wv.load_uri(UI_INDEX.as_uri())
        win.set_child(wv)
        self.webview = wv
        win.present()

        GLib.timeout_add(2000, self.push_stats)

    def on_loaded(self, wv, event):
        if event == WebKit.LoadEvent.FINISHED:
            if IS_VM:
                # Auto-disable heavy CSS blur on software VMs for 60fps smoothness
                eval_js(wv, "document.documentElement.style.setProperty('--blur', '0px');")
            self.push_stats()

    def push_stats(self):
        if self.webview:
            payload = json.dumps(read_real_stats())
            eval_js(self.webview, f"window.__MORING_STATS__ = {payload};")
        return True

    def launch_cmd(self, cmd):
        subprocess.Popen(cmd, start_new_session=True)

    def on_message(self, manager, js_value):
        try:
            raw = js_value.to_string() if hasattr(js_value, "to_string") else js_value.get_js_value().to_string()
            msg = json.loads(raw)
        except Exception:
            return

        action = msg.get("action")
        if action == "launchApp":
            app_id = msg.get("appId", "")
            cmd_map = {
                "browser": ["chromium-browser"],
                "files": ["thunar"],
                "phone": ["kdeconnect-app"],
                "gemini": ["chromium-browser", "--app=https://gemini.google.com"],
                "store": ["chromium-browser", "--app=https://flathub.org"],
                "windows": [
                    "bash", "-c",
                    "flatpak info com.usebottles.bottles >/dev/null 2>&1 || (flatpak remote-add --if-not-exists --user flathub https://dl.flathub.org/repo/flathub.flatpakrepo && flatpak install -y --user flathub com.usebottles.bottles); flatpak run com.usebottles.bottles"
                ],
            }
            if app_id in cmd_map:
                self.launch_cmd(cmd_map[app_id])

        elif action == "setState":
            st = msg.get("state", {})
            try:
                CONFIG_DIR.mkdir(parents=True, exist_ok=True)
                STATE_FILE.write_text(json.dumps(st, indent=2))
            except Exception:
                pass
            if "volume" in st:
                vol = max(0, min(100, int(st["volume"])))
                subprocess.Popen(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{vol}%"], stderr=subprocess.DEVNULL)

        elif action == "checkUpdate":
            self.launch_cmd(["foot", "-e", "bash", "-c", "sudo bootc upgrade && echo 'Done! Press Enter...' && read"])
        elif action == "reboot":
            self.launch_cmd(["systemctl", "reboot"])
        elif action == "poweroff":
            self.launch_cmd(["systemctl", "poweroff"])


if __name__ == "__main__":
    app = MoringOSHost()
    app.run(None)