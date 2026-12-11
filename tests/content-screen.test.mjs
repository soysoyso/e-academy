import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';

test('매뉴얼의 콘텐츠 항목이 대응하는 고객 화면에 렌더링된다',async()=>{
 const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true},appType:'custom',optimizeDeps:{noDiscovery:true,include:[]}});
 try{
  const [{V2Page},{BannerCarousel},{courses}]=await Promise.all([
   server.ssrLoadModule('/src/V2Content.jsx'),server.ssrLoadModule('/src/BannerCarousel.jsx'),server.ssrLoadModule('/src/curriculum.js')
  ]);
  const render=(route,extra={})=>renderToStaticMarkup(React.createElement(V2Page,{route,go:()=>{},course:courses[0],news:[],published:{},...extra}));
  assert.match(render('U02',{published:{intro:{published:'검증용 학원 소개'}}}),/검증용 학원 소개/);
  const course=render('U05',{published:{'course-banner':{published:'검증용 과정 안내'},'course-banner-photo':{title:'과정 사진',published:JSON.stringify(['/media/one.png','/media/two.gif'])}}});
  assert.match(course,/검증용 과정 안내/);
  assert.match(course,/banner-carousel--course/);
  assert.match(render('U10',{published:{faq:{published:'검증용 질문|검증용 답변'},contact:{published:'검증용 오시는 길'}}}),/검증용 질문/);
  assert.match(render('U10',{published:{faq:{published:'검증용 질문|검증용 답변'},contact:{published:'검증용 오시는 길'}}}),/검증용 오시는 길/);
  assert.match(render('U09',{news:[{id:'test',kind:'모집',title:'검증용 모집 소식',copy:'검증용 소식 내용',until:'2027-01-01',published:true}]}),/검증용 모집 소식/);
  const slides=['/media/one.png','/media/two.gif','/media/three.webp','/media/four.jpg','/media/five.png'];
  const banner=renderToStaticMarkup(React.createElement(BannerCarousel,{value:JSON.stringify(slides),title:'대표 사진'}));
  const frameSources=Array.from(banner.matchAll(/class="banner-carousel__slide" src="([^"]+)"/g),match=>match[1]);
  assert.deepEqual(frameSources,[slides[0],slides[4],slides[3],slides[2],slides[1],slides[0],slides[4]]);
  assert.match(banner,/translateX\(-500%\)/);
  assert.match(banner,/1 \/ 5/);
 }finally{await server.close()}
});
