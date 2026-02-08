import { nativeImage, Tray, app } from 'electron';
import path from 'path';
import fs from 'fs';

export function setupTray() {
    // Use PNG icon - macOS menu bar standard
    // Find icon in dev or prod paths
    const candidatePaths = [
        path.join(__dirname, 'iconTemplate.png'),
        path.join(app.getAppPath(), 'electron', 'iconTemplate.png'),
        path.join(__dirname, '../iconTemplate.png'),
        path.join(app.getAppPath(), 'electron', 'dist', 'iconTemplate.png'),
        path.join(process.resourcesPath, 'electron', 'iconTemplate.png'),
        path.join(process.resourcesPath, 'app.asar', 'electron', 'iconTemplate.png'),
        path.join(process.resourcesPath, 'app.asar', 'iconTemplate.png'),
    ];

    const iconPath = candidatePaths.find(p => fs.existsSync(p)) || candidatePaths[0];

    let image = nativeImage.createFromPath(iconPath);

    if (image.isEmpty()) {
        console.error('Failed to load tray icon from:', iconPath);
        console.error('Tray icon candidates:', candidatePaths);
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
