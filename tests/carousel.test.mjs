import test from 'node:test';
import assert from 'node:assert/strict';
import {bannerImages} from '../src/banner.js';
import {carouselFrames,carouselNumber,carouselStart} from '../src/carousel.js';

test('다섯 장이 마지막에서 첫 장으로 같은 방향으로 이어진다',()=>{
 const images=['A','B','C','D','E'];
 const frames=carouselFrames(images);
 assert.deepEqual(frames,['A','E','D','C','B','A','E']);
 let index=carouselStart(images.length);
 const sequence=[[frames[index],carouselNumber(index,images.length)]];
 for(let step=0;step<11;step++){
  index--;
  sequence.push([frames[index],carouselNumber(index,images.length)]);
  if(index===0)index=carouselStart(images.length);
 }
 assert.deepEqual(sequence.slice(0,6),[['A',1],['B',2],['C',3],['D',4],['E',5],['A',1]]);
 assert.deepEqual(sequence.slice(6,12),[['B',2],['C',3],['D',4],['E',5],['A',1],['B',2]]);
 assert.deepEqual(carouselFrames(['A']),['A']);
 assert.deepEqual(bannerImages('/media/12345678-1234-1234-1234-123456789abc.gif'),['/media/12345678-1234-1234-1234-123456789abc.gif']);
});
