export const LIMITS=Object.freeze({warnBytes:5e9,urgentBytes:7e9,maxBytes:8e9,maxFileBytes:50*1024*1024,warnA:100000,maxA:500000,warnB:1000000,maxB:5000000});
export function capacityStatus(bytes){if(!Number.isSafeInteger(bytes)||bytes<0)return 'unknown';return bytes>=LIMITS.maxBytes?'stop':bytes>=LIMITS.urgentBytes?'urgent':bytes>=LIMITS.warnBytes?'warning':'normal'}
export function mayUpload(bytes,size){return Number.isSafeInteger(bytes)&&bytes>=0&&Number.isSafeInteger(size)&&size>0&&size<=LIMITS.maxFileBytes&&bytes+size<=LIMITS.maxBytes}
export function mayOperate(count,kind){return Number.isSafeInteger(count)&&count>=0&&(kind==='A'?count<LIMITS.maxA:kind==='B'?count<LIMITS.maxB:false)}
