// SIMULATED TEST DATA. Never served as production assets.
export const NOW=Date.UTC(2025,0,1,12);
export function feature(id='test1', overrides={}, coordinates=[13.4,42.4,0]){
 return {type:'Feature',id,properties:{type:'earthquake',place:'SIMULATED TEST EVENT',mag:4.5,magType:'mw',time:NOW-1000,updated:NOW,status:'automatic',...overrides},geometry:{type:'Point',coordinates}};
}
export const raw=(items,ts=NOW)=>({type:'FeatureCollection',metadata:{generated:ts,count:items.length},features:items});
