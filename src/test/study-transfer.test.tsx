import {afterEach,it,expect} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {useRef} from 'react';
import {useShortlist} from '@/hooks/useShortlist';
import {ImportComparison} from '@/components/school/ComparisonTransfer';
import {comparisonLink,readComparison} from '@/lib/courseComparison';
import PlaybackTools from '@/components/learning/PlaybackTools';

const items=['English','Maths','اردو','Science'].map((title,i)=>({title,to:'/study?subject='+i,description:'Private notes must not transfer'}));
afterEach(()=>{cleanup();sessionStorage.clear();});
it('opens a public comparison only after confirmation and omits other details',()=>{
 const url=new URL(comparisonLink(items.slice(1,3)));
 expect(url.search).toBe('');
 expect(decodeURIComponent(url.hash)).not.toContain('Private notes');
 expect(readComparison(url.hash,items)).toEqual(items.slice(1,3));
 function Import(){
  const list=useShortlist(items);
  return <><ImportComparison list={list} courses={items}/><output>{list.keys.length}</output></>;
 }
 render(<MemoryRouter initialEntries={['/find-a-course'+url.hash]}><Import/></MemoryRouter>);
 expect(screen.getByRole('status')).toHaveTextContent('0');
 fireEvent.click(screen.getByRole('button',{name:'Use these courses'}));
 expect(screen.getByRole('status')).toHaveTextContent('2');
 expect(screen.queryByRole('region',{name:'Shared comparison'})).toBeNull();
});
it('rejects missing courses, partial lists and arbitrary links',()=>{
 expect(comparisonLink(items)).toBe('');
 expect(readComparison(new URL(comparisonLink(items.slice(0,2))).hash,items.slice(1))).toBeNull();
 for(const raw of ['%','[]','["https://example.invalid"]','null','x'.repeat(5000)])
  expect(readComparison('#compare-v1='+raw,items)).toBeNull();
});
it('bounds seeking and clears private video markers when switching lessons',()=>{
 function Player({id}:{id:string}){
  const ref=useRef<HTMLVideoElement>(null);
  return <><video ref={ref} data-testid="player"/><PlaybackTools video={ref} key={id}/></>;
 }
 const view=render(<Player id="one"/>);
 const video=screen.getByTestId('player') as HTMLVideoElement;
 Object.defineProperties(video,{readyState:{value:1},duration:{value:25}});
 video.currentTime=22;
 fireEvent.click(screen.getByText('Mark this moment'));
 fireEvent.click(screen.getByText('Ahead 10s'));
 expect(video.currentTime).toBe(25);
 fireEvent.click(screen.getByText('0:22'));
 expect(video.currentTime).toBe(22);
 fireEvent.change(screen.getByLabelText('Speed'),{target:{value:'1.5'}});
 expect(video.playbackRate).toBe(1.5);
 view.rerender(<Player id="two"/>);
 expect(screen.queryByText('0:22')).toBeNull();
});
