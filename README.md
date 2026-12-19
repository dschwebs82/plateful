# Plateful

A food tracker that installs on an iPhone Home Screen. Static files, no build step, no server. The food log stays in the phone's browser storage; it never goes into this folder or repository.

## Put it online (must be https, or the camera won't open)
- **GitHub Pages:** upload these files to the top level of a public repository, then Settings > Pages > Deploy from a branch > main, / (root).
- **Any static host** (Netlify, Cloudflare Pages) also works: upload the folder.

## Install on the iPhone
1. Open the address in Safari, tap Share, then Add to Home Screen.
2. Open Plateful from the Home Screen before logging anything. Safari and the Home Screen app keep separate logs.
3. In Settings, add a free USDA key from https://fdc.nal.usda.gov/api-key-signup. It is stored on the phone only.

## Files
`app.js` app logic, `foods.js` offline food list with approximate values, `menus.js` restaurant items with their sources, `zxing.js` and `zxing_reader.wasm` barcode reader (zxing-wasm 3.0.0), `sw.js` offline support. The label reader (tesseract.js 7.0.0) loads from jsDelivr on first use.

Food data: Open Food Facts contributors (Open Database License) and USDA FoodData Central.
