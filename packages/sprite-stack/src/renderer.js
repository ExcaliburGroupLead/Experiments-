import {radians, validateCamera, compareLayers} from './math.js';

/** Optional, game-agnostic Canvas2D renderer. Caller owns assets and animation loop. */
export class SpriteStackRenderer {
  constructor(canvas, options = {}) {
    if (!canvas?.getContext) throw new TypeError('A canvas is required');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas2D is unavailable');
    this.options = {pixelated: true, shadows: true, grid: false, background: '#14202d', bridgeSlices: false, ...options};
    this.commands = [];
    this.pool = [];
    this.disposed = false;
    this.stats = {instances: 0, slices: 0, drawCalls: 0};
  }
  render(instances, camera = {}) {
    if (this.disposed) throw new Error('Renderer has been disposed');
    const c = validateCamera(camera), ctx = this.ctx;
    const a = radians(c.azimuth), e = radians(c.elevation), ca = Math.cos(a), sa = Math.sin(a), se = Math.sin(e), ce = Math.cos(e), zoom = c.zoom;
    const ox = c.origin[0], oy = c.origin[1];
    let n = 0;
    // Reuse command objects across frames. No getImageData or per-pixel draw loop.
    for (const instance of instances) {
      const {asset, x = 0, y = 0, z = 0, rotation = 0, scale = 1} = instance;
      if (!asset?.slices?.length || !asset.pivot || ![x,y,z,rotation,scale,asset.spacing].every(Number.isFinite) || scale <= 0 || asset.spacing <= 0) throw new TypeError('Invalid instance: loaded asset and finite transform with positive scale required');
      const angle = a + radians(rotation), co = Math.cos(angle), si = Math.sin(angle);
      const sx = ox + (x * ca - y * sa) * zoom, sy = oy + (x * sa + y * ca) * se * zoom;
      for (let i = 0; i < asset.slices.length; i++) {
        const layerZ = z + (i * asset.spacing) * scale;
        const cmd = this.pool[n] ?? (this.pool[n] = {});
        cmd.image = asset.slices[i]; cmd.a = co * scale * zoom; cmd.b = si * se * scale * zoom;
        cmd.c = -si * scale * zoom; cmd.d = co * se * scale * zoom;
        cmd.x = sx - cmd.a * asset.pivot[0] - cmd.c * asset.pivot[1];
        cmd.y = sy - layerZ * ce * zoom - cmd.b * asset.pivot[0] - cmd.d * asset.pivot[1];
        cmd.depth = (x * sa + y * ca) * ce + layerZ * se;
        cmd.order = n;
        // Extrude only toward the prior plane; never extend below the asset base.
        const previousZ = i ? (i-1)*asset.spacing : 0;
        cmd.bridge = this.options.bridgeSlices ? Math.min(64, Math.ceil(((i*asset.spacing) - previousZ) * scale * ce * zoom)) : 0;
        this.commands[n++] = cmd;
      }
    }
    this.commands.length = n;
    this.commands.sort(compareLayers);
    // Drop references to assets removed from the scene rather than retaining them
    // forever at the high-water mark. Existing active commands remain pooled.
    this.pool.length = n;
    ctx.save();
    try {
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
      if (this.options.background) { ctx.fillStyle = this.options.background; ctx.fillRect(0,0,this.canvas.width,this.canvas.height); }
      ctx.imageSmoothingEnabled = !this.options.pixelated;
      if (this.options.grid) this.drawGrid(c, ca, sa, se);
      if (this.options.shadows) {
        ctx.fillStyle = '#00000038';
        for (const {asset,x=0,y=0,scale=1} of instances) {
          ctx.save();
          ctx.translate(ox+(x*ca-y*sa)*zoom,oy+(x*sa+y*ca)*se*zoom);
          ctx.beginPath();
          ctx.ellipse(0,0,Math.max(1,asset.width*scale*zoom*.45),Math.max(1,asset.height*scale*zoom*se*.36),0,0,Math.PI*2);
          ctx.fill(); ctx.restore();
        }
      }
      let drawCalls=0;
      for (const command of this.commands) {
        // Whole affine-transformed slices keep rotated source pixels contiguous.
        // Screen-space extrusion fills the vertical gap between adjacent planes.
        for (let offset=command.bridge; offset>=0; offset--) {
          ctx.setTransform(command.a,command.b,command.c,command.d,command.x,command.y+offset);
          ctx.drawImage(command.image,0,0); drawCalls++;
        }
      }
      this.stats.instances = instances.length; this.stats.slices = n; this.stats.drawCalls = drawCalls;
    } finally { ctx.restore(); }
    return this.stats;
  }
  drawGrid(camera, ca, sa, se) {
    const ctx=this.ctx, {zoom,origin:[ox,oy]}=camera;
    const step=32, extent=320;
    ctx.strokeStyle='#7394ad24'; ctx.lineWidth=1; ctx.beginPath();
    const point=(x,y,move)=>ctx[move?'moveTo':'lineTo'](ox+(x*ca-y*sa)*zoom,oy+(x*sa+y*ca)*se*zoom);
    for(let i=-extent;i<=extent;i+=step) { point(-extent,i,true);point(extent,i,false);point(i,-extent,true);point(i,extent,false); }
    ctx.stroke();
  }
  /** Releases renderer references only; caller owns and closes imported ImageBitmaps. */
  dispose() { this.commands.length=0; this.pool.length=0; this.ctx=null; this.canvas=null; this.disposed=true; }
}
