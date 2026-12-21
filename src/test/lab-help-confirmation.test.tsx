import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import type {ComponentProps} from 'react';
import LiveLabBar from '@/components/labs/interactive/LiveLabBar';
afterEach(cleanup);
it('announces a raised hand only after confirmation and resets across sessions',async()=>{
 const sendPresence=vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
 const bar=(id:string)=><LiveLabBar label="test" live={{session:{id,title:'Topic',status:'live'},sendPresence,hand:false} as unknown as ComponentProps<typeof LiveLabBar>['live']}/>;
 const view=render(bar('a'));
 fireEvent.click(screen.getByText('Raise hand for help'));
 expect(await screen.findByRole('alert')).toHaveTextContent('Could not confirm');
 fireEvent.click(screen.getByText('Raise hand for help'));
 expect(await screen.findByText('Hand raised — lower')).toHaveAttribute('aria-pressed','true');
 view.rerender(bar('b'));
 expect(screen.getByText('Raise hand for help')).toHaveAttribute('aria-pressed','false');
});
