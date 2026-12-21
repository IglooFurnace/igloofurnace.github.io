# IglooCommands website

One command creations for Minecraft Java Edition. Visitors click a creation and copy its command for their version.

## Choosing which commands are on the site

Open **`creations.js`**. Each creation has a `show:` line:

- `"show": true` means it's on the website
- `"show": false` means it's hidden (the command stays saved)

The order in the file is the order on the website.

## Your own thumbnails

Put your picture in the **`thumbnails`** folder with the same name as the one it replaces (for example `thumbnails/fighter-jet.jpg`), or upload it with any name and change that creation's `"thumbnail":` line.

Best size: **1280 x 800** (16:10), JPG or PNG.

## Adding a YouTube video to a creation

Paste the video link into that creation's `"video":` line, for example `"video": "https://youtu.be/xxxx"`. A "Watch the video" button appears in its popup.

## Adding a new creation

1. Upload the command `.txt` files into the **`commands`** folder.
2. Upload a thumbnail into **`thumbnails`**.
3. Copy one block in `creations.js` (from `{` to `},`), and change the id, title, description, thumbnail and file names.

## Big picture at the top

Replace `assets/banner-2.jpg` with any wide picture (2000 x 800 works best).
