import React,{useEffect,useState} from 'react';
import {bannerImages} from './banner';

export function BannerCarousel({value,title,fallback,variant='hero'}){
 const images=bannerImages(value),slides=images.length?images:[fallback];
 const [slide,setSlide]=useState({index:0,previous:null});
 useEffect(()=>{setSlide({index:0,previous:null})},[value]);
 useEffect(()=>{
  if(slides.length<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const timer=window.setInterval(()=>setSlide(current=>({previous:current.index,index:(current.index+1)%slides.length})),1500);
  return()=>window.clearInterval(timer);
 },[value,slides.length]);
 const current=Math.min(slide.index,slides.length-1),previous=slide.previous;
 return <div className={'banner-carousel banner-carousel--'+variant} role="img" aria-label={title||'배너 사진'}>
  {previous!==null&&previous!==current&&<img className="banner-carousel__slide banner-carousel__slide--out" src={slides[previous]} alt="" aria-hidden="true"/>}
  <img key={current+'-'+slides[current]} className={'banner-carousel__slide '+(previous!==null&&previous!==current?'banner-carousel__slide--in':'')} src={slides[current]} alt="" aria-hidden="true"/>
  {slides.length>1&&<span className="banner-carousel__count" aria-hidden="true">{current+1} / {slides.length}</span>}
 </div>;
}
