# Quick Setup: URL-Based Method (No Upload Needed!)

Since PlayCanvas doesn't extract ZIP files, the easiest way is to host your assets and use URLs.

## Option 1: Use Your Existing Local Server

If you still have the `npx serve` running:

1. In PlayCanvas Editor, create `volumetricPlayerUrl` script (copy from `scripts/volumetricPlayerUrl.js`)
2. Create entity `VolumetricCharacter` and attach the script
3. Set **Manifest URL** to: `http://localhost:PORT/runtime/../source-assets/volumes/Levi_hd_4k/Levi_hd_4k_manifest.json`
   - Replace `PORT` with your server port (check terminal where `npx serve` is running)
   - Example: `http://localhost:53212/runtime/../source-assets/volumes/Levi_hd_4k/Levi_hd_4k_manifest.json`

**Note**: This only works locally. For production, use Option 2.

## Option 2: Host on GitHub Pages (Free, Easy)

1. **Create a GitHub repository** (if you don't have one)
2. **Upload your assets folder**:
   - Upload `source-assets/volumes/Levi_hd_4k/` folder to the repo
   - Commit and push

3. **Enable GitHub Pages**:
   - Go to repo Settings → Pages
   - Select branch (usually `main` or `master`)
   - Save

4. **Get your URL**:
   - GitHub Pages URL format: `https://YOUR_USERNAME.github.io/REPO_NAME/volumes/Levi_hd_4k/`
   - Manifest URL: `https://YOUR_USERNAME.github.io/REPO_NAME/volumes/Levi_hd_4k/Levi_hd_4k_manifest.json`

5. **In PlayCanvas**:
   - Use `volumetricPlayerUrl` script
   - Set **Manifest URL** to the GitHub Pages manifest URL
   - Leave **Base URL** empty (auto-detects)

## Option 3: Upload to Netlify/Vercel (Also Free)

1. Go to [Netlify](https://netlify.com) or [Vercel](https://vercel.com)
2. Drag and drop the `source-assets/volumes/Levi_hd_4k/` folder
3. Get the deployment URL
4. Use that URL in PlayCanvas manifest URL field

## Option 4: Upload Individual Files to PlayCanvas

If you really want to use PlayCanvas Assets (not recommended - 450+ files!):

1. Extract the ZIP: `unzip Levi_hd_4k.zip`
2. In PlayCanvas Editor:
   - Select all 150 OBJ files → Upload (set as Text assets)
   - Select all 150 JPG files → Upload (set as Texture assets)
   - Upload manifest JSON (set as JSON asset)
3. Use `volumetricPlayer.js` script instead

**Recommendation**: Use Option 2 (GitHub Pages) - it's free, fast, and works for production!
