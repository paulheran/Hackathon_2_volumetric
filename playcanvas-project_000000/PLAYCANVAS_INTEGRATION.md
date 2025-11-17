# Integrating Volumetric Video into PlayCanvas with gSplat Scene

This guide walks you through adding the volumetric Levi character to your existing PlayCanvas project that already has a gSplat scene.

## Choose Your Integration Method

You have **two script options**:

1. **`volumetricPlayer.js`** - Uses PlayCanvas Assets (upload all frames to PlayCanvas)
   - Pros: Better for production, assets managed by PlayCanvas
   - Cons: Requires uploading 300+ files (150 OBJ + 150 JPG)

2. **`volumetricPlayerUrl.js`** - Uses URLs (host assets externally)
   - Pros: Faster setup, no need to upload all files to PlayCanvas
   - Cons: Requires hosting assets on a CDN/web server

**Recommended**: Start with `volumetricPlayerUrl.js` for quick testing, then switch to `volumetricPlayer.js` for production.

---

## Method 1: Using PlayCanvas Assets (volumetricPlayer.js)

### Step 1: Upload Assets to PlayCanvas

### 1.1 Upload the Manifest JSON

1. In PlayCanvas Editor, go to **Assets** panel
2. Click **Upload** → **Upload Files**
3. Navigate to `source-assets/volumes/Levi_hd_4k/Levi_hd_4k_manifest.json`
4. Upload the file
5. **Important**: After upload, select the manifest asset and:
   - Change the asset type to **JSON** if not already set
   - Note the Asset ID (you'll need this)

### 1.2 Upload Frame Assets

You have two options:

#### Option A: Upload All Frames (Recommended for Small Projects)
1. Select all OBJ files (150 files) from `source-assets/volumes/Levi_hd_4k/`
2. Upload them to PlayCanvas (make sure they're set as **Text** assets)
3. Select all JPG files (150 files)
4. Upload them to PlayCanvas (set as **Texture** assets)
5. The MTL files are optional - they're not used by the script

#### Option B: Upload in Batches (For Large Projects)
1. Upload frames in batches of 20-30 at a time
2. Test with first batch before uploading all
3. PlayCanvas Editor will show upload progress

**Note**: The script will automatically find assets by filename, so make sure filenames match exactly what's in the manifest.

## Step 2: Add the Volumetric Player Script

### 2.1 Create Script Asset

1. In PlayCanvas Editor, go to **Assets** → **Scripts**
2. Click **Create** → **Script**
3. Name it `volumetricPlayer`
4. Open the script editor
5. Copy the entire contents from `scripts/volumetricPlayer.js`
6. Paste into the PlayCanvas script editor
7. Click **Save**

### 2.2 (Alternative) Upload as File

1. In PlayCanvas Editor, go to **Assets**
2. Upload `scripts/volumetricPlayer.js`
3. Make sure it's set as a **Script** asset type

## Step 3: Create Entity for Volumetric Character

### 3.1 Add Entity to Scene

1. In your scene hierarchy, right-click your root entity (or wherever you want the character)
2. Select **New Entity**
3. Name it `VolumetricCharacter`

### 3.2 Position and Scale

1. Select the `VolumetricCharacter` entity
2. In the **Transform** panel:
   - Set **Position** (e.g., `0, 0, 0` or near your gSplat scene)
   - Set **Scale** to `0.01, 0.01, 0.01` (the script will apply this, but you can adjust here too)

### 3.3 Add Script Component

1. With `VolumetricCharacter` selected, click **Add Component** → **Script**
2. In the Script component, click **+** to add a script
3. Select `volumetricPlayer` script

### 3.4 Configure Script Attributes

In the **volumetricPlayer** script component, set:

1. **Manifest Asset**: 
   - Drag and drop the `Levi_hd_4k_manifest.json` asset from Assets panel
   - OR enter the Asset ID

2. **Frame Assets** (Optional - script will auto-find if not set):
   - Click **+** to add frame assets
   - Drag OBJ files (as Text assets) and JPG files (as Texture assets) in order
   - This is optional - the script can find assets by name automatically

3. **Preload Frames**: `15` (default, can increase for smoother playback)

4. **Loop**: `true` (or `false` if you want it to play once)

5. **Scale**: `0.01, 0.01, 0.01` (adjust if character is too small/large)

## Step 4: Integration with gSplat Scene

### 4.1 Coexistence

The volumetric player works independently from your gSplat scene. They can coexist in the same scene:

- The volumetric character will render using PlayCanvas's standard mesh renderer
- Your gSplat scene will render using its custom renderer
- Both will render to the same camera

### 4.2 Positioning

1. Position the `VolumetricCharacter` entity relative to your gSplat scene
2. Adjust the **Position** in Transform panel to place it where you want
3. Adjust **Rotation** if needed

### 4.3 Camera Setup

If you want both to be visible:

1. Make sure your camera's **Far Clip Plane** is large enough
2. Adjust camera **Position** to see both
3. Consider using multiple cameras or viewport splitting if needed

### 4.4 Lighting

1. The volumetric character uses standard PlayCanvas materials
2. It will respect scene lighting (directional lights, ambient light, etc.)
3. The script sets emissive mapping so the character is visible even in low light

## Step 5: Testing

### 5.1 Test in Editor

1. Click **Launch** button in PlayCanvas Editor
2. The volumetric animation should start playing automatically
3. Verify:
   - Character appears
   - Animation plays smoothly
   - Character is properly scaled and positioned

### 5.2 Troubleshooting

**Character doesn't appear:**
- Check console for errors
- Verify manifest asset is loaded (check asset is green/ready)
- Verify frame assets are uploaded and have correct filenames
- Check entity scale (might be too small/large)

**Animation is choppy:**
- Increase **Preload Frames** (try 20-30)
- Check network tab for slow-loading assets
- Reduce number of concurrent frame loads

**Textures look wrong:**
- Verify JPG files are uploaded as **Texture** assets
- Check that OBJ files reference correct texture filenames
- Ensure texture assets are loaded before script runs

**Character too small/large:**
- Adjust **Scale** attribute in script component
- Or adjust entity Transform scale

## Step 6: Optimization Tips

1. **Preload Strategy**: 
   - Increase preload frames if you have bandwidth
   - Decrease if you're memory-constrained

2. **Asset Loading**:
   - Consider converting OBJ sequence to GLB with animation (future optimization)
   - Use texture compression in PlayCanvas for JPG files

3. **Performance**:
   - The script caches loaded meshes, so frames won't reload
   - Consider unloading frames that are far behind current frame (advanced)

---

## Method 2: Using URLs (volumetricPlayerUrl.js) - **Easier Setup**

### Step 1: Host Assets

You need to host the volumetric assets on a web server or CDN:

1. Upload the entire `source-assets/volumes/Levi_hd_4k/` folder to:
   - GitHub Pages
   - Netlify
   - Vercel
   - Your own web server
   - Any static hosting service

2. Make sure all files are publicly accessible (CORS enabled)

3. Note the base URL (e.g., `https://your-site.com/volumes/Levi_hd_4k/`)

### Step 2: Add the Script

1. In PlayCanvas Editor, go to **Assets** → **Scripts**
2. Click **Create** → **Script**
3. Name it `volumetricPlayerUrl`
4. Copy the entire contents from `scripts/volumetricPlayerUrl.js`
5. Paste into PlayCanvas script editor
6. Click **Save**

### Step 3: Create Entity and Configure

1. Create a new entity named `VolumetricCharacter` in your scene
2. Add **Script** component
3. Add `volumetricPlayerUrl` script to the component
4. Configure attributes:
   - **Manifest URL**: Full URL to `Levi_hd_4k_manifest.json`
     - Example: `https://your-site.com/volumes/Levi_hd_4k/Levi_hd_4k_manifest.json`
   - **Base URL**: (Optional) Leave empty to auto-detect from manifest URL
   - **Preload Frames**: `15` (default)
   - **Loop**: `true`
   - **Scale**: `0.01, 0.01, 0.01`

### Step 4: Test

1. Click **Launch** in PlayCanvas Editor
2. The script will automatically load the manifest and start playing frames
3. Check browser console for any CORS or loading errors

### Troubleshooting URL Method

**CORS Errors:**
- Ensure your hosting service allows CORS
- Add CORS headers: `Access-Control-Allow-Origin: *`

**Assets Not Loading:**
- Verify URLs are correct (check browser Network tab)
- Ensure manifest URL is accessible in a browser
- Check that Base URL is correct (should end with folder name)

**Still choppy:**
- Increase preload frames
- Use a faster CDN
- Consider compressing assets

---

## Next Steps

- Adjust character position relative to gSplat scene
- Add interaction (play/pause, scrub through frames)
- Sync volumetric animation with other scene events
- Consider converting to GLB format for better performance
- For production, consider Method 1 (PlayCanvas Assets) for better asset management
