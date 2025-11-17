var VolumetricPlayer = pc.createScript('volumetricPlayer');

// OBJ parser helpers
function parseVertex(token, counts) {
    const parts = token.split('/');
    return {
        v: parseIndex(parts[0], counts.positions),
        vt: parts[1] ? parseIndex(parts[1], counts.uvs) : null,
        vn: parts[2] ? parseIndex(parts[2], counts.normals) : null
    };
}

function parseIndex(value, length) {
    if (!value) return null;
    const idx = parseInt(value, 10);
    return idx >= 0 ? idx - 1 : length + idx;
}

function parseOBJ(text) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const finalPositions = [];
    const finalNormals = [];
    const finalUVs = [];

    const lines = text.split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const parts = trimmed.split(/\s+/);
        const keyword = parts[0];

        switch (keyword) {
            case 'v':
                positions.push(parts.slice(1).map(Number));
                break;
            case 'vn':
                normals.push(parts.slice(1).map(Number));
                break;
            case 'vt':
                uvs.push(parts.slice(1).map(Number));
                break;
            case 'f': {
                const vertices = parts.slice(1).map(token => parseVertex(token, {
                    positions: positions.length,
                    normals: normals.length,
                    uvs: uvs.length
                }));

                // Triangulate polygons (>3 vertices)
                for (let i = 1; i < vertices.length - 1; i++) {
                    const tri = [vertices[0], vertices[i], vertices[i + 1]];
                    for (const vert of tri) {
                        const pos = positions[vert.v];
                        finalPositions.push(pos[0], pos[1], pos[2]);

                        if (vert.vn != null) {
                            const n = normals[vert.vn];
                            finalNormals.push(n[0], n[1], n[2]);
                        }

                        if (vert.vt != null) {
                            const t = uvs[vert.vt];
                            // Flip V coordinate (OBJ uses bottom-left origin, PlayCanvas uses top-left)
                            finalUVs.push(t[0], 1.0 - t[1]);
                        }
                    }
                }
                break;
            }
            default:
                break;
        }
    }

    return {
        positions: new Float32Array(finalPositions),
        normals: finalNormals.length ? new Float32Array(finalNormals) : null,
        uvs: finalUVs.length ? new Float32Array(finalUVs) : null
    };
}

// Attributes
VolumetricPlayer.attributes.add('manifestAsset', {
    type: 'asset',
    assetType: 'json',
    title: 'Manifest JSON',
    description: 'The volumetric manifest JSON asset'
});

VolumetricPlayer.attributes.add('frameAssets', {
    type: 'asset',
    array: true,
    assetType: ['text', 'texture'],
    title: 'Frame Assets',
    description: 'Array of frame assets (OBJ files and textures). Order must match manifest.'
});

VolumetricPlayer.attributes.add('preloadFrames', {
    type: 'number',
    default: 15,
    title: 'Preload Frames',
    description: 'Number of frames to preload ahead'
});

VolumetricPlayer.attributes.add('loop', {
    type: 'boolean',
    default: true,
    title: 'Loop',
    description: 'Loop the animation'
});

VolumetricPlayer.attributes.add('scale', {
    type: 'vec3',
    default: [0.01, 0.01, 0.01],
    title: 'Scale',
    description: 'Scale of the volumetric character'
});

// Initialize script
VolumetricPlayer.prototype.initialize = function() {
    this.manifest = null;
    this.currentFrame = 0;
    this.timer = 0;
    this.cache = new Map();
    this.loadingQueue = new Set();
    this.preloading = false;
    this.frameAssetMap = new Map();
    
    // Apply initial scale
    this.entity.setLocalScale(
        this.scale.x,
        this.scale.y,
        this.scale.z
    );
    
    // Wait for manifest asset to load
    if (this.manifestAsset) {
        if (this.manifestAsset.resource) {
            this.onManifestLoaded();
        } else {
            this.manifestAsset.on('load', this.onManifestLoaded, this);
            this.manifestAsset.on('add', this.onManifestLoaded, this);
        }
    }
    
    // Build frame asset map from frameAssets array
    if (this.frameAssets && this.frameAssets.length > 0) {
        this.frameAssets.forEach((asset, index) => {
            if (asset && asset.name) {
                this.frameAssetMap.set(asset.name, asset);
            }
        });
    }
};

