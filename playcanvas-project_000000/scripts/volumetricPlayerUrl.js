var VolumetricPlayerUrl = pc.createScript('volumetricPlayerUrl');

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
VolumetricPlayerUrl.attributes.add('manifestUrl', {
    type: 'string',
    default: '',
    title: 'Manifest URL',
    description: 'URL to the volumetric manifest JSON file'
});

VolumetricPlayerUrl.attributes.add('baseUrl', {
    type: 'string',
    default: '',
    title: 'Base URL',
    description: 'Base URL for frame assets (OBJ and JPG files). Leave empty to use manifest URL directory.'
});

VolumetricPlayerUrl.attributes.add('preloadFrames', {
    type: 'number',
    default: 15,
    title: 'Preload Frames',
    description: 'Number of frames to preload ahead'
});

VolumetricPlayerUrl.attributes.add('loop', {
    type: 'boolean',
    default: true,
    title: 'Loop',
    description: 'Loop the animation'
});

VolumetricPlayerUrl.attributes.add('scale', {
    type: 'vec3',
    default: [0.01, 0.01, 0.01],
    title: 'Scale',
    description: 'Scale of the volumetric character'
});

// Initialize script
VolumetricPlayerUrl.prototype.initialize = function() {
    this.manifest = null;
    this.currentFrame = 0;
    this.timer = 0;
    this.cache = new Map();
    this.loadingQueue = new Set();
    this.preloading = false;
    
    // Apply initial scale
    this.entity.setLocalScale(
        this.scale.x,
        this.scale.y,
        this.scale.z
    );
    
    // Load manifest
    if (this.manifestUrl) {
        this.loadManifest();
    }
};

VolumetricPlayerUrl.prototype.loadManifest = function() {
    fetch(this.manifestUrl)
        .then(response => {
            if (!response.ok) throw new Error('Failed to load manifest');
            return response.json();
        })
        .then(manifest => {
            this.manifest = manifest;
            
            if (!this.manifest.frames || !this.manifest.frames.length) {
                console.error('VolumetricPlayerUrl: Manifest contains no frames');
                return;
            }
            
            // Determine base URL for assets
            if (!this.baseUrl) {
                const url = new URL(this.manifestUrl);
                url.pathname = url.pathname.substring(0, url.pathname.lastIndexOf('/'));
                this.baseUrl = url.toString();
            }
            
            // Load first frame
            this.loadFrame(0).then(() => {
                this.applyFrame(0);
                this.startPreloading();
            });
        })
        .catch(err => {
            console.error('VolumetricPlayerUrl: Error loading manifest:', err);
        });
};

VolumetricPlayerUrl.prototype.startPreloading = function() {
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

VolumetricPlayerUrl.prototype.loadFrame = function(index) {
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
    
    const objUrl = `${this.baseUrl}/${frame.obj}`;
    const textureUrl = `${this.baseUrl}/${frame.texture}`;
    
    return Promise.all([
        fetch(objUrl).then(r => r.ok ? r.text() : Promise.reject(`Failed to load ${objUrl}`)),
        this.loadImage(textureUrl)
    ]).then(([objText, image]) => {
        const { positions, normals, uvs } = parseOBJ(objText);
        
        const mesh = new pc.Mesh(this.app.graphicsDevice);
        mesh.setPositions(positions);
        if (normals) mesh.setNormals(normals);
        if (uvs) mesh.setUvs(0, uvs);
        mesh.update(pc.PRIMITIVE_TRIANGLES);
        
        const texture = new pc.Texture(this.app.graphicsDevice, {
            width: image.width,
            height: image.height,
            format: pc.PIXELFORMAT_RGBA8,
            minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
            magFilter: pc.FILTER_LINEAR,
            addressU: pc.ADDRESS_CLAMP_TO_EDGE,
            addressV: pc.ADDRESS_CLAMP_TO_EDGE,
            mipmaps: true
        });
        texture.setSource(image);
        texture.upload();
        
        const result = { mesh, texture };
        this.cache.set(index, result);
        this.loadingQueue.delete(index);
        return result;
    }).catch((err) => {
        console.error(`VolumetricPlayerUrl: Error loading frame ${index}:`, err);
        this.loadingQueue.delete(index);
        return null;
    });
};

VolumetricPlayerUrl.prototype.loadImage = function(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load image ${url}`));
        img.src = url;
    });
};

VolumetricPlayerUrl.prototype.applyFrame = function(index) {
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

VolumetricPlayerUrl.prototype.update = function(dt) {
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
