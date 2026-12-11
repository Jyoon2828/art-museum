/* Browser-local sketch guides and textured painting. No image or stroke leaves this device. */
(() => {
  'use strict';
  const W=1200,H=900, sketchCache=new Map(), stampCache=new Map(), maskCache=new Map();
  const MEDIA={
    pencil:{label:'색연필',hint:'종이결이 비치는 가는 선',size:18,diameter:.63,opacity:.81},
    oil:{label:'유화',hint:'물감이 도톰하게 쌓이고 붓결을 따라 윤기가 나요',size:34,diameter:1.38,opacity:1},
    watercolor:{label:'수채화',hint:'맑고 부드러운 번짐 · 붓을 떼고 겹치면 색이 쌓여요',size:46,diameter:1.55,opacity:.31},
    acrylic:{label:'아크릴물감',hint:'선명하게 덮이는 색 · 또렷한 가장자리로 칠해요',size:34,diameter:1.22,opacity:1},
    pastel:{label:'오일파스텔',hint:'넓적한 끝으로 누르면 진한 안료가 덩어리져 묻어요',size:32,diameter:1.5,opacity:1}
  };
  const makeCanvas=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const image=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('그림을 불러오지 못했어요.'));i.src=src;});
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function noise(x,y,seed=1){let n=Math.imul(x+13,374761393)^Math.imul(y+31,668265263)^Math.imul(seed,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;}
  function rgb(hex){return[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];}
  function blur(input,w,h,r){
    const temp=new Float32Array(w*h),out=new Float32Array(w*h),n=r*2+1;
    for(let y=0;y<h;y++){let sum=0,offset=y*w;for(let k=-r;k<=r;k++)sum+=input[offset+clamp(k,0,w-1)];for(let x=0;x<w;x++){temp[offset+x]=sum/n;sum+=input[offset+Math.min(w-1,x+r+1)]-input[offset+Math.max(0,x-r)];}}
    for(let x=0;x<w;x++){let sum=0;for(let k=-r;k<=r;k++)sum+=temp[clamp(k,0,h-1)*w+x];for(let y=0;y<h;y++){out[y*w+x]=sum/n;sum+=temp[Math.min(h-1,y+r+1)*w+x]-temp[Math.max(0,y-r)*w+x];}}
    return out;
  }
  function contours(gray,w,h,detail,subtle=false){
    let g=blur(gray,w,h,detail==='detailed'?2:4);g=blur(g,w,h,detail==='detailed'?1:2);
    let localMean,localSquare;
    if(subtle){localMean=blur(g,w,h,16);const square=new Float32Array(g.length);for(let i=0;i<g.length;i++)square[i]=g[i]*g[i];localSquare=blur(square,w,h,16);}
    const magnitude=new Float32Array(w*h),direction=new Uint8Array(w*h),hist=new Uint32Array(256);
    let samples=0;
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x,gx=-g[i-w-1]+g[i-w+1]-2*g[i-1]+2*g[i+1]-g[i+w-1]+g[i+w+1],gy=-g[i-w-1]-2*g[i-w]-g[i-w+1]+g[i+w-1]+2*g[i+w]+g[i+w+1];
      const scale=subtle?20/Math.max(8,Math.sqrt(Math.max(0,localSquare[i]-localMean[i]*localMean[i]))):1;
      const m=Math.hypot(gx,gy)/4*scale;magnitude[i]=m;
      let angle=Math.atan2(gy,gx)*180/Math.PI;if(angle<0)angle+=180;
      direction[i]=angle<22.5||angle>=157.5?0:angle<67.5?1:angle<112.5?2:3;
      if(m>2){hist[Math.min(255,Math.floor(m))]++;samples++;}
    }
    let high=12,acc=0;for(let i=0;i<256;i++){acc+=hist[i];if(acc>=samples*(subtle ? .72 : .75)){high=clamp(i*(subtle ? .85 : .9),subtle?6:detail==='detailed'?9:10,subtle?24:32);break;}}
    const low=high*.42,thin=new Float32Array(w*h),edges=new Uint8Array(w*h),queue=new Int32Array(w*h);let tail=0;
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x,m=magnitude[i];if(m<low)continue;
      const offsets=direction[i]===0?[-1,1]:direction[i]===1?[-w-1,w+1]:direction[i]===2?[-w,w]:[-w+1,w-1];
      if(m>=magnitude[i+offsets[0]]&&m>=magnitude[i+offsets[1]]){thin[i]=m;if(m>=high){edges[i]=1;queue[tail++]=i;}}
    }
    for(let head=0;head<tail;head++){const i=queue[head],y=Math.floor(i/w),x=i%w;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(x+dx<1||x+dx>=w-1||y+dy<1||y+dy>=h-1)continue;const j=i+dy*w+dx;if(!edges[j]&&thin[j]>=low){edges[j]=1;queue[tail++]=j;}}}
    const visited=new Uint8Array(w*h);const minLength=detail==='detailed'?7:16;
    for(let k=0;k<edges.length;k++)if(edges[k]&&!visited[k]){let size=1;queue[0]=k;visited[k]=1;for(let head=0;head<size;head++){const i=queue[head],y=Math.floor(i/w),x=i%w;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy,j=ny*w+nx;if(nx<0||nx>=w||ny<0||ny>=h)continue;if(edges[j]&&!visited[j]){visited[j]=1;queue[size++]=j;}}}if(size<minLength)for(let j=0;j<size;j++)edges[queue[j]]=0;}
    return edges;
  }
  const preparedPapers = new Map([
    ['assets/study/paper-plane-mobile.png', {width:1200, height:900, guide:'assets/guides/paper-plane-mobile'}],
    ['assets/cezanne.jpg', {width:1200, height:900, guide:'assets/guides/cezanne'}],
    ['assets/cats.jpg', {width:600, height:1200, guide:'assets/guides/cats'}]
  ]);
  function paperSize(source) {
    return preparedPapers.get(source) || {width:W, height:H};
  }
  function fitGuide(bitmap, paper, sourceWidth, sourceHeight) {
    const sheet=makeCanvas(paper.width,paper.height), ctx=sheet.getContext('2d');
    const scale=Math.min((paper.width-72)/sourceWidth,(paper.height-64)/sourceHeight);
    const width=sourceWidth*scale,height=sourceHeight*scale;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,(paper.width-width)/2,(paper.height-height)/2,width,height);
    return sheet;
  }
  async function sketch(source,detail='simple'){
    const key=source+':'+detail;if(sketchCache.has(key))return sketchCache.get(key);
    const pending=(async()=>{
      const paper=paperSize(source);
      if(paper.guide) {
        try {
          const file=paper.guide+'-'+(detail==='detailed'?'detailed':'simple')+'.png';
          const guide=await image(file);
          return fitGuide(guide,paper,guide.naturalWidth,guide.naturalHeight);
        } catch {
          // Regenerate from the original if an exported folder has lost its prepared guide.
        }
      }
      const img=await image(source),ratio=Math.min(720/img.naturalWidth,600/img.naturalHeight,1),w=Math.max(2,Math.round(img.naturalWidth*ratio)),h=Math.max(2,Math.round(img.naturalHeight*ratio));
      const sample=makeCanvas(w,h),sx=sample.getContext('2d',{willReadFrequently:true});sx.drawImage(img,0,0,w,h);const pixels=sx.getImageData(0,0,w,h).data,gray=new Float32Array(w*h);
      const subtle=/(mona|pearl|jungle|lilies)\.jpg/.test(source);
      for(let i=0;i<gray.length;i++)gray[i]=pixels[i*4]*.299+pixels[i*4+1]*.587+pixels[i*4+2]*.114;
      const edges=contours(gray,w,h,detail,subtle),ink=sx.createImageData(w,h);
      for(let i=0;i<edges.length;i++){if(!edges[i])continue;ink.data[i*4]=59;ink.data[i*4+1]=65;ink.data[i*4+2]=58;ink.data[i*4+3]=235;}
      sx.clearRect(0,0,w,h);sx.putImageData(ink,0,0);
      return fitGuide(sample,paper,img.naturalWidth,img.naturalHeight);
    })();sketchCache.set(key,pending);try{return await pending;}catch(error){sketchCache.delete(key);throw error;}
  }
  // A short, periodic strip encodes the relief along the stroke and across the tip.
  // Its coordinates follow the distance dragged, so ridges continue around bends.
  const STRIP_WIDTH = 768, STRIP_HEIGHT = 96;
  const surfaces = new Map(), coloredStrips = new Map(), footprints = new Map();
  const previewColors = {pencil:'#745e6e',oil:'#a87b4b',watercolor:'#5a799a',acrylic:'#6d866f',pastel:'#b87372'};
  const raised = medium => medium === 'oil' || medium === 'pastel';
  const smooth = (lo, hi, value) => {
    const t = clamp((value - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function cacheImage(cache, key, value, limit) {
    if (cache.size >= limit) cache.delete(cache.keys().next().value);
    cache.set(key, value);
    return value;
  }
  function field(x, y, columns, cellHeight, seed) {
    const gx = x * columns / STRIP_WIDTH, gy = y / cellHeight;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const a = ((ix % columns) + columns) % columns, b = (a + 1) % columns;
    const fx = smooth(0, 1, gx - ix), fy = smooth(0, 1, gy - iy);
    const top = noise(a, iy, seed) * (1 - fx) + noise(b, iy, seed) * fx;
    const bottom = noise(a, iy + 1, seed) * (1 - fx) + noise(b, iy + 1, seed) * fx;
    return top + (bottom - top) * fy;
  }
  function pigmentSurface(medium) {
    if (surfaces.has(medium)) return surfaces.get(medium);
    const width = STRIP_WIDTH, height = STRIP_HEIGHT, count = width * height;
    const relief = new Float32Array(count), body = new Uint8ClampedArray(count);
    const light = new Uint8ClampedArray(count), shade = new Uint8ClampedArray(count);
    const glint = new Float32Array(count);
    const wetCrest = medium === 'oil' ? new Float32Array(count) : null;
    // Loaded tufts spread, merge, and run out of paint at different points.
    const ridges = [
      [-.87,.055,.21], [-.72,.12,.33], [-.54,.095,.29], [-.36,.15,.40],
      [-.11,.13,.26], [.08,.072,.31], [.28,.17,.41], [.52,.076,.37],
      [.73,.135,.38], [.86,.055,.23]
    ];
    for (let x = 0; x < width; x++) {
      const phase = 2 * Math.PI * x / width;
      const tufts = medium === 'oil' ? ridges.map(([center, span, load], j) => {
        const spread = field(x, j * 13, 7, 11, 63);
        const weight = field(x, j * 17, 6, 12, 37);
        return {
          center: center + .077 * Math.sin(phase * 2 + j * .72) + .098 * (spread - .5),
          width: span * (.70 + .72 * spread),
          height: load * (.15 + 1.15 * smooth(.12, .85, weight)),
          sheen: smooth(.27, .73, weight) * smooth(.34, .78, field(x, j * 19, 8, 11, 139))
        };
      }) : [];
      for (let y = 0; y < height; y++) {
        const i = y * width + x, v = (y + .5) * 2 / height - 1;
        if (medium === 'oil') {
          const edge = .932 + .029 * Math.sin(phase * 5 + v) + .038 * (field(x, y, 33, 17, 49) - .5);
          const coverage = smooth(0, .032, edge - Math.abs(v));
          const bed = field(x + y * .22, y, 8, 20, 103);
          const grainY = y + 1.8 * Math.sin(phase * 3 + v * 3) + 1.3 * Math.cos(phase * 5 - v);
          const bristle = field(x, grainY, 11, 1.75, 141);
          let h = .19 * (1 - v * v) + .15 * bed + .046 * (bristle - .5);
          for (const tuft of tufts) {
            const offset = (v - tuft.center) / tuft.width;
            h += tuft.height * Math.exp(-offset * offset * 1.35);
            if (offset > .05 && offset < .98) {
              const flank = offset - .46;
              wetCrest[i] = Math.max(wetCrest[i], tuft.sheen * Math.exp(-26 * flank * flank));
            }
          }
          relief[i] = h * coverage;
          body[i] = 255 * coverage;
          glint[i] = smooth(.22, .80, field(x + 4 * v, y, 8, 16, 82));
        } else {
          // Irregular compressed lumps, little scrapes, and a chipped crayon edge.
          const lump = field(x + 1.9 * y, y, 48, 10, 31);
          const flake = field(x - .8 * y, y, 96, 4, 73);
          const drag = field(x + .45 * y, y, 20, 3, 43);
          const mass = .66 * lump + .34 * flake;
          const edge = .87 + .14 * (lump - .4) + .10 * (flake - .4);
          const tooth = smooth(.60, .87, drag) * smooth(.48, .80, flake);
          const rim = smooth(0, .065, edge - Math.abs(v));
          body[i] = 255 * rim * (1 - smooth(.21, .79, tooth));
          const grit = noise(x, y, 143);
          relief[i] = .51 * smooth(.24, .78, mass) + .10 * flake + .11 * (grit - .5);
          glint[i] = mass;
        }
      }
    }
    for (let y = 0; y < height; y++) {
      const above = Math.max(0, y - 1) * width, below = Math.min(height - 1, y + 1) * width;
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const dx = relief[y * width + (x + 1) % width] - relief[y * width + (x + width - 1) % width];
        const dy = relief[below + x] - relief[above + x];
        if (medium === 'oil') {
          const slope = clamp(-5.8 * dy - 3.6 * dx, -1, 1);
          const bright = Math.max(0, slope);
          const specular = .71 * bright ** 2.4 * (.21 + .79 * glint[i]) + .46 * wetCrest[i];
          light[i] = 255 * (.28 * bright + specular);
          shade[i] = 255 * (.018 + .40 * Math.max(0, -slope) + .095 * (1 - smooth(.15, .44, relief[i])));
        } else {
          const bevel = clamp(-1.2 * dy - .85 * dx, -.65, .65);
          light[i] = 255 * (.035 + .15 * smooth(.52, .80, glint[i]) + .20 * Math.max(0, bevel));
          shade[i] = 255 * (.025 + .22 * (1 - smooth(.25, .67, glint[i])) + .23 * Math.max(0, -bevel));
        }
      }
    }
    const surface = {body, light, shade};
    surfaces.set(medium, surface);
    return surface;
  }
  function pigmentStrip(medium, color) {
    const key = medium + color;
    if (coloredStrips.has(key)) return coloredStrips.get(key);
    const {body, light, shade} = pigmentSurface(medium), base = rgb(color);
    const tile = makeCanvas(STRIP_WIDTH + STRIP_HEIGHT, STRIP_HEIGHT);
    const ctx = tile.getContext('2d'), pixels = ctx.createImageData(STRIP_WIDTH, STRIP_HEIGHT);
    for (let i = 0; i < body.length; i++) {
      const shadow = 1 - shade[i] / 255, gloss = light[i] / 255;
      for (let channel = 0; channel < 3; channel++) {
        const pigment = base[channel] * shadow;
        pixels.data[i * 4 + channel] = pigment + (255 - pigment) * gloss;
      }
      pixels.data[i * 4 + 3] = body[i];
    }
    ctx.putImageData(pixels, 0, 0);
    // Duplicate the first tip width to sample across the seam in one draw call.
    ctx.putImageData(pixels, STRIP_WIDTH, 0, 0, 0, STRIP_HEIGHT, STRIP_HEIGHT);
    return cacheImage(coloredStrips, key, tile, 18);
  }
  function footprint(medium) {
    if (footprints.has(medium)) return footprints.get(medium);
    const p = new Path2D();
    if (medium === 'pastel') {
      p.moveTo(-.46,-.36);p.quadraticCurveTo(-.44,-.48,-.33,-.50);
      p.lineTo(.32,-.52);p.quadraticCurveTo(.46,-.51,.43,-.36);
      p.lineTo(.25,.40);p.quadraticCurveTo(.23,.51,.10,.52);
      p.lineTo(-.45,.48);p.quadraticCurveTo(-.50,.42,-.48,.29);
    } else {
      // A loaded filbert ends in several unequal tufts, including on a single tap.
      for (const side of [-1, 1]) {
        for (let step = 0; step <= 72; step++) {
          const v = side * (1 - 2 * step / 72);
          const envelope = .46 * Math.pow(Math.max(0, 1 - v * v), .32);
          const split = .84 + .14 * Math.sin(13 * v + 1.3 * side)
            + .08 * Math.sin(37 * v + Math.sin(7 * v) + side);
          const x = side * envelope * split, y = v / 2;
          if (side === -1 && step === 0) p.moveTo(x, y);
          else p.lineTo(x, y);
        }
      }
    }
    p.closePath();footprints.set(medium,p);return p;
  }
  function stamp(medium, color) {
    const key = medium + color;
    if (stampCache.has(key)) return stampCache.get(key);
    const c = makeCanvas(96,96), ctx = c.getContext('2d'), image = ctx.createImageData(96,96), base = rgb(color);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const u = (x-47.5)/46, v = (y-47.5)/46, n = noise(x,y,14), r = Math.hypot(u,v);
      let alpha, tone;
      if (medium === 'pencil') {
        alpha = clamp((1-Math.hypot(u,v*1.13))*4,0,1)*(.51+n*.43);tone=(n-.5)*22;
      } else if (medium === 'watercolor') {
        const edge = 1+.04*Math.sin(Math.atan2(v,u)*9);
        alpha = clamp((edge-r)*3.7,0,1)*(.75+n*.25);tone=(n-.5)*12;
      } else {
        alpha=clamp((1-r)*24,0,1);tone=(n-.5)*4;
      }
      const i = (y*96+x)*4;
      for (let k=0;k<3;k++) image.data[i+k] = base[k]+tone;
      image.data[i+3] = alpha*255;
    }
    ctx.putImageData(image,0,0);
    return cacheImage(stampCache,key,c,36);
  }
  function grainTile(medium) {
    if (medium !== 'pencil' && medium !== 'watercolor') return null;
    if (maskCache.has(medium)) return maskCache.get(medium);
    const side = 192, tile = makeCanvas(side,side), ctx = tile.getContext('2d'), image = ctx.createImageData(side,side);
    for (let y=0;y<side;y++) for (let x=0;x<side;x++) {
      const n=noise(x,y,8), tooth=noise(Math.floor(x/2),Math.floor(y/2),21);
      const fiber=noise(Math.floor((x+y*.55)/4),y,19);
      const alpha=medium==='pencil' ? (.16+.84*smooth(.22,.76,.53*n+.47*fiber))*(.74+.26*tooth) : .76+n*.14+tooth*.1;
      const i=(y*side+x)*4;
      image.data[i]=image.data[i+1]=image.data[i+2]=255;image.data[i+3]=alpha*255;
    }
    ctx.putImageData(image,0,0);maskCache.set(medium,tile);return tile;
  }
  function applyGrain(ctx, tile, width, height) {
    ctx.save();
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=ctx.createPattern(tile,'repeat');
    ctx.fillRect(0,0,width,height);
    ctx.restore();
  }
  // The live canvas and both kinds of swatch use the very same tip and spacing.
  class BrushStroke {
    constructor(ctx, options, start, seed) {
      this.ctx=ctx;this.options=options;this.start=this.last=start;
      this.angle=-.17;this.oriented=false;this.travel=0;this.carry=0;
      this.volume=options.tool!=='eraser' && raised(options.medium);
      this.offset=noise(Math.floor(start.x),Math.floor(start.y),seed)*STRIP_WIDTH;
      this.spacing=Math.max(.7,options.size*(this.volume ? .085 : .10));
      if(options.tool!=='eraser') this.tip=this.volume?pigmentStrip(options.medium,options.color):stamp(options.medium,options.color);
      this.dab(start,0,this.angle);
    }
    dab(p, distance, angle) {
      const o=this.options,ctx=this.ctx;
      const size=o.size*(o.tool==='eraser'?2:MEDIA[o.medium].diameter)*(.42+Math.sqrt(p.pressure)*.74);
      if(o.tool==='eraser'){
        ctx.fillStyle='white';ctx.beginPath();ctx.arc(p.x,p.y,size/2,0,Math.PI*2);ctx.fill();return;
      }
      if(!this.volume){ctx.drawImage(this.tip,p.x-size/2,p.y-size/2,size,size);return;}
      const sourceX=(this.offset+distance*STRIP_HEIGHT/(o.size*MEDIA[o.medium].diameter))%STRIP_WIDTH;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.scale(size,size);
      ctx.clip(footprint(o.medium));
      ctx.drawImage(this.tip,sourceX,0,STRIP_HEIGHT,STRIP_HEIGHT,-.5,-.5,1,1);
      ctx.restore();
    }
    to(point) {
      const dx=point.x-this.last.x,dy=point.y-this.last.y,length=Math.hypot(dx,dy);
      if(!length)return;
      const angle=Math.atan2(dy,dx);
      if(this.volume && !this.oriented){
        // A tap has a complete footprint. Once it starts moving, point its cap along the stroke.
        const pad=this.options.size*2+2;
        this.ctx.clearRect(this.start.x-pad,this.start.y-pad,2*pad,2*pad);
        this.angle=angle;this.oriented=true;this.dab(this.start,0,angle);
      }
      for(let at=this.spacing-this.carry;at<=length;at+=this.spacing){
        const t=at/length,p={x:this.last.x+dx*t,y:this.last.y+dy*t,pressure:this.last.pressure+(point.pressure-this.last.pressure)*t};
        if(this.volume){
          const turn=angle-this.angle;
          this.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*.45;
        }
        this.dab(p,this.travel+at,this.angle);
      }
      this.travel+=length;this.carry=(this.carry+length)%this.spacing;this.last=point;
    }
  }
  class ArtPainter{
    constructor(canvas,options={}){
      const paper = paperSize(options.source);
      this.width=paper.width;
      this.height=paper.height;
      this.canvas=canvas;
      canvas.width=this.width;
      canvas.height=this.height;
      this.view=canvas.getContext('2d');
      this.paint=makeCanvas(this.width,this.height);
      this.context=this.paint.getContext('2d',{willReadFrequently:true});
      this.stroke=makeCanvas(this.width,this.height);
      this.strokeContext=this.stroke.getContext('2d');
      this.textured=makeCanvas(this.width,this.height);
      this.texturedContext=this.textured.getContext('2d');
      this.eraserPreview=makeCanvas(this.width,this.height);
      this.options={tool:'brush',medium:'pencil',color:'#354c3c',size:18,opacity:1,paperMode:'sketch',sketchStrength:.78,detail:'simple',...options};
      this.ready=false;this.locked=false;this.active=false;this.pointer=null;this.frame=0;this.revision=0;this.strokeCount=0;this.onChange=null;
      this.handlers={pointerdown:e=>this.down(e),pointermove:e=>this.move(e),pointerup:e=>this.up(e),pointercancel:e=>this.up(e),lostpointercapture:e=>this.up(e),contextmenu:e=>e.preventDefault()};
      for(const [name,handler]of Object.entries(this.handlers))canvas.addEventListener(name,handler);
      this.render();
    }
    configure(options){Object.assign(this.options,options);}
    async setPaper(source,paperMode,strength,detail='simple'){
      const revision=++this.revision;this.options.paperMode=paperMode;this.options.sketchStrength=strength;this.options.detail=detail;
      if(paperMode==='sketch'){const guide=await sketch(source,detail);if(revision!==this.revision)return;this.guide=guide;}
      this.render();
    }
    async loadPaint(src){if(src){const img=await image(src);this.context.clearRect(0,0,this.width,this.height);this.context.drawImage(img,0,0,this.width,this.height);}else this.context.clearRect(0,0,this.width,this.height);this.render();}
    getPaint(){return this.paint.toDataURL('image/png');}
    hasPixels(){const a=this.context.getImageData(0,0,this.width,this.height).data;for(let i=3;i<a.length;i+=4)if(a[i])return true;return false;}
    getComposite(){this.render();return this.canvas.toDataURL('image/png');}
    clear(){this.context.clearRect(0,0,this.width,this.height);this.render();this.onChange?.(this.getPaint(),false);}
    position(ev){const r=this.canvas.getBoundingClientRect();return{x:clamp((ev.clientX-r.left)*this.width/r.width,0,this.width),y:clamp((ev.clientY-r.top)*this.height/r.height,0,this.height),pressure:ev.pointerType==='pen'&&ev.pressure>0?clamp(ev.pressure,.08,1):.65};}
    down(ev){
      if(!this.ready||this.locked||this.active||ev.isPrimary===false||ev.button>0)return;
      ev.preventDefault();
      if(this.options.tool!=='eraser' && this.options.opacity<=0)return;
      this.current={...this.options};this.active=true;this.pointer=ev.pointerId;
      this.canvas.setPointerCapture(ev.pointerId);
      this.start=this.position(ev);
      this.strokeContext.clearRect(0,0,this.width,this.height);
      this.trail=['line','rect','circle'].includes(this.current.tool) ? null
        : new BrushStroke(this.strokeContext,this.current,this.start,++this.strokeCount);
      this.render();
    }
    move(ev){
      if(!this.active||ev.pointerId!==this.pointer)return;ev.preventDefault();const p=this.position(ev),o=this.current,x=this.strokeContext;
      if(['line','rect','circle'].includes(o.tool)){
        x.clearRect(0,0,this.width,this.height);x.strokeStyle=o.color;x.lineWidth=o.size;x.lineCap='round';x.lineJoin='round';x.beginPath();
        if(o.tool==='line'){x.moveTo(this.start.x,this.start.y);x.lineTo(p.x,p.y);}
        else if(o.tool==='rect')x.rect(this.start.x,this.start.y,p.x-this.start.x,p.y-this.start.y);
        else{const rx=Math.abs(p.x-this.start.x)/2,ry=Math.abs(p.y-this.start.y)/2;if(rx>0&&ry>0)x.ellipse((p.x+this.start.x)/2,(p.y+this.start.y)/2,rx,ry,0,0,Math.PI*2);}x.stroke();
      }else{const events=ev.getCoalescedEvents?.();for(const event of events?.length?events:[ev])this.trail.to(this.position(event));}
      if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render();});
    }
    texturedStroke(){
      const tile=this.current.tool==='brush'?grainTile(this.current.medium):null;
      if(!tile)return this.stroke;
      const ctx=this.texturedContext;
      ctx.clearRect(0,0,this.width,this.height);ctx.drawImage(this.stroke,0,0);
      applyGrain(ctx,tile,this.width,this.height);
      return this.textured;
    }
    strokeOpacity(){const o=this.current;if(o.tool==='eraser')return 1;if(['line','rect','circle'].includes(o.tool))return o.opacity;return MEDIA[o.medium].opacity*o.opacity;}
    up(ev){
      if(!this.active||ev.pointerId!==this.pointer)return;if(ev.type==='pointerup')this.move(ev);
      const o=this.current,x=this.context;x.save();x.globalCompositeOperation=o.tool==='eraser'?'destination-out':'source-over';x.globalAlpha=this.strokeOpacity();x.drawImage(this.texturedStroke(),0,0);x.restore();
      this.active=false;this.pointer=null;if(this.frame){cancelAnimationFrame(this.frame);this.frame=0;}this.render();this.onChange?.(this.getPaint(),this.hasPixels());
    }
    render(){
      const x=this.view;x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#fff';x.fillRect(0,0,this.width,this.height);
      if(this.active&&this.current.tool==='eraser'){
        const e=this.eraserPreview.getContext('2d');e.clearRect(0,0,this.width,this.height);e.globalCompositeOperation='source-over';e.drawImage(this.paint,0,0);e.globalCompositeOperation='destination-out';e.drawImage(this.texturedStroke(),0,0);e.globalCompositeOperation='source-over';x.drawImage(this.eraserPreview,0,0);
      }else{x.drawImage(this.paint,0,0);if(this.active){x.globalAlpha=this.strokeOpacity();x.drawImage(this.texturedStroke(),0,0);x.globalAlpha=1;}}
      if(this.options.paperMode==='sketch'&&this.guide){x.globalAlpha=this.options.sketchStrength;x.globalCompositeOperation='multiply';x.drawImage(this.guide,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;}
    }
    destroy(){for(const[name,fn]of Object.entries(this.handlers))this.canvas.removeEventListener(name,fn);if(this.frame)cancelAnimationFrame(this.frame);this.ready=false;}
    static paperSize(source){return paperSize(source);}
    static async compose(source,paintSrc,options={}){
      const {width,height}=paperSize(source);
      const c=makeCanvas(width,height),x=c.getContext('2d');
      x.fillStyle='white';x.fillRect(0,0,width,height);
      if(paintSrc)x.drawImage(await image(paintSrc),0,0,width,height);
      if(options.paperMode==='sketch'){
        x.globalAlpha=options.sketchStrength??.78;x.globalCompositeOperation='multiply';
        x.drawImage(await sketch(source,options.detail),0,0);
      }
      return c;
    }
    static async template(source,detail='simple'){return this.compose(source,null,{paperMode:'sketch',sketchStrength:1,detail});}
    static drawSample(canvas, {medium, color, size, opacity=1}) {
      const width=canvas.width,height=canvas.height,ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,width,height);
      const options={tool:'brush',medium,color,size:height*(.03+.50*Math.sqrt(size/90))};
      const pad=height*.45;
      const point=t=>({
        x:pad+(width-2*pad)*t,
        y:height*(.53-.11*Math.sin(t*Math.PI)+.065*Math.sin(t*2*Math.PI)),
        pressure:.59+.15*Math.sin(t*Math.PI)
      });
      const stroke=new BrushStroke(ctx,options,point(0),109);
      for(let i=1;i<=36;i++)stroke.to(point(i/36));
      const tile=grainTile(medium);
      if(tile)applyGrain(ctx,tile,width,height);
      ctx.save();
      ctx.globalCompositeOperation='destination-in';
      ctx.globalAlpha=MEDIA[medium].opacity*opacity;
      ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
      ctx.restore();
    }
    static preview(medium) {
      const c=makeCanvas(148,44);
      this.drawSample(c,{medium,color:previewColors[medium],size:42});
      return c.toDataURL('image/png');
    }
  }
  ArtPainter.MEDIA=MEDIA;window.ArtPainter=ArtPainter;
})();
