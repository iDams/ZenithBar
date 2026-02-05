import { nativeImage, Tray, app } from 'electron';
import path from 'path';
import fs from 'fs';

export function setupTray() {
    // Use PNG icon - macOS menu bar standard
    // Find icon in dev or prod paths
    let iconPath = path.join(__dirname, 'iconTemplate.png');
    if (!fs.existsSync(iconPath)) {
        iconPath = path.join(app.getAppPath(), 'electron', 'iconTemplate.png');
    }
    if (!fs.existsSync(iconPath)) {
        iconPath = path.join(app.getAppPath(), 'electron', 'dist', 'iconTemplate.png');
    }

    let image = nativeImage.createFromPath(iconPath);

    if (image.isEmpty()) {
        console.error('Failed to load tray icon from:', iconPath);
    } else {
        // Force resize to 18x18 ensuring it's not too big for the menu bar
        image = image.resize({ height: 18, width: 18 });
    }

    // Set as template image for automatic dark/light mode adaptation
    image.setTemplateImage(true);

    const tray = new Tray(image);
    tray.setToolTip('ZenithBar');

    return tray;
}
