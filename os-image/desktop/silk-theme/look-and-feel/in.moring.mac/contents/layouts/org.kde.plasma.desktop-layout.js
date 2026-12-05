var topBar = new Panel();
topBar.location = "top";
topBar.height = 28;
topBar.floating = false;
topBar.opacity = "translucent";

var topLauncher = topBar.addWidget("org.kde.plasma.kickoff");
topLauncher.currentConfigGroup = ["General"];
topLauncher.writeConfig("icon", "/usr/share/icons/hicolor/scalable/apps/moring-launcher-dark.svg");

topBar.addWidget("org.kde.plasma.panelspacer");

var clock = topBar.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", true);
clock.writeConfig("dateDisplayFormat", "BesideTime");

topBar.addWidget("org.kde.plasma.panelspacer");
topBar.addWidget("org.kde.plasma.systemtray");

var dock = new Panel();
dock.location = "bottom";
dock.height = 54;
dock.floating = true;
dock.alignment = "center";
dock.lengthMode = "fit";
dock.hiding = "none";
dock.opacity = "translucent";

var dockLauncher = dock.addWidget("org.kde.plasma.kickoff");
dockLauncher.currentConfigGroup = ["General"];
dockLauncher.writeConfig("icon", "/usr/share/icons/hicolor/scalable/apps/moring-launcher-dark.svg");

var tasks = dock.addWidget("org.kde.plasma.icontasks");
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("launchers", [
    "applications:chromium-browser.desktop",
    "applications:org.kde.dolphin.desktop",
    "applications:moring-studio.desktop",
    "applications:org.kde.kdeconnect.app.desktop",
    "applications:moring-gemini.desktop",
    "applications:org.kde.discover.desktop",
    "applications:systemsettings.desktop"
]);
dock.addWidget("org.kde.plasma.trash");

var desktopsArray = desktopsForActivity(currentActivity());
for (var i = 0; i < desktopsArray.length; i++) {
    var d = desktopsArray[i];
    d.wallpaperPlugin = "org.kde.image";
    d.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    d.writeConfig("Image", "/usr/share/wallpapers/MoringSilkDark/contents/images/1920x1080.svg");
    if (i === 0) {
        try {
            var w = d.addWidget("in.moring.silkclock");
            var sg = screenGeometry(d.screen);
            w.geometry = Qt.rect(sg.width - 280, 48, 256, 136);
        } catch (e) {}
    }
}