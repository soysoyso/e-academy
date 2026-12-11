export function bannerImages(value){
 if(!value)return [];
 if(value.startsWith('/media/'))return [value];
 try{const images=JSON.parse(value);return Array.isArray(images)?images.filter(x=>typeof x==='string').slice(0,5):[]}catch{return []}
}

export const bannerDraft=images=>JSON.stringify(images);
