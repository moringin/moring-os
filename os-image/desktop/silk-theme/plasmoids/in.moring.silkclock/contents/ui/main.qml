import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore

PlasmoidItem {
    id: root
    preferredRepresentation: fullRepresentation
    Plasmoid.backgroundHints: PlasmaCore.Types.NoBackground

    property string timeStr: Qt.formatTime(new Date(), "hh:mm AP")
    property string dateStr: Qt.formatDate(new Date(), "dddd, d MMMM")

    Timer {
        interval: 1000
        running: true
        repeat: true
        onTriggered: {
            var now = new Date();
            root.timeStr = Qt.formatTime(now, "hh:mm AP");
            root.dateStr = Qt.formatDate(now, "dddd, d MMMM");
        }
    }

    fullRepresentation: Item {
        Layout.minimumWidth: 248
        Layout.minimumHeight: 132
        implicitWidth: 256
        implicitHeight: 136

        Rectangle {
            anchors.fill: parent
            radius: 18
            color: "#b80f0e18"
            border.color: "#448b5cf6"
            border.width: 1

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 18
                spacing: 4

                Text {
                    text: root.timeStr
                    color: "#f5f5f7"
                    font.pixelSize: 34
                    font.bold: true
                    font.letterSpacing: -1
                }

                Text {
                    text: root.dateStr
                    color: "#a1a1b5"
                    font.pixelSize: 13
                }

                RowLayout {
                    Layout.topMargin: 8
                    spacing: 8

                    Rectangle {
                        height: 22
                        width: silkLbl.implicitWidth + 18
                        radius: 11
                        color: "#288b5cf6"
                        border.color: "#448b5cf6"
                        border.width: 1
                        Text {
                            id: silkLbl
                            anchors.centerIn: parent
                            text: "Silk Edition"
                            color: "#c4b5fd"
                            font.pixelSize: 11
                            font.bold: true
                        }
                    }

                    Rectangle {
                        height: 22
                        width: okLbl.implicitWidth + 18
                        radius: 11
                        color: "#2210b981"
                        border.color: "#4410b981"
                        border.width: 1
                        Text {
                            id: okLbl
                            anchors.centerIn: parent
                            text: "Optimal"
                            color: "#34d399"
                            font.pixelSize: 11
                            font.bold: true
                        }
                    }
                }
            }
        }
    }
}