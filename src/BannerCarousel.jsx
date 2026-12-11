import React,{useEffect,useState} from 'react';
import {bannerImages} from './banner';
import {carouselFrames,carouselNumber,carouselStart} from './carousel';

export function BannerCarousel({value,title,fallback,variant='hero'}){
 const images=bannerImages(value),slides=images.length?images:[fallback];
 const frames=carouselFrames(slides),count=slides.length;
 const [position,setPosition]=useState({index:carouselStart(count),animate:false});
 useEffect(()=>{setPosition({index:carouselStart(count),animate:false})},[value,count]);
 useEffect(()=>{
  if(count<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const timer=window.setInterval(()=>setPosition(current=>current.index<=0?{index:carouselStart(count),animate:false}:{index:current.index-1,animate:true}),1500);
  return()=>window.clearInterval(timer);
 },[value,count]);
 useEffect(()=>{
  if(position.index!==0||!position.animate)return;
  // Background tabs can suppress transitionend; reset the invisible clone anyway.
  const fallback=window.setTimeout(()=>setPosition({index:carouselStart(count),animate:false}),650);
  return()=>window.clearTimeout(fallback);
 },[position.index,position.animate,count]);
 return <div className={'banner-carousel banner-carousel--'+variant} role="img" aria-label={title||'배너 사진'}>
  <div className="banner-carousel__track" style={{transform:`translateX(-${position.index*100}%)`,transition:position.animate?'transform .55s ease-out':'none'}} onTransitionEnd={event=>{if(event.target===event.currentTarget&&position.index===0)setPosition({index:carouselStart(count),animate:false})}}>
   {frames.map((source,index)=><img className="banner-carousel__slide" key={index} src={source} alt="" aria-hidden="true"/>) }
  </div>
  {count>1&&<span className="banner-carousel__count" aria-hidden="true">{carouselNumber(position.index,count)} / {count}</span>}
 </div>;
}
