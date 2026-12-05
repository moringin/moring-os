var rail = new Panel();
rail.location = "left";
rail.height = 52;
rail.floating = true;
rail.alignment = "center";
rail.lengthMode = "fit";
rail.hiding = "none";
rail.opacity = "translucent";

var launcher = rail.addWidget("org.kde.plasma.kickoff");
launcher.currentConfigGroup = ["General"];
launcher.writeConfig("icon", "/usr/share/icons/hicolor/scalable/apps/moring-launcher-dark.svg");

var tasks = rail.addWidget("org.kde.plasma.icontasks");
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

var trayPill = new Panel();
trayPill.location = "top";
trayPill.height = 30;
trayPill.floating = true;
trayPill.alignment = "right";
trayPill.lengthMode = "fit";
trayPill.opacity = "translucent";
trayPill.addWidget("org.kde.plasma.systemtray");
var clock = trayPill.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", true);
clock.writeConfig("dateDisplayFormat", "BesideTime");

var desktopsArray = desktopsForActivity(currentActivity());
for (var i = 0; i < desktopsArray.length; i++) {
    var d = desktopsArray[i];
    d.wallpaperPlugin = "org.kde.image";
    d.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    d.writeConfig("Image", "/usr/share/wallpapers/MoringMinimalDark/contents/images/1920x1080.svg");
    if (i === 0) {
        try {
            var w = d.addWidget("in.moring.silkclock");
            w.geometry = Qt.rect(100, 70, 260, 140);
        } catch (e) {}
    }
}