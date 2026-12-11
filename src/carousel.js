// Reverse the visual order so decreasing the track index moves photos left to right.
// The first and last entries are clones that make the last-to-first move visible.
export const carouselFrames=images=>images.length<2?images:[images[0],...images.slice().reverse(),images.at(-1)];
export const carouselStart=count=>count<2?0:count;
export const carouselNumber=(index,count)=>count<2?1:((count-index)%count)+1;