VolumetricPlayer.prototype.onManifestLoaded = function() {
    if (!this.manifestAsset || !this.manifestAsset.resource) return;
    
    this.manifest = this.manifestAsset.resource;
    
    if (!this.manifest.frames || !this.manifest.frames.length) {
        console.error('VolumetricPlayer: Manifest contains no frames');
        return;
    }
    
    // Load first frame
    this.loadFrame(0).then(() => {
        this.applyFrame(0);
        this.startPreloading();
    });
};

VolumetricPlayer.prototype.startPreloading = function() {
    if (this.preloading || !this.manifest) return;
    this.preloading = true;
    
    const batchSize = 5;
    const totalPreload = Math.min(this.preloadFrames, this.manifest.frames.length);
    
    let loaded = 0;
    const loadNextBatch = () => {
        const batch = [];
        for (let i = 0; i < batchSize && loaded < totalPreload; i++) {
            const frameIndex = loaded + 1;
            if (frameIndex < this.manifest.frames.length) {
                batch.push(this.loadFrame(frameIndex));
            }
            loaded++;
        }
        
        if (batch.length > 0) {
            Promise.all(batch).then(() => {
                if (loaded < totalPreload) {
                    loadNextBatch();
                } else {
                    this.preloading = false;
                }
            });
        } else {
            this.preloading = false;
        }
    };
    
    loadNextBatch();
};

VolumetricPlayer.prototype.loadFrame = function(index) {
    if (index < 0 || index >= this.manifest.frames.length) {
        return Promise.resolve(null);
    }
    
    if (this.cache.has(index)) {
        return Promise.resolve(this.cache.get(index));
    }
    
    if (this.loadingQueue.has(index)) {
        // Wait for existing load
        return new Promise((resolve) => {
            const checkInterval = setInterval(() => {
                if (this.cache.has(index)) {
                    clearInterval(checkInterval);
                    resolve(this.cache.get(index));
                }
            }, 50);
        });
    }
    
    this.loadingQueue.add(index);
    const frame = this.manifest.frames[index];
    
    // Find OBJ and texture assets by name
    const objAsset = this.findAssetByName(frame.obj);
    const textureAsset = this.findAssetByName(frame.texture);
    
    if (!objAsset || !textureAsset) {
        console.error(`VolumetricPlayer: Could not find assets for frame ${index}`);
        this.loadingQueue.delete(index);
        return Promise.resolve(null);
    }
    
    return Promise.all([
        this.loadAssetText(objAsset),
        this.loadAssetTexture(textureAsset)
    ]).then(([objText, texture]) => {
        const { positions, normals, uvs } = parseOBJ(objText);
        
        const mesh = new pc.Mesh(this.app.graphicsDevice);
        mesh.setPositions(positions);
        if (normals) mesh.setNormals(normals);
        if (uvs) mesh.setUvs(0, uvs);
        mesh.update(pc.PRIMITIVE_TRIANGLES);
        
        const result = { mesh, texture };
        this.cache.set(index, result);
        this.loadingQueue.delete(index);
        return result;
    }).catch((err) => {
        console.error(`VolumetricPlayer: Error loading frame ${index}:`, err);
        this.loadingQueue.delete(index);
        return null;
    });
};

