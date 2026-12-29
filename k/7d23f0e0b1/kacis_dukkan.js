import ev from"./ic_ev.js";export{uni,parca}from"./ic_ev.js";export default A=>{const S=ev(A);const t=S.tick;S.tick=dt=>{const K=A.korku,h=K?.can_;if(!h||!h.hal)t.call(S,dt)};return S};
