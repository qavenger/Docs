// Fitted upper bodies. All geometry, including the mounting pads, is baked in
// unscaled chassis coordinates. One cached shell is submitted per assembled mech.
(() => {
  const WF = window.WF;
  const graphite = [0.14, 0.19, 0.23], gunmetal = [0.28, 0.35, 0.39];
  const machined = [0.63, 0.70, 0.70], bronze = [0.76, 0.49, 0.20];
  const glass = [0.08, 0.26, 0.32], lens = [0.28, 0.85, 0.92];
  const paints = {
    naked: gunmetal, scout: [0.35, 0.54, 0.52], valkyrie: [0.51, 0.64, 0.73],
    standard: [0.70, 0.70, 0.57], bastion: [0.78, 0.48, 0.19],
    juggernaut: [0.37, 0.50, 0.46], titan_cathedral: [0.48, 0.23, 0.27],
  };

  // Closed, bevelled plate stock. Separate horizontal sections can rake forwards,
  // narrow at the waist or flare into a deck without deforming surface normals.
  function hull(b, cx, sections, colors) {
    const rings = sections.map(([y, w, aft, fore, cut = 0.28]) => {
      const dx = w * cut, dz = (fore - aft) * cut * 0.52;
      return [[-w+dx,fore],[w-dx,fore],[w,fore-dz],[w,aft+dz],
        [w-dx,aft],[-w+dx,aft],[-w,aft+dz],[-w,fore-dz]].map(([x,z]) => [cx+x,y,z]);
    });
    for (let k = 1; k < rings.length; k++) {
      const lo = rings[k-1], hi = rings[k], color = colors[k-1];
      for (let i = 0; i < 8; i++) {
        const j = (i+1)%8;
        b.pushQuad(lo[i],lo[j],hi[j],hi[i],color,color,color,color,0,0,0,0,0);
      }
    }
    const top = rings[rings.length-1], bot = rings[0], cap = colors[colors.length-1];
    for (let i = 1; i < 7; i++) {
      b.pushTri(top[0],top[i],top[i+1],cap,cap,cap,0,0,0,0);
      b.pushTri(bot[0],bot[i+1],bot[i],graphite,graphite,graphite,0,0,0,0);
    }
  }

  // Front-facing stamped plates. The inner bevel catches the foundry's grazing light.
  function plate(b, outline, thickness, face, edge = gunmetal) {
    let turn = 0;
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i+1)%outline.length];
      turn += p[0]*q[1] - p[1]*q[0];
    }
    if (turn < 0) outline.reverse();
    const n = outline.length, mid = [0,0,0];
    for (const p of outline) for (let i = 0; i < 3; i++) mid[i] += p[i]/n;
    const inset = outline.map(p => [mid[0]+0.87*(p[0]-mid[0]),mid[1]+0.85*(p[1]-mid[1]),p[2]+0.019]);
    const back = outline.map(([x,y,z]) => [x,y,z-thickness]);
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n;
      b.pushQuad(back[i],back[j],outline[j],outline[i],graphite,graphite,edge,edge,0,0,0,0,0);
      b.pushQuad(outline[i],outline[j],inset[j],inset[i],edge,edge,face,face,0,0,0,0,0);
    }
    for (let i = 1; i < n-1; i++) {
      b.pushTri(inset[0],inset[i],inset[i+1],face,face,face,0,0,0,0);
      b.pushTri(back[0],back[i+1],back[i],graphite,graphite,graphite,0,0,0,0);
    }
  }

  function buildShell(p) {
    const b = new WF.MeshBuilder();
    const { form, style, halfW:w, frontZ:f, backZ:r, deckY:d } = p;
    const paint = paints[style], naked = style === 'naked';
    const box = (x,y,z,width,height,depth,c,emissive=0) => b.addBox(x,y,z,width,height,depth,c,0,0,emissive);
    const rod = (a,c,rb,rt,metal=gunmetal,end=metal) => b.addLimb(a,c,rb,rt,8,0,0,metal,end,0);
    const eye = (x,y,z,width) => {
      box(x,y,z,width,0.084,0.074,graphite);
      box(x,y,z+0.041,width*0.78,0.037,0.019,lens,2);
    };
    const drum = (x,y,z,radius,h,c) => b.addFrustum(x,y,z,radius,radius,h,12,c,c,0,0,0);
    const collar = (x,y,z,width,depth,h,c) => hull(b,x,[
      [y,width*0.46,z-depth*0.47,z+depth*0.47],[y+0.035,width/2,z-depth/2,z+depth/2],
      [y+h,width*0.45,z-depth*0.46,z+depth*0.46]], [gunmetal,c]);
    const cheeks = (s,points,col,trim) => plate(b,points.map(([x,y,z])=>[s*x*w,y,z*f]),0.10,col,trim);
    const bottom = 1.26;
    collar(0,1.17,0,0.92,0.78,0.17,gunmetal);
    if (naked) {
      // Open load path: a person-sized roll hoop, paired girders on the knight,
      // deck trusses on the carrier and a two-storey rack on the command titan.
      const bays = form === 'citadel' ? 3 : form === 'carrier' || form === 'knight' ? 2 : 1;
      for (let n = 0; n <= bays; n++) {
        const y = bottom+(d-bottom)*n/bays;
        collar(0,y-(form === 'tank' && n === bays ? 0.12 : 0.05),0,w*1.75,(f-r)*0.79,0.10,gunmetal);
        if (n === bays) break;
        const upper = y+(d-bottom)/bays;
        for (const s of [-1,1]) for (const z of [r*0.71,f*0.72]) {
          rod([s*w*0.73,y,z],[s*w*0.76,upper,z*0.93],0.064,0.054,machined);
          rod([s*w*0.73,y,z],[s*w*0.73,upper,-z*0.84],0.042,0.04,bronze);
        }
      }
      for (const x of (form === 'carrier' || form === 'citadel' ? [-w*0.37,w*0.37] : [0])) {
        drum(x,1.47,0,0.22,0.52,bronze);
        for (let i=0;i<4;i++) drum(x,1.53+i*0.11,0,0.245,0.04,machined);
      }
    } else {
      // Each form has a different cross-section and arrangement of primary masses.
      switch (form) {
        case 'exo': // A single tapered pressure pod with a visible lower roll cage.
          hull(b,0,[[bottom,w*0.42,r*0.48,f*0.39],[1.79,w*0.63,r*0.62,f*0.90],
            [d-0.24,w,r*0.79,f],[d,w*0.52,r*0.66,f*0.60]], [graphite,paint,paint]);
          for (const s of [-1,1]) rod([s*w*0.37,1.30,f*0.40],[s*w*0.77,2.23,f*0.62],0.068,0.049,machined);
          break;
        case 'assault': // Split pectoral armour with a deep V beneath the sight head.
          hull(b,0,[[bottom,w*0.44,r*0.65,f*0.60],[1.96,w*0.76,r*0.88,f*0.81],
            [d-0.18,w,r*0.94,f*0.75],[d,w*0.76,r*0.83,f*0.56]], [gunmetal,paint,gunmetal]);
          for (const s of [-1,1]) cheeks(s,[[0.04,d-0.19,0.90],[0.82,d-0.08,0.70],[0.99,d-0.32,0.56],
            [0.70,2.02,0.84],[0.13,1.86,1.01]],paint,machined);
          break;
        case 'knight': // High gorget above a long, prow-shaped breastplate.
          hull(b,0,[[bottom,w*0.38,r*0.52,f*0.54],[1.85,w*0.67,r*0.75,f],
            [d-0.34,w,r*0.96,f*0.77],[d,w*0.63,r*0.78,f*0.44]], [graphite,paint,paint]);
          plate(b,[[0,1.40,0.92*f],[-0.42*w,2.05,0.94*f],[-0.42*w,d-0.22,0.73*f],
            [0,d-0.13,0.82*f],[0.42*w,d-0.22,0.73*f],[0.42*w,2.05,0.94*f]],0.17,paint,bronze);
          for (const s of [-1,1]) rod([s*0.60*w,1.48,0.43*f],[s*0.81*w,d-0.28,0.50*f],0.085,0.12,machined);
          break;
        case 'citadel': // Widely spaced casemates below a stepped bridge.
          hull(b,0,[[bottom,w*0.55,r*0.73,f*0.68],[1.64,w*0.91,r*0.93,f*0.95],
            [d-0.36,w,r,f*0.79],[d,w*0.73,r*0.75,f*0.53]], [graphite,paint,gunmetal]);
          for (const s of [-1,1]) hull(b,s*w*0.60,[[1.64,w*0.23,0,f*0.93],
            [2.20,w*0.32,r*0.60,f],[d+0.03,w*0.25,r*0.46,f*0.72]], [gunmetal,paint]);
          collar(0,d-0.05,f*0.02,w*1.14,(f-r)*0.51,0.23,paint);
          break;
        case 'tank': // Drivers' glacis and flanking engine decks leave a level turret race.
          hull(b,0,[[1.25,w*0.70,r*0.87,f*0.82],[1.61,w,r,f],[d-0.09,w*0.91,r*0.89,f*0.53],
            [d-0.06,w*0.74,r*0.81,f*0.49]], [graphite,paint,gunmetal]);
          for (const s of [-1,1]) {
            collar(s*w*0.69,d-0.18,r*0.42,w*0.40,0.75,0.12,gunmetal);
            for(let i=0;i<p.rows+2;i++) box(s*w*0.69,d-0.055,r*0.42+(i-(p.rows+1)/2)*0.12,w*0.31,0.025,0.052,machined);
            if (p.rows>2) collar(s*w*0.73,1.62,f*0.57,w*0.42,0.53,0.25,paint);
          }
          break;
        case 'carrier': // Two parallel armoured sponsons and a recessed central service well.
          hull(b,0,[[bottom,w*0.52,r*0.68,f*0.59],[1.76,w*0.90,r*0.94,f*0.81],
            [d-0.18,w*0.56,r*0.86,f*0.73]], [graphite,gunmetal]);
          for (const s of [-1,1]) {
            hull(b,s*w*0.64,[[1.63,w*0.21,r*0.88,f*0.87],[2.02,w*0.35,r,f],
              [d,w*0.31,r*0.95,f*0.82]], [gunmetal,paint]);
            for(const lane of [-0.12,0.12]) box(s*w*0.64+lane,d+0.02,0,0.043,0.04,(f-r)*0.69,machined);
            for(let i=0;i<p.rows+2;i++) box(s*w*0.64,d+0.012,r*0.60+i*(f-r)*0.65/(p.rows+2),0.23,0.035,0.035,bronze);
          }
          break;
      }
    }

    // A shell's technology reads in the secondary plate pattern and fittings.
    // Keep the tank's roof free from ornament throughout the turret sweep.
    if (!naked) {
      const tank = form === 'tank';
      const panelTop = tank ? d-0.25 : d-0.16;
      const faceZ = tank ? 0.86 : 0.93;
      if (style === 'bastion' && form === 'exo') {
        // A single hatch is wide enough for the pilot on the exoskeleton.
        const y = d-0.37, z = f*0.94;
        rod([0,y,z-0.25],[0,y,z+0.035],w*0.45,w*0.38,graphite,bronze);
        rod([0,y,z+0.03],[0,y,z+0.07],w*0.31,w*0.27,paint,paint);
        eye(0,y+0.037,z+0.081,w*0.35);
      } else if (style === 'bastion' && form !== 'carrier') {
        // The armoured inspection shutter sits between two removable blast doors.
        const wz = f*0.94;
        hull(b,0,[[panelTop-0.54,w*0.105,wz-0.30,wz+0.08],
          [panelTop-0.17,w*0.18,wz-0.33,wz+0.11],[panelTop+0.045,w*0.15,wz-0.32,wz+0.025]],
          [gunmetal,paint]);
        for (let slat=0; slat<3; slat++) box(0,panelTop-0.17-slat*0.078,wz+0.107,w*(0.26-slat*0.031),0.031,0.07,machined);
        if (!tank) {
          plate(b,[[-w*0.40,1.91,f*0.95],[w*0.40,1.91,f*0.95],[w*0.25,1.57,f*0.77],
            [0,1.43,f*0.73],[-w*0.25,1.57,f*0.77]],0.18,gunmetal,bronze);
          for (const s of [-1,1]) {
            const root=[s*w*0.56,1.58,f*0.67], piston=[s*w*0.68,panelTop-0.24,f*0.83];
            rod(root,piston,0.061,0.058,machined);
            rod(root,[s*w*0.61,1.78,f*0.74],0.087,0.083,graphite);
          }
        }
      }
      for (const s of [-1,1]) {
        if (style === 'bastion') {
          if (form === 'exo') {
            rod([s*w*0.45,1.55,f*0.52],[s*w*0.65,d-0.16,f*0.52],0.073,0.063,gunmetal,machined);
            continue;
          }
          if (form === 'carrier') {
            // Two independent winches face forwards out of the deck sponsons.
            const x = s*w*0.65, y = d-0.28, z = f*0.94;
            box(x,y,z,w*0.55,0.38,0.20,graphite);
            for (const end of [-1,1]) box(x+end*w*0.23,y,z+0.11,w*0.072,0.38,0.25,paint);
            rod([x-w*0.23,y,z+0.12],[x+w*0.23,y,z+0.12],0.115,0.115,gunmetal);
            for (let i=-2;i<=2;i++) {
              const spoolX=x+i*w*0.077;
              rod([spoolX-0.015,y,z+0.12],[spoolX+0.015,y,z+0.12],0.124,0.124,machined);
            }
            continue;
          }
          if (form === 'citadel') {
            // A stacked casemate, slit windows and a guard rail give the large
            // machine human-scale features even with no weapons installed.
            const x=s*w*0.63, z=f*0.73;
            hull(b,x,[[d-0.49,w*0.22,z-0.37,z+0.29],[d-0.15,w*0.26,z-0.36,z+0.28],
              [d+0.24,w*0.19,z-0.28,z+0.16],[d+0.31,w*0.15,z-0.25,z+0.13]],[gunmetal,paint,bronze]);
            eye(x,d+0.08,z+0.23,w*0.30);
            for (let i=0;i<3;i++) {
              const bx=s*w*(0.38+0.20*i);
              rod([bx,1.87,f*1.005],[bx,2.03,f*1.005],0.023,0.022,machined);
            }
            rod([s*w*0.38,2.03,f*1.005],[s*w*0.78,2.03,f*1.005],0.024,0.024,bronze);
            continue;
          }
          if (form === 'knight') {
            cheeks(s,[[0.12,d-0.15,0.85],[0.56,d-0.30,0.80],[0.45,2.05,1.0],
              [0.08,1.73,1.02]],paint,machined);
            for(let i=0;i<3;i++) cheeks(s,[[0.15,2.49-i*0.16,0.96+i*0.035],
              [0.44,2.54-i*0.16,0.92+i*0.035],[0.40,2.45-i*0.16,0.95+i*0.035],
              [0.13,2.41-i*0.16,0.99+i*0.035]],gunmetal,bronze);
            continue;
          }
          cheeks(s,[[0.12,panelTop,faceZ],[0.70,panelTop,faceZ-0.08],[0.80,panelTop-0.30,faceZ],
            [0.35,panelTop-0.49,1.02],[0.12,panelTop-0.40,1.03]],paint,bronze);
          const x = s*w*0.49, y = panelTop-0.19, z = f*0.995;
          rod([x,y,z-0.08],[x,y,z+0.038],0.14,0.13,graphite,machined);
          rod([x,y,z+0.025],[x,y,z+0.058],0.092,0.077,gunmetal,bronze);
          for (const lateral of [0.20,0.65]) {
            const bx=s*w*lateral;
            rod([bx,panelTop-0.08,z-0.064],[bx,panelTop-0.08,z-0.015],0.031,0.031,machined);
          }
          const bands = Math.min(4,p.rows+1);
          for(let i=0;i<bands;i++) {
            const x0=0.24+i*0.080;
            cheeks(s,[[x0,panelTop-0.39,1.036],[x0+0.037,panelTop-0.39,1.036],
              [x0+0.095,panelTop-0.30,1.019],[x0+0.058,panelTop-0.30,1.019]],graphite,graphite);
          }
        } else if (style === 'juggernaut') {
          const count = p.rows+1;
          for(let i=0;i<count;i++) {
            const lo=0.06+i*0.78/count, hi=lo+0.71/count;
            for(let row=0;row<2;row++) {
              const y=panelTop-row*0.23, z=faceZ+row*0.06;
              cheeks(s,[[lo,y,z],[hi,y+0.042,z-0.04],[hi,y-0.14,z+0.005],[lo,y-0.18,z+0.06]],paint,machined);
            }
          }
        } else if (style === 'titan_cathedral') {
          // Lancet windows, with pointed crowns inside the silhouette and forward of the sockets.
          const count = form === 'exo' ? 1 : form === 'citadel' ? 3 : 2;
          for(let i=0;i<count;i++) {
            const x=s*w*(0.25+i*0.50/count), y=panelTop-0.45, z=f*(1.01-i*0.026);
            const width=w*0.135;
            plate(b,[[x-width,y,z],[x+width,y,z],[x+width,y+0.24,z-0.04],
              [x,y+0.39,z-0.064],[x-width,y+0.24,z-0.04]],0.14,bronze);
            plate(b,[[x-width*0.59,y+0.05,z+0.022],[x+width*0.59,y+0.05,z+0.022],
              [x+width*0.59,y+0.22,z-0.006],[x,y+0.30,z-0.017],[x-width*0.59,y+0.22,z-0.006]],0.036,glass);
          }
          if (!tank) {
            const x = s*w*0.48, z=f*0.29;
            hull(b,x,[[d-0.34,w*0.19,z-0.17,z+0.19],[d+0.16,w*0.15,z-0.13,z+0.13],
              [p.topY,w*0.018,z-0.018,z+0.018]], [paint,bronze]);
          }
        } else if (style === 'valkyrie') {
          cheeks(s,[[0.06,1.71,1.03],[0.29,1.81,1.04],[0.99,panelTop,0.41],
            [0.79,panelTop+0.03,0.47]],paint,machined);
        } else if (style === 'standard') {
          cheeks(s,[[0.06,panelTop,faceZ],[0.75,panelTop+0.02,0.72],
            [0.66,panelTop-0.21,0.87],[0.12,panelTop-0.33,1.01]],paint,bronze);
        } else {
          cheeks(s,[[0.15,panelTop,faceZ],[0.71,panelTop,0.72],[0.44,panelTop-0.27,0.97],
            [0.16,panelTop-0.17,1.01]],graphite,paint);
        }
      }
    }

    if (form === 'tank') {
      // The annular bearing is capped by the moving turret. Even the bare chassis carries it.
      drum(0,d-0.12,0,0.78,0.12,machined);
      eye(0,d-0.33,f*0.77,0.48);
    } else {
      const bridge = form === 'citadel' || form === 'carrier';
      const headW = bridge ? w*0.55 : Math.max(0.23,w*0.29);
      const z = form === 'carrier' ? f*0.53 : f*0.18;
      const base = form === 'citadel' && !naked ? d+0.15 : d-0.09;
      hull(b,0,[[base,headW*0.77,z-0.26,z+0.21],[base+0.21,headW,z-0.21,z+0.33],
        [base+0.36,headW*0.68,z-0.14,z+0.21]],[graphite,paint]);
      const panes = form === 'citadel' ? 5 : form === 'carrier' ? p.rows : 1;
      const span = headW*1.42;
      for(let i=0;i<panes;i++) eye((i+0.5-panes/2)*span/panes,base+0.19,z+0.32,span/panes*0.93);
    }

    // Transverse axle, shoulder platforms and the rear bulkhead are part of the
    // structure. The removable parts start at the outer faces of these fittings.
    for (const s of [-1,1]) {
      if (form !== 'tank') {
        const joint = s*(p.armX-0.23);
        rod([s*w*0.42,p.armY,p.armZ*0.61],[joint,p.armY,p.armZ],0.17,0.17,graphite,machined);
      }
      rod([s*w*0.58,Math.min(d-0.33,p.shoulderY-0.48),p.shoulderZ-0.17],
        [s*p.shoulderX,p.shoulderY-0.14,p.shoulderZ],0.12,0.13,gunmetal,machined);
      rod([s*w*0.65,p.shoulderY-0.52,p.shoulderZ+0.21],
        [s*p.shoulderX,p.shoulderY-0.14,p.shoulderZ+0.09],0.067,0.072,bronze);
      collar(s*p.shoulderX,p.shoulderY-0.17,p.shoulderZ,0.46,0.55,0.125,gunmetal);
    }
    const bulkheadTop = form === 'tank' ? d-0.10 : d+0.08;
    const bulkheadBottom = p.lowY-0.18;
    box(0,(bulkheadTop+bulkheadBottom)/2,r+0.09,w*1.10,bulkheadTop-bulkheadBottom,0.26,gunmetal);
    for (const s of [-1,1]) {
      for(let i=0;i<p.rows+1;i++) box(s*w*0.36,p.lowY+0.05+i*0.11,r-0.053,0.22,0.045,0.055,machined);
    }
    return b.build();
  }

  WF.buildMechaShell = buildShell;
})();
