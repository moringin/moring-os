#!/usr/bin/env python3
import json
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
gi.require_version("WebKit", "6.0")
gi.require_version("Gtk4LayerShell", "1.0")

from gi.repository import Gdk, GLib, Gtk, Gtk4LayerShell, WebKit

UI_INDEX = Path("/usr/share/moring/os-ui/index.html")
CONFIG_DIR = Path.home() / ".config" / "moring"
STATE_FILE = CONFIG_DIR / "student-os-state.json"

NATIVE_HOOK_JS = r"""
(function () {
  if (window.__MORING_NATIVE_HOOKED__) return;
  window.__MORING_NATIVE_HOOKED__ = true;

  if (window.MoringBridge) {
    window.MoringBridge.runAction = function (action, payload) {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.moring) {
        window.webkit.messageHandlers.moring.postMessage(JSON.stringify({ action: action, payload: payload || null }));
      }
    };
  }

  document.addEventListener("click", function (e) {
    if (!window.MoringBridge || !window.MoringBridge.runAction) return;
    if (e.target.closest("#cp-shot")) {
      window.MoringBridge.runAction("screenshot");
    }
    if (window.__MORING_MEDIA__ && window.__MORING_MEDIA__.playing) {
      if (e.target.closest("#rc-m-pause") || e.target.closest("#cp-play")) {
        e.stopImmediatePropagation();
        window.MoringBridge.runAction("mediaToggle");
      } else if (e.target.closest("#rc-m-next") || e.target.closest("#cp-next")) {
        e.stopImmediatePropagation();
        window.MoringBridge.runAction("mediaNext");
      }
    }
  }, true);
})();
"""


def detect_vm():
    try:
        prod = Path("/sys/class/dmi/id/product_name").read_text().lower()
        return any(k in prod for k in ("virtualbox", "vbox", "qemu", "vmware"))
    except Exception:
        return False


IS_VM = detect_vm()


def run_quiet(cmd, timeout=2):
    try:
        return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, timeout=timeout)
    except Exception:
        return None


def eval_js(webview, script):
    try:
        webview.evaluate_javascript(script, -1, None, None, None, None, None)
    except TypeError:
        try:
            webview.evaluate_javascript(script, -1, None, None, None)
        except Exception:
            pass


def read_real_stats():
    battery = "AC"
    charging = False
    try:
        for bat_dir in Path("/sys/class/power_supply").glob("BAT*"):
            cap = bat_dir / "capacity"
            st = bat_dir / "status"
            if cap.exists():
                battery = cap.read_text().strip() + "%"
                if st.exists():
                    charging = st.read_text().strip().lower() == "charging"
                break
    except Exception:
        pass
    return {"battery": battery, "charging": charging}


def read_real_media():
    if not shutil.which("playerctl"):
        return None
    res = run_quiet(["playerctl", "metadata", "--format", "{{status}}|||{{title}}|||{{artist}}"], timeout=1)
    if not res or res.returncode != 0 or not res.stdout.strip():
        return None
    parts = res.stdout.strip().split("|||")
    if len(parts) < 2 or parts[0].strip().lower() != "playing":
        return None
    title = parts[1].strip() or "Now Playing"
    artist = parts[2].strip() if len(parts) > 2 and parts[2].strip() else "Media"
    return {"playing": True, "title": title[:34], "artist": artist[:28]}


class MoringStudentOSHost(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="in.moring.StudentOSHost")
        self.webview = None
        self.prev_state = {}
        self.last_media_json = None

    def do_activate(self):
        win = Gtk.ApplicationWindow(application=self)
        win.set_decorated(False)
        Gtk4LayerShell.init_for_window(win)
        Gtk4LayerShell.set_layer(win, Gtk4LayerShell.Layer.BOTTOM)
        Gtk4LayerShell.set_namespace(win, "moring-student-os")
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

        rgba = Gdk.RGBA()
        rgba.parse("#000000")
        wv.set_background_color(rgba)
        wv.connect("context-menu", lambda *args: True)
        wv.connect("load-changed", self.on_loaded)

        wv.load_uri(UI_INDEX.as_uri())
        win.set_child(wv)
        self.webview = wv
        win.present()

        GLib.timeout_add(3000, self.push_stats)
        GLib.timeout_add(1500, self.push_media)

    def on_loaded(self, wv, event):
        if event == WebKit.LoadEvent.FINISHED:
            if IS_VM:
                eval_js(wv, "document.documentElement.style.setProperty('--blur', '0px');")
            eval_js(wv, NATIVE_HOOK_JS)
            self.push_stats()
            self.push_media()

    def push_stats(self):
        if self.webview:
            eval_js(self.webview, f"window.__MORING_STATS__ = {json.dumps(read_real_stats())};")
        return True

    def push_media(self):
        if self.webview:
            media = read_real_media()
            serialized = json.dumps(media)
            if serialized != self.last_media_json:
                self.last_media_json = serialized
                eval_js(self.webview, f"window.onMoringMediaUpdate && window.onMoringMediaUpdate({serialized});")
        return True

    def launch_cmd(self, cmd):
        subprocess.Popen(cmd, start_new_session=True, stderr=subprocess.DEVNULL)

    def apply_hardware_diff(self, st):
        prev = self.prev_state
        if "volume" in st and st.get("volume") != prev.get("volume"):
            vol = max(0, min(100, int(st["volume"])))
            if shutil.which("wpctl"):
                self.launch_cmd(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{vol}%"])
        if "brightness" in st and st.get("brightness") != prev.get("brightness"):
            bri = max(15, min(100, int(st["brightness"])))
            if shutil.which("brightnessctl"):
                self.launch_cmd(["brightnessctl", "set", f"{bri}%"])
        if "wifi" in st and st.get("wifi") != prev.get("wifi"):
            if shutil.which("nmcli"):
                self.launch_cmd(["nmcli", "radio", "wifi", "on" if st["wifi"] else "off"])
        if "bluetooth" in st and st.get("bluetooth") != prev.get("bluetooth"):
            if shutil.which("bluetoothctl"):
                self.launch_cmd(["bluetoothctl", "power", "on" if st["bluetooth"] else "off"])
        self.prev_state = dict(st)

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
                "chrome": ["chromium-browser"],
                "gemini": ["chromium-browser", "--app=https://gemini.google.com"],
                "whatsapp": ["chromium-browser", "--app=https://web.whatsapp.com"],
                "files": ["thunar"],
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
            self.apply_hardware_diff(st)

        elif action == "screenshot":
            if shutil.which("grim"):
                pic_dir = Path.home() / "Pictures"
                pic_dir.mkdir(parents=True, exist_ok=True)
                fname = pic_dir / f"moring-shot-{datetime.now().strftime('%Y%m%d-%H%M%S')}.png"
                self.launch_cmd(["grim", str(fname)])

        elif action == "mediaToggle" and shutil.which("playerctl"):
            self.launch_cmd(["playerctl", "play-pause"])
        elif action == "mediaNext" and shutil.which("playerctl"):
            self.launch_cmd(["playerctl", "next"])
        elif action == "checkUpdate":
            self.launch_cmd(["foot", "-e", "bash", "-c", "sudo bootc upgrade && echo 'Update complete! Press Enter...' && read"])


if __name__ == "__main__":
    app = MoringStudentOSHost()
    app.run(None)