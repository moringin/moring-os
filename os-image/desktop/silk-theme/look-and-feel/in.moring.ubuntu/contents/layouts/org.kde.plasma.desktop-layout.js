var topBar = new Panel();
topBar.location = "top";
topBar.height = 28;
topBar.floating = false;
topBar.opacity = "translucent";

topBar.addWidget("org.kde.plasma.panelspacer");
var clock = topBar.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", true);
clock.writeConfig("dateDisplayFormat", "BesideTime");
topBar.addWidget("org.kde.plasma.panelspacer");
topBar.addWidget("org.kde.plasma.systemtray");

var leftDock = new Panel();
leftDock.location = "left";
leftDock.height = 54;
leftDock.floating = true;
leftDock.hiding = "none";
leftDock.opacity = "translucent";

var launcher = leftDock.addWidget("org.kde.plasma.kickoff");
launcher.currentConfigGroup = ["General"];
launcher.writeConfig("icon", "/usr/share/icons/hicolor/scalable/apps/moring-launcher-dark.svg");

var tasks = leftDock.addWidget("org.kde.plasma.icontasks");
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
leftDock.addWidget("org.kde.plasma.panelspacer");
leftDock.addWidget("org.kde.plasma.trash");

var desktopsArray = desktopsForActivity(currentActivity());
for (var i = 0; i < desktopsArray.length; i++) {
    var d = desktopsArray[i];
    d.wallpaperPlugin = "org.kde.image";
    d.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    d.writeConfig("Image", "/usr/share/wallpapers/MoringSilkDark/contents/images/1920x1080.svg");
}