import {render,screen} from '@testing-library/react';
import {it,expect} from 'vitest';
import {AssistantText} from '../../app/components/AssistantText';
it('renders model headings, emphasis and lists without raw formatting symbols',()=>{
 render(<AssistantText text={'**Background**\n\nA **short** explanation.\n\n- First point\n- Second point\n\n## Lessons\n\nContinue learning.'}/>);
 expect(screen.getByRole('heading',{name:'Background'})).toBeInTheDocument();expect(screen.getByRole('heading',{name:'Lessons'})).toBeInTheDocument();expect(screen.getAllByRole('listitem')).toHaveLength(2);expect(screen.getByText('short').tagName).toBe('STRONG');
});
it('keeps generated HTML and unsafe link markup as inert text',()=>{
 const {container}=render(<AssistantText text={'<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))'}/>);
 expect(container.querySelector('img')).toBeNull();expect(container.querySelector('a')).toBeNull();expect(screen.getByText(/onerror/)).toBeInTheDocument();
});
