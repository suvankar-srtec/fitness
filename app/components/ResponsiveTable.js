'use client';
import {useEffect,useState} from 'react';
import {flushSync} from 'react-dom';
import {tableCardChildren,tablePage} from '../../lib/table-cards.mjs';
export default function ResponsiveTable({children,className='',...props}){
 const [page,setPage]=useState(0),[printing,setPrinting]=useState(false),size=40;
 const {total,pages,page:current,signature,children:visible}=tablePage(children,page,size),last=pages-1;
 useEffect(()=>{setPage(0);},[signature]);
 useEffect(()=>{const before=()=>flushSync(()=>setPrinting(true)),after=()=>setPrinting(false);window.addEventListener('beforeprint',before);window.addEventListener('afterprint',after);return()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after);};},[]);
 return <><table {...props} role={props.role||'table'} className={'mobile-record-table '+className}>{tableCardChildren(printing?children:visible)}</table>{total>size&&!printing&&<nav className="table-pagination" aria-label="Table pages"><span aria-live="polite">{current*size+1}–{Math.min(total,(current+1)*size)} of {total}</span><div><button type="button" className="secondary" disabled={current===0} onClick={()=>setPage(value=>Math.max(0,value-1))}>Previous</button><button type="button" className="secondary" disabled={current===last} onClick={()=>setPage(value=>Math.min(last,value+1))}>Next</button></div></nav>}</>;
}