VolumetricPlayer.prototype.findAssetByName = function(filename) {
    // Search in frameAssets array first
    for (let i = 0; i < this.frameAssets.length; i++) {
        if (this.frameAssets[i] && this.frameAssets[i].name === filename) {
            return this.frameAssets[i];
        }
    }
    
    // Search in asset registry
    const asset = this.app.assets.find(filename);
    if (asset) return asset;
    
    // Try finding by partial match (without extension)
    const baseName = filename.replace(/\.[^/.]+$/, '');
    for (let i = 0; i < this.frameAssets.length; i++) {
        if (this.frameAssets[i] && this.frameAssets[i].name.indexOf(baseName) !== -1) {
            return this.frameAssets[i];
        }
    }
    
    return null;
};

VolumetricPlayer.prototype.loadAssetText = function(asset) {
    if (!asset) return Promise.reject('Asset is null');
    
    if (asset.resource) {
        return Promise.resolve(asset.resource);
    }
    
    return new Promise((resolve, reject) => {
        asset.once('load', () => {
            resolve(asset.resource);
        });
        asset.once('error', reject);
        asset.ready() ? resolve(asset.resource) : asset.load();
    });
};

VolumetricPlayer.prototype.loadAssetTexture = function(asset) {
    if (!asset) return Promise.reject('Asset is null');
    
    if (asset.resource) {
        return Promise.resolve(asset.resource);
    }
    
    return new Promise((resolve, reject) => {
        asset.once('load', () => {
            resolve(asset.resource);
        });
        asset.once('error', reject);
        asset.ready() ? resolve(asset.resource) : asset.load();
    });
};

VolumetricPlayer.prototype.applyFrame = function(index) {
    const asset = this.cache.get(index);
    if (!asset) return;
    
    // Ensure render component exists
    if (!this.entity.render) {
        this.entity.addComponent('render');
    }
    
    if (!this.entity.render.meshInstances || this.entity.render.meshInstances.length === 0) {
        const material = new pc.StandardMaterial();
        material.diffuse.set(1, 1, 1);
        material.ambient.set(1, 1, 1);
        material.useMetalness = false;
        material.twoSidedLighting = true;
        material.backFaceCulling = false;
        material.cull = pc.CULLFACE_NONE;
        
        const meshInstance = new pc.MeshInstance(asset.mesh, material);
        const model = new pc.Model();
        model.graph = new pc.GraphNode();
        model.meshInstances = [meshInstance];
        
        this.entity.render.mesh = asset.mesh;
        this.entity.render.meshInstances = model.meshInstances;
        this.entity.render.material = material;
    } else {
        // Swap the mesh
        this.entity.render.meshInstances[0].mesh = asset.mesh;
    }
    
    const material = this.entity.render.material || this.entity.render.meshInstances[0].material;
    
    // Update texture if changed
    if (material.diffuseMap !== asset.texture) {
        material.diffuseMap = asset.texture;
        material.diffuseMapTint = true;
        material.emissiveMap = asset.texture;
        material.emissive.set(1, 1, 1);
        material.update();
    }
};

VolumetricPlayer.prototype.update = function(dt) {
    if (!this.manifest) return;
    
    const frameTime = 1 / (this.manifest.fps || 30);
    this.timer += dt;
    
    // Continuously preload frames ahead
    const preloadStart = this.currentFrame + 1;
    const preloadEnd = Math.min(preloadStart + this.preloadFrames, this.manifest.frames.length);
    for (let i = preloadStart; i < preloadEnd; i++) {
        if (!this.cache.has(i) && !this.loadingQueue.has(i)) {
            this.loadFrame(i);
        }
    }
    
    if (this.timer >= frameTime) {
        this.timer -= frameTime;
        
        const nextFrame = this.currentFrame + 1;
        let targetFrame = nextFrame;
        
        if (targetFrame >= this.manifest.frames.length) {
            if (this.loop) {
                targetFrame = 0;
            } else {
                targetFrame = this.manifest.frames.length - 1;
                return;
            }
        }
        
        // Only advance if frame is loaded
        if (this.cache.has(targetFrame)) {
            this.currentFrame = targetFrame;
            this.applyFrame(this.currentFrame);
        }
    }
};
