import{gear as e,group as t,palette as n,rect as r,sprite as i,svg as a}from"./kit/pixels.js";var o=i(`
....kkkkkkk.....
..kkwwwggggkk...
.kwwhhhhhhhrkk..
.kwhhhhhhhhhrk..
kwghhhhhhrrrdkk.
kghhhhhhrrrdddk.
khhhrhhhhrrdddk.
krhrkrrrrrkkddkk
krrkkddddkhhrddk
.kdddkkkghhrrddk
.krrrrrrrrrdddk.
..kddddddddddk..
..kkggggggggkk..
..kgoyoggogyok..
..kgoyoggogyok..
..kkbbbbbbbbkk..`,0,0,1,{...n,h:`#ff5346`,r:`#d3253b`,d:`#751d38`}),s=e(14,14,13)+t(6,5,1,o),c=a(28,28,s);function l(e,n){let i=r(0,0,e,n,`#231724`);for(let t=0;t<e;t+=18)i+=r(t,0,3,n,`#3c2232`)+r(t,7,3,3,`#ef9454`);for(let t of[n*.5,n*.7,n*.9])i+=r(0,Math.round(t),e,3,`#a83736`)+r(0,Math.round(t),e,1,`#ffba65`);return a(e,n,i+t(e/2-14*Math.floor(n/28),Math.round(n%28/2),Math.floor(n/28),s))}var u=l(152,84),d=l(360,132);export{u as cover,d as hero,c as icon};