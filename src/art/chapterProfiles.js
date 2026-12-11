import {Vector3} from 'three';

// 每关的光源、地表和披风共用一组美术设定。地表三色依次对应背光、主色和受光处。
function island({cape,sky,cloud,grass,stone,light,hemi,shadow,rim,sun,disc=1,stars=0,density=.0105}){
  const [zenith,skyMid,horizonWarm,horizonCool]=sky;
  const [cloudLit,cloudShade,cloudDeep]=cloud;
  return {
    cape,grass,stone,landmark:true,disc,stars,density,light,hemi,shadow,rim,skyTint:skyMid,
    palette:{zenith,skyMid,horizonWarm,horizonCool,cloudLit,cloudShade,cloudDeep,fog:horizonCool},
    skySun:new Vector3(...sun).normalize(),lightDir:new Vector3(sun[0],.74,-.64).normalize(),
    bloomThreshold:1.65,grade:{shadow,highlight:rim,saturation:1.06,sunGlow:disc},
  };
}

export const chapterProfiles={
  3:island({cape:'forest',sky:['#496e78','#88aaa6','#b6c8ab','#88aaa8'],cloud:['#d3dbc6','#779892','#526775'],
    grass:['#335647','#60876a','#a0b88a'],stone:'#94aba4',light:['#e2ead3',1.75],hemi:['#c1dada','#718b7b',1.65],
    shadow:'#7b9fa3',rim:'#d5dfaf',sun:[-.52,.26,-.83],disc:.06,density:.014}),
  4:island({cape:'valley',sky:['#7c87bd','#c1b0d0','#f6c2b0','#ccaec7'],cloud:['#fff1dd','#b597bc','#716589'],
    grass:['#67546d','#a78c9c','#dfc1ae'],stone:'#d3b5ca',light:['#ffdbbc',2.35],hemi:['#e1d5f3','#b58a91',1.65],
    shadow:'#a199be',rim:'#ffdab6',sun:[.62,.18,-.76]}),
  5:island({cape:'vault',sky:['#202b52','#42466a','#938398','#615c82'],cloud:['#a8a1c0','#636280','#403d61'],
    grass:['#393a59','#626181','#9a98b6'],stone:'#9b94b6',light:['#e7d8fb',1.75],hemi:['#c4c5ef','#7a6985',1.38],
    shadow:'#8982b6',rim:'#f2dcad',sun:[-.51,.33,-.79],disc:0,stars:.84}),
  6:island({cape:'wasteland',sky:['#796986','#bd9090','#efbb86','#be9b96'],cloud:['#edd0ac','#a7838c','#715e77'],
    grass:['#765749','#a47c60','#d3b582'],stone:'#cba78b',light:['#ffd19c',2.35],hemi:['#e0c8c8','#ab8277',1.6],
    shadow:'#a1879c',rim:'#f7ce97',sun:[-.66,.18,-.72]}),
  7:island({cape:'ocean',sky:['#488aa5','#97ccd0','#e7d6ad','#abd3cc'],cloud:['#f4edce','#89b5b7','#5b889a'],
    grass:['#497362','#82a787','#c6ce9c'],stone:'#acc2ae',light:['#fff0ca',2.35],hemi:['#c4e4e5','#91a886',1.8],
    shadow:'#849faf',rim:'#ffe4b4',sun:[.60,.36,-.74]}),
  8:island({cape:'dawn',sky:['#202e50','#455879','#9d91a5','#6b849c'],cloud:['#c9ced9','#7383a1','#4b5573'],
    grass:['#3d5367','#667e90','#a0b6bc'],stone:'#97a6b6',light:['#e3e7ff',1.95],hemi:['#bdd1e7','#777c99',1.55],
    shadow:'#859ab9',rim:'#f8e2bc',sun:[.51,.4,-.76],disc:.05,stars:1}),
  9:island({cape:'vault',sky:['#20223e','#524f79','#d69a95','#817998'],cloud:['#dac7d0','#8d809e','#555373'],
    grass:['#364a51','#657878','#a4b29e'],stone:'#b8a9af',light:['#ffe0be',2.05],hemi:['#e3d9f2','#8d8298',1.65],
    shadow:'#9692b4',rim:'#ffdfa4',sun:[-.63,.25,-.73],disc:.04,stars:1,density:.007}),
};
