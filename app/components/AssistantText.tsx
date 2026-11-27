import type {ReactNode} from 'react';

function inline(text:string):ReactNode[]{
 return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part,index)=>part.startsWith('**')&&part.endsWith('**')?<strong key={index}>{part.slice(2,-2)}</strong>:part.startsWith('`')&&part.endsWith('`')?<code key={index}>{part.slice(1,-1)}</code>:part);
}
// Render a small, safe Markdown subset as React text. No HTML or generated links.
export function AssistantText({text}:{text:string}){
 const lines=text.split('\n'),blocks:ReactNode[]=[];
 for(let index=0;index<lines.length;){
  const line=lines[index].trim();
  if(!line){index++;continue;}
  if(line.startsWith('```')){
   const start=index++,code:string[]=[];
   while(index<lines.length&&!lines[index].trim().startsWith('```'))code.push(lines[index++]);
   if(index<lines.length)index++;
   blocks.push(<pre key={start} tabIndex={0}><code>{code.join('\n')}</code></pre>);continue;
  }
  if(line.includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index+1]||'')){
   const cells=(row:string)=>row.trim().replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
   const start=index,headers=cells(line),rows:string[][]=[];index+=2;
   while(index<lines.length&&lines[index].includes('|'))rows.push(cells(lines[index++]));
   blocks.push(<div key={start} className="deen-table" tabIndex={0}><table><thead><tr>{headers.map((cell,i)=><th key={i} scope="col">{inline(cell)}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{inline(cell)}</td>)}</tr>)}</tbody></table></div>);continue;
  }
  const heading=line.match(/^#{1,3}\s+(.+)$/)||line.match(/^\*\*([^*]+)\*\*$/);
  if(heading){blocks.push(<h3 key={index}>{inline(heading[1])}</h3>);index++;continue;}
  const bullet=line.match(/^[-*•]\s+(.+)$/),numbered=line.match(/^\d+[.)]\s+(.+)$/);
  if(bullet||numbered){
   const start=index,items:ReactNode[]=[],pattern=bullet?/^[-*•]\s+(.+)$/:/^\d+[.)]\s+(.+)$/;
   while(index<lines.length){const item=lines[index].trim().match(pattern);if(!item)break;items.push(<li key={index}>{inline(item[1])}</li>);index++;}
   blocks.push(bullet?<ul key={start}>{items}</ul>:<ol key={start}>{items}</ol>);continue;
  }
  const start=index,paragraph:string[]=[];
  while(index<lines.length&&lines[index].trim()){
   if(index>start&&/^(?:#{1,3}\s|[-*•]\s|\d+[.)]\s|\*\*[^*]+\*\*$)/.test(lines[index].trim()))break;
   paragraph.push(lines[index]);index++;
  }
  blocks.push(<p key={start}>{inline(paragraph.join('\n'))}</p>);
 }
 return <>{blocks}</>;
}
