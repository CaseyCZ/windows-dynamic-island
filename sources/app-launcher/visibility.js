export function cleanSelection(value,ids){return Array.isArray(value)?[...new Set(value.filter(id=>typeof id==="string"&&ids.includes(id)))]:null}

export function restoreVisibility(saved,legacy,ids){return {confirmed:cleanSelection(saved&&typeof saved==="object"?saved.confirmed:legacy,ids),manual:cleanSelection(saved?.manual,ids)??[]}}

export function appShown(id,verified,visibility){return visibility.manual.includes(id)||(verified===true&&(visibility.confirmed===null||visibility.confirmed.includes(id)))}

export function changeVisibility(id,on,verified,visibility,available){const confirmed=visibility.confirmed===null?null:new Set(visibility.confirmed),manual=new Set(visibility.manual);if(verified===true){const chosen=confirmed??new Set(available);if(on)chosen.add(id);else chosen.delete(id);manual.delete(id);return {confirmed:[...chosen],manual:[...manual]}}if(on)manual.add(id);else manual.delete(id);return {confirmed:confirmed===null?null:[...confirmed],manual:[...manual]}}
